"""Seed demo + random scenarios. Real Bengaluru coordinates."""
import random
from datetime import datetime, timedelta
from .store import init, db, engine, Base, Site, Unit, User, Agent  # engine kept for drop_all compat

BANKS = [
    ("bank-a", "Bank A · MG Road", 12.9716, 77.5946, 1.0, 2),
    ("bank-b", "Bank B · Koramangala", 12.9352, 77.6245, 2.0, 3),
    ("bank-c", "Bank C · Whitefield", 12.9698, 77.7499, 1.5, 2),
    ("bank-d", "Bank D · Yelahanka", 13.1007, 77.5963, 1.2, 2),
    ("bank-e", "Bank E · Jayanagar", 12.9250, 77.5938, 1.8, 3),
    ("bank-f", "Bank F · Peenya", 13.0285, 77.5185, 1.0, 2),
]
HOSPS = [
    ("hosp-1", "City Hospital · Koramangala", 12.9410, 77.6200, 2.5, 2),
    ("hosp-2", "St Mary Hospital · MG Road", 12.9750, 77.6000, 2.0, 2),
]
AGENTS = [
    ("agent-1", "Ravi Kumar", "+91-98000-00001", "human", 12.9500, 77.6100, "Bike"),
    ("agent-2", "Sana Sheikh", "+91-98000-00002", "human", 12.9300, 77.6300, "Bike"),
    ("agent-3", "Arun Das", "+91-98000-00003", "human", 12.9750, 77.5900, "Van"),
    ("courier-1", "Partner Courier · Dunzo-style", "+91-98000-00999", "partner_c", 12.9600, 77.6100, "Courier van"),
]


def seed(scenario="demo"):
    # Drop first: an older app.db (pre-SQLAlchemy schema) would otherwise lack
    # new columns (agents.kind, transfers.proposed_by, requests.source, …).
    try:
        Base.metadata.drop_all(engine)
    except Exception:
        pass
    init()
    with db() as s:
        for M in ("notifications", "temperature_logs", "manifests", "ai_actions", "audit_log", "ledger", "tasks", "transfers", "requests", "units", "users", "agents", "sites"):
            try:
                s.execute(__import__("sqlalchemy").text(f"DELETE FROM {M}"))
            except Exception:
                pass
        now = datetime.now()
        rng = random.Random(42 if scenario == "random" else 7)
        for sid, name, lat, lng, dem, safe in BANKS + HOSPS:
            typ = "hospital" if sid.startswith("hosp") else "bank"
            hrs = 15 if (scenario == "demo" and sid == "bank-f") else rng.choice([1, 2, 3, 4])
            s.add(Site(id=sid, name=name, type=typ, lat=lat, lng=lng,
                       daily_demand=dem, safety_stock=safe,
                       last_updated=(now - timedelta(hours=hrs)).isoformat()))
        for aid, name, phone, kind, lat, lng, veh in AGENTS:
            s.add(Agent(id=aid, name=name, phone=phone, kind=kind, status="on_shift",
                        last_lat=lat, last_lng=lng, vehicle=veh))
        # demo users (role switcher, no auth)
        s.add(User(id="u-bank", site_id="bank-a", role="bank", language="en"))
        s.add(User(id="u-hosp", site_id="hosp-1", role="hospital", language="en"))
        s.add(User(id="u-agent", site_id="bank-a", role="agent", language="en"))
        s.add(User(id="u-coord", site_id="bank-a", role="coordinator", language="en"))
        uid = [0]

        def add(site, comp, abo, days_left, needs_fresh=0, status="available"):
            uid[0] += 1
            s.add(Unit(id=f"u-{uid[0]}", site_id=site, origin_site_id=site, component=comp, abo_rh=abo,
                       expires_at=(now + timedelta(days=days_left)).isoformat(),
                       status=status, needs_fresh=needs_fresh,
                       tti_cleared=1, tti_report_ref=f"TTI-SIM-{uid[0]:04d}"))

        if scenario == "demo":
            for _ in range(4):
                add("bank-a", "platelet", "O+", 2.0)
            add("bank-a", "redcell", "O+", 20)
            add("bank-a", "redcell", "A+", 25)
            for _ in range(8):
                add("bank-b", "platelet", "O+", 5.0)
            for _ in range(4):
                add("bank-b", "redcell", "O+", 30)
            for sid, *_ in [BANKS[2], BANKS[3], BANKS[4], BANKS[5]]:
                for _ in range(5):
                    add(sid[0], "platelet", rng.choice(["O+", "A+", "B+"]), round(rng.uniform(1, 5), 1))
                for _ in range(3):
                    add(sid[0], "redcell", rng.choice(["O+", "A+", "B+"]), round(rng.uniform(10, 35), 1))
            add("hosp-2", "platelet", "O+", 3.5)
            add("hosp-2", "platelet", "O+", 3.0)
            add("hosp-1", "redcell", "O+", 20)
        else:
            for sid, *_ in BANKS:
                for _ in range(rng.randint(3, 9)):
                    comp = "platelet" if rng.random() < 0.6 else "redcell"
                    dl = round(rng.uniform(0.5, 5), 1) if comp == "platelet" else round(rng.uniform(5, 35), 1)
                    add(sid[0], comp, rng.choice(["O+", "A+", "B+", "O-"]),
                        dl, needs_fresh=1 if rng.random() < 0.1 else 0)
            add("hosp-2", "platelet", "O+", 3.5)
            add("hosp-2", "platelet", "A+", 3.0)
        s.execute(__import__("sqlalchemy").text("DELETE FROM meta WHERE k='scenario'"))
        s.execute(__import__("sqlalchemy").text("INSERT INTO meta(k,v) VALUES('scenario', :v)"), {"v": scenario})
    return scenario


if __name__ == "__main__":
    print(seed("demo"))
