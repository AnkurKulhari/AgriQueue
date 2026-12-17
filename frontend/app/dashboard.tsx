import { useLanguage } from "./language";
import { useState } from "react";
import { time, active, day, today, type Data, type Slot } from "./api";
import { Icon, Records, Status, type IconName } from "./ui";

function Metric({
  label,
  count,
  note,
  icon,
  tone = "",
}: {
  label: string;
  count: number;
  note: string;
  icon: IconName;
  tone?: string;
}) {
  const { tr } = useLanguage();
  return (
    <div className={"panel pad metric " + tone}>
      <span>
        <Icon name={icon} />
      </span>
      <h3>{tr(label)}</h3>
      <strong>{count}</strong>
      <small>{tr(note)}</small>
    </div>
  );
}

export default function Dashboard({
  data,
  admin,
  go,
}: {
  data: Data;
  admin: boolean;
  go: (tab: IconName) => void;
}) {
  const { tr, locale, capacity, schedule } = useLanguage();
  const [all, showAll] = useState(false);
  const [market, setMarket] = useState(0);
  const { centers, now } = data;
  const slots = data.slots.filter((s) => !market || s.center_id === market);
  const rows = data.tickets
    .filter((t) => !market || t.slot?.center_id === market)
    .sort((a, b) => b.id - a.id);
  const sales = rows.filter((t) => t.procurement_status === "accepted");
  const pending = sales.filter((t) => t.payment_status === "pending").length;
  const upcoming = rows
    .filter(active)
    .sort(
      (a, b) =>
        Number(b.procurement_status === "called") -
          Number(a.procurement_status === "called") ||
        Date.parse(a.slot?.starts_at ?? "") -
          Date.parse(b.slot?.starts_at ?? ""),
    );
  const next = upcoming[0];
  const booked = (s: Slot) => s.capacity - s.remaining;
  const open = slots.filter((s) => Date.parse(s.ends_at) > now);
  const current = slots.filter((s) => day(s.starts_at) === today(now));
  const remaining = open.reduce((n, s) => n + s.remaining, 0);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = now + i * 86400000;
    const shifts = slots.filter((s) => day(s.starts_at) === today(d));
    return {
      label: new Date(d).toLocaleDateString(locale, {
        weekday: "short",
        day: "numeric",
        timeZone: "Asia/Kolkata",
      }),
      count: shifts.reduce((n, s) => n + booked(s), 0),
      capacity: shifts.reduce((n, s) => n + s.capacity, 0),
    };
  });
  const max = Math.max(1, ...week.map((d) => d.capacity));
  return (
    <>
      <div className="row">
        <div className="filters">
          <button aria-pressed={!market} onClick={() => setMarket(0)}>
            {tr("All Centres")}
          </button>
          {centers.map((c) => (
            <button
              key={c.id}
              aria-pressed={market === c.id}
              onClick={() => setMarket(c.id)}
            >
              {tr(c.name)}
            </button>
          ))}
        </div>
        <small>
          {tr("Updated")} {time(now, locale)} {tr("IST")}
        </small>
      </div>
      <div className="cards">
        {admin ? (
          <>
            <Metric
              label="Today's bookings"
              count={current.reduce((n, s) => n + booked(s), 0)}
              note={current.length + " " + tr("scheduled slots")}
              icon="Slot Management"
            />
            <Metric
              label="Farmers in queue"
              count={
                upcoming.filter((t) => t.procurement_status === "waiting")
                  .length
              }
              note="Waiting for a call"
              icon="Queue Management"
              tone="amber"
            />
            <Metric
              label="Payments cleared"
              count={sales.length - pending}
              note="All paid bookings"
              icon="Payment Tracking"
            />
            <Metric
              label="Pending payments"
              count={pending}
              note="Accepted but unpaid"
              icon="Slot Booking"
              tone="red"
            />
            <Metric
              label="Places available"
              count={remaining}
              note="Open and upcoming slots"
              icon="My Tokens"
            />
            <Metric
              label="Total accepted"
              count={sales.length}
              note="All procurement records"
              icon="check"
            />
          </>
        ) : (
          <>
            <Metric
              label="Active tokens"
              count={upcoming.length}
              note="Waiting or called"
              icon="My Tokens"
            />
            <Metric
              label="Pending payments"
              count={pending}
              note="Accepted but unpaid"
              icon="Payment Tracking"
              tone="amber"
            />
            <Metric
              label="Total sales"
              count={sales.length}
              note="Accepted bookings"
              icon="Selling History"
            />
          </>
        )}
      </div>
      <div className="split">
        {admin ? (
          <section className="panel pad">
            <h2>{tr("Booking Schedule")}</h2>
            <small>{tr("Booked places / capacity · next 7 days")}</small>
            <div className="chart">
              {week.map((d) => (
                <div key={d.label}>
                  <small>
                    {d.capacity ? d.count + " / " + d.capacity : "—"}
                  </small>
                  <div style={{ height: (d.capacity / max) * 120 }}>
                    <span
                      style={{
                        height:
                          (d.capacity ? (100 * d.count) / d.capacity : 0) + "%",
                      }}
                    />
                  </div>
                  <small>{d.label}</small>
                </div>
              ))}
            </div>
          </section>
        ) : (
          <section className="panel pad stack">
            <div className="row">
              <h2>{tr("Next Visit")}</h2>
              {next && <Status value={next.procurement_status} />}
            </div>
            {next ? (
              <>
                <div>
                  <h1>
                    {tr("Token")} #{next.token} · {tr(next.market)}
                  </h1>
                  <p>{next.slot && schedule(next.slot)}</p>
                  <p>{next.crops.join(", ")}</p>
                </div>
                <div className="row">
                  <b>
                    {next.procurement_status === "called"
                      ? tr("Proceed to counter")
                      : `${tr("Position")} ${next.queue?.position ?? "—"} · ${tr("Last called")} ${next.queue?.last_called ?? "—"}`}
                  </b>
                  <button onClick={() => go("My Tokens")}>
                    {tr("My Tokens →")}
                  </button>
                </div>
              </>
            ) : (
              <div>
                <p>
                  {tr(
                    market
                      ? "No upcoming visits at this centre."
                      : "No upcoming visits.",
                  )}
                </p>
                <button className="mt-4" onClick={() => go("Slot Booking")}>
                  {tr("Book Slot →")}
                </button>
              </div>
            )}
          </section>
        )}
        <section className="panel pad">
          <h2>{tr("Centre Capacity")}</h2>
          <small>{tr("Open and upcoming slots")}</small>
          {centers
            .filter((c) => !market || c.id === market)
            .map((c) => {
              const shifts = open.filter((s) => s.center_id === c.id);
              const total = shifts.reduce((n, s) => n + s.capacity, 0);
              const used = shifts.reduce((n, s) => n + booked(s), 0);
              return (
                <div className="load" key={c.id}>
                  <div className="row">
                    <b>{tr(c.name)}</b>
                    <small>
                      {total ? total - used + " " + tr("free") : tr("No slots")}
                    </small>
                  </div>
                  <progress
                    aria-label={tr(c.name) + " " + tr("booked")}
                    value={used}
                    max={total || 1}
                  />
                  <small>{capacity(used, total)}</small>
                </div>
              );
            })}
        </section>
      </div>
      <Records
        title={tr("Recent Bookings")}
        rows={all ? rows : rows.slice(0, 6)}
        admin={admin}
        more={
          rows.length > 6 ? (
            <button className="link" onClick={() => showAll(!all)}>
              {all ? tr("Show recent") : tr("View all →")}
            </button>
          ) : null
        }
      />
    </>
  );
}
