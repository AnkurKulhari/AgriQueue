import { useState } from "react";
import { local, schedule, type Slot, type Data, type Change } from "./api";

export default function Admin({
  data,
  tab,
  change,
}: {
  data: Data;
  tab: string;
  change: Change;
}) {
  const [editing, edit] = useState<Slot | null>();
  const [selected, select] = useState(0);
  const { slots, centers, farmers, tickets, stats } = data;
  const title = (s: Slot) =>
    "#" +
    s.id +
    " · " +
    centers.find((c) => c.id === s.center_id)?.name +
    " · " +
    schedule(s);
  if (tab === "Farmers")
    return (
      <>
        {!farmers.length && "No registered farmers."}
        {farmers.map((f) => (
          <article key={f.id}>
            <h2>{f.name}</h2>
            {f.phone}
          </article>
        ))}
      </>
    );
  if (tab === "Slots") {
    const locked = editing && editing.remaining < editing.capacity;
    return (
      <>
        {editing === undefined ? (
          <button className="justify-self-start" onClick={() => edit(null)}>
            Create slot
          </button>
        ) : (
          <form
            key={editing?.id ?? "new"}
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              const fields = Object.fromEntries(new FormData(e.currentTarget));
              const times = locked
                ? {
                    center_id: editing.center_id,
                    starts_at: editing.starts_at,
                    ends_at: editing.ends_at,
                  }
                : {
                    center_id: Number(fields.center),
                    starts_at: fields.start + ":00+05:30",
                    ends_at: fields.end + ":00+05:30",
                  };
              change(
                "/admin/slots" + (editing ? "/" + editing.id : ""),
                editing ? "PUT" : "POST",
                { ...times, capacity: Number(fields.capacity) },
                () => edit(undefined),
              );
            }}
          >
            <h2>{editing ? "Edit slot #" + editing.id : "New slot"}</h2>
            {locked ? (
              <p>{title(editing)} · Only capacity can change after booking.</p>
            ) : (
              <>
                <label>
                  Centre
                  <select
                    name="center"
                    defaultValue={editing?.center_id}
                    required
                  >
                    {centers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label>
                    Start (IST)
                    <input
                      name="start"
                      type="datetime-local"
                      defaultValue={(editing && local(editing.starts_at)) || ""}
                      required
                    />
                  </label>
                  <label>
                    End (IST)
                    <input
                      name="end"
                      type="datetime-local"
                      defaultValue={(editing && local(editing.ends_at)) || ""}
                      required
                    />
                  </label>
                </div>
              </>
            )}
            <label>
              Capacity
              <input
                name="capacity"
                type="number"
                min={locked ? editing.capacity - editing.remaining : 1}
                max={2147483647}
                defaultValue={editing?.capacity}
                required
              />
            </label>
            <div className="flex gap-3">
              <button>Save slot</button>
              <button
                type="button"
                className="secondary"
                onClick={() => edit(undefined)}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
        {slots.map((s) => (
          <article key={s.id}>
            <div className="mr-auto">
              <h2>{title(s)}</h2>
              <p>
                {s.capacity - s.remaining} of {s.capacity} booked
              </p>
            </div>
            <button
              onClick={() => {
                edit(s);
                window.scrollTo(0, 0);
              }}
            >
              Edit
            </button>
            {s.remaining === s.capacity && (
              <button
                className="secondary"
                onClick={() => {
                  if (confirm("Delete slot " + title(s) + "?"))
                    change("/admin/slots/" + s.id, "DELETE", undefined, () =>
                      edit(undefined),
                    );
                }}
              >
                Delete
              </button>
            )}
          </article>
        ))}
      </>
    );
  }
  const slot =
    slots.find((s) => s.id === selected) ??
    slots.find((s) =>
      tickets.some(
        (t) => t.slot_id === s.id && t.procurement_status === "waiting",
      ),
    ) ??
    slots[0];
  const queue = tickets.filter((t) => t.slot_id === slot?.id);
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {Object.entries<number>(stats).map(([name, count]) => (
          <div key={name} className="rounded-xl bg-[#e7eedf] p-4 capitalize">
            {name}
            <strong className="block text-3xl">{count}</strong>
          </div>
        ))}
      </div>
      {slot ? (
        <>
          <label>
            Queue by slot
            <select value={slot.id} onChange={(e) => select(+e.target.value)}>
              {slots.map((s) => (
                <option key={s.id} value={s.id}>
                  {title(s)}
                </option>
              ))}
            </select>
          </label>
          <button
            className="justify-self-start"
            disabled={!queue.some((t) => t.procurement_status === "waiting")}
            onClick={() => {
              select(slot.id);
              change("/admin/slots/" + slot.id + "/call-next", "POST");
            }}
          >
            Call next token
          </button>
          {!queue.length && "No bookings for this slot."}
          {queue.map((t) => {
            const path = "/admin/bookings/" + t.id;
            return (
              <article key={t.id}>
                <div className="mr-auto">
                  <h2>
                    #{t.token} ·{" "}
                    {farmers.find((f) => f.id === t.farmer_id)?.name ??
                      "Farmer " + t.farmer_id}
                  </h2>
                  <p>
                    Procurement · {t.procurement_status} / Payment ·{" "}
                    {t.payment_status}
                  </p>
                </div>
                {t.procurement_status === "called" && (
                  <>
                    <button
                      onClick={() =>
                        change(path, "PATCH", {
                          procurement_status: "accepted",
                        })
                      }
                    >
                      Accept
                    </button>
                    <button
                      className="secondary"
                      onClick={() =>
                        change(path, "PATCH", {
                          procurement_status: "rejected",
                        })
                      }
                    >
                      Reject
                    </button>
                  </>
                )}
                {t.procurement_status === "accepted" && (
                  <button
                    onClick={() =>
                      change(path, "PATCH", {
                        payment_status:
                          t.payment_status === "paid" ? "pending" : "paid",
                      })
                    }
                  >
                    {t.payment_status === "paid" ? "Mark pending" : "Mark paid"}
                  </button>
                )}
              </article>
            );
          })}
        </>
      ) : (
        "Create a slot to start a queue."
      )}
    </>
  );
}
