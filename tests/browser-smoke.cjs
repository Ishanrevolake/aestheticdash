const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1050 },
      colorScheme: "light",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const base = process.env.TEST_URL || "http://localhost:3000";
    await page.addInitScript(() =>
      localStorage.setItem(
        "aurea-demo-v1",
        '{"customers":[{"full_name":"Old sample"}]}',
      ),
    );
    await page.goto(base);
    await page.getByRole("heading", { name: "Welcome back." }).waitFor();
    assert.equal(new URL(page.url()).pathname, "/login");
    await page.waitForFunction(
      () => localStorage.getItem("aurea-demo-v1") === null,
    );
    assert.equal(
      await page.evaluate(() => localStorage.getItem("aurea-demo-v1")),
      null,
    );
    assert.equal(
      await page
        .getByRole("button", { name: "Explore demo workspace" })
        .count(),
      0,
    );
    await page.getByLabel("Email address").fill("admin@example.com");
    await page.getByLabel("Password", { exact: true }).fill("test-only-value");
    await page
      .getByRole("button", { name: "Show password", exact: true })
      .click();
    assert.equal(
      await page.getByLabel("Password", { exact: true }).getAttribute("type"),
      "text",
    );
    assert.equal(
      await page.getByLabel("Password", { exact: true }).inputValue(),
      "test-only-value",
    );
    await page
      .getByRole("button", { name: "Hide password", exact: true })
      .click();
    assert.equal(
      await page.getByLabel("Password", { exact: true }).getAttribute("type"),
      "password",
    );
    assert.equal(new URL(page.url()).pathname, "/login");
    await page.getByRole("button", { name: "Switch to dark mode" }).click();
    await page.reload();
    await page.getByRole("button", { name: "Switch to light mode" }).waitFor();
    for (const path of [
      "/revenue",
      "/customers",
      "/appointments",
      "/settings",
    ]) {
      await page.goto(base + path);
      await page.getByRole("heading", { name: "Welcome back." }).waitFor();
      assert.equal(new URL(page.url()).pathname, "/login");
    }
    require("node:fs").mkdirSync("test-results", { recursive: true });
    await page.screenshot({
      path: "test-results/login-auth-desktop.png",
      fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    await page.screenshot({
      path: "test-results/login-auth-mobile.png",
      fullPage: true,
    });
    assert.deepEqual(errors, []);
    console.log(
      "Login checks passed: protected redirects, no demo data, theme persistence, desktop/mobile layout. Live Auth/RLS tests await Supabase connection.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
