"use client";
import { useState, useEffect, useSyncExternalStore } from "react";
import {
  api,
  load,
  date,
  schedule,
  type Session,
  type Data,
  type Change,
} from "./api";
import Admin from "./admin";

function Brand() {
  return (
    <div className="flex items-center gap-2 text-2xl font-bold tracking-tight">
      <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden>
        <rect width="40" height="40" rx="12" fill="#18543d" />
        <path
          fill="#e4ef9a"
          d="M20 25Q18 10 33 10Q33 23 20 25M19 27Q6 27 7 16Q18 16 19 27"
        />
        <path
          d="M20 31Q18 22 27 16"
          stroke="#e4ef9a"
          strokeWidth="2"
          fill="none"
        />
      </svg>
      AgriQueue
    </div>
  );
}
function subscribe(callback: () => void) {
  window.addEventListener("sessionchange", callback);
  return () => window.removeEventListener("sessionchange", callback);
}
export default function Home() {
  const saved = useSyncExternalStore(
    subscribe,
    () => sessionStorage.getItem("session"),
    () => null,
  );
  const [register, setRegister] = useState(false);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (saved)
    return (
      <Portal
        session={JSON.parse(saved)}
        logout={(message = "") => {
          sessionStorage.removeItem("session");
          window.dispatchEvent(new Event("sessionchange"));
          setError(message);
          setRegister(false);
          setShow(false);
        }}
      />
    );
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <section className="landscape p-7 lg:p-[5vw]">
        <Brand />
        <div className="hidden lg:block mt-[8vh]">
          <h1 className="text-[min(4.4vw,7vh)] leading-[1.04] font-semibold tracking-[-.055em]">
            Plan your visit.
            <br />
            Skip the wait.
          </h1>
        </div>
      </section>
      <section className="grid place-items-center px-6 py-10">
        <div className="w-full max-w-[400px]">
          <p className="eyebrow">Procurement portal</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight">
            {register ? "Create account" : "Welcome back"}
          </h1>
          <p className="mt-2 mb-8">
            {register
              ? "Register as a farmer to book your first slot."
              : "Sign in to your AgriQueue account."}
          </p>
          <form
            className="grid gap-5"
            onSubmit={async (e) => {
              e.preventDefault();
              const { phone, password, name } = Object.fromEntries(
                new FormData(e.currentTarget),
              );
              setBusy(true);
              setError("");
              try {
                if (register) {
                  await api("/auth/register", "", "POST", {
                    phone,
                    password,
                    name,
                  });
                  setRegister(false);
                }
                const access = await api<Session>("/auth/login", "", "POST", {
                  phone,
                  password,
                });
                sessionStorage.setItem("session", JSON.stringify(access));
                window.dispatchEvent(new Event("sessionchange"));
              } catch (err) {
                setError((err as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {register && (
              <label>
                Full name
                <input
                  name="name"
                  required
                  maxLength={100}
                  pattern=".*\S.*"
                  autoComplete="name"
                />
              </label>
            )}
            <label>
              Mobile number
              <div className="relative">
                <span className="absolute left-4 top-3.5 border-r border-stone-300 pr-3">
                  +91
                </span>
                <input
                  style={{ paddingLeft: 72 }}
                  type="tel"
                  autoComplete="tel-national"
                  name="phone"
                  placeholder="10-digit mobile number"
                  pattern="[6-9][0-9]{9}"
                  maxLength={10}
                  required
                />
              </div>
            </label>
            <label>
              Password
              <div className="relative">
                <input
                  style={{ paddingRight: 65 }}
                  type={show ? "text" : "password"}
                  name="password"
                  autoComplete={register ? "new-password" : "current-password"}
                  minLength={8}
                  maxLength={128}
                  required
                  placeholder={
                    register ? "At least 8 characters" : "Enter your password"
                  }
                />
                <button
                  className="link absolute right-4 top-3.5"
                  type="button"
                  onClick={() => setShow(!show)}
                >
                  {show ? "Hide" : "Show"}
                </button>
              </div>
            </label>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy} className="mt-2 py-4">
              {busy ? "Please wait…" : register ? "Create account" : "Sign in"}{" "}
              <span className="ml-2">→</span>
            </button>
          </form>
          <p className="mt-7 text-center">
            {register ? "Already registered?" : "New to AgriQueue?"}{" "}
            <button
              disabled={busy}
              className="link"
              onClick={() => {
                setRegister(!register);
                setError("");
              }}
            >
              {register ? "Sign in" : "Register as farmer"}
            </button>
          </p>
        </div>
      </section>
    </main>
  );
}

function Portal({
  session,
  logout,
}: {
  session: Session;
  logout: (message?: string) => void;
}) {
  const admin = session.user.role === "admin";
  const tabs = admin
    ? ["Queue", "Slots", "Farmers", "Notifications"]
    : ["Book slot", "My tokens", "Notifications"];
  const [tab, setTab] = useState(tabs[0]);
  const [data, setData] = useState<Data>();
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [offline, setOffline] = useState("");
  const [center, setCenter] = useState(0);
  useEffect(() => {
    let timer: number | undefined, controller: AbortController | undefined;
    function stop() {
      window.clearInterval(timer);
      controller?.abort();
    }
    async function update() {
      if (controller && !controller.signal.aborted) return;
      const current = new AbortController();
      controller = current;
      try {
        const result = await load(session, current.signal);
        if (!current.signal.aborted) {
          setData(result);
          setOffline("");
        }
      } catch (err) {
        if (!current.signal.aborted) {
          const message = (err as Error).message;
          if (message.startsWith("Session expired")) logout(message);
          else setOffline(message);
        }
      } finally {
        if (controller === current) controller = undefined;
      }
    }
    function start() {
      stop();
      if (!document.hidden) {
        update();
        timer = window.setInterval(update, 5000);
      }
    }
    start();
    document.addEventListener("visibilitychange", start);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", start);
    };
  }, [session, refresh, logout]);
  const change: Change = async (path, method, body, done) => {
    setBusy(true);
    setError("");
    try {
      await api(path, session.access_token, method, body);
      done?.();
      setRefresh((n) => n + 1);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const selected = center || data?.centers[0]?.id;
  const open = data?.slots.filter(
    (s) =>
      s.center_id === selected &&
      s.remaining > 0 &&
      Date.parse(s.ends_at) > data.now &&
      !data.tickets.some((t) => t.slot_id === s.id),
  );
  const unread = data?.notices.filter((n) => !n.is_read).length;
  return (
    <main className="max-w-6xl mx-auto px-5 pb-16">
      <header className="flex flex-wrap items-center gap-4 py-6">
        <Brand />
        <span className="ml-auto capitalize">
          {session.user.name} · {session.user.role}
        </span>
        <button className="link" onClick={() => logout()}>
          Sign out
        </button>
      </header>
      <nav className="flex gap-2 flex-wrap border-b border-stone-200 pb-4">
        {tabs.map((t) => (
          <button
            key={t}
            className={tab === t ? "" : "secondary"}
            onClick={() => {
              setTab(t);
              setError("");
            }}
          >
            {t}
            {t === "Notifications" && unread ? " (" + unread + ")" : ""}
          </button>
        ))}
      </nav>
      <h1 className="my-7 text-3xl font-semibold">{tab}</h1>
      {offline && <p role="alert">{offline} Retrying…</p>}
      {error && <p role="alert">{error}</p>}
      {!data && !offline && "Loading…"}
      {data && (
        <fieldset disabled={busy} className="grid gap-4 min-w-0">
          {tab === "Notifications" ? (
            <>
              {" "}
              {!data.notices.length && "No notifications yet."}
              {data.notices.map((n) => (
                <article key={n.id}>
                  <div>
                    <h2>{n.message}</h2>
                    <p>{date(n.created_at)} IST</p>
                  </div>
                  {!n.is_read && (
                    <button
                      onClick={() =>
                        change("/notifications/" + n.id + "/read", "PATCH")
                      }
                    >
                      Mark read
                    </button>
                  )}
                </article>
              ))}
            </>
          ) : admin ? (
            <Admin data={data} change={change} tab={tab} />
          ) : tab === "Book slot" ? (
            <>
              <label>
                Procurement centre
                <select
                  value={selected}
                  onChange={(e) => setCenter(+e.target.value)}
                >
                  {data.centers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}, {c.district}, {c.state}
                    </option>
                  ))}
                </select>
              </label>
              {!open?.length && "No available slots at this centre."}
              {open?.map((s) => (
                <article key={s.id}>
                  <div>
                    <h2>{schedule(s)}</h2>
                    <p>
                      {s.remaining} of {s.capacity} places available
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      change("/bookings", "POST", { slot_id: s.id }, () =>
                        setTab("My tokens"),
                      )
                    }
                  >
                    Book slot
                  </button>
                </article>
              ))}
            </>
          ) : (
            <>
              {!data.tickets.length && "No bookings yet."}
              {data.tickets.map((ticket) => {
                const q = data.queues.find(
                  (item) => item.booking.id === ticket.id,
                );
                const t = q?.booking ?? ticket;
                const slot = data.slots.find((s) => s.id === t.slot_id);
                return (
                  <article key={t.id}>
                    <div>
                      <p className="eyebrow">
                        Token #{t.token} · Slot {t.slot_id}
                      </p>
                      <h2>
                        {
                          data.centers.find((c) => c.id === slot?.center_id)
                            ?.name
                        }
                      </h2>
                      {slot && <p>{schedule(slot)}</p>}
                    </div>
                    <div>
                      {q?.position && (
                        <h2>
                          Position {q.position} · Last called{" "}
                          {q.last_called ?? "—"}
                        </h2>
                      )}
                      {t.procurement_status === "called" && (
                        <h2>Proceed to counter</h2>
                      )}
                      <p>Procurement · {t.procurement_status}</p>
                      <p>Payment · {t.payment_status}</p>
                    </div>
                  </article>
                );
              })}
            </>
          )}
        </fieldset>
      )}
    </main>
  );
}
