const test = require("node:test");
const assert = require("node:assert");
const { missedLog } = require("../src/missed");

test("nothing held back: no summary", () => {
  assert.strictEqual(missedLog().take(), null);
});
test("counts per app, busiest first, and starts again after take()", () => {
  const m = missedLog();
  for (const a of ["Teams", "WhatsApp", "WhatsApp", "Outlook", "Slack"]) m.add(a);
  assert.deepStrictEqual(m.take(), { count: 5, apps: ["WhatsApp", "Teams", "Outlook"], text: "5 notifications from WhatsApp, Teams, Outlook and 1 more" });
  assert.strictEqual(m.take(), null);
});
test("one notification reads in the singular; no app name still counts", () => {
  const m = missedLog();
  m.add("");
  assert.strictEqual(m.take().text, "1 notification from An app");
});

// #343: a batch from one source (GitHub) counts every item, and an empty batch adds nothing
test("a batch counts every item; zero or junk counts add nothing", () => {
  const m = missedLog();
  m.add("GitHub", 3); m.add("WhatsApp"); m.add("GitHub", 0); m.add("GitHub", -2); m.add("GitHub", 1.5);
  assert.deepStrictEqual(m.take(), { count: 4, apps: ["GitHub", "WhatsApp"], text: "4 notifications from GitHub, WhatsApp" });
  m.add("GitHub", 0);
  assert.strictEqual(m.take(), null);
});

test("GitHub items that arrive during Do Not Disturb are counted, and still sent to the notch", () => {
  // the real wiring from main.js, run with stand-ins for its services
  const fs = require("fs"), path = require("path"), vm = require("vm");
  const src = fs.readFileSync(path.join(__dirname, "../src/main.js"), "utf8");
  const code = src.slice(src.indexOf("if (config.githubNotify !== false)"), src.indexOf("startDevices();", src.indexOf("if (config.githubNotify !== false)")));
  let dnd = true, onList, onLive;
  const sent = [], missed = missedLog();
  vm.runInNewContext(code, {
    config: {}, knownCwds: new Set(), missed, dndActive: () => dnd, send: (ch, d) => sent.push(ch),
    githubNotify: { start: fn => { onList = fn; } }, ghActivity: { start: (_, fn) => { onLive = fn; } },
  });
  onList([{ id: "1" }, { id: "2" }]);
  onLive({ live: [], finished: [{ state: "pass" }, { state: "skip" }, { state: "fail" }] });
  dnd = false;
  onList([{ id: "3" }]); // not held back: not counted
  assert.deepStrictEqual(sent, ["github", "ghLive", "github"]);
  assert.strictEqual(missed.take().text, "4 notifications from GitHub");
});
