const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1050 },
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const base = process.env.TEST_URL || "http://localhost:3000";
  await page.goto(base);
  await page
    .getByRole("heading", { name: "A beautiful day starts here." })
    .waitFor();
  await page.evaluate(() => localStorage.removeItem("aurea-demo-v1"));
  await page.reload();
  await page
    .getByRole("heading", { name: "A beautiful day starts here." })
    .waitFor();
  fs.mkdirSync("test-results", { recursive: true });
  await page.screenshot({
    path: "test-results/dashboard-desktop.png",
    fullPage: true,
  });

  await page.getByRole("link", { name: "Customers", exact: true }).click();
  await page.getByRole("button", { name: "Add Customer", exact: true }).click();
  await page.getByLabel("Full name *", { exact: true }).fill("Test Customer");
  await page.getByLabel("Mobile number *").fill("+94 77 987 6543");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByRole("link", { name: "TC Test Customer" }).waitFor();
  await page.getByPlaceholder("Search customers by name or phone…").fill("987");
  await page.getByRole("link", { name: "TC Test Customer" }).click();
  await page
    .getByRole("heading", { name: "Test Customer", exact: true })
    .first()
    .waitFor();
  await page
    .getByRole("button", { name: "New Appointment", exact: true })
    .click();
  assert.notEqual(
    await page.getByLabel("Customer *", { exact: true }).inputValue(),
    "",
  );
  await page
    .getByLabel("Service *", { exact: true })
    .selectOption({ label: "Skin Consultation" });
  await page.getByLabel("Appointment date *").fill("2027-04-20");
  await page.getByLabel("Start time *").fill("09:00");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page
    .getByRole("button", { name: "New Appointment", exact: true })
    .click();
  await page
    .getByLabel("Service *", { exact: true })
    .selectOption({ label: "Skin Consultation" });
  await page.getByLabel("Appointment date *").fill("2027-04-20");
  await page.getByLabel("Start time *").fill("09:15");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page
    .getByRole("alert")
    .filter({ hasText: "overlaps another appointment" })
    .waitFor();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.getByRole("button", { name: "View appointment" }).click();
  await page.getByRole("heading", { name: "Appointment details" }).waitFor();
  await page
    .getByRole("button", { name: "Cancel appointment", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.getByRole("cell", { name: "Cancelled", exact: true }).waitFor();
  await page
    .getByRole("button", { name: "New Appointment", exact: true })
    .click();
  await page.getByRole("button", { name: "Add a new customer" }).click();
  await page.getByLabel("Full name", { exact: true }).fill("Quick Customer");
  await page.getByLabel("Mobile number", { exact: true }).fill("0777777777");
  await page.getByRole("button", { name: "Add customer", exact: true }).click();
  await page.waitForFunction(() =>
    document
      .querySelector('select[name="customer_id"]')
      ?.selectedOptions[0]?.textContent.includes("Quick Customer"),
  );
  await page
    .getByLabel("Service *", { exact: true })
    .selectOption({ label: "Skin Consultation" });
  await page.getByLabel("Appointment date *").fill("2027-04-20");
  await page.getByLabel("Start time *").fill("09:00");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });

  await page.getByRole("link", { name: "Calendar", exact: true }).click();
  for (const view of ["Day", "Month", "Week"]) {
    await page.getByRole("button", { name: view, exact: true }).click();
    assert.equal(
      await page.locator(".calendar-day").count(),
      view === "Day" ? 1 : view === "Month" ? 42 : 7,
    );
  }
  await page.getByRole("link", { name: "Services", exact: true }).click();
  await page.getByRole("button", { name: "Add Service", exact: true }).click();
  await page.getByLabel("Service name *").fill("Test Treatment");
  await page.getByLabel("Category *").fill("Facials");
  await page.getByLabel("Price (LKR) *").fill("5500");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page
    .getByRole("heading", { name: "Test Treatment", exact: true })
    .waitFor();
  await page.getByRole("button", { name: "Delete Test Treatment" }).click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await page
    .getByRole("heading", { name: "Test Treatment", exact: true })
    .waitFor({ state: "hidden" });
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await page.getByLabel("Business phone").fill("+94 11 234 5678");
  await page.getByRole("button", { name: "Save settings" }).click();
  await page.reload();
  await page.getByLabel("Business phone").waitFor();
  assert.equal(
    await page.getByLabel("Business phone").inputValue(),
    "+94 11 234 5678",
  );

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base);
  await page
    .getByRole("heading", { name: "A beautiful day starts here." })
    .waitFor();
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
    true,
  );
  await page.screenshot({
    path: "test-results/dashboard-mobile.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("link", { name: "Customers", exact: true }).click();
  await page.getByRole("heading", { name: "Customers", exact: true }).waitFor();
  assert.equal(await page.locator(".sidebar.open").count(), 0);
  assert.deepEqual(errors, []);
  await browser.close();
  console.log(
    "Browser smoke passed: customer creation, preselected booking, cancellation confirmation, calendar views, service CRUD, settings persistence, mobile navigation, no browser errors.",
  );
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
