"""SQLAlchemy store: models + session helpers. SQLite file DB."""
import os
from contextlib import contextmanager
from datetime import datetime
from sqlalchemy import create_engine, Column, String, Float, Integer, Text
from sqlalchemy.orm import declarative_base, sessionmaker

DB = os.path.join(os.path.dirname(__file__), "app.db")
engine = create_engine(f"sqlite:///{DB}", connect_args={"check_same_thread": False}, future=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)
Base = declarative_base()


class Site(Base):
    __tablename__ = "sites"
    id = Column(String, primary_key=True)
    name = Column(String)
    type = Column(String)  # bank|hospital|storage
    lat = Column(Float)
    lng = Column(Float)
    daily_demand = Column(Float)
    safety_stock = Column(Integer)
    last_updated = Column(String)


class Unit(Base):
    __tablename__ = "units"
    id = Column(String, primary_key=True)
    site_id = Column(String)
    component = Column(String)
    abo_rh = Column(String)
    expires_at = Column(String)
    status = Column(String)
    needs_fresh = Column(Integer, default=0)


class User(Base):
    __tablename__ = "users"
    id = Column(String, primary_key=True)
    site_id = Column(String)
    role = Column(String)
    language = Column(String, default="en")


class Request(Base):
    __tablename__ = "requests"
    id = Column(String, primary_key=True)
    hospital_id = Column(String)
    bank_id = Column(String)
    component = Column(String)
    abo_rh = Column(String)
    units = Column(Integer)
    urgency = Column(String)
    needed_by = Column(String)
    delivery_mode = Column(String)
    status = Column(String)
    needs_fresh = Column(Integer, default=0)
    source = Column(String, default="form")  # text|voice|chat|form


class Transfer(Base):
    __tablename__ = "transfers"
    id = Column(String, primary_key=True)
    from_site = Column(String)
    to_site = Column(String)
    units = Column(Integer)
    type = Column(String)
    requested_by = Column(String)
    approved_by = Column(String)
    status = Column(String)
    agent_id = Column(String)
    fee = Column(Integer)
    component = Column(String, default="platelet")
    proposed_by = Column(String, default="human")  # human|ai


class Agent(Base):
    __tablename__ = "agents"
    id = Column(String, primary_key=True)
    name = Column(String)
    phone = Column(String)
    kind = Column(String, default="human")  # human|partner_courier
    status = Column(String)
    last_lat = Column(Float)
    last_lng = Column(Float)
    vehicle = Column(String)


class Task(Base):
    __tablename__ = "tasks"
    id = Column(String, primary_key=True)
    transfer_id = Column(String)
    agent_id = Column(String)
    requested_by = Column(String)
    pickup_site = Column(String)
    drop_site = Column(String)
    status = Column(String)
    assigned_at = Column(String)
    picked_at = Column(String)
    delivered_at = Column(String)
    otp = Column(String)
    time_limit = Column(Float)
    qr_confirmed = Column(Integer, default=0)
    progress = Column(Float, default=0)


class Ledger(Base):
    __tablename__ = "ledger"
    id = Column(String, primary_key=True)
    creditor = Column(String)
    debtor = Column(String)
    component = Column(String)
    units = Column(Integer)
    due_by = Column(String)
    status = Column(String)


class AIAction(Base):
    __tablename__ = "ai_actions"
    id = Column(Integer, primary_key=True, autoincrement=True)
    agent_name = Column(String)
    input = Column(Text)
    tool_calls_json = Column(Text)
    proposal_json = Column(Text)
    status = Column(String, default="proposed")  # proposed|approved|rejected|executed
    approved_by = Column(String, default="")
    language = Column(String, default="en")
    created_at = Column(String)


class AuditLog(Base):
    __tablename__ = "audit_log"
    id = Column(Integer, primary_key=True, autoincrement=True)
    ts = Column(String)
    actor = Column(String)
    action = Column(String)
    entity = Column(String, default="")
    detail = Column(String, default="")


TABLES = {
    "sites": Site, "units": Unit, "users": User, "requests": Request,
    "transfers": Transfer, "agents": Agent, "tasks": Task,
    "ledger": Ledger, "ai_actions": AIAction, "audit_log": AuditLog, "meta": None,
}


def init():
    from sqlalchemy import Column as C, String as S, Table
    Base.metadata.create_all(engine)
    # tiny key/value table for scenario flag
    with engine.begin() as c:
        c.exec_driver_sql("CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT)")


def to_dict(obj):
    return {c.name: getattr(obj, c.name) for c in obj.__table__.columns}


@contextmanager
def db():
    s = SessionLocal()
    try:
        yield s
        s.commit()
    except Exception:
        s.rollback()
        raise
    finally:
        s.close()


def q_all(table):
    if table == "meta":
        with engine.connect() as c:
            return [dict(r._mapping) for r in c.exec_driver_sql("SELECT * FROM meta")]
    M = TABLES[table]
    s = SessionLocal()
    try:
        return [to_dict(r) for r in s.query(M).all()]
    finally:
        s.close()


def audit(actor, action, detail="", entity=""):
    with db() as s:
        s.add(AuditLog(ts=datetime.now().isoformat(), actor=actor, action=action, entity=entity, detail=detail))
