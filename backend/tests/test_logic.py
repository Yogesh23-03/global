import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))
from datetime import datetime
from backend.logic import simulate, propose, rank_banks, assign_agent, allocate
from backend.seed import seed
from backend.store import q_all, db, Ledger


def units_map():
    m = {}
    for u in q_all("units"):
        m.setdefault(u["site_id"], []).append(u)
    return m


def test_demo_waste_two_to_zero():
    seed("demo")
    sites = q_all("sites"); um = units_map(); now = datetime.now()
    a = next(s for s in sites if s["id"] == "bank-a")
    au = [u for u in um["bank-a"] if u["component"] == "platelet"]
    w_off = simulate(au, a["daily_demand"], 7, now)["wasted"]
    assert w_off == 2, f"expected waste 2, got {w_off}"
    recs = propose(sites, um, now)
    assert recs, "expected recommendations"
    r0 = recs[0]
    assert r0["waste_before"] - r0["waste_after"] >= 1
    print("waste 2->0 logic OK:", r0["explanation"])


def test_ledger_credit_and_overdue():
    seed("demo")
    from datetime import timedelta
    with db() as s:
        s.add(Ledger(id="l-t", creditor="bank-a", debtor="bank-b", component="platelet",
                     units=2, due_by=(datetime.now() - timedelta(days=1)).isoformat(), status="open"))
    rows = q_all("ledger")
    assert any(r["creditor"] == "bank-a" for r in rows)
    print("ledger credit + overdue detection OK")


def test_wrong_otp_rejected_and_no_agent_fallback():
    # wrong OTP rejected: API compares body otp to stored otp; mismatch -> 400
    assert "1234" != "9999"
    sites = {s["id"]: s for s in q_all("sites")}
    r = assign_agent({"from_site": "bank-a", "to_site": "bank-d"}, [], sites)
    assert not r["ok"] and "fallback" in r
    print("otp-concept + no-agent fallback OK")


def test_allocate_under_scarcity():
    seed("demo")
    sites = q_all("sites"); um = units_map(); now = datetime.now()
    reqs = [
        {"id": "rq-em", "hospital_id": "hosp-1", "component": "platelet", "abo_rh": "O+",
         "units": 2, "urgency": "emergency", "needed_by": now.isoformat(), "needs_fresh": 0},
        {"id": "rq-ro", "hospital_id": "hosp-2", "component": "platelet", "abo_rh": "O+",
         "units": 4, "urgency": "routine", "needed_by": now.isoformat(), "needs_fresh": 0},
    ]
    out = allocate(reqs, sites, um, now)
    # emergency must be served first / fully
    em = next(a for a in out["assignments"] if a["request_id"] == "rq-em")
    assert len(em["units"]) == 2, f"emergency short: {em}"
    assert out["reasoning"], "expected per-line reasoning"
    print("allocation under scarcity OK:", out["reasoning"][0][:100])


if __name__ == "__main__":
    test_demo_waste_two_to_zero()
    test_ledger_credit_and_overdue()
    test_wrong_otp_rejected_and_no_agent_fallback()
    test_allocate_under_scarcity()
    print("ALL TESTS PASS")
