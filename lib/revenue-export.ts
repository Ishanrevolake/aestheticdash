import ExcelJS from "exceljs";
import type { Data } from "@/types";
import {
  revenueDailyTotals,
  revenueReport,
  type RevenuePeriod,
} from "./revenue";

export async function createRevenueWorkbook(
  data: Data,
  date: string,
  period: RevenuePeriod,
) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Vinu Aesthetic Center";
  const report = revenueReport(data, date, period);
  const summary = workbook.addWorksheet("Summary");
  summary.columns = [
    { width: 26 },
    { width: 26 },
    { width: 22 },
    { width: 22 },
  ];
  summary.addRows([
    ["VINU · Revenue report"],
    ["Selected period", period],
    ["From", report.start],
    ["To", report.end],
    ["Currency / timezone", "LKR / Asia/Colombo"],
    [
      "Basis",
      "Completed visits at saved item prices; legacy visits use current service prices; not recorded payments.",
    ],
    [],
    ["Period", "Income (LKR)", "From", "To"],
    ...(["Daily", "Weekly", "Monthly"] as const).map((p) => {
      const r = revenueReport(data, date, p);
      return [p, r.total, r.start, r.end];
    }),
  ]);
  summary.mergeCells("B6:H6");
  summary.getRow(6).height = 36;
  summary.getCell("B6").alignment = { wrapText: true };
  for (let row = 9; row <= 11; row++)
    summary.getCell(`B${row}`).numFmt = '"LKR "#,##0.00';

  for (const p of ["Weekly", "Monthly"] as const) {
    const sheet = workbook.addWorksheet(`${p} daily totals`);
    sheet.columns = [
      { header: "Date", key: "date", width: 22 },
      { header: "Income (LKR)", key: "income", width: 24 },
    ];
    const days = revenueDailyTotals(data, date, p);
    for (const day of days)
      sheet.addRow([new Date(day.date + "T00:00:00Z"), day.amount]);
    sheet.getColumn(1).numFmt = "dd mmm yyyy";
    sheet.getColumn(2).numFmt = '"LKR "#,##0.00';
    const total = sheet.addRow([
      "Total",
      {
        formula: `SUM(B2:B${days.length + 1})`,
        result: days.reduce((sum, d) => sum + d.amount, 0),
      },
    ]);
    total.font = { bold: true };
    sheet.autoFilter = `A1:B${days.length + 1}`;
  }

  const details = workbook.addWorksheet("Appointments");
  details.columns = [
    { header: "Date", width: 20 },
    { header: "Time", width: 14 },
    { header: "Customer", width: 30 },
    { header: "Service", width: 32 },
    { header: "Status", width: 18 },
    { header: "Income (LKR)", width: 22 },
  ];
  for (const row of report.rows)
    details.addRow([
      new Date(row.appointment_date + "T00:00:00Z"),
      row.start_time.slice(0, 5),
      data.customers.find((c) => c.id === row.customer_id)?.full_name ||
        "Walk-in customer",
      row.service,
      row.status,
      row.amount,
    ]);
  details.getColumn(1).numFmt = "dd mmm yyyy";
  details.getColumn(6).numFmt = '"LKR "#,##0.00';
  const total = details.addRow([
    "Total",
    "",
    "",
    "",
    "",
    report.rows.length
      ? { formula: `SUM(F2:F${report.rows.length + 1})`, result: report.total }
      : 0,
  ]);
  total.font = { bold: true };
  if (report.rows.length) details.autoFilter = `A1:F${report.rows.length + 1}`;
  for (const sheet of workbook.worksheets) {
    sheet.views = [{ state: "frozen", ySplit: sheet === summary ? 8 : 1 }];
    const header = sheet.getRow(sheet === summary ? 8 : 1);
    header.font = { bold: true, color: { argb: "FFFFFFFF" } };
    header.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF885B49" },
    };
    header.height = 26;
  }
  return workbook;
}

export async function downloadRevenueExcel(
  data: Data,
  date: string,
  period: RevenuePeriod,
) {
  const workbook = await createRevenueWorkbook(data, date, period);
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([new Uint8Array(buffer)], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `vinu-revenue-${period.toLowerCase()}-${date}.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
