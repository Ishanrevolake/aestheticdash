import type { Data } from "@/types";
import { revenueDailyTotals, revenueRange } from "@/lib/revenue";
import { dateLabel, money } from "@/lib/utils";

export default function RevenueChart({
  data,
  date,
  period,
}: {
  data: Data;
  date: string;
  period: "Weekly" | "Monthly";
}) {
  const days = revenueDailyTotals(data, date, period);
  const { start, end } = revenueRange(date, period);
  const peak = Math.max(1, ...days.map((d) => d.amount));
  return (
    <section
      className="panel revenue-time-chart"
      aria-label={`${period} income bar chart`}
    >
      <div className="revenue-table-heading">
        <div>
          <h2>{period} income</h2>
          <p className="muted">
            {dateLabel(start)} – {dateLabel(end)} · LKR per day
          </p>
        </div>
      </div>
      <div className="income-chart-scroll">
        <div className={`income-chart ${period.toLowerCase()}`}>
          {days.map((day) => (
            <div className="income-column" key={day.date}>
              <div className="income-bar-space">
                <div
                  className="income-bar"
                  style={{
                    height: `${(day.amount / peak) * 100}%`,
                    minHeight: day.amount ? 3 : 0,
                  }}
                  tabIndex={0}
                  role="img"
                  aria-label={`${dateLabel(day.date)}: ${money(day.amount)}`}
                  title={`${dateLabel(day.date)}: ${money(day.amount)}`}
                >
                  <span className="income-tooltip">
                    {dateLabel(day.date)}
                    <br />
                    {money(day.amount)}
                  </span>
                </div>
              </div>
              <span className="income-axis">
                {period === "Weekly"
                  ? new Date(day.date + "T12:00:00Z").toLocaleDateString(
                      "en-GB",
                      { weekday: "short", timeZone: "UTC" },
                    )
                  : Number(day.date.slice(-2))}
              </span>
              {period === "Weekly" && (
                <small className="muted">
                  {new Intl.NumberFormat("en", {
                    notation: "compact",
                    maximumFractionDigits: 1,
                  }).format(day.amount)}
                </small>
              )}
            </div>
          ))}
        </div>
      </div>
      <p className="muted chart-help">
        {days.every((d) => d.amount === 0)
          ? "No completed appointment income for this period."
          : "Hover or focus a bar to see its income."}
        {period === "Monthly" &&
          " Scroll horizontally to view all dates on smaller screens."}
      </p>
    </section>
  );
}
