export type User = {
  id: number;
  name: string;
  phone: string;
  role: "admin" | "farmer";
};
export type Session = { access_token: string; user: User };
export type Center = {
  id: number;
  name: string;
  district: string;
  state: string;
};
export type Slot = {
  id: number;
  center_id: number;
  starts_at: string;
  ends_at: string;
  capacity: number;
  remaining: number;
};
export type Ticket = {
  id: number;
  slot_id: number;
  farmer_id: number;
  crops: string[];
  token: number;
  procurement_status: string;
  payment_status: string;
};
type Queue = {
  booking: Ticket;
  position: number | null;
  last_called: number | null;
};
type Notice = {
  id: number;
  message: string;
  is_read: boolean;
  created_at: string;
};
export type Change = (
  path: string,
  method: string,
  body?: object,
  done?: () => void,
) => void;

export async function api<T>(
  path: string,
  token = "",
  method = "GET",
  body?: object,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch("/api" + path, {
    method,
    signal,
    cache: "no-store",
    headers: {
      ...(token && { Authorization: "Bearer " + token }),
      ...(body && { "Content-Type": "application/json" }),
    },
    body: JSON.stringify(body),
  });
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    if (token && response.status === 401)
      throw new Error("Session expired. Sign in again.");
    throw new Error(
      typeof data?.detail === "string"
        ? data.detail
        : data?.detail?.[0]?.msg ||
          "Cannot complete request. Check API connection and retry.",
    );
  }
  return data;
}

export async function load(session: Session, signal: AbortSignal) {
  const admin = session.user.role === "admin";
  const get = <T>(path: string) =>
    api<T>(path, session.access_token, "GET", undefined, signal);
  const [centers, slots, tickets, notices, farmers] = await Promise.all([
    get<Center[]>("/centers"),
    get<Slot[]>("/slots"),
    get<Ticket[]>(admin ? "/admin/bookings" : "/bookings"),
    get<Notice[]>("/notifications"),
    admin ? get<User[]>("/admin/farmers") : [],
  ]);
  const queues = admin
    ? []
    : await Promise.all(
        tickets
          .filter((t) => t.procurement_status === "waiting")
          .map((t) => get<Queue>("/bookings/" + t.id + "/queue")),
      );
  const bySlot = new Map(slots.map((s) => [s.id, s]));
  const markets = new Map(centers.map((c) => [c.id, c.name]));
  const names = new Map(farmers.map((f) => [f.id, f.name]));
  const records = tickets.map((ticket) => {
    const queue = queues.find((q) => q.booking.id === ticket.id);
    const slot = bySlot.get(ticket.slot_id);
    return {
      ...(queue?.booking ?? ticket),
      queue,
      slot,
      market: slot && markets.get(slot.center_id),
      farmer: names.get(ticket.farmer_id),
    };
  });
  return {
    centers,
    slots,
    tickets: records,
    notices,
    farmers,
    now: Date.now(),
  };
}
export type Data = Awaited<ReturnType<typeof load>>;
export const local = (value: string) =>
  new Date(Date.parse(value) + 19800000).toISOString().slice(0, 16);
export function time(value: string | number, locale: string) {
  return new Date(value).toLocaleTimeString(locale, {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    dayPeriod: locale === "hi-IN" ? "long" : undefined,
  });
}
export function date(value: string, locale: string) {
  const label = new Date(value).toLocaleDateString(locale, {
    timeZone: "Asia/Kolkata",
    dateStyle: locale === "hi-IN" ? "long" : "medium",
  });
  return label + ", " + time(value, locale);
}
export function schedule(slot: Slot, locale: string) {
  const end =
    day(slot.starts_at) === day(slot.ends_at)
      ? time(slot.ends_at, locale)
      : date(slot.ends_at, locale);
  return (
    date(slot.starts_at, locale) +
    " – " +
    end +
    (locale === "hi-IN" ? " (भारतीय समय)" : " IST")
  );
}

export type RecordRow = Data["tickets"][number];
export const day = (value: string) => local(value).slice(0, 10);
export const active = (t: Ticket) =>
  ["waiting", "called"].includes(t.procurement_status);
export const today = (now: number) => day(new Date(now).toISOString());
