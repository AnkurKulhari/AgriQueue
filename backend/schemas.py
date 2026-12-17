from datetime import datetime
from typing import Annotated, Literal

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, SecretStr, StringConstraints, field_validator, model_validator


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Credentials(Input):
    phone: str = Field(pattern=r"^[6-9][0-9]{9}$")
    password: SecretStr = Field(min_length=8, max_length=128)


class Login(Credentials):
    role: Literal["admin", "farmer"]


class Register(Credentials):
    name: str = Field(min_length=1, max_length=100, pattern=r"\S")


class Profile(BaseModel):
    id: int
    name: str
    phone: str
    role: Literal["admin", "farmer"]


class Access(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: Profile


class CenterInfo(BaseModel):
    id: int
    name: str
    district: str
    state: str


class SlotInput(Input):
    center_id: int = Field(gt=0)
    starts_at: AwareDatetime
    ends_at: AwareDatetime
    capacity: int = Field(gt=0, le=2147483647)

    @model_validator(mode="after")
    def validate_interval(self):
        if self.ends_at <= self.starts_at:
            raise ValueError("End must follow start")
        return self


class SlotInfo(SlotInput):
    id: int
    remaining: int


Crop = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]


class Reservation(Input):
    slot_id: int = Field(gt=0)
    crops: list[Crop] = Field(min_length=1, max_length=20)

    @field_validator("crops")
    @classmethod
    def distinct_crops(cls, crops):
        if len({crop.casefold() for crop in crops}) != len(crops):
            raise ValueError("Enter each crop only once")
        return crops


class Ticket(BaseModel):
    id: int
    slot_id: int
    farmer_id: int
    crops: list[str]
    token: int
    procurement_status: str
    payment_status: str


class StatusUpdate(Input):
    procurement_status: Literal["accepted", "rejected", "missed"] | None = None
    payment_status: Literal["pending", "paid"] | None = None


class Notice(BaseModel):
    id: int
    booking_id: int
    message: str
    is_read: bool
    created_at: datetime
