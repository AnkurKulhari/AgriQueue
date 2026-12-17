import { useLanguage } from "./language";
import { useState } from "react";
import { day, type Change, type Data, type RecordRow } from "./api";
import { Records, Status, type IconName } from "./ui";

type Props = {
  data: Data;
  tab: string;
  change: Change;
  draft?: RecordRow;
  go: (tab: IconName, t?: RecordRow) => void;
};

export default function Farmer({ data, tab, change, draft, go }: Props) {
  const { tr, locale, capacity, schedule } = useLanguage();
  const [center, setCenter] = useState(
    draft?.slot?.center_id ?? data.centers[0]?.id,
  );
  const [crops, setCrops] = useState(draft?.crops.join(", ") ?? "");
  const [step, setStep] = useState(0);
  const [date, setDate] = useState("");
  const [slotId, choose] = useState(0);
  if (tab === "Selling History")
    return (
      <Records
        title={tr("Accepted Sales")}
        rows={data.tickets.filter((t) => t.procurement_status === "accepted")}
        admin={false}
      />
    );
  if (tab === "My Tokens")
    return (
      <section className="panel">
        {!data.tickets.length && (
          <p className="pad">{tr("No bookings yet.")}</p>
        )}
        {data.tickets.map((t) => (
          <article key={t.id} className="row pad token">
            <div>
              <h3>
                #B
                {t.id} · {tr("Slot")} {t.slot_id}
              </h3>
              <h1>
                {tr("Token")} #{t.token}
              </h1>
              <Status value={t.procurement_status} />
            </div>
            <div className="grow">
              <h2>{tr(t.market)}</h2>
              <p>{t.slot && schedule(t.slot)}</p>
              <p>{t.crops.join(", ") || tr("Crops not recorded")}</p>
            </div>
            {t.queue?.position && (
              <div>
                <h2>
                  {tr("Position")} {t.queue.position}
                </h2>
                <p>
                  {tr("Last called")} {t.queue.last_called ?? "—"}
                </p>
              </div>
            )}
            {t.procurement_status === "waiting" && (
              <button
                className="secondary"
                onClick={() => {
                  if (confirm(tr("Cancel this token and release your place?")))
                    change("/bookings/" + t.id + "/cancel", "POST");
                }}
              >
                {tr("Cancel booking")}
              </button>
            )}
            {t.procurement_status === "called" && (
              <h2>{tr("Proceed to counter")}</h2>
            )}
            {t.procurement_status === "accepted" && (
              <div>
                {tr("Payment")} <Status value={t.payment_status} />
              </div>
            )}
            {["cancelled", "expired", "missed"].includes(
              t.procurement_status,
            ) && (
              <button onClick={() => go("Slot Booking", t)}>
                {tr("Book another slot")}
              </button>
            )}
          </article>
        ))}
      </section>
    );
  const names = crops
    .split(",")
    .map((n) => n.trim())
    .filter(Boolean);
  const invalid =
    names.some((n) => n.length > 60) || names.length > 20
      ? "Enter up to 20 crops, 60 characters each."
      : new Set(names.map((n) => n.toLowerCase())).size !== names.length
        ? "Enter each crop once."
        : "";
  const open = data.slots.filter(
    (s) =>
      s.center_id === center &&
      s.remaining > 0 &&
      Date.parse(s.ends_at) > data.now &&
      !data.tickets.some(
        (t) => t.slot_id === s.id && t.procurement_status !== "cancelled",
      ),
  );
  const days = [...new Set(open.map((s) => day(s.starts_at)))];
  const selected = days.includes(date) ? date : days[0];
  const slot = open.find((s) => s.id === slotId);
  return (
    <div className="booking stack">
      <ol className="steps panel pad">
        {["Centre & Crops", "Date & Slot", "Confirm"].map((name, i) => (
          <li
            key={tr(name)}
            aria-current={step === i ? "step" : undefined}
            className={step >= i ? "done" : ""}
          >
            <span>{i + 1}</span>
            {tr(name)}
          </li>
        ))}
      </ol>
      {step === 0 ? (
        <div className="pair">
          <section className="panel pad">
            <h2>{tr("Procurement Centre")}</h2>
            {data.centers.map((c) => (
              <button
                key={c.id}
                className="choice"
                aria-pressed={c.id === center}
                onClick={() => {
                  setCenter(c.id);
                  setDate("");
                  choose(0);
                }}
              >
                {tr(c.name)}
                <small>
                  {tr(c.district)}, {tr(c.state)}
                </small>
              </button>
            ))}
            {!data.centers.length && <p>{tr("No centres listed yet.")}</p>}
          </section>
          <section className="panel pad">
            <h2>{tr("Crops to Sell")}</h2>
            <label className="mt-5">
              {tr("Crop names")}
              <input
                value={crops}
                onChange={(e) => setCrops(e.target.value)}
                placeholder={tr("Wheat, mustard, gram")}
                maxLength={1238}
              />
            </label>
            <p className="mt-2">{tr("Separate crop names with commas.")}</p>
            {invalid && <p role="alert">{tr(invalid)}</p>}
          </section>
        </div>
      ) : step === 1 ? (
        <div className="pair">
          <section className="panel pad">
            <h2>{tr("Choose Date")}</h2>
            {!days.length && (
              <p>{tr("No available slots. Try another centre.")}</p>
            )}
            {days.map((d) => (
              <button
                key={d}
                className="choice"
                aria-pressed={d === selected}
                onClick={() => {
                  setDate(d);
                  choose(0);
                }}
              >
                {new Date(d).toLocaleDateString(locale, {
                  timeZone: "Asia/Kolkata",
                  dateStyle: "full",
                })}
              </button>
            ))}
          </section>
          <section className="panel pad">
            <h2>{tr("Available Slots")}</h2>
            {open
              .filter((s) => day(s.starts_at) === selected)
              .map((s) => (
                <button
                  key={s.id}
                  className="choice"
                  aria-pressed={s.id === slotId}
                  onClick={() => choose(s.id)}
                >
                  {schedule(s)}
                  <small>{capacity(s.remaining, s.capacity, true)}</small>
                </button>
              ))}
          </section>
        </div>
      ) : (
        <section className="panel pad stack">
          <h2>{tr("Confirm Booking")}</h2>
          <div>
            <h3>{tr("Centre")}</h3>
            {tr(data.centers.find((c) => c.id === center)?.name)}
          </div>
          <div>
            <h3>{tr("Crops")}</h3>
            {names.join(", ")}
          </div>
          <div>
            <h3>{tr("Slot")}</h3>
            {slot
              ? schedule(slot)
              : tr("Slot no longer available. Go back to choose another.")}
          </div>
        </section>
      )}
      <div className="row">
        {step > 0 && (
          <button className="secondary" onClick={() => setStep(step - 1)}>
            {tr("← Back")}
          </button>
        )}
        <button
          className="ml-auto"
          disabled={step === 0 ? !center || !names.length || !!invalid : !slot}
          onClick={() =>
            step < 2
              ? setStep(step + 1)
              : change(
                  "/bookings",
                  "POST",
                  { slot_id: slotId, crops: names },
                  () => go("My Tokens"),
                )
          }
        >
          {step === 2 ? tr("Confirm booking") : tr("Continue →")}
        </button>
      </div>
    </div>
  );
}
