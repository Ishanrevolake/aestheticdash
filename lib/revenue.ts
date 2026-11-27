import type { Data } from "@/types";
import { shiftDate } from "./utils";

export type RevenuePeriod = "Daily" | "Weekly" | "Monthly";
export function revenueDailyTotals(
  data: Data,
  date: string,
  period: RevenuePeriod,
) {
  const report = revenueReport(data, date, period);
  const totals = new Map<string, number>();
  for (const row of report.rows)
    totals.set(
      row.appointment_date,
      (totals.get(row.appointment_date) || 0) + row.amount,
    );
  const days: { date: string; amount: number }[] = [];
  for (let day = report.start; day <= report.end; day = shiftDate(day, 1))
    days.push({ date: day, amount: totals.get(day) || 0 });
  return days;
}
export function revenueRange(date: string, period: RevenuePeriod) {
  if (period === "Weekly") {
    const weekday = new Date(date + "T12:00:00Z").getUTCDay();
    const start = shiftDate(date, -((weekday + 6) % 7));
    return { start, end: shiftDate(start, 6) };
  }
  if (period === "Monthly") {
    const start = date.slice(0, 7) + "-01";
    const d = new Date(date + "T12:00:00Z");
    d.setUTCMonth(d.getUTCMonth() + 1, 0);
    return { start, end: d.toISOString().slice(0, 10) };
  }
  return { start: date, end: date };
}

export function revenueReport(data: Data, date: string, period: RevenuePeriod) {
  const { start, end } = revenueRange(date, period);
  const rows = data.appointments
    .filter(
      (a) =>
        a.status === "Completed" &&
        a.appointment_date >= start &&
        a.appointment_date <= end,
    )
    .map((a) => {
      const service = data.services.find((s) => s.id === a.service_id);
      return {
        ...a,
        service: service?.name || "Unavailable service",
        amount: service ? Number(service.price) : 0,
      };
    })
    .sort(
      (a, b) =>
        b.appointment_date.localeCompare(a.appointment_date) ||
        b.start_time.localeCompare(a.start_time),
    );
  return {
    start,
    end,
    rows,
    total: rows.reduce((sum, a) => sum + a.amount, 0),
  };
}
