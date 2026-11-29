import { test } from "node:test";
import assert from "node:assert/strict";
import {
  appointmentItems,
  itemsDuration,
  itemsLabel,
  itemsTotal,
} from "../lib/appointment-items";
import { revenueReport } from "../lib/revenue";
import { overlaps, endTime } from "../lib/utils";
import { seed } from "./fixtures/data";
import type { AppointmentItem } from "../types";

const items: AppointmentItem[] = [
  {
    kind: "treatment",
    service_id: "service-0",
    name: "Facial",
    quantity: 1,
    unit_price: 5000,
    duration_minutes: 60,
  },
  {
    kind: "treatment",
    service_id: "service-1",
    name: "LED",
    quantity: 1,
    unit_price: 2000,
    duration_minutes: 30,
  },
  {
    kind: "product",
    service_id: null,
    name: "Sunscreen",
    quantity: 2,
    unit_price: 1500.25,
    duration_minutes: 0,
  },
];

test("multiple treatments add time while products only add to the total", () => {
  assert.equal(itemsDuration(items), 90);
  assert.equal(endTime("09:00", itemsDuration(items)), "10:30");
  assert.equal(itemsTotal(items), 10000.5);
  assert.equal(itemsLabel(items), "Facial, LED, Sunscreen × 2");
  assert.throws(() => endTime("23:00", itemsDuration(items)));
});

test("saved visit prices survive catalog price changes and include product revenue", () => {
  const data = seed();
  const visit = {
    ...data.appointments[0],
    status: "Completed" as const,
    items,
  };
  data.appointments = [visit];
  data.services[0].price = 99999;
  assert.equal(
    revenueReport(data, visit.appointment_date, "Daily").total,
    10000.5,
  );
  assert.deepEqual(appointmentItems(visit, data.services), items);
  visit.status = "Completed";
  data.appointments = [{ ...visit, status: "Cancelled" }];
  assert.equal(revenueReport(data, visit.appointment_date, "Daily").total, 0);
});

test("product-only sales do not conflict with treatments in either direction", () => {
  const data = seed();
  const treatment = {
    ...data.appointments[0],
    start_time: "09:00",
    end_time: "10:30",
  };
  const sale = {
    ...treatment,
    id: "sale",
    service_id: null,
    customer_id: null,
    start_time: "09:30",
    end_time: "09:30",
    items: [items[2]],
  };
  assert.equal(overlaps(sale, [treatment]), false);
  assert.equal(overlaps(treatment, [sale]), false);
  data.appointments = [sale];
  assert.equal(
    revenueReport(data, sale.appointment_date, "Daily").total,
    3000.5,
  );
});

test("legacy appointments retain a readable treatment fallback", () => {
  const data = seed();
  const result = appointmentItems(data.appointments[0], data.services);
  assert.equal(result.length, 1);
  assert.equal(result[0].name, data.services[0].name);
});
