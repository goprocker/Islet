const test = require("node:test");
const assert = require("node:assert");
const { checkConfig } = require("../src/config-check");

const DEFAULTS = { userName: "", customPet: "" };

test("a userName that isn't text falls back to the default and is reported (#200)", () => {
  for (const bad of [42, true, ["a"], { a: 1 }, null]) {
    const { config, invalid } = checkConfig({ userName: bad, customPet: bad }, DEFAULTS);
    assert.strictEqual(config.userName, "");
    assert.strictEqual(config.customPet, "");
    assert.deepStrictEqual(invalid.sort(), ["customPet", "userName"]);
  }
});

test("a text userName is kept", () => {
  const { config, invalid } = checkConfig({ userName: "Gopi", customPet: "clawd" }, DEFAULTS);
  assert.strictEqual(config.userName, "Gopi");
  assert.strictEqual(config.customPet, "clawd");
  assert.deepStrictEqual(invalid, []);
});

// #334: a calendar link without its scheme isn't silently erased
test("calendar link: a missing scheme gets https://, junk is refused, empty turns it off", () => {
  const { calendarLink } = require("../src/config-check");
  const g = "calendar.google.com/calendar/ical/me%40example.com/private-abc/basic.ics";
  assert.deepStrictEqual(calendarLink(g), { ok: true, url: "https://" + g });
  assert.deepStrictEqual(calendarLink(`  "https://${g}" `), { ok: true, url: "https://" + g });
  assert.deepStrictEqual(calendarLink("webcal://p01-caldav.icloud.com/published/2/abc"), { ok: true, url: "https://p01-caldav.icloud.com/published/2/abc" });
  assert.deepStrictEqual(calendarLink("http://example.com/cal.ics"), { ok: true, url: "http://example.com/cal.ics" });
  assert.deepStrictEqual(calendarLink(""), { ok: true, url: "" });
  assert.deepStrictEqual(calendarLink("   "), { ok: true, url: "" });
  for (const bad of ["my calendar", "ftp://example.com/cal.ics", "javascript:alert(1)", "localhost", "https://exa mple.com/x", 42]) {
    const r = calendarLink(bad);
    assert.strictEqual(r.ok, bad === 42, String(bad)); // a non-string is treated as empty
    if (!r.ok) assert.match(r.error, /previous one was kept/);
  }
});
