from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Annotated

import jwt
from fastapi import Depends, FastAPI, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pwdlib import PasswordHash
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import create_engine, func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from . import schemas
from .models import Booking, Center, Notification, Slot, User


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=Path(__file__).with_name(".env"))
    database_url: str
    jwt_secret: str = Field(min_length=32)


settings = Settings()
engine = create_engine(settings.database_url, pool_pre_ping=True)
passwords = PasswordHash.recommended()
app = FastAPI(title="AgriQueue")


def session():
    with Session(engine, expire_on_commit=False) as db:
        yield db


DB = Annotated[Session, Depends(session)]


def commit(db: Session):
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(409, "Duplicate or conflicting record") from error


@app.post("/auth/register", response_model=schemas.Profile, status_code=201)
def register(data: schemas.Register, db: DB):
    user = User(name=data.name.strip(), phone=data.phone, role="farmer",
                password_hash=passwords.hash(data.password.get_secret_value()))
    db.add(user)
    commit(db)
    return user


@app.post("/auth/login", response_model=schemas.Access)
def login(data: schemas.Login, db: DB):
    user = db.scalar(select(User).where(User.phone == data.phone))
    if not user or user.role != data.role or not passwords.verify(data.password.get_secret_value(), user.password_hash):
        raise HTTPException(401, "Invalid phone or password for this portal")
    token = jwt.encode(
        {"sub": str(user.id), "role": user.role, "exp": datetime.now(UTC) + timedelta(hours=8)},
        settings.jwt_secret, algorithm="HS256",
    )
    return {"access_token": token, "user": user}


def current_user(db: DB, credentials: Annotated[HTTPAuthorizationCredentials, Depends(HTTPBearer())]):
    try:
        payload = jwt.decode(credentials.credentials, settings.jwt_secret, algorithms=["HS256"],
                             options={"require": ["sub", "role", "exp"]})
        user = db.get(User, int(payload["sub"]))
    except (jwt.InvalidTokenError, ValueError):
        raise HTTPException(401, "Invalid or expired token") from None
    if not user or user.role != payload["role"]:
        raise HTTPException(401, "Invalid session")
    return user


Account = Annotated[User, Depends(current_user)]


def require(role: str):
    def check(user: Account):
        if user.role != role:
            raise HTTPException(403, "Insufficient permissions")
        return user
    return check


Admin = Annotated[User, Depends(require("admin"))]
Farmer = Annotated[User, Depends(require("farmer"))]


@app.get("/centers", response_model=list[schemas.CenterInfo])
def centers(db: DB, user: Account):
    return db.scalars(select(Center).order_by(Center.name)).all()


@app.get("/slots", response_model=list[schemas.SlotInfo])
def slots(db: DB, user: Account, center_id: int | None = None):
    taken = func.count(Booking.id).filter(Booking.procurement_status != "cancelled")
    query = (select(*Slot.__table__.columns, (Slot.capacity - taken).label("remaining"))
             .outerjoin(Booking).group_by(Slot.id).order_by(Slot.starts_at))
    if center_id is not None:
        query = query.where(Slot.center_id == center_id)
    return db.execute(query).mappings().all()


def locked_slot(db: Session, slot_id: int):
    slot = db.get(Slot, slot_id, with_for_update=True)
    if not slot:
        raise HTTPException(404, "Slot not found")
    return slot


def has_bookings(db: Session, slot_id: int):
    return db.scalar(select(Booking.id).where(Booking.slot_id == slot_id).limit(1))


def booked(db: Session, slot_id: int):
    return db.scalar(select(func.count()).where(Booking.slot_id == slot_id,
                                                Booking.procurement_status != "cancelled"))


def save_slot(db: Session, slot: Slot, count: int):
    with db.no_autoflush:
        center = db.get(Center, slot.center_id)
    if not center:
        raise HTTPException(404, "Center not found")
    if slot.capacity < count:
        raise HTTPException(409, "Capacity below existing bookings")
    db.add(slot)
    commit(db)
    slot.remaining = slot.capacity - count
    return slot


@app.post("/admin/slots", response_model=schemas.SlotInfo, status_code=201)
def create_slot(data: schemas.SlotInput, db: DB, admin: Admin):
    return save_slot(db, Slot(**data.model_dump()), 0)


@app.put("/admin/slots/{slot_id}", response_model=schemas.SlotInfo)
def edit_slot(slot_id: int, data: schemas.SlotInput, db: DB, admin: Admin):
    slot = locked_slot(db, slot_id)
    count = booked(db, slot_id)
    has_history = has_bookings(db, slot_id)
    for key, value in data.model_dump().items():
        if has_history and key != "capacity" and getattr(slot, key) != value:
            raise HTTPException(409, "Booked slots allow capacity changes only")
        setattr(slot, key, value)
    return save_slot(db, slot, count)


@app.delete("/admin/slots/{slot_id}", status_code=204)
def delete_slot(slot_id: int, db: DB, admin: Admin):
    slot = locked_slot(db, slot_id)
    if has_bookings(db, slot_id):
        raise HTTPException(409, "Slot has bookings")
    db.delete(slot)
    commit(db)


def notify(db: Session, booking: Booking, message: str):
    db.add(Notification(user_id=booking.farmer_id, booking_id=booking.id,
                        message=f"Slot {booking.slot_id}, token {booking.token}: {message}"))


@app.post("/bookings", response_model=schemas.Ticket, status_code=201)
def book(data: schemas.Reservation, db: DB, farmer: Farmer):
    slot = locked_slot(db, data.slot_id)
    count = booked(db, slot.id)
    if slot.ends_at <= datetime.now(UTC) or count >= slot.capacity:
        raise HTTPException(409, "Slot closed or full")
    if db.scalar(select(Booking.id).where(Booking.slot_id == slot.id, Booking.farmer_id == farmer.id,
                                         Booking.procurement_status != "cancelled")):
        raise HTTPException(409, "Already booked")
    last = db.scalar(select(func.max(Booking.token)).where(Booking.slot_id == slot.id))
    booking = Booking(slot_id=slot.id, farmer_id=farmer.id, token=(last or 0) + 1, crops=data.crops)
    db.add(booking)
    db.flush()
    notify(db, booking, "Booking confirmed")
    commit(db)
    return booking


@app.post("/bookings/{booking_id}/cancel", response_model=schemas.Ticket)
def cancel(booking_id: int, db: DB, farmer: Farmer):
    slot_id = db.scalar(select(Booking.slot_id).where(Booking.id == booking_id,
                                                       Booking.farmer_id == farmer.id))
    if not slot_id:
        raise HTTPException(404, "Booking not found")
    slot = locked_slot(db, slot_id)
    ticket = db.get(Booking, booking_id, with_for_update=True)
    if ticket.procurement_status != "waiting" or datetime.now(UTC) >= slot.ends_at:
        raise HTTPException(409, "Only waiting tokens in open or upcoming slots can be cancelled")
    ticket.procurement_status = "cancelled"
    notify(db, ticket, "Booking cancelled. You can book another slot.")
    commit(db)
    return ticket


def expire_waiting(db: Session, *conditions):
    # Visible clients poll bookings, so expiry needs no background worker.
    expired = db.scalars(update(Booking).where(
        Booking.slot_id == Slot.id, Slot.ends_at <= func.now(),
        Booking.procurement_status == "waiting", *conditions,
    ).values(procurement_status="expired").returning(Booking).execution_options(synchronize_session=False)).all()
    if expired:
        for ticket in expired:
            notify(db, ticket, "Slot ended before your turn. Please book another slot.")
        commit(db)


@app.get("/bookings", response_model=list[schemas.Ticket])
def bookings(db: DB, farmer: Farmer):
    expire_waiting(db, Booking.farmer_id == farmer.id)
    return db.scalars(select(Booking).where(Booking.farmer_id == farmer.id)
                      .order_by(Booking.id.desc())).all()


@app.get("/bookings/{booking_id}/queue")
def queue(booking_id: int, db: DB, farmer: Farmer):
    expire_waiting(db, Booking.id == booking_id, Booking.farmer_id == farmer.id)
    ticket = db.scalar(select(Booking).where(Booking.id == booking_id,
                       Booking.farmer_id == farmer.id).with_for_update(read=True))
    if not ticket:
        raise HTTPException(404, "Booking not found")
    waiting = Booking.procurement_status == "waiting"
    position, called = db.execute(select(
        func.count().filter(waiting, Booking.token <= ticket.token),
        func.max(Booking.token).filter(Booking.procurement_status.not_in(["waiting", "cancelled", "expired"])),
    ).where(Booking.slot_id == ticket.slot_id)).one()
    return {"booking": schemas.Ticket.model_validate(ticket, from_attributes=True),
            "position": position if ticket.procurement_status == "waiting" else None,
            "last_called": called}


@app.get("/admin/farmers", response_model=list[schemas.Profile])
def farmers(db: DB, admin: Admin):
    return db.scalars(select(User).where(User.role == "farmer").order_by(User.name)).all()


@app.get("/admin/bookings", response_model=list[schemas.Ticket])
def admin_bookings(db: DB, admin: Admin, slot_id: int | None = None):
    expire_waiting(db)
    query = select(Booking).order_by(Booking.slot_id, Booking.token)
    if slot_id is not None:
        query = query.where(Booking.slot_id == slot_id)
    return db.scalars(query).all()


@app.post("/admin/slots/{slot_id}/call-next", response_model=schemas.Ticket)
def call_next(slot_id: int, db: DB, admin: Admin):
    slot = locked_slot(db, slot_id)
    if not slot.starts_at <= datetime.now(UTC) < slot.ends_at:
        raise HTTPException(409, "Tokens can only be called during the booked slot")
    ticket = db.scalar(select(Booking).where(Booking.slot_id == slot_id,
                       Booking.procurement_status == "waiting").order_by(Booking.token).limit(1)
                       .with_for_update())
    if not ticket:
        raise HTTPException(409, "Queue empty")
    ticket.procurement_status = "called"
    notify(db, ticket, "Token called. Please proceed to counter.")
    commit(db)
    return ticket


@app.patch("/admin/bookings/{booking_id}", response_model=schemas.Ticket)
def update_status(booking_id: int, data: schemas.StatusUpdate, db: DB, admin: Admin):
    ticket = db.get(Booking, booking_id, with_for_update=True)
    if not ticket:
        raise HTTPException(404, "Booking not found")
    changes = data.model_dump(exclude_none=True)
    if not changes:
        raise HTTPException(422, "Provide at least one status")
    for field, value in changes.items():
        if getattr(ticket, field) == value:
            continue
        if field == "procurement_status" and ticket.procurement_status != "called":
            raise HTTPException(409, "Only called tokens can be processed")
        if value == "missed" and datetime.now(UTC) < db.get(Slot, ticket.slot_id).ends_at:
            raise HTTPException(409, "Mark missed only after slot ends")
        setattr(ticket, field, value)
        notify(db, ticket, f"{field.split('_')[0].capitalize()} {value}")
    if ticket.payment_status == "paid" and ticket.procurement_status != "accepted":
        raise HTTPException(409, "Payment requires accepted procurement")
    commit(db)
    return ticket


@app.get("/admin/stats")
def stats(db: DB, admin: Admin):
    return {
        "farmers": db.scalar(select(func.count()).where(User.role == "farmer")),
        "slots": db.scalar(select(func.count()).select_from(Slot)),
        "bookings": db.scalar(select(func.count()).select_from(Booking)),
        "waiting": db.scalar(select(func.count()).select_from(Booking).join(Slot).where(
            Booking.procurement_status == "waiting", Slot.ends_at > func.now())),
        "paid": db.scalar(select(func.count()).where(Booking.payment_status == "paid")),
    }


@app.get("/notifications", response_model=list[schemas.Notice])
def notifications(db: DB, user: Account):
    return db.scalars(select(Notification).where(Notification.user_id == user.id)
                      .order_by(Notification.id.desc())).all()


@app.patch("/notifications/{notification_id}/read", response_model=schemas.Notice)
def mark_read(notification_id: int, db: DB, user: Account):
    notice = db.get(Notification, notification_id)
    if not notice or notice.user_id != user.id:
        raise HTTPException(404, "Notification not found")
    notice.is_read = True
    commit(db)
    return notice
