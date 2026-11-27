const fs = require("node:fs");
const { createClient } = require("@supabase/supabase-js");
const assert = require("node:assert/strict");
const env = Object.fromEntries(
  fs
    .readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i), l.slice(i + 1).trim()];
    }),
);
(async () => {
  const client = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  for (const table of [
    "profiles",
    "customers",
    "services",
    "appointments",
    "business_settings",
  ]) {
    const { data, error } = await client.from(table).select("*").limit(1);
    if (error) throw new Error(table + ": " + error.code + " " + error.message);
    assert.equal(
      data.length,
      0,
      table + " must hide all records from anonymous requests",
    );
    console.log(
      "PASS: " + table + " exists and returns no rows to anonymous callers",
    );
  }
  for (const name of ["is_staff", "is_admin"]) {
    const { data, error } = await client.rpc(name);
    assert.ok(
      error || data === false,
      name + " must not grant anonymous access",
    );
    console.log(
      "PASS: " +
        name +
        " grants no anonymous access (" +
        (error ? error.code : "false") +
        ")",
    );
  }
  const r = await client.auth.signInWithPassword({
    email: "connection-check-invalid@example.invalid",
    password: "invalid-test-password",
  });
  assert.ok(r.error);
  assert.equal(r.error.status, 400);
  console.log("PASS: Auth responds and rejects invalid credentials");
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
