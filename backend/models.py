from datetime import datetime

from sqlalchemy import ARRAY, Index, CheckConstraint, DateTime, ForeignKey, String, UniqueConstraint, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    phone: Mapped[str] = mapped_column(String(10), unique=True)
    password_hash: Mapped[str]
    role: Mapped[str] = mapped_column(server_default="farmer")
    __table_args__ = (CheckConstraint("role IN ('farmer','admin')"),)


class Center(Base):
    __tablename__ = "procurement_centers"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(unique=True)
    district: Mapped[str]
    state: Mapped[str]


class Slot(Base):
    __tablename__ = "slots"
    id: Mapped[int] = mapped_column(primary_key=True)
    center_id: Mapped[int] = mapped_column(ForeignKey("procurement_centers.id"))
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    capacity: Mapped[int]
    __table_args__ = (
        UniqueConstraint("center_id", "starts_at"),
        CheckConstraint("capacity > 0 AND ends_at > starts_at"),
    )


class Booking(Base):
    __tablename__ = "bookings"
    id: Mapped[int] = mapped_column(primary_key=True)
    slot_id: Mapped[int] = mapped_column(ForeignKey("slots.id"))
    farmer_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    crops: Mapped[list[str]] = mapped_column(ARRAY(String(60)), server_default="{}")
    token: Mapped[int]
    procurement_status: Mapped[str] = mapped_column(server_default="waiting")
    payment_status: Mapped[str] = mapped_column(server_default="pending")
    __table_args__ = (
        Index("active_farmer_slot", "slot_id", "farmer_id", unique=True,
              postgresql_where=procurement_status != "cancelled"),
        UniqueConstraint("slot_id", "token"),
        CheckConstraint("token > 0"),
        CheckConstraint("procurement_status IN ('waiting','called','accepted','rejected','cancelled','missed','expired')"),
        CheckConstraint("payment_status IN ('pending','paid')"),
    )


class Notification(Base):
    __tablename__ = "notifications"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    booking_id: Mapped[int] = mapped_column(ForeignKey("bookings.id"))
    message: Mapped[str]
    is_read: Mapped[bool] = mapped_column(server_default="false")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
