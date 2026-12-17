import { useLanguage } from "./language";
import { Records, Status, PaymentButton } from "./ui";
import { useState } from "react";
import { local, type Slot, type Data, type Change } from "./api";

function phase(slot: Pick<Slot, "starts_at" | "ends_at">, now: number) {
  if (Date.parse(slot.ends_at) <= now) return "Expired";
  return Date.parse(slot.starts_at) > now ? "Upcoming" : "Current";
}

export default function Admin({
  data,
  tab,
  change,
}: {
  data: Data;
  tab: string;
  change: Change;
}) {
  const { tr, hi, capacity, schedule } = useLanguage();
  const [editing, edit] = useState<Slot | null>();
  const [selected, select] = useState(0);
  const { slots, centers, farmers, tickets } = data;
  const title = (s: Slot) =>
    "#" +
    s.id +
    " · " +
    tr(centers.find((c) => c.id === s.center_id)?.name) +
    " · " +
    schedule(s);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [market, setMarket] = useState(0);
  const [period, setPeriod] = useState(() =>
    slots.some((s) => phase(s, data.now) === "Current")
      ? "Current"
      : "Upcoming",
  );
  const markets = (
    <div className="filters">
      {[{ id: 0, name: "All Centres" }, ...centers].map((c) => (
        <button
          key={c.id}
          aria-pressed={market === c.id}
          onClick={() => {
            setMarket(c.id);
            select(0);
          }}
        >
          {tr(c.name)}
        </button>
      ))}
    </div>
  );
  const options = slots.filter((s) => !market || s.center_id === market);
  const matches = (value: string) =>
    value.toLowerCase().includes(search.trim().toLowerCase());
  if (tab === "Payment Tracking") {
    const sales = tickets.filter((t) => t.procurement_status === "accepted");
    return (
      <>
        <div className="row">
          <div className="filters">
            {["All", "Paid", "Pending"].map((f) => (
              <button
                key={f}
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
              >
                {tr(f)} ·{" "}
                {
                  sales.filter(
                    (t) => f === "All" || t.payment_status === f.toLowerCase(),
                  ).length
                }
              </button>
            ))}
          </div>
          <input
            type="search"
            aria-label={tr("Search payments")}
            value={search}
            placeholder={tr("Search farmer or booking ID")}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Records
          title={tr("Payment Ledger")}
          rows={sales.filter(
            (t) =>
              (filter === "All" || t.payment_status === filter.toLowerCase()) &&
              matches(t.farmer + " #B" + t.id),
          )}
          admin
          change={change}
        />
      </>
    );
  }
  if (tab === "Farmer Profiles") {
    const list = farmers.filter((f) =>
      matches(f.name + " F" + f.id + " " + f.phone),
    );
    return (
      <>
        <input
          type="search"
          aria-label={tr("Search farmers")}
          value={search}
          placeholder={tr("Search name, ID or mobile number")}
          onChange={(e) => setSearch(e.target.value)}
        />
        {!list.length && tr("No farmers found.")}
        <div className="cards">
          {list.map((f) => {
            const records = tickets.filter(
              (t) =>
                t.farmer_id === f.id && t.procurement_status !== "cancelled",
            );
            const crops = new Set(records.flatMap((t) => t.crops));
            return (
              <section className="panel pad" key={f.id}>
                <div className="flex gap-3 items-center mb-3">
                  <span className="avatar">{f.name[0]}</span>
                  <div>
                    <h2>{f.name}</h2>
                    <small>
                      F
                      {f.id}
                    </small>
                  </div>
                </div>
                <div className="row">
                  <p>
                    {records.length} {tr("bookings")}
                  </p>
                  <b>{f.phone}</b>
                </div>
                <div className="flex flex-wrap gap-1 mt-3">
                  {[...crops].map((c) => (
                    <span className="badge" key={c}>
                      {c}
                    </span>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </>
    );
  }
  if (tab === "Slot Management") {
    const groups: Record<string, Slot[]> = {
      Current: [],
      Upcoming: [],
      Expired: [],
    };
    for (const s of options) groups[phase(s, data.now)].push(s);
    groups.Expired.sort(
      (a, b) => Date.parse(b.ends_at) - Date.parse(a.ends_at),
    );
    const visible = groups[period];
    const locked = editing && tickets.some((t) => t.slot_id === editing.id);
    return (
      <>
        <div className="row">
          {markets}
          {editing === undefined && (
            <button onClick={() => edit(null)}>{tr("+ Create slot")}</button>
          )}
        </div>
        {editing !== undefined && (
          <form
            key={editing?.id ?? "new"}
            className="panel pad grid gap-4"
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
                () => {
                  edit(undefined);
                  setPeriod(phase(times, data.now));
                  if (market) setMarket(times.center_id);
                },
              );
            }}
          >
            <h2>
              {editing ? tr("Edit slot") + " #" + editing.id : tr("New slot")}
            </h2>
            {locked ? (
              <p>
                {title(editing)} ·{" "}
                {tr("Only capacity can change after booking.")}
              </p>
            ) : (
              <>
                <label>
                  {tr("Centre")}
                  <select
                    name="center"
                    defaultValue={editing?.center_id ?? (market || undefined)}
                    required
                  >
                    {centers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {tr(c.name)}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label>
                    {tr("Start (IST)")}
                    <input
                      name="start"
                      type="datetime-local"
                      defaultValue={(editing && local(editing.starts_at)) || ""}
                      required
                    />
                  </label>
                  <label>
                    {tr("End (IST)")}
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
              {tr("Capacity")}
              <input
                name="capacity"
                type="number"
                min={
                  locked ? Math.max(1, editing.capacity - editing.remaining) : 1
                }
                max={2147483647}
                defaultValue={editing?.capacity}
                required
              />
            </label>
            <div className="flex gap-3">
              <button>{tr("Save slot")}</button>
              <button
                type="button"
                className="secondary"
                onClick={() => edit(undefined)}
              >
                {tr("Cancel")}
              </button>
            </div>
          </form>
        )}
        <div className="periods">
          {Object.entries(groups).map(([name, list]) => (
            <button
              key={name}
              aria-pressed={period === name}
              onClick={() => setPeriod(name)}
            >
              {tr(name)} <span>{list.length}</span>
            </button>
          ))}
        </div>
        {!visible.length && (
          <p className="panel pad">
            {period === "Current"
              ? tr("No slots in progress.")
              : period === "Upcoming"
                ? tr("No upcoming slots.")
                : tr("No expired slots.")}
          </p>
        )}
        {centers.map((center) => {
          const marketSlots = visible.filter((s) => s.center_id === center.id);
          if (!marketSlots.length) return null;
          return (
            <details className="panel" key={period + center.id} open>
              <summary>
                {tr(center.name)} · {marketSlots.length} {tr("slots")}
              </summary>
              <div className="slots">
                {marketSlots.map((s) => (
                  <article className="row pad" key={s.id}>
                    <div className="mr-auto">
                      <h2>
                        #{s.id} · {schedule(s)}
                      </h2>
                      <p>{capacity(s.capacity - s.remaining, s.capacity)}</p>
                    </div>
                    {period !== "Expired" && (
                      <button
                        className="secondary"
                        onClick={() => {
                          edit(s);
                          window.scrollTo(0, 0);
                        }}
                      >
                        {tr("Edit")}
                      </button>
                    )}
                    {period !== "Expired" &&
                      !tickets.some((t) => t.slot_id === s.id) && (
                        <button
                          className="secondary"
                          onClick={() => {
                            if (
                              confirm(
                                hi
                                  ? title(s) + " हटाएँ?"
                                  : "Delete slot " + title(s) + "?",
                              )
                            )
                              change(
                                "/admin/slots/" + s.id,
                                "DELETE",
                                undefined,
                                () => edit(undefined),
                              );
                          }}
                        >
                          {tr("Delete")}
                        </button>
                      )}
                  </article>
                ))}
              </div>
            </details>
          );
        })}
      </>
    );
  }
  const slot =
    options.find((s) => s.id === selected) ??
    options.find((s) =>
      tickets.some(
        (t) => t.slot_id === s.id && t.procurement_status === "waiting",
      ),
    ) ??
    options.find((s) => Date.parse(s.ends_at) > data.now) ??
    options.at(-1);
  const queue = tickets.filter((t) => t.slot_id === slot?.id);
  const waiting = queue.filter(
    (t) => t.procurement_status === "waiting",
  ).length;
  const upcoming = slot && Date.parse(slot.starts_at) > data.now;
  const ended = slot && Date.parse(slot.ends_at) <= data.now;
  return (
    <>
      {markets}
      {slot ? (
        <>
          <label>
            {tr("Queue by slot")}
            <select value={slot.id} onChange={(e) => select(+e.target.value)}>
              {options.map((s) => (
                <option value={s.id} key={s.id}>
                  {title(s)}
                </option>
              ))}
            </select>
          </label>
          <section className="panel">
            <div className="row pad">
              <div>
                <h2>{tr("Live Queue")}</h2>
                <small>
                  {waiting} {tr("waiting")} ·{" "}
                  {
                    queue.filter((t) => t.procurement_status === "called")
                      .length
                  }{" "}
                  {tr("called")}
                </small>
              </div>
              <button
                disabled={upcoming || ended || !waiting}
                onClick={() => {
                  select(slot.id);
                  change("/admin/slots/" + slot.id + "/call-next", "POST");
                }}
              >
                {upcoming
                  ? tr("Slot hasn’t started")
                  : ended
                    ? tr("Slot ended")
                    : tr("Call next token")}
              </button>
            </div>
            {!queue.length ? (
              <p className="pad empty">{tr("No bookings for this slot.")}</p>
            ) : (
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{tr("Token")}</th>
                      <th>{tr("Booking")}</th>
                      <th>{tr("Farmer")}</th>
                      <th>{tr("Crop")}</th>
                      <th>{tr("Status")}</th>
                      <th>{tr("Payment")}</th>
                      <th>{tr("Action")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {queue.map((t) => (
                      <tr
                        key={t.id}
                        className={
                          t.procurement_status === "called" ? "current" : ""
                        }
                      >
                        <td>
                          <span className="number">{t.token}</span>
                        </td>
                        <td className="code">
                          #B
                          {t.id}
                        </td>
                        <td>
                          <b>{t.farmer}</b>
                        </td>
                        <td>{t.crops.join(", ") || tr("Unrecorded")}</td>
                        <td>
                          <Status value={t.procurement_status} />
                        </td>
                        <td>
                          {t.procurement_status === "accepted" ? (
                            <Status value={t.payment_status} />
                          ) : (
                            "—"
                          )}
                        </td>
                        <td>
                          {t.procurement_status === "called" ? (
                            <div className="flex gap-2">
                              {[
                                "accepted",
                                "rejected",
                                ...(ended ? ["missed"] : []),
                              ].map((value) => (
                                <button
                                  key={value}
                                  className={
                                    value === "accepted" ? "" : "secondary"
                                  }
                                  onClick={() =>
                                    change("/admin/bookings/" + t.id, "PATCH", {
                                      procurement_status: value,
                                    })
                                  }
                                >
                                  {value === "accepted"
                                    ? tr("Accept")
                                    : value === "rejected"
                                      ? tr("Reject")
                                      : tr("Mark absent")}
                                </button>
                              ))}
                            </div>
                          ) : t.procurement_status === "accepted" ? (
                            <PaymentButton ticket={t} change={change} />
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : (
        tr("Create a slot to start a queue.")
      )}
    </>
  );
}
