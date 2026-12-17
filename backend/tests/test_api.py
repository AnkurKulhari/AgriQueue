import os
import secrets
import subprocess
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Barrier
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient


@pytest.fixture(scope="module")
def client():
    sql = Path(__file__).parents[1] / "sql"
    with TemporaryDirectory(dir="/tmp") as directory:
        data = directory + "/data"
        subprocess.run(["initdb", "-D", data, "-A", "trust", "--locale=C", "-E", "UTF8"], check=True)
        control = ["pg_ctl", "-D", data]
        subprocess.run(control + ["-l", directory + "/log", "-o",
                       f"-k {directory} -c listen_addresses=''", "start"], check=True)
        try:
            with patch.dict(os.environ, DATABASE_URL=f"postgresql+psycopg:///postgres?host={directory}",
                            JWT_SECRET=secrets.token_hex(32)):
                from backend.main import app, engine

                with engine.begin() as connection:
                    for script in ("schema.sql", "seed.sql"):
                        connection.exec_driver_sql((sql / script).read_text())
                with TestClient(app) as api:
                    yield api
                engine.dispose()
        finally:
            subprocess.run(control + ["-m", "fast", "stop"], check=True)


def login(client, number):
    response = client.post("/auth/login", json={"role": "farmer" if number else "admin", "phone": f"900000000{number}", "password": "MandiDemo#26"})
    assert response.status_code == 200
    assert "password_hash" not in response.text
    return {"Authorization": "Bearer " + response.json()["access_token"]}


@pytest.fixture(scope="module")
def accounts(client):
    return [login(client, number) for number in range(3)]


def test_auth(client):
    data = {"phone": "9876543210", "password": "NewFarmer123"}
    register = dict(data, name="Asha")
    assert client.post("/auth/register", json=dict(register, role="admin")).status_code == 422
    response = client.post("/auth/register", json=register)
    assert response.status_code == 201
    assert response.json()["role"] == "farmer"
    assert "password" not in response.text
    assert client.post("/auth/register", json=register).status_code == 409
    assert client.post("/auth/login", json=dict(data, role="admin")).status_code == 401
    data["role"] = "farmer"
    assert client.post("/auth/login", json=data).status_code == 200
    assert client.post("/auth/login", json=dict(data, password="incorrect")).status_code == 401


def test_guards(client, accounts):
    admin, farmer, _ = accounts
    assert client.get("/admin/stats").status_code == 401
    assert client.get("/admin/stats", headers={"Authorization": "Bearer fake"}).status_code == 401
    assert client.get("/admin/farmers", headers=farmer).status_code == 403
    assert client.post("/admin/slots/1/call-next", headers=farmer).status_code == 403
    assert client.post("/bookings", headers=admin, json={"crops": ["Wheat", "Rice"], "slot_id": 1}).status_code == 403
    assert client.get("/admin/stats", headers=admin).status_code == 200


def test_last_place(client, accounts):
    admin, *farmers = accounts
    slot = client.get("/slots", headers=admin).json()[-1]
    slot_id = slot.pop("id")
    slot.pop("remaining")
    path = f"/admin/slots/{slot_id}"
    assert client.put(path, headers=admin, json=dict(slot, capacity=1)).status_code == 200
    barrier = Barrier(2)

    def reserve(headers):
        barrier.wait(timeout=5)
        return client.post("/bookings", headers=headers, json={"crops": ["Wheat", "Rice"], "slot_id": slot_id}).status_code

    with ThreadPoolExecutor(2) as pool:
        assert sorted(pool.map(reserve, farmers)) == [201, 409]
    tickets = client.get("/admin/bookings", headers=admin, params={"slot_id": slot_id}).json()
    assert len(tickets) == 1
    notices = [n for farmer in farmers for n in client.get("/notifications", headers=farmer).json()
               if n["booking_id"] == tickets[0]["id"]]
    assert len(notices) == 1 and "confirmed" in notices[0]["message"]
    assert client.delete(path, headers=admin).status_code == 409


def test_queue_and_notifications(client, accounts):
    admin, first, second = accounts
    slot = create_slot(client, admin, -1)
    tickets = [client.post("/bookings", headers=h, json={"crops": ["Wheat", "Rice"], "slot_id": slot}).json()
               for h in (first, second)]
    assert [t["token"] for t in tickets] == [1, 2]
    queue = f"/bookings/{tickets[1]['id']}/queue"
    assert client.get(queue, headers=first).status_code == 404
    assert client.get(queue, headers=second).json()["position"] == 2
    call = f"/admin/slots/{slot}/call-next"
    assert client.post(call, headers=admin).json()["token"] == 1
    assert client.get(queue, headers=second).json()["position"] == 1
    assert client.post(call, headers=admin).json()["token"] == 2
    assert client.post(call, headers=admin).status_code == 409
    booking = tickets[0]["id"]
    path = f"/admin/bookings/{booking}"
    assert client.patch(path, headers=admin, json={"payment_status": "paid"}).status_code == 409
    update = {"procurement_status": "accepted", "payment_status": "paid"}
    assert client.patch(path, headers=admin, json=update).json()["payment_status"] == "paid"
    notices = [n for n in client.get("/notifications", headers=first).json() if n["booking_id"] == booking]
    assert len(notices) == 4
    read = f"/notifications/{notices[0]['id']}/read"
    assert client.patch(read, headers=second).status_code == 404
    assert client.patch(read, headers=first).json()["is_read"]

def create_slot(client, admin, offset):
    start = datetime.now(UTC) + timedelta(hours=offset)
    response = client.post("/admin/slots", headers=admin, json={
        "center_id": 1, "capacity": 2, "starts_at": start.isoformat(),
        "ends_at": (start + timedelta(hours=2)).isoformat(),
    })
    assert response.status_code == 201
    return response.json()["id"]


def test_cancel_and_timing(client, accounts):
    admin, first, second = accounts
    slot = create_slot(client, admin, 3)
    for crops in ([], [" "], ["Rice", " rice"]):
        assert client.post("/bookings", headers=first, json={"slot_id": slot, "crops": crops}).status_code == 422
    data = {"slot_id": slot, "crops": [" Wheat ", "Rice"]}
    one, two = [client.post("/bookings", headers=h, json=data).json() for h in (first, second)]
    assert one["crops"] == ["Wheat", "Rice"]
    assert client.post(f"/admin/slots/{slot}/call-next", headers=admin).status_code == 409
    cancel = f"/bookings/{one['id']}/cancel"
    assert client.post(cancel, headers=second).status_code == 404
    assert client.post(cancel, headers=first).json()["procurement_status"] == "cancelled"
    assert client.post(cancel, headers=first).status_code == 409
    queue = client.get(f"/bookings/{two['id']}/queue", headers=second).json()
    assert queue["position"] == 1 and queue["last_called"] is None
    assert client.post("/bookings", headers=first, json=data).json()["token"] == 3


def test_slot_end(client, accounts):
    from backend.main import engine
    admin, first, second = accounts
    slot = create_slot(client, admin, -1)
    data = {"slot_id": slot, "crops": ["Rice"]}
    one, two = [client.post("/bookings", headers=h, json=data).json() for h in (first, second)]
    call = f"/admin/slots/{slot}/call-next"
    assert client.post(call, headers=admin).status_code == 200
    assert client.post(f"/bookings/{one['id']}/cancel", headers=first).status_code == 409
    path = f"/admin/bookings/{one['id']}"
    missed = {"procurement_status": "missed"}
    assert client.patch(path, headers=admin, json=missed).status_code == 409
    with engine.begin() as connection:
        connection.exec_driver_sql("UPDATE slots SET ends_at = now() WHERE id = %s", (slot,))
    assert client.post(call, headers=admin).status_code == 409
    assert client.patch(path, headers=admin, json=missed).status_code == 200
    queue = client.get(f"/bookings/{two['id']}/queue", headers=second).json()
    assert queue["booking"]["procurement_status"] == "expired"
    assert queue["position"] is None and queue["last_called"] == 1
