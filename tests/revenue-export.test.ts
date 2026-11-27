import { test } from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { createRevenueWorkbook } from "../lib/revenue-export";
import { seed } from "./fixtures/data";
import { today } from "../lib/utils";
import { revenueReport } from "../lib/revenue";

test("Excel export round-trips real XLSX with matching totals and literal customer names", async () => {
  const data = seed();
  data.customers[0].full_name = '=HYPERLINK("https://example.com")';
  const workbook = await createRevenueWorkbook(data, today(), "Monthly");
  const loaded = new ExcelJS.Workbook();
  await loaded.xlsx.load(await workbook.xlsx.writeBuffer());
  assert.equal(loaded.worksheets.length, 4);
  assert.equal(
    loaded.getWorksheet("Summary")!.getCell("B11").value,
    revenueReport(data, today(), "Monthly").total,
  );
  assert.equal(loaded.getWorksheet("Weekly daily totals")!.rowCount, 9);
  const details = loaded.getWorksheet("Appointments")!;
  const values = details.getColumn(3).values;
  assert.ok(values.includes(data.customers[0].full_name));
  assert.equal(
    details.lastRow!.getCell(6).result,
    revenueReport(data, today(), "Monthly").total,
  );
});

test("empty period Excel export has a numeric zero total", async () => {
  const workbook = await createRevenueWorkbook(seed(), "2030-01-01", "Daily");
  assert.equal(
    workbook.getWorksheet("Appointments")!.lastRow!.getCell(6).value,
    0,
  );
});
