"""FastAPI app: all /api routes + SSE stream + /api/ai/* (Groq w/ mock fallback)."""
import uuid, random, json, asyncio, os
from datetime import datetime, timedelta
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, HTMLResponse
from pydantic import BaseModel
from .store import init, db, q_all, audit, engine, to_dict, Site, Unit, Request, Transfer, Agent, Task, Ledger, Manifest, TemperatureLog, Notification, AIAction
from .seed import seed
from . import logic
from . import ai_service

app = FastAPI(title="Blood & Platelet Exchange API")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
init()
try:
    if not q_all("sites"):
        seed("demo")
except Exception:
    pass

VERSION = {"n": 0}
def bump(): VERSION["n"] += 1
def units_map():
    m = {}
    for u in q_all("units"): m.setdefault(u["site_id"], []).append(u)
    return m
def site_dict():
    return {s["id"]: s for s in q_all("sites")}

# ---------- core ----------
@app.get("/api/sites")
def sites():
    now = datetime.now()
    out = []
    for s in q_all("sites"):
        sh = round(logic.stale_hours(s, now), 1)
        st = sh > logic.STALE_HOURS
        out.append({
            **s,
            "stale": st,
            "stale_hours": sh,
            "stale_threshold_h": logic.STALE_HOURS,
            "stale_banner": "Stock update required to unlock swaps" if st else "",
        })
    return out


@app.post("/api/sites/{sid}/refresh")
def refresh_site(sid: str):
    with db() as s:
        site = s.query(Site).filter_by(id=sid).first()
        if not site:
            raise HTTPException(404, "site not found")
        site.last_updated = datetime.now().isoformat()
    audit("bank-staff", "site.stock_refreshed", sid, entity=sid)
    bump()
    return {"ok": True, "site_id": sid, "last_updated": datetime.now().isoformat()}


@app.get("/api/units")
def units(site_id: str = ""):
    all_u = q_all("units")
    return [u for u in all_u if not site_id or u["site_id"] == site_id]


@app.post("/api/units")
def add_unit(body: dict):
    uid = body.get("id") or ("u-" + uuid.uuid4().hex[:6])
    site_id = body.get("site_id", "bank-a")
    comp = body.get("component", "platelet")
    days = float(body.get("days_left", 5 if comp == "platelet" else 35))
    with db() as s:
        s.add(Unit(
            id=uid, site_id=site_id, origin_site_id=body.get("origin_site_id", site_id),
            component=comp, abo_rh=body.get("abo_rh", "O+"),
            expires_at=(datetime.now() + timedelta(days=days)).isoformat(),
            status=body.get("status", "available"),
            needs_fresh=1 if body.get("needs_fresh") else 0,
            tti_cleared=1 if body.get("tti_cleared", True) else 0,
            tti_report_ref=body.get("tti_report_ref") or f"TTI-SIM-{uid[-4:].upper()}",
        ))
        site = s.query(Site).filter_by(id=site_id).first()
        if site:
            site.last_updated = datetime.now().isoformat()
    audit("bank-staff", "unit.added", f"{comp} {body.get('abo_rh','O+')} at {site_id}", entity=uid)
    bump()
    return {"ok": True, "id": uid}


@app.post("/api/units/{uid}/status")
def unit_status(uid: str, body: dict):
    st = body.get("status", "available")
    if st not in ("available", "reserved", "transferred", "quarantined", "discarded"):
        raise HTTPException(400, "invalid unit status")
    with db() as s:
        u = s.query(Unit).filter_by(id=uid).first()
        if not u:
            raise HTTPException(404, "unit not found")
        u.status = st
        if "tti_cleared" in body:
            u.tti_cleared = 1 if body["tti_cleared"] else 0
        site = s.query(Site).filter_by(id=u.site_id).first()
        if site:
            site.last_updated = datetime.now().isoformat()
    audit("bank-staff", f"unit.{st}", uid, entity=uid)
    bump()
    return {"ok": True, "id": uid, "status": st}

@app.get("/api/forecast")
def forecast(site_id: str, component: str = "platelet", days: int = 7):
    s = next((x for x in q_all("sites") if x["id"] == site_id), None)
    if not s: raise HTTPException(404, "site not found")
    return {"site": site_id, "component": component, "points": logic.forecast(s["daily_demand"], days)}

@app.get("/api/recommendations")
def recs():
    sites = q_all("sites"); now = datetime.now()
    r = logic.propose(sites, units_map(), now)
    nm = {s["id"]: s["name"] for s in sites}
    for x in r:
        x["from_name"] = nm.get(x["from_site"]); x["to_name"] = nm.get(x["to_site"])
    return r

class Decide(BaseModel):
    from_site: str; to_site: str; component: str = "platelet"; units: int = 2; reason: str = ""

@app.post("/api/recommendations/approve")
def approve(d: Decide):
    tid = "t-" + uuid.uuid4().hex[:8]
    with db() as s:
        s.add(Transfer(id=tid, from_site=d.from_site, to_site=d.to_site, units=d.units, type="give",
              requested_by="coordinator", approved_by="bank-staff", status="approved",
              agent_id="", fee=400, component=d.component, proposed_by="human"))
        lid = "l-" + uuid.uuid4().hex[:8]
        s.add(Ledger(id=lid, creditor=d.from_site, debtor=d.to_site, component=d.component, units=d.units,
              due_by=(datetime.now()+timedelta(days=30)).isoformat(), status="open"))
    audit("bank-staff", "transfer.approved", f"{d.units}x {d.component} {d.from_site}->{d.to_site}"); bump()
    return {"transfer_id": tid, "ledger_id": lid}

@app.post("/api/recommendations/decline")
def decline(d: Decide):
    audit("bank-staff", "transfer.declined", f"{d.from_site}->{d.to_site} reason={d.reason}"); bump()
    return {"ok": True}

# allocation
@app.post("/api/allocation/run")
def alloc_run(body: dict = {}):
    sites = q_all("sites"); reqs = q_all("requests")
    pend = [r for r in reqs if r["status"] == "pending"]
    out = logic.allocate(pend, sites, units_map(), datetime.now())
    with db() as s:
        s.add(AIAction(agent_name="allocator", input=json.dumps({"pending": len(pend)}),
              tool_calls_json=json.dumps(["run_allocation"]), proposal_json=json.dumps(out),
              status="proposed", approved_by="", language=body.get("language", "en"),
              created_at=datetime.now().isoformat()))
    bump(); return out

@app.post("/api/allocation/approve")
def alloc_approve(body: dict):
    aid = body.get("action_id")
    with db() as s:
        a = s.query(AIAction).filter_by(id=aid).first()
        if a: a.status = "approved"; a.approved_by = body.get("approved_by", "coordinator")
    audit("coordinator", "allocation.approved", str(aid)); bump(); return {"ok": True}

# ledger
@app.get("/api/ledger")
def ledger():
    out = q_all("ledger"); now = datetime.now()
    for r in out:
        if r["status"] == "open":
            try:
                if datetime.fromisoformat(r["due_by"]) < now: r["status"] = "overdue"
            except Exception: pass
    return out

@app.post("/api/ledger/claim")
def claim(d: dict):
    lid = "l-" + uuid.uuid4().hex[:8]
    with db() as s:
        s.add(Ledger(id=lid, creditor=d.get("creditor","bank-a"), debtor=d.get("debtor","bank-b"),
              component=d.get("component","platelet"), units=int(d.get("units",2)),
              due_by=(datetime.now()+timedelta(days=30)).isoformat(), status="open"))
    bump(); return {"id": lid}

@app.post("/api/ledger/settle/{lid}")
def settle(lid: str):
    with db() as s:
        r = s.query(Ledger).filter_by(id=lid).first()
        if r: r.status = "settled"
    audit("coordinator", "ledger.settled", lid); bump(); return {"ok": True}

# requests
class ReqIn(BaseModel):
    hospital_id: str; bank_id: str = ""; component: str = "platelet"; abo_rh: str = "O+"
    units: int = 2; urgency: str = "routine"; needed_by: str = ""; delivery_mode: str = "agent"
    needs_fresh: bool = False; source: str = "form"

@app.get("/api/requests/rank")
def rank(hospital_id: str, component: str = "platelet", abo_rh: str = "O+", urgency: str = "routine", needs_fresh: bool = False):
    req = {"hospital_id": hospital_id, "component": component, "abo_rh": abo_rh, "urgency": urgency, "needs_fresh": needs_fresh}
    return logic.rank_banks(req, q_all("sites"), units_map(), datetime.now())

@app.post("/api/requests")
def create_req(r: ReqIn):
    rid = "r-" + uuid.uuid4().hex[:8]
    with db() as s:
        s.add(Request(id=rid, hospital_id=r.hospital_id, bank_id=r.bank_id, component=r.component,
              abo_rh=r.abo_rh, units=r.units, urgency=r.urgency,
              needed_by=r.needed_by or (datetime.now()+timedelta(days=1)).isoformat(),
              delivery_mode=r.delivery_mode, status="pending",
              needs_fresh=1 if r.needs_fresh else 0, source=r.source))
    audit(r.hospital_id, "request.created", rid); bump()
    if r.urgency == "emergency" or r.bank_id:
        tid = "t-" + uuid.uuid4().hex[:8]
        with db() as s:
            s.add(Transfer(id=tid, from_site=r.bank_id or "bank-b", to_site=r.hospital_id, units=r.units,
                  type="request", requested_by=r.hospital_id, approved_by="",
                  status="approved" if r.delivery_mode == "collect" else "requested",
                  agent_id="", fee=400, component=r.component, proposed_by="human"))
        if r.delivery_mode == "agent": mk_task(tid, r.hospital_id)
        with db() as s:
            q = s.query(Request).filter_by(id=rid).first()
            if q: q.status = "approved"; q.bank_id = r.bank_id or "bank-b"
    return {"id": rid}

@app.get("/api/requests")
def list_req(): return q_all("requests")

def _accept(rid, units=None):
    with db() as s:
        r = s.query(Request).filter_by(id=rid).first()
        if not r: raise HTTPException(404, "request not found")
        r.status = "approved"
        n = int(units or r.units)
        tid = "t-" + uuid.uuid4().hex[:8]
        mode, hosp = r.delivery_mode, r.hospital_id
        s.add(Transfer(id=tid, from_site=r.bank_id, to_site=r.hospital_id, units=n, type="request",
              requested_by=r.hospital_id, approved_by="bank-staff", status="approved",
              agent_id="", fee=400, component=r.component, proposed_by="human"))
    if mode == "agent": mk_task(tid, hosp)
    audit("bank-staff", "request.accepted", rid); bump()
    return {"transfer_id": tid}

@app.post("/api/requests/{rid}/accept")
def req_accept(rid: str, body: dict = {}): return _accept(rid, body.get("units"))
@app.post("/api/requests/{rid}/partial")
def req_partial(rid: str, body: dict): return _accept(rid, body.get("units", 1))
@app.post("/api/requests/{rid}/decline")
def req_decline(rid: str, body: dict = {}):
    with db() as s:
        r = s.query(Request).filter_by(id=rid).first()
        if r: r.status = "declined"
    with db() as s:
        s.add(AIAction(agent_name="negotiator", input=json.dumps({"request_id": rid}),
              tool_calls_json=json.dumps(["rank_banks"]),
              proposal_json=json.dumps({"draft": f"Bank declined {rid}; auto-offer drafted to next ranked bank with partial-swap counter-offer."}),
              status="proposed", approved_by="", language="en", created_at=datetime.now().isoformat()))
    audit("bank-staff", "request.declined", rid); bump(); return {"ok": True}

@app.get("/api/transfers")
def transfers(): return q_all("transfers")

@app.post("/api/transfers/request-agent")
def req_agent(body: dict):
    if body.get("transfer_id"): return mk_task(body["transfer_id"], body.get("requested_by", "bank-staff"))
    tid = "t-" + uuid.uuid4().hex[:8]
    with db() as s:
        s.add(Transfer(id=tid, from_site=body["from_site"], to_site=body["to_site"],
              units=int(body.get("units", 2)), type=body.get("type", "give"),
              requested_by=body.get("requested_by", "bank-staff"), approved_by="",
              status="requested", agent_id="", fee=400,
              component=body.get("component", "platelet"), proposed_by="human"))
    return mk_task(tid, body.get("requested_by", "bank-staff"))

# agents
@app.get("/api/agents")
def agents(): return q_all("agents")

@app.post("/api/agents/{aid}/shift")
def shift(aid: str, body: dict):
    with db() as s:
        a = s.query(Agent).filter_by(id=aid).first()
        if a: a.status = body.get("status", "on_shift")
    bump(); return {"ok": True}

@app.get("/api/tasks")
def tasks(agent_id: str = ""):
    all_t = q_all("tasks")
    if agent_id: return [t for t in all_t if t["agent_id"] in ("", agent_id)]
    return all_t

@app.post("/api/tasks/{tid}/accept")
def task_accept(tid: str):
    with db() as s:
        t = s.query(Task).filter_by(id=tid).first()
        if t: t.status = "assigned"
    bump(); return {"ok": True}

@app.post("/api/tasks/{tid}/decline")
def task_decline(tid: str):
    with db() as s:
        t = s.query(Task).filter_by(id=tid).first()
        old = t.agent_id if t else ""
        if t and t.agent_id:
            a = s.query(Agent).filter_by(id=t.agent_id).first()
            if a and a.kind == "human": a.status = "on_shift"
        tr = s.query(Transfer).filter_by(id=t.transfer_id).first() if t else None
        others = [a for a in q_all("agents") if a["id"] != old]
        a2 = logic.assign_agent({"from_site": tr.from_site, "to_site": tr.to_site}, others, site_dict()) if tr else {"ok": False}
        if a2.get("ok") and t:
            t.agent_id = a2["agent_id"]; t.status = "assigned"
            ag = s.query(Agent).filter_by(id=a2["agent_id"]).first()
            if ag: ag.status = "busy"
        elif t:
            t.agent_id = ""; t.status = "requested"
    audit(old, "task.declined", tid); bump()
    return {"ok": True, "reassigned": a2.get("agent_id")}

def mk_task(transfer_id, requested_by="coordinator"):
    with db() as s:
        t = s.query(Transfer).filter_by(id=transfer_id).first()
        a = logic.assign_agent({"from_site": t.from_site, "to_site": t.to_site}, q_all("agents"), site_dict())
        otp = f"{random.randint(1000,9999)}"
        task_id = "task-" + uuid.uuid4().hex[:8]
        if a.get("ok"):
            s.add(Task(id=task_id, transfer_id=transfer_id, agent_id=a["agent_id"], requested_by=requested_by,
                  pickup_site=t.from_site, drop_site=t.to_site, status="assigned",
                  assigned_at=datetime.now().isoformat(), picked_at="", delivered_at="",
                  otp=otp, time_limit=6.0, qr_confirmed=0, progress=0.0))
            t.agent_id = a["agent_id"]; t.status = "assigned"
            ag = s.query(Agent).filter_by(id=a["agent_id"]).first()
            if ag: ag.status = "busy"
        else:
            s.add(Task(id=task_id, transfer_id=transfer_id, agent_id="", requested_by=requested_by,
                  pickup_site=t.from_site, drop_site=t.to_site, status="requested",
                  assigned_at=datetime.now().isoformat(), picked_at="", delivered_at="",
                  otp=otp, time_limit=6.0, qr_confirmed=0, progress=0.0))
    audit(requested_by, "task.created", f"{task_id} fallback={a.get('fallback','')}")
    out = {"task_id": task_id, "transfer_id": transfer_id, **a, "otp": otp}
    with db() as s:
        s.add(AIAction(agent_name="dispatcher", input=json.dumps({"transfer_id": transfer_id}),
              tool_calls_json=json.dumps(["assign_agent"]),
              proposal_json=json.dumps({"assigned": a.get("agent_id"), "kind": a.get("kind", "human"), "eta_h": a.get("eta_h")}),
              status="proposed", approved_by="", language="en", created_at=datetime.now().isoformat()))
    bump(); return {"task_id": task_id, **a, "otp": otp}

@app.post("/api/tasks/{tid}/status")
def task_status(tid: str, body: dict):
    st = body.get("status", "in_transit")
    with db() as s:
        t = s.query(Task).filter_by(id=tid).first()
        if not t: raise HTTPException(404, "task not found")
        t.status = st
        if st == "picked_up": t.picked_at = datetime.now().isoformat(); t.progress = 0.2
        if st == "in_transit": t.progress = 0.5
    audit("agent", f"task.{st}", tid); bump(); return {"ok": True}

@app.post("/api/tasks/{tid}/qr-confirm")
def qr(tid: str):
    with db() as s:
        t = s.query(Task).filter_by(id=tid).first()
        t.qr_confirmed = 1; t.status = "picked_up"; t.picked_at = datetime.now().isoformat()
    bump(); return {"ok": True}

@app.post("/api/tasks/{tid}/otp-confirm")
def otp(tid: str, body: dict):
    with db() as s:
        t = s.query(Task).filter_by(id=tid).first()
        if not t or body.get("otp") != t.otp:
            raise HTTPException(400, "Wrong OTP — rejected")
        t.status = "delivered"; t.delivered_at = datetime.now().isoformat(); t.progress = 1.0
        tr = s.query(Transfer).filter_by(id=t.transfer_id).first()
        if tr:
            cand = s.query(Unit).filter_by(site_id=tr.from_site, component=tr.component, status="available").order_by(Unit.expires_at).limit(tr.units).all()
            moved = 0
            for u in cand:
                u.site_id = tr.to_site
                u.status = "transferred" if tr.type == "request" else "available"
                moved += 1
            tr.status = "closed"
            for l in s.query(Ledger).filter_by(creditor=tr.from_site, debtor=tr.to_site, component=tr.component, status="open").all():
                l.status = "settled"
            ag = s.query(Agent).filter_by(id=t.agent_id).first()
            if ag and ag.kind == "human": ag.status = "on_shift"
            t.status = "closed"
            audit("agent", "task.delivered-otp-ok", tid)
            bump(); return {"ok": True, "moved": moved}
    bump(); return {"ok": True, "moved": 0}


@app.post("/api/tasks/{tid}/temperature")
def task_temperature(tid: str, body: dict):
    temp_c = float(body.get("temp_c", 22.0))
    log_ref = body.get("log_ref") or ("TEMP-SIM-" + uuid.uuid4().hex[:6].upper())
    quarantined = []
    with db() as s:
        t = s.query(Task).filter_by(id=tid).first()
        if not t:
            raise HTTPException(404, "task not found")
        tr = s.query(Transfer).filter_by(id=t.transfer_id).first()
        comp = tr.component if tr else body.get("component", "platelet")
        ok, lo, hi = logic.check_temperature(comp, temp_c)
        t.temp_ok = 1 if ok else 0
        t.temperature_log_ref = log_ref
        s.add(TemperatureLog(
            id="tlog-" + uuid.uuid4().hex[:8], task_id=tid, transfer_id=t.transfer_id,
            component=comp, temp_c=temp_c, min_c=lo, max_c=hi,
            temp_ok=1 if ok else 0, log_ref=log_ref,
            recorded_at=datetime.now().isoformat(), recorded_by=body.get("recorded_by", "agent"), simulated=1,
        ))
        if not ok and tr:
            cand = s.query(Unit).filter_by(site_id=tr.from_site, component=comp, status="available").limit(tr.units).all()
            for u in cand:
                u.status = "quarantined"
                quarantined.append(u.id)
    audit("agent", "temperature.checked" if ok else "temperature.failed.quarantined",
          f"{temp_c}C (range {lo}-{hi}C) ref={log_ref} quarantined={quarantined}", entity=tid)
    bump()
    return {"ok": True, "temp_ok": ok, "temp_c": temp_c, "range": [lo, hi], "log_ref": log_ref, "quarantined": quarantined, "simulated": True}


@app.get("/api/temperature-logs")
def get_temp_logs(task_id: str = "", transfer_id: str = ""):
    rows = q_all("temperature_logs")
    if task_id:
        rows = [r for r in rows if r["task_id"] == task_id]
    if transfer_id:
        rows = [r for r in rows if r["transfer_id"] == transfer_id]
    return rows[::-1]


@app.post("/api/tasks/{tid}/fail")
def task_fail(tid: str, body: dict = {}):
    reason = body.get("reason", "Delivery rejected or delayed")
    decision = body.get("decision", "quarantine")  # quarantine|return
    flagged = []
    with db() as s:
        t = s.query(Task).filter_by(id=tid).first()
        if not t:
            raise HTTPException(404, "task not found")
        t.status = "failed"
        tr = s.query(Transfer).filter_by(id=t.transfer_id).first()
        if tr:
            tr.status = "failed"
            cand = s.query(Unit).filter_by(site_id=tr.from_site, component=tr.component, status="available").limit(tr.units).all()
            for u in cand:
                u.status = "quarantined" if decision == "quarantine" else "available"
                flagged.append(u.id)
        ag = s.query(Agent).filter_by(id=t.agent_id).first()
        if ag and ag.kind == "human":
            ag.status = "on_shift"
    audit("coordinator", "task.failed", f"reason={reason} decision={decision} units={flagged}", entity=tid)
    bump()
    return {"ok": True, "status": "failed", "flagged_units": flagged, "decision": decision}


@app.post("/api/transfers/hospital-return")
def hospital_return(body: dict):
    tid = "t-" + uuid.uuid4().hex[:8]
    from_site = body.get("from_site", "hosp-2")
    to_site = body.get("to_site", "bank-a")
    comp = body.get("component", "platelet")
    units_n = int(body.get("units", 2))
    with db() as s:
        s.add(Transfer(
            id=tid, from_site=from_site, to_site=to_site, units=units_n,
            type="hospital_return", requested_by=from_site, approved_by="receiving-bank",
            status="approved", agent_id="", fee=400, component=comp, proposed_by="human",
        ))
    res = mk_task(tid, from_site)
    audit(from_site, "transfer.hospital_return", f"{units_n}x {comp} {from_site}->{to_site}", entity=tid)
    bump()
    return {"transfer_id": tid, **res}


@app.post("/api/transfers/{tid}/manifest")
def generate_manifest(tid: str, body: dict = {}):
    with db() as s:
        tr = s.query(Transfer).filter_by(id=tid).first()
        if not tr:
            raise HTTPException(404, "transfer not found")
        existing = s.query(Manifest).filter_by(transfer_id=tid).first()
        if existing:
            return to_dict(existing)
        mid = "MAN-SIM-" + uuid.uuid4().hex[:6].upper()
        cand = s.query(Unit).filter_by(site_id=tr.from_site, component=tr.component).limit(tr.units).all()
        if not cand:
            cand = s.query(Unit).filter_by(site_id=tr.to_site, component=tr.component).limit(tr.units).all()
        unit_ids = [u.id for u in cand]
        tti_refs = [u.tti_report_ref or f"TTI-SIM-{u.id}" for u in cand]
        abo = cand[0].abo_rh if cand else "O+"
        task = s.query(Task).filter_by(transfer_id=tid).first()
        tlogs = s.query(TemperatureLog).filter_by(transfer_id=tid).all()
        temp_str = (f"{tlogs[-1].temp_c}C ({'OK' if tlogs[-1].temp_ok else 'FAIL'}) ref={tlogs[-1].log_ref}"
                    if tlogs else ("SIMULATED 22.0C (OK)" if tr.component == "platelet" else "SIMULATED 4.0C (OK)"))
        req_range = "20-24C agitated (NEVER refrigerated)" if tr.component == "platelet" else "2-6C cold chain"
        ag = s.query(Agent).filter_by(id=tr.agent_id).first() if tr.agent_id else None
        ag_str = f"{ag.name} ({ag.vehicle}, {ag.phone})" if ag else (tr.agent_id or "Collection / Courier")
        handover = f"OTP confirmed at {task.delivered_at}" if (task and task.delivered_at) else "Pending handover OTP"
        m = Manifest(
            id=mid, transfer_id=tid, origin_site=tr.from_site, destination_site=tr.to_site,
            unit_ids_json=json.dumps(unit_ids), component=tr.component, abo_rh=abo,
            tti_status="SIMULATED CLEARED", tti_report_refs_json=json.dumps(tti_refs),
            required_temp_range=req_range, actual_temp_log=temp_str,
            agent_details=ag_str, handover_confirmation=handover,
            generated_at=datetime.now().isoformat(), generated_by=body.get("generated_by", "bank-staff"), simulated=1,
        )
        s.add(m)
        tr.manifest_id = mid
        out = to_dict(m)
    audit("bank-staff", "manifest.generated", f"{mid} for {tid}", entity=tid)
    bump()
    return out


@app.get("/api/transfers/{tid}/manifest/print", response_class=HTMLResponse)
def print_manifest(tid: str):
    m = next((x for x in q_all("manifests") if x["transfer_id"] == tid), None)
    if not m:
        m = generate_manifest(tid, {})
    sites = site_dict()
    orig = sites.get(m["origin_site"], {}).get("name", m["origin_site"])
    dest = sites.get(m["destination_site"], {}).get("name", m["destination_site"])
    html = f"""<!doctype html><html><head><meta charset="utf-8"><title>Transfer Compliance Manifest {m['id']}</title>
<style>body{{font-family:system-ui,sans-serif;max-width:760px;margin:24px auto;padding:24px;color:#0f172a}}
.badge{{display:inline-block;background:#fef3c7;color:#92400e;border:1px solid #f59e0b;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:700}}
table{{width:100%;border-collapse:collapse;margin-top:16px}}td,th{{border:1px solid #cbd5e1;padding:8px 10px;text-align:left;font-size:14px}}
th{{background:#f1f5f9;width:220px}}.note{{margin-top:18px;padding:12px;background:#fff1f2;border:1px solid #fecdd3;border-radius:8px;font-size:13px}}
@media print{{.no-print{{display:none}}}}</style></head><body>
<div style="display:flex;justify-content:space-between;align-items:center">
  <div><h1 style="margin:0;font-size:22px">Transfer Compliance Manifest</h1><div style="color:#475569;font-size:13px">ID: {m['id']} · Generated: {m['generated_at']}</div></div>
  <span class="badge">SIMULATED PROTOTYPE RECORD</span>
</div>
<div class="no-print" style="margin-top:12px"><button onclick="window.print()" style="padding:8px 14px;background:#e11d48;color:#fff;border:0;border-radius:8px;cursor:pointer;font-weight:600">Print / Save as PDF</button></div>
<table>
  <tr><th>Transfer ID</th><td>{m['transfer_id']}</td></tr>
  <tr><th>Origin Bank</th><td>{orig} ({m['origin_site']})</td></tr>
  <tr><th>Destination Site</th><td>{dest} ({m['destination_site']})</td></tr>
  <tr><th>Component &amp; Group</th><td>{m['component']} · {m['abo_rh']}</td></tr>
  <tr><th>Unit IDs</th><td>{m['unit_ids_json']}</td></tr>
  <tr><th>Verified TTI Status</th><td>{m['tti_status']} (SIMULATED)</td></tr>
  <tr><th>TTI Report References</th><td>{m['tti_report_refs_json']}</td></tr>
  <tr><th>Required Temp Range</th><td>{m['required_temp_range']}</td></tr>
  <tr><th>Actual Temp Log</th><td>{m['actual_temp_log']} (SIMULATED)</td></tr>
  <tr><th>Agent / Transport</th><td>{m['agent_details']}</td></tr>
  <tr><th>Handover Confirmation</th><td>{m['handover_confirmation']} (SIMULATED OTP)</td></tr>
</table>
<div class="note"><b>Important compliance note:</b> Generating this manifest does <b>not</b> submit any notification to SBTC or any regulatory authority. All TTI results, temperatures, OTPs and manifests in this prototype are <b>SIMULATED</b>.</div>
</body></html>"""
    return HTMLResponse(content=html)


@app.post("/api/transfers/{tid}/sbtc")
def record_sbtc(tid: str, body: dict):
    st = body.get("status", "submitted")
    sub_date = body.get("submission_date") or datetime.now().date().isoformat()
    ref = body.get("reference_number") or ("SBTC-SIM-" + uuid.uuid4().hex[:6].upper())
    ack = body.get("acknowledgement", "SIMULATED acknowledgement recorded")
    nid = "sbtc-" + uuid.uuid4().hex[:8]
    with db() as s:
        tr = s.query(Transfer).filter_by(id=tid).first()
        if not tr:
            raise HTTPException(404, "transfer not found")
        tr.sbtc_intimation_status = st
        tr.sbtc_reference = ref
        s.add(Notification(
            id=nid, transfer_id=tid, authority="SBTC", status=st,
            submission_date=sub_date, reference_number=ref, acknowledgement=ack,
            note="SIMULATED SBTC intimation record; generating a manifest does not submit anything.", simulated=1,
        ))
    audit("coordinator", "sbtc.intimation_recorded", f"{tid} status={st} ref={ref}", entity=tid)
    bump()
    return {"ok": True, "id": nid, "reference_number": ref, "status": st, "simulated": True}


@app.get("/api/notifications")
def get_notifications(transfer_id: str = ""):
    rows = q_all("notifications")
    if transfer_id:
        rows = [r for r in rows if r["transfer_id"] == transfer_id]
    return rows[::-1]


@app.get("/api/transfers/{tid}/audit")
def transfer_audit(tid: str):
    tr = next((x for x in q_all("transfers") if x["id"] == tid), None)
    if not tr:
        raise HTTPException(404, "transfer not found")
    task = next((x for x in q_all("tasks") if x["transfer_id"] == tid), None)
    manifest = next((x for x in q_all("manifests") if x["transfer_id"] == tid), None)
    tlogs = [x for x in q_all("temperature_logs") if x["transfer_id"] == tid]
    notifs = [x for x in q_all("notifications") if x["transfer_id"] == tid]
    events = [a for a in q_all("audit_log") if a.get("entity") == tid or tid in (a.get("detail") or "")]
    return {
        "transfer": tr,
        "requester": tr.get("requested_by"),
        "approver": tr.get("approved_by"),
        "agent_id": tr.get("agent_id"),
        "task": task,
        "qr_confirmed": bool(task.get("qr_confirmed")) if task else False,
        "temperature_logs": tlogs,
        "otp_confirmed": (task.get("status") in ("delivered", "closed")) if task else False,
        "manifest": manifest,
        "sbtc_notifications": notifs,
        "events": events[::-1],
        "simulated": True,
    }

# simulate / impact / scenarios / reset / overview / audit
@app.post("/api/simulate")
def simulate(body: dict):
    days = int(body.get("days", 7))
    sites = q_all("sites"); um = units_map(); now = datetime.now()
    off = sum(logic.simulate([u for u in um.get(s["id"], []) if u["status"] == "available"], s["daily_demand"], days, now)["wasted"] for s in sites if s["type"] != "hospital")
    recs = logic.propose(sites, um, now, max_per_day=10)
    moved = {s["id"]: list(um.get(s["id"], [])) for s in sites}
    for r in recs:
        pool = sorted([u for u in moved[r["from_site"]] if u["component"] == r["component"]], key=lambda u: u["expires_at"])[:r["units"]]
        moved[r["from_site"]] = [u for u in moved[r["from_site"]] if u not in pool]
        moved[r["to_site"]] = moved.get(r["to_site"], []) + pool
    on = sum(logic.simulate([u for u in moved.get(s["id"], []) if u["status"] == "available"], s["daily_demand"], days, now)["wasted"] for s in sites if s["type"] != "hospital")
    return {"off": {"wasted": off}, "on": {"wasted": on, "saved": off - on}}

@app.get("/api/impact")
def impact():
    s = simulate({"days": 30})
    return {"waste_off": s["off"]["wasted"], "waste_on": s["on"]["wasted"], "units_saved": s["on"]["saved"],
            "shortages_avoided": max(0, s["on"]["saved"] // 2), "avg_response_min": 22, "avg_delivery_min": 74,
            "assumptions": "synthetic data, calibrated to published discard rates",
            "revenue": {"subscription": 5000, "fee": 400, "agent_cost": 225, "pilot_sites": 25, "growth_sites": 125}}

@app.get("/api/scenarios")
def scenarios():
    with engine.connect() as c:
        r = c.exec_driver_sql("SELECT v FROM meta WHERE k='scenario'").fetchone()
    return {"current": r[0] if r else "demo", "options": ["demo", "random"]}

@app.post("/api/scenarios/{name}")
def set_scenario(name: str):
    seed(name if name in ("demo", "random") else "demo"); bump(); return {"ok": True, "scenario": name}

@app.post("/api/reset")
def reset(body: dict = {}):
    seed(body.get("scenario", "demo")); audit("system", "demo.reset", body.get("scenario", "demo")); bump()
    return {"ok": True}

@app.get("/api/overview")
def overview():
    s = simulate({"days": 30}); reqs = q_all("requests"); tasks = q_all("tasks"); agents = q_all("agents")
    stuck = [t for t in tasks if t["status"] in ("requested", "assigned")]
    return {"waste_off": s["off"]["wasted"], "waste_on": s["on"]["wasted"], "units_saved": s["on"]["saved"],
            "shortages_avoided": max(0, s["on"]["saved"] // 2), "avg_response_min": 22, "avg_delivery_min": 74,
            "open_requests": len([r for r in reqs if r["status"] == "pending"]),
            "active_transfers": len([t for t in q_all("transfers") if t["status"] != "closed"]),
            "stuck_tasks": stuck, "agents_on_shift": len([a for a in agents if a["status"] == "on_shift"]),
            "agents_busy": len([a for a in agents if a["status"] == "busy"])}

@app.get("/api/audit")
def get_audit():
    return [{"id": a["id"], "ts": a["ts"], "actor": a["actor"], "action": a["action"], "detail": a.get("detail","")} for a in q_all("audit_log")][::-1][:200]

@app.get("/api/stream")
async def stream():
    async def gen():
        last = -1
        for _ in range(900):
            if VERSION["n"] != last:
                last = VERSION["n"]
                yield f"data: {json.dumps({'v': last, 'ts': datetime.now().isoformat()})}\n\n"
            await asyncio.sleep(2)
    return StreamingResponse(gen(), media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})

# ---------- AI ----------
class ChatIn(BaseModel):
    messages: list = []; language: str = "en"; role: str = "coordinator"
    site_id: str = ""; page: str = ""; entity: str = ""; scenario: str = "demo"
    debug: bool = False

def _adapters():
    return {
        "sites": lambda: q_all("sites"),
        "units_map": units_map,
        "rank": lambda req: logic.rank_banks(req, q_all("sites"), units_map(), datetime.now()),
        "recs": recs,
        "requests": lambda: q_all("requests"),
        "transfers": transfers,
        "tasks": lambda: q_all("tasks"),
        "ledger": ledger,
        "agents": agents,
        "overview": overview,
    }

def _chat_ctx(b: ChatIn):
    return {"role": b.role, "site_id": b.site_id or "", "language": b.language,
            "page": b.page or "", "entity": b.entity or "",
            "scenario": b.scenario or "demo"}

def _log_ai(name, inp, tools, proposal, lang):
    with db() as s:
        a = AIAction(agent_name=name, input=inp[:2000], tool_calls_json=json.dumps(tools),
              proposal_json=json.dumps(proposal)[:4000], status="proposed", approved_by="",
              language=lang, created_at=datetime.now().isoformat())
        s.add(a); s.flush(); return a.id

@app.post("/api/ai/chat")
def ai_chat(b: ChatIn):
    # Phase-1 pipeline: rules-first intent -> server runs tools -> LLM phrases.
    text = ""
    for m in (b.messages or [])[::-1]:
        if isinstance(m, dict) and m.get("role") == "user" and (m.get("content") or "").strip():
            text = m["content"]; break
    out = ai_service.answer(text, _chat_ctx(b), _adapters(), log_fn=_log_ai)
    if not b.debug:
        out.pop("debug", None)
    return out

@app.get("/api/ai/chat/stream")
async def ai_chat_stream(q: str = "hello", language: str = "en", role: str = "coordinator",
                         site_id: str = "", page: str = "", entity: str = "",
                         scenario: str = "demo", debug: bool = False):
    ctx = {"role": role, "site_id": site_id, "language": language,
           "page": page, "entity": entity, "scenario": scenario}
    ad = _adapters()
    def gen():
        for ev in ai_service.answer_stream(q, ctx, ad, log_fn=_log_ai):
            if not debug and ev.get("type") == "done":
                ev = {k: v for k, v in ev.items() if k != "debug"}
            yield f"data: {json.dumps(ev)}\n\n"
        yield "data: [DONE]\n\n"
    async def agen():
        for chunk in gen(): yield chunk; await asyncio.sleep(0)
    return StreamingResponse(agen(), media_type="text/event-stream")

@app.post("/api/ai/parse-request")
def ai_parse(b: dict):
    out = ai_service.parse_request(b.get("text", ""), b.get("language", "en"))
    _log_ai("intake", b.get("text", ""), ["parse-request"], out, b.get("language", "en"))
    return out

@app.post("/api/ai/explain-forecast")
def ai_explain(b: dict):
    s = next((x for x in q_all("sites") if x["id"] == b.get("site_id", "bank-a")), None)
    fc = logic.forecast(s["daily_demand"], 7) if s else []
    at_risk = [u for u in units_map().get(b.get("site_id", "bank-a"), []) if u["component"] == "platelet"]
    prompt = f"Forecast for {s['name'] if s else '?'}: {fc}. Platelet units: {len(at_risk)}."
    text = ai_service.chat([{"role": "user", "content": "Why is this bank at risk? " + prompt}], lang=b.get("language", "en"))
    _log_ai("forecast-explainer", prompt, ["get_forecast"], {"reply": text[:500]}, b.get("language", "en"))
    return {"reply": text, "forecast": fc, "mock": ai_service.is_mock()}

@app.post("/api/ai/allocate-explain")
def ai_alloc_explain(b: dict):
    out = alloc_run(b)
    text = ai_service.chat([{"role": "user",
        "content": "Explain this allocation to a coordinator: " + json.dumps(out)[:1500]}], lang=b.get("language", "en"))
    return {**out, "explanation": text, "mock": ai_service.is_mock()}

@app.post("/api/ai/dispatch-brief")
def ai_dispatch(b: dict):
    t = next((x for x in q_all("transfers") if x["id"] == b.get("transfer_id", "")), None)
    lang = b.get("language", "en")
    brief = f"Pickup {t['from_site'] if t else '?'} → drop {t['to_site'] if t else '?'}. " if t else "No transfer. "
    cold = "Platelets: 20–24C, agitated, NEVER refrigerated. " if (t or {}).get("component") == "platelet" else "Red cells: 2–6C cold chain. "
    text = ai_service.chat([{"role": "user", "content": "Write a 3-line agent task brief. " + brief + cold}], lang=lang)
    _log_ai("dispatcher", brief, ["assign_agent"], {"brief": text[:500]}, lang)
    return {"brief": text, "mock": ai_service.is_mock()}

@app.post("/api/ai/negotiate")
def ai_negotiate(b: dict):
    text = ai_service.chat([{"role": "user",
        "content": f"Draft a polite message to the next ranked bank after decline/timeout of {b.get('request_id')}. Suggest partial units or swap instead of give."}],
        lang=b.get("language", "en"))
    _log_ai("negotiator", str(b.get("request_id")), ["rank_banks"], {"draft": text[:500]}, b.get("language", "en"))
    return {"draft": text, "mock": ai_service.is_mock()}

@app.get("/api/ai/briefing")
def ai_briefing(language: str = "en"):
    ov = overview()
    text = ai_service.chat([{"role": "user",
        "content": f"Daily briefing: waste OFF {ov['waste_off']} ON {ov['waste_on']}, open requests {ov['open_requests']}, stuck tasks {len(ov['stuck_tasks'])}. 4 bullets."}], lang=language)
    _log_ai("briefing", "daily", ["watchdog"], {"brief": text[:600]}, language)
    return {"brief": text, "kpis": ov, "mock": ai_service.is_mock()}

@app.get("/api/ai/watchdog")
def ai_watchdog(language: str = "en"):
    alerts = []
    now = datetime.now()
    for s in q_all("sites"):
        try: h = (now - datetime.fromisoformat(s["last_updated"])).total_seconds() / 3600
        except Exception: h = 0
        if h > logic.STALE_HOURS: alerts.append({"kind": "stale_data", "site": s["id"], "detail": f"no update for {h:.0f}h"})
    for t in q_all("tasks"):
        if t["status"] in ("requested", "assigned"): alerts.append({"kind": "stuck_task", "site": t["id"], "detail": f"{t['pickup_site']}→{t['drop_site']} {t['status']}"})
    for l in q_all("ledger"):
        if l["status"] == "open":
            try:
                if datetime.fromisoformat(l["due_by"]) < now: alerts.append({"kind": "overdue", "site": l["id"], "detail": f"{l['creditor']}←{l['debtor']} {l['units']}u"})
            except Exception: pass
    text = ai_service.chat([{"role": "user", "content": "Summarise these ops alerts in 3 lines: " + json.dumps(alerts)[:1200]}], lang=language)
    return {"alerts": alerts, "summary": text, "mock": ai_service.is_mock()}

@app.post("/api/ai/transcribe")
def ai_transcribe(b: dict):
    # Browser Web Speech API does live STT; server fallback = mock note
    return {"text": b.get("text", ""), "mock": True, "note": "live STT runs in browser (Web Speech API); server STT needs GROQ_STT_MODEL"}

@app.post("/api/ai/speak")
def ai_speak(b: dict):
    return {"ok": True, "mock": True, "note": "live TTS runs in browser (speechSynthesis); server TTS needs GROQ_TTS_MODEL"}

@app.post("/api/ai/voice-intent")
def ai_voice(b: dict):
    text = b.get("text", ""); lang = b.get("language", "en")
    parsed = ai_service.parse_request(text, lang)
    ranks = logic.rank_banks({"hospital_id": b.get("hospital_id", "hosp-1"), "component": parsed["component"],
        "abo_rh": parsed["abo_rh"], "urgency": parsed["urgency"], "needs_fresh": parsed["needs_fresh"]},
        q_all("sites"), units_map(), datetime.now())
    top = ranks[0] if ranks else None
    spoken = (f"{'Emergency. ' if parsed['urgency']=='emergency' else ''}Top bank: {top['bank'] if top else 'none eligible'}, "
              f"{top['available'] if top else 0} units, {top['km'] if top else '?'} km." if top else "No eligible bank found.")
    _log_ai("voice-availability", text, ["rank_banks", "parse-request"], {"parsed": parsed, "top": top}, lang)
    return {"parsed": parsed, "ranks": ranks[:3], "spoken": spoken, "mock": ai_service.is_mock()}

AGENT_META = [
    {"name": "chatbot", "autonomy": "suggest only", "desc": "answers availability, explains recs, tracks status"},
    {"name": "voice-availability", "autonomy": "suggest only", "desc": "hold-to-talk availability answers"},
    {"name": "voice-swap", "autonomy": "suggest only", "desc": "spoken swap proposals, voice/button confirm"},
    {"name": "allocator", "autonomy": "auto-draft", "desc": "allocate scarce stock, human approves"},
    {"name": "dispatcher", "autonomy": "auto-draft", "desc": "human agent vs courier vs fallback + brief"},
    {"name": "negotiator", "autonomy": "suggest only", "desc": "drafts next-bank message on decline/timeout"},
    {"name": "intake", "autonomy": "auto-draft", "desc": "free text/voice → structured request"},
    {"name": "forecast-explainer", "autonomy": "suggest only", "desc": "plain-language risk reasons"},
    {"name": "watchdog", "autonomy": "suggest only", "desc": "rules detect, LLM summarises"},
    {"name": "briefing", "autonomy": "suggest only", "desc": "daily needs-attention digest"},
    {"name": "agent-voice", "autonomy": "suggest only", "desc": "hands-free agent updates + nav brief"},
]
KILLED = set()

@app.get("/api/ai/agents")
def ai_agents():
    acts = q_all("ai_actions")
    out = []
    for m in AGENT_META:
        mine = [a for a in acts if a["agent_name"] == m["name"]]
        appr = len([a for a in mine if a["status"] == "approved"])
        out.append({**m, "proposals": len(mine), "approval_rate": round(appr / len(mine), 2) if mine else None,
                    "killed": m["name"] in KILLED,
                    "note": "Auto-approval NOT implemented — needs regulatory review." if m["autonomy"] == "auto-draft" else ""})
    return {"agents": out, "mock": ai_service.is_mock(), "model_docs": ai_service.MODEL_DOC_URL}

@app.post("/api/ai/agents/{name}/autonomy")
def ai_autonomy(name: str, body: dict):
    audit("coordinator", "ai.autonomy", f"{name} -> {body.get('autonomy')}"); return {"ok": True, "note": "suggest-only enforced; auto-execution disabled pending regulatory review"}

@app.post("/api/ai/agents/{name}/kill")
def ai_kill(name: str, body: dict = {}):
    if body.get("killed", True): KILLED.add(name)
    else: KILLED.discard(name)
    audit("coordinator", "ai.killswitch", f"{name} killed={name in KILLED}"); bump()
    return {"ok": True, "killed": name in KILLED}

@app.get("/api/ai/actions")
def ai_actions_list(): return q_all("ai_actions")[::-1][:100]

@app.post("/api/ai/actions/{aid}/approve")
def ai_action_approve(aid: int, body: dict = {}):
    with db() as s:
        a = s.query(AIAction).filter_by(id=aid).first()
        if a: a.status = "approved"; a.approved_by = body.get("approved_by", "coordinator")
    bump(); return {"ok": True}
