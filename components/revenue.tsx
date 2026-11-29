"use client";
import { useState } from "react";
import type { Data } from "@/types";
import { revenueReport, type RevenuePeriod } from "@/lib/revenue";
import { today, money, dateLabel } from "@/lib/utils";
import { appointmentItems, itemsTotal } from "@/lib/appointment-items";
import { Field } from "./ui";
import RevenueChart from "./revenue-chart";

export default function Revenue({ data }: { data: Data }) {
  const [date, setDate] = useState(today());
  const [period, setPeriod] = useState<RevenuePeriod>("Daily");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const report = revenueReport(data, date, period);
  const buckets = new Map<string, number>();
  for (const row of report.rows)
    for (const item of appointmentItems(row, data.services))
      buckets.set(
        item.name,
        (buckets.get(item.name) || 0) + itemsTotal([item]),
      );
  const max = Math.max(1, ...buckets.values());
  return (
    <div className="revenue-view">
      <div className="revenue-toolbar">
        <div className="segmented" aria-label="Revenue period">
          {(["Daily", "Weekly", "Monthly"] as const).map((p) => (
            <button
              key={p}
              className={p === period ? "selected" : ""}
              aria-pressed={p === period}
              onClick={() => setPeriod(p)}
            >
              {p}
            </button>
          ))}
        </div>
        <Field label="Revenue date">
          <input
            type="date"
            required
            value={date}
            onChange={(e) => {
              if (e.target.value) setDate(e.target.value);
            }}
          />
        </Field>
        <button
          type="button"
          disabled={exporting}
          onClick={async () => {
            setExporting(true);
            setExportError("");
            try {
              const { downloadRevenueExcel } =
                await import("@/lib/revenue-export");
              await downloadRevenueExcel(data, date, period);
            } catch {
              setExportError("Unable to export revenue. Please try again.");
            } finally {
              setExporting(false);
            }
          }}
        >
          {exporting ? "Exporting…" : "Export Excel"}
        </button>
      </div>
      {exportError && (
        <p className="error" role="alert">
          {exportError}
        </p>
      )}
      <p className="muted revenue-note">
        Completed visits use their saved treatment and product prices. These
        totals are not recorded payments. Older visits without saved items use
        current service prices. Weeks run Monday?Sunday; dates use Asia/Colombo.
      </p>
      <div className="revenue-cards">
        {(["Daily", "Weekly", "Monthly"] as const).map((p) => {
          const r = revenueReport(data, date, p);
          return (
            <section className="panel revenue-card" key={p}>
              <span className="eyebrow">{p} income</span>
              <strong data-testid={`revenue-${p.toLowerCase()}`}>
                {money(r.total)}
              </strong>
              <span className="muted">
                {dateLabel(r.start)}
                {r.start !== r.end && ` – ${dateLabel(r.end)}`}
              </span>
              <small className="muted">{r.rows.length} completed visits</small>
            </section>
          );
        })}
      </div>
      <RevenueChart data={data} date={date} period="Weekly" />
      <RevenueChart data={data} date={date} period="Monthly" />
      <section className="panel revenue-breakdown">
        <h2>{period} revenue by visit items</h2>
        {buckets.size ? (
          [...buckets]
            .sort((a, b) => b[1] - a[1])
            .map(([name, amount]) => (
              <div className="revenue-bar-row" key={name}>
                <div>
                  <span>{name}</span>
                  <strong>{money(amount)}</strong>
                </div>
                <div className="revenue-track">
                  <div style={{ width: `${(amount / max) * 100}%` }} />
                </div>
              </div>
            ))
        ) : (
          <p className="muted">No completed visits in this period.</p>
        )}
      </section>
      <section className="panel revenue-details">
        <div className="revenue-table-heading">
          <h2>Completed visits</h2>
          <strong>{money(report.total)}</strong>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Customer</th>
                <th>Service</th>
                <th>Income</th>
              </tr>
            </thead>
            <tbody>
              {report.rows.map((row) => (
                <tr key={row.id}>
                  <td>{dateLabel(row.appointment_date)}</td>
                  <td>
                    {data.customers.find((c) => c.id === row.customer_id)
                      ?.full_name || "Walk-in customer"}
                  </td>
                  <td>{row.service}</td>
                  <td>{money(row.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!report.rows.length && (
          <p className="muted revenue-empty">
            No income to show for the selected period.
          </p>
        )}
      </section>
    </div>
  );
}
