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
  const [centers, slots, tickets, notices, farmers, stats] = await Promise.all([
    get<Center[]>("/centers"),
    get<Slot[]>("/slots"),
    get<Ticket[]>(admin ? "/admin/bookings" : "/bookings"),
    get<Notice[]>("/notifications"),
    admin ? get<User[]>("/admin/farmers") : [],
    admin ? get<Record<string, number>>("/admin/stats") : {},
  ]);
  const queues = admin
    ? []
    : await Promise.all(
        tickets
          .filter(
            (t) =>
              t.procurement_status !== "rejected" &&
              t.payment_status !== "paid",
          )
          .map((t) => get<Queue>("/bookings/" + t.id + "/queue")),
      );
  return {
    centers,
    slots,
    tickets,
    notices,
    farmers,
    stats,
    queues,
    now: Date.now(),
  };
}
export type Data = Awaited<ReturnType<typeof load>>;
export const local = (value: string) =>
  new Date(Date.parse(value) + 19800000).toISOString().slice(0, 16);
export const date = (value: string) =>
  new Date(value).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
export function schedule(slot: Slot) {
  return (
    date(slot.starts_at) +
    " – " +
    (local(slot.starts_at).slice(0, 10) === local(slot.ends_at).slice(0, 10)
      ? date(slot.ends_at).split(", ").pop()
      : date(slot.ends_at)) +
    " IST"
  );
}
