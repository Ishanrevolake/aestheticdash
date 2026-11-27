import { test } from "node:test";
import assert from "node:assert/strict";
import {
  revenueRange,
  revenueReport,
  revenueDailyTotals,
} from "../lib/revenue";
import { seed } from "./fixtures/data";

test("revenue periods handle Monday boundaries, leap years and year rollover", () => {
  assert.deepEqual(revenueRange("2027-01-03", "Weekly"), {
    start: "2026-12-28",
    end: "2027-01-03",
  });
  assert.deepEqual(revenueRange("2028-02-15", "Monthly"), {
    start: "2028-02-01",
    end: "2028-02-29",
  });
  assert.deepEqual(revenueRange("2026-12-31", "Monthly"), {
    start: "2026-12-01",
    end: "2026-12-31",
  });
});

test("revenue includes only completed visits within the chosen period", () => {
  const data = seed();
  const base = data.appointments[0];
  data.appointments = [
    { ...base, id: "a", appointment_date: "2026-11-28", status: "Completed" },
    { ...base, id: "b", appointment_date: "2026-11-27", status: "Completed" },
    { ...base, id: "c", appointment_date: "2026-11-28", status: "Cancelled" },
    { ...base, id: "d", appointment_date: "2026-11-28", status: "Confirmed" },
    { ...base, id: "e", appointment_date: "2026-10-28", status: "Completed" },
  ];
  const price = data.services.find((s) => s.id === base.service_id)!.price;
  assert.equal(revenueReport(data, "2026-11-28", "Daily").total, price);
  assert.equal(revenueReport(data, "2026-11-28", "Weekly").total, price * 2);
  assert.equal(revenueReport(data, "2026-11-28", "Monthly").total, price * 2);
  assert.equal(revenueReport(data, "2027-01-01", "Daily").total, 0);
  const weekly = revenueDailyTotals(data, "2026-11-28", "Weekly");
  assert.equal(weekly.length, 7);
  assert.equal(weekly[0].date, "2026-11-23");
  assert.equal(weekly[0].amount, 0);
  assert.equal(
    weekly.reduce((sum, d) => sum + d.amount, 0),
    price * 2,
  );
  assert.equal(revenueDailyTotals(data, "2028-02-01", "Monthly").length, 29);
});
