// Run only against the configured project with credentials in ignored .env.test.local.
const fs = require("node:fs");
const assert = require("node:assert/strict");
const { createClient } = require("@supabase/supabase-js");
function readEnv(path) {
  return fs.existsSync(path)
    ? Object.fromEntries(
        fs
          .readFileSync(path, "utf8")
          .split(/\r?\n/)
          .filter((l) => l && !l.startsWith("#"))
          .map((l) => {
            const i = l.indexOf("=");
            return [
              l.slice(0, i),
              l
                .slice(i + 1)
                .trim()
                .replace(/^(["'])(.*)\1$/, "$2"),
            ];
          }),
      )
    : {};
}
const env = { ...readEnv(".env.local"), ...readEnv(".env.test.local") };
const accounts = [
  {
    email: "ishan.thathsara2@gmail.com",
    role: "admin",
    password: env.SUPABASE_TEST_ADMIN_PASSWORD,
  },
  {
    email: "glowaestheticsbyvinu@gmail.com",
    role: "receptionist",
    password: env.SUPABASE_TEST_RECEPTIONIST_PASSWORD,
  },
];
function ok(result) {
  if (result.error)
    throw new Error(result.error.code + ": " + result.error.message);
  return result.data;
}
async function apiChecks(account) {
  const db = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const auth = ok(
    await db.auth.signInWithPassword({
      email: account.email,
      password: account.password,
    }),
  );
  assert.equal(
    ok(await db.from("profiles").select("role").eq("id", auth.user.id).single())
      .role,
    account.role,
  );
  assert.equal(ok(await db.rpc("is_staff")), true);
  assert.equal(ok(await db.rpc("is_admin")), account.role === "admin");
  const denied = await db
    .from("profiles")
    .update({ role: account.role === "admin" ? "receptionist" : "admin" })
    .eq("id", auth.user.id);
  assert.ok(denied.error, "Role edits must be denied");
  const ids = { appointments: [], customers: [], services: [] };
  const run = "Connection test " + Date.now();
  try {
    const service = ok(
      await db
        .from("services")
        .insert({
          name: run,
          duration_minutes: 30,
          price: 1234,
          is_active: true,
        })
        .select()
        .single(),
    );
    ids.services.push(service.id);
    const customer = ok(
      await db
        .from("customers")
        .insert({ full_name: run, phone: "TEST-" + Date.now() })
        .select()
        .single(),
    );
    ids.customers.push(customer.id);
    ok(
      await db
        .from("customers")
        .update({ notes: "Connection test update" })
        .eq("id", customer.id),
    );
    assert.equal(
      ok(
        await db
          .from("customers")
          .select("notes")
          .eq("id", customer.id)
          .single(),
      ).notes,
      "Connection test update",
    );
    let date = "2098-12-15";
    for (let day = 15; day <= 28; day++) {
      const candidate = "2098-12-" + day;
      if (
        ok(
          await db
            .from("appointments")
            .select("id")
            .eq("appointment_date", candidate),
        ).length === 0
      ) {
        date = candidate;
        break;
      }
    }
    const booking = {
      customer_id: customer.id,
      service_id: service.id,
      items: [{ kind: "treatment", service_id: service.id, name: service.name,
        quantity: 1, unit_price: Number(service.price), duration_minutes: service.duration_minutes }],
      appointment_date: date,
      start_time: "09:00",
      end_time: "09:01",
      status: "Confirmed",
    };
    const first = ok(
      await db.from("appointments").insert(booking).select().single(),
    );
    ids.appointments.push(first.id);
    assert.equal(
      first.end_time.slice(0, 5),
      "09:30",
      "DB must derive end time",
    );
    const readBooking = async () =>
      ok(
        await db
          .from("appointments")
          .select("end_time")
          .eq("id", first.id)
          .single(),
      );
    ok(
      await db
        .from("services")
        .update({ duration_minutes: 20 })
        .eq("id", service.id),
    );
    assert.equal(
      (await readBooking()).end_time.slice(0, 5),
      "09:20",
      "Service edits must update upcoming booking duration",
    );
    ok(
      await db
        .from("services")
        .update({ duration_minutes: 30 })
        .eq("id", service.id),
    );
    assert.equal((await readBooking()).end_time.slice(0, 5), "09:30");
    const overlap = await db
      .from("appointments")
      .insert({ ...booking, start_time: "09:15", end_time: "09:45" })
      .select()
      .single();
    if (overlap.data) ids.appointments.push(overlap.data.id);
    assert.equal(
      overlap.error?.code,
      "23P01",
      "Overlapping booking must be rejected",
    );
    const adjacent = ok(
      await db
        .from("appointments")
        .insert({ ...booking, start_time: "09:30", end_time: "10:00" })
        .select()
        .single(),
    );
    ids.appointments.push(adjacent.id);
    const conflictingDuration = await db
      .from("services")
      .update({ duration_minutes: 45 })
      .eq("id", service.id);
    assert.equal(
      conflictingDuration.error?.code,
      "23P01",
      "Duration edits must reject overlaps",
    );
    assert.equal(
      (await readBooking()).end_time.slice(0, 5),
      "09:30",
      "Rejected duration edits must roll back bookings",
    );
    assert.equal(
      Number(
        ok(
          await db
            .from("services")
            .select("duration_minutes")
            .eq("id", service.id)
            .single(),
        ).duration_minutes,
      ),
      30,
      "Rejected duration edits must roll back the service",
    );
    ok(
      await db
        .from("appointments")
        .update({ status: "Cancelled" })
        .eq("id", first.id),
    );
    const replacement = ok(
      await db
        .from("appointments")
        .insert({ ...booking, status: "Completed" })
        .select()
        .single(),
    );
    ids.appointments.push(replacement.id);
    const completed = ok(
      await db
        .from("appointments")
        .select("*,services(price)")
        .eq("id", replacement.id)
        .single(),
    );
    assert.equal(completed.status, "Completed");
    assert.equal(Number(completed.services.price), 1234);
    const settings = ok(
      await db.from("business_settings").select("*").single(),
    );
    ok(
      await db
        .from("business_settings")
        .update({ business_name: settings.business_name })
        .eq("id", settings.id),
    );
    console.log(
      "PASS " +
        account.role +
        ": login, profile, staff/admin checks, blocked role edits, CRUD, duration trigger, overlap rejection, adjacent booking, cancellation/rebooking, completed income, settings access",
    );
  } finally {
    const cleanupErrors = [];
    for (const table of ["appointments", "customers", "services"])
      if (ids[table].length) {
        const result = await db.from(table).delete().in("id", ids[table]);
        if (result.error)
          cleanupErrors.push(table + ": " + result.error.message);
      }
    await db.auth.signOut();
    if (cleanupErrors.length)
      throw new Error("Test cleanup failed: " + cleanupErrors.join("; "));
    console.log(
      "PASS " + account.role + ": removed only records created by this test",
    );
  }
}
async function browserChecks() {
  const { chromium } = require("playwright");
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    for (const account of accounts) {
      const context = await browser.newContext();
      const page = await context.newPage();
      try {
        await page.goto("http://localhost:3000/login");
        await page.getByLabel("Email address").fill(account.email);
        await page.getByLabel("Password").fill(account.password);
        await page
          .getByRole("button", { name: "Sign in", exact: true })
          .click();
        await page
          .getByRole("heading", { name: "A beautiful day starts here." })
          .waitFor();
        for (const name of ["Customers", "Services", "Calendar", "Settings"])
          assert.equal(
            await page.getByRole("link", { name, exact: true }).count(),
            1,
          );
        assert.equal(
          await page
            .getByRole("link", { name: "Revenue", exact: true })
            .count(),
          account.role === "admin" ? 1 : 0,
        );
        await page.goto("http://localhost:3000/revenue");
        if (account.role === "admin") {
          await page
            .getByRole("heading", { name: "Revenue", exact: true })
            .waitFor();
          assert.equal(
            await page.locator(".income-chart.weekly .income-column").count(),
            7,
          );
          const promise = page.waitForEvent("download");
          await page.getByRole("button", { name: "Export Excel" }).click();
          const file = await promise;
          assert.match(file.suggestedFilename(), /\.xlsx$/);
        } else {
          await page
            .getByRole("heading", { name: "A beautiful day starts here." })
            .waitFor();
          assert.equal(new URL(page.url()).pathname, "/");
        }
        await page.reload();
        await page
          .getByRole("button", { name: "Log out", exact: true })
          .waitFor();
        await page
          .getByRole("button", { name: "Log out", exact: true })
          .click();
        await page.getByRole("heading", { name: "Welcome back." }).waitFor();
        await page.goto("http://localhost:3000/revenue");
        await page.getByRole("heading", { name: "Welcome back." }).waitFor();
        console.log(
          "PASS " +
            account.role +
            ": browser login, navigation, direct revenue URL, session refresh, logout" +
            (account.role === "admin" ? ", charts and Excel download" : ""),
        );
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
}
(async () => {
  if (accounts.some((a) => !a.password))
    throw new Error(
      "Add both test account passwords to ignored .env.test.local before running live role checks.",
    );
  for (const account of accounts) await apiChecks(account);
  await browserChecks();
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
