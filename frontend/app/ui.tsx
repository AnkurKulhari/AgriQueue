import { useLanguage } from "./language";
import { type RecordRow, type Change } from "./api";

const paths = {
  Dashboard: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  "Slot Booking": "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6h5",
  "Slot Management": "M3 5h18v16H3zM3 10h18M8 3v4m8-4v4M9 15h6m-3-3v6",
  "Queue Management": "M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1",
  "Payment Tracking": "M6 4h13M6 8h13M7 4h3a5 5 0 0 1 0 10H7l8 7",
  "Farmer Profiles":
    "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2",
  "My Tokens":
    "M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4zM14 6v2m0 3v2m0 3v2",
  "Selling History": "M4 10a8 8 0 1 1 1 7M3 5v6h6M12 8v5l3 2",
  Notifications: "M5 10a7 7 0 0 1 14 0q0 5 2 7H3q2-2 2-7M10 20q2 3 4 0",
  exit: "M10 4H4v16h6M9 12h12m-5-5 5 5-5 5",
  menu: "M3 6h18M3 12h18M3 18h18",
  check: "M4 12l5 5L20 6",
};
export type IconName = keyof typeof paths;
export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Status({ value }: { value: string }) {
  const { tr } = useLanguage();
  return <span className={"badge " + value}>{tr(value)}</span>;
}
export function PaymentButton({
  ticket,
  change,
}: {
  ticket: RecordRow;
  change: Change;
}) {
  const { tr } = useLanguage();
  const next = ticket.payment_status === "paid" ? "pending" : "paid";
  return (
    <button
      className={next === "pending" ? "secondary" : ""}
      onClick={() =>
        change("/admin/bookings/" + ticket.id, "PATCH", {
          payment_status: next,
        })
      }
    >
      {tr("Mark " + next)}
    </button>
  );
}
export function Records({
  rows,
  admin,
  change,
  title,
  more,
}: {
  rows: RecordRow[];
  admin: boolean;
  change?: Change;
  title: string;
  more?: React.ReactNode;
}) {
  const { tr, schedule } = useLanguage();
  return (
    <section className="panel">
      <div className="row pad">
        <h2>{title}</h2>
        {more}
      </div>
      {rows.length ? (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>{tr("Booking")}</th>
                {admin && <th>{tr("Farmer")}</th>}
                <th>{tr("Crop")}</th>
                <th>{tr("Centre")}</th>
                <th>{tr("Slot time")}</th>
                <th>{tr("Status")}</th>
                <th>{tr("Payment")}</th>
                {change && <th>{tr("Action")}</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id}>
                  <td className="code">
                    #B
                    {t.id}
                  </td>
                  {admin && (
                    <td>
                      <b>{t.farmer}</b>
                    </td>
                  )}
                  <td>{t.crops.join(", ") || tr("Unrecorded")}</td>
                  <td>{tr(t.market)}</td>
                  <td>{t.slot && schedule(t.slot)}</td>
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
                  {change && (
                    <td>
                      <PaymentButton ticket={t} change={change} />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="pad empty">
          {more !== undefined
            ? tr("No bookings yet.")
            : tr("No matching sales.")}
        </p>
      )}
    </section>
  );
}
