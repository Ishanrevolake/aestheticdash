import type { Appointment } from "@/types";
export const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export const money = (n: number) => `LKR ${Number(n).toLocaleString("en-LK")}`;
export const dateLabel = (s: string) =>
  new Date(s + "T12:00:00+05:30").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Colombo",
  });
export const timeLabel = (s: string) => {
  const [h, m] = s.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
export function endTime(start: string, duration: number) {
  const [h, m] = start.split(":").map(Number);
  const total = h * 60 + m + duration;
  if (total >= 1440)
    throw new Error("Appointments must finish before midnight.");
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}
export function overlaps(
  a: Pick<
    Appointment,
    "id" | "appointment_date" | "start_time" | "end_time" | "status"
  >,
  items: Appointment[],
) {
  return (
    a.start_time.slice(0, 5) !== a.end_time.slice(0, 5) &&
    !["Cancelled", "No Show"].includes(a.status) &&
    items.some(
      (b) =>
        b.id !== a.id &&
        b.start_time.slice(0, 5) !== b.end_time.slice(0, 5) &&
        b.appointment_date === a.appointment_date &&
        !["Cancelled", "No Show"].includes(b.status) &&
        a.start_time.slice(0, 5) < b.end_time.slice(0, 5) &&
        a.end_time.slice(0, 5) > b.start_time.slice(0, 5),
    )
  );
}
export const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join("");
export function shiftDate(value: string, days: number) {
  const d = new Date(value + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function shiftMonth(value: string, direction: number) {
  const d = new Date(value.slice(0, 7) + "-01T12:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + direction);
  return d.toISOString().slice(0, 10);
}
