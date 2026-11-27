import { test } from "node:test";
import assert from "node:assert/strict";
import { endTime, overlaps, shiftDate, timeLabel } from "../lib/utils";
import type { Appointment } from "../types";
const appointment = {
  id: "one",
  appointment_date: "2026-09-12",
  start_time: "10:00",
  end_time: "11:00",
  status: "Confirmed",
} as Appointment;
test("service duration calculates end time and disallows midnight wrapping", () => {
  assert.equal(endTime("10:00", 60), "11:00");
  assert.equal(endTime("10:45", 30), "11:15");
  assert.throws(() => endTime("23:30", 60));
  assert.throws(() => endTime("23:00", 60));
});
test("overlap detection allows adjacent times and excludes cancellations", () => {
  assert.equal(
    overlaps({ ...appointment, id: "two", start_time: "10:30" }, [appointment]),
    true,
  );
  assert.equal(
    overlaps(
      { ...appointment, id: "two", start_time: "11:00", end_time: "12:00" },
      [appointment],
    ),
    false,
  );
  assert.equal(
    overlaps({ ...appointment, id: "two", status: "Cancelled" }, [appointment]),
    false,
  );
  assert.equal(overlaps(appointment, [appointment]), false);
  assert.equal(
    overlaps({ ...appointment, id: "two", appointment_date: "2026-09-13" }, [
      appointment,
    ]),
    false,
  );
});
test("date navigation crosses years and displays 12-hour times", () => {
  assert.equal(shiftDate("2026-12-31", 1), "2027-01-01");
  assert.equal(timeLabel("00:15:00"), "12:15 AM");
  assert.equal(timeLabel("12:30:00"), "12:30 PM");
});

