"use client";
import {
  useLanguage,
  LanguageSwitch,
  LanguageProvider,
  applyLoginLanguage,
} from "./language";
import { useState, useEffect, useSyncExternalStore } from "react";
import {
  api,
  load,
  type RecordRow,
  type Session,
  type Data,
  type Change,
} from "./api";
import Link from "next/link";
import Admin from "./admin";

import { Icon, type IconName } from "./ui";
import Dashboard from "./dashboard";
import Farmer from "./farmer";

function Brand({ role }: { role: string }) {
  const { tr } = useLanguage();
  return (
    <Link href="/" className="brand">
      <span aria-hidden />
      <div>
        AgriQueue<small>{tr(role + " portal")}</small>
      </div>
    </Link>
  );
}
function subscribe(callback: () => void) {
  window.addEventListener("sessionchange", callback);
  return () => window.removeEventListener("sessionchange", callback);
}
export default function Home({ role }: { role: "farmer" | "admin" }) {
  const saved = useSyncExternalStore(
    subscribe,
    () => sessionStorage.getItem(role),
    () => undefined,
  );
  const session: Session | null = saved ? JSON.parse(saved) : null;
  return (
    <LanguageProvider role={role} userId={session?.user.id}>
      <Account role={role} session={session} ready={saved !== undefined} />
    </LanguageProvider>
  );
}

function Account({
  role,
  session,
  ready,
}: {
  role: Session["user"]["role"];
  session: Session | null;
  ready: boolean;
}) {
  const { tr } = useLanguage();
  const admin = role === "admin";
  const [register, setRegister] = useState(false);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (session)
    return (
      <Portal
        session={session}
        logout={(message = "") => {
          sessionStorage.removeItem(role);
          window.dispatchEvent(new Event("sessionchange"));
          setError(message);
          setRegister(false);
          setShow(false);
        }}
      />
    );
  return (
    <main className="auth">
      <section className="landscape">
        <Brand role={role} />
        <h1>
          {admin ? (
            <>
              {tr("Market operations")}
              <br />
              {tr("in one place.")}
            </>
          ) : (
            <>
              {tr("Plan your visit.")}
              <br />
              {tr("Skip the wait.")}
            </>
          )}
        </h1>
      </section>
      <section className="grid place-items-center px-6 py-10">
        <div className="signin">
          <nav aria-label={tr("Sign in as")} className="roles">
            <Link href="/farmer" aria-current={!admin ? "page" : undefined}>
              {tr("Farmer")}
            </Link>
            <Link href="/admin" aria-current={admin ? "page" : undefined}>
              {tr("Admin")}
            </Link>
            <LanguageSwitch />
          </nav>
          <h1 className="mt-7 text-4xl">
            {register
              ? tr("Create account")
              : admin
                ? tr("Admin sign in")
                : tr("Farmer sign in")}
          </h1>
          <p className="mt-2 mb-8">
            {register
              ? tr("Register as a farmer to book your first slot.")
              : admin
                ? tr("Manage market slots, queues and payments.")
                : tr("Book a slot, track your token and review sales.")}
          </p>
          <form
            method="post"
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
                  role,
                  phone,
                  password,
                });
                applyLoginLanguage(access.user);
                sessionStorage.setItem(role, JSON.stringify(access));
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
                {tr("Full name")}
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
              {tr("Mobile number")}
              <div className="relative">
                <span className="absolute left-4 top-3 border-r border-stone-300 pr-3">
                  +91
                </span>
                <input
                  style={{ paddingLeft: 72 }}
                  type="tel"
                  autoComplete="tel-national"
                  name="phone"
                  placeholder={tr("10-digit mobile number")}
                  pattern="[6-9][0-9]{9}"
                  maxLength={10}
                  required
                />
              </div>
            </label>
            <label>
              {tr("Password")}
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
                    register
                      ? tr("At least 8 characters")
                      : tr("Enter your password")
                  }
                />
                <button
                  className="link absolute right-4 top-3"
                  type="button"
                  onClick={() => setShow(!show)}
                >
                  {show ? tr("Hide") : tr("Show")}
                </button>
              </div>
            </label>
            {error && <p role="alert">{tr(error)}</p>}
            <button disabled={busy || !ready} className="mt-2">
              {busy
                ? tr("Please wait…")
                : register
                  ? tr("Create account")
                  : tr("Sign in")}{" "}
              <span className="ml-2">→</span>
            </button>
          </form>
          {!admin && (
            <p className="mt-7 text-center">
              {register ? tr("Already registered?") : tr("New to AgriQueue?")}{" "}
              <button
                disabled={busy}
                className="link"
                onClick={() => {
                  setRegister(!register);
                  setError("");
                }}
              >
                {register ? tr("Sign in") : tr("Register as farmer")}
              </button>
            </p>
          )}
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
  const { tr, locale, notice, date } = useLanguage();
  const admin = session.user.role === "admin";
  const tabs: IconName[] = admin
    ? [
        "Dashboard",
        "Slot Management",
        "Queue Management",
        "Payment Tracking",
        "Farmer Profiles",
      ]
    : ["Dashboard", "Slot Booking", "My Tokens", "Selling History"];
  const [tab, setTab] = useState<IconName>("Dashboard");
  const [menu, setMenu] = useState(false);
  const [collapsed, collapse] = useState(false);
  const [draft, setDraft] = useState<RecordRow>();
  function go(next: IconName, booking?: RecordRow) {
    setMenu(false);
    setDraft(booking);
    setError("");
    setTab(next);
    window.scrollTo(0, 0);
  }
  const [data, setData] = useState<Data>();
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [offline, setOffline] = useState("");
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
  const unread = data?.notices.filter((n) => !n.is_read).length;
  const user = session.user;
  const bookingTab = admin ? "Slot Management" : "Slot Booking";
  return (
    <main
      className={
        "shell" + (menu ? " expanded" : "") + (collapsed ? " compact" : "")
      }
      onKeyDown={(e) => {
        if (e.key === "Escape") setMenu(false);
      }}
    >
      {menu && (
        <button
          className="veil"
          aria-label={tr("Close navigation")}
          onClick={() => setMenu(false)}
        />
      )}
      <aside>
        <div className="row">
          <Brand role={user.role} />
          <button
            className="collapse-nav"
            aria-label={tr("Toggle sidebar")}
            onClick={() => collapse(!collapsed)}
          >
            {collapsed ? "›" : "‹"}
          </button>
          <button
            className="mobile"
            aria-label={tr("Close menu")}
            onClick={() => setMenu(false)}
          >
            ×
          </button>
        </div>
        <nav>
          {tabs.map((t) => (
            <button
              key={t}
              title={tr(t)}
              aria-label={tr(t)}
              aria-current={tab === t ? "page" : undefined}
              onClick={() => go(t)}
            >
              <Icon name={t} />
              <span>{tr(t)}</span>
            </button>
          ))}
        </nav>
        <footer>
          <span className="avatar">
            {user.name
              .split(/\s+/)
              .slice(0, 2)
              .map((n) => n[0])
              .join("")}
          </span>
          <div>
            <b>{user.name}</b>
            <small>{tr(user.role)}</small>
          </div>
          <button
            title={tr("Sign out")}
            aria-label={tr("Sign out")}
            onClick={() => logout()}
          >
            <Icon name="exit" />
          </button>
        </footer>
      </aside>
      <div className="workspace">
        <header>
          <button
            className="mobile secondary"
            aria-label={tr("Open menu")}
            onClick={() => setMenu(true)}
          >
            <Icon name="menu" />
          </button>
          <div className="mr-auto">
            <h1>{tr(tab)}</h1>
            {data && (
              <small>
                {new Date(data.now).toLocaleDateString(locale, {
                  dateStyle: "full",
                  timeZone: "Asia/Kolkata",
                })}
              </small>
            )}
          </div>
          <LanguageSwitch />
          <span className="live">
            {offline
              ? tr("Reconnecting")
              : data
                ? tr("Live")
                : tr("Connecting")}
          </span>
          <button
            aria-label={`${tr("Notifications")} (${unread ?? 0} ${tr("unread")})`}
            className="bell secondary"
            onClick={() => go("Notifications")}
          >
            <Icon name="Notifications" />
            {!!unread && <span>{unread}</span>}
          </button>
          {tab !== bookingTab && (
            <button onClick={() => go(bookingTab)}>
              {admin ? tr("Manage Slots") : tr("+ Book Slot")}
            </button>
          )}
        </header>
        <div className="content">
          {offline && (
            <p role="alert">
              {tr(offline)} {tr("Retrying…")}
            </p>
          )}
          {error && <p role="alert">{tr(error)}</p>}
          {busy && (
            <div role="status" className="saving">
              {tr("Saving…")}
            </div>
          )}
          {!data && !offline && tr("Loading…")}
          {data && (
            <fieldset className="stack" disabled={busy} key={tab}>
              {tab === "Notifications" ? (
                <section className="panel">
                  {!data.notices.length && (
                    <p className="pad">{tr("No notifications yet.")}</p>
                  )}
                  {data.notices.map((n) => (
                    <article className="row pad" key={n.id}>
                      <div>
                        <h2>{notice(n.message)}</h2>
                        <p>
                          {date(n.created_at)} {tr("IST")}
                        </p>
                      </div>
                      {!n.is_read && (
                        <button
                          className="secondary"
                          onClick={() =>
                            change("/notifications/" + n.id + "/read", "PATCH")
                          }
                        >
                          {tr("Mark read")}
                        </button>
                      )}
                    </article>
                  ))}
                </section>
              ) : tab === "Dashboard" ? (
                <Dashboard data={data} admin={admin} go={go} />
              ) : admin ? (
                <Admin data={data} tab={tab} change={change} />
              ) : (
                <Farmer
                  data={data}
                  tab={tab}
                  change={change}
                  draft={draft}
                  go={go}
                />
              )}
            </fieldset>
          )}
        </div>
      </div>
    </main>
  );
}
