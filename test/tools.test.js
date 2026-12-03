const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { loadLinks, saveLinks, clean } = require("../src/links");
const { lanAddress, safeName, freePath } = require("../src/phone-drop");

test("links keep only http(s) and name them after the host", () => {
  assert.deepStrictEqual(clean({ url: "https://www.github.com/x" }), { title: "github.com", url: "https://www.github.com/x" });
  assert.strictEqual(clean({ url: "javascript:alert(1)" }), null);
  assert.strictEqual(clean({ url: "file:///C:/x" }), null);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "links-"));
  saveLinks(dir, [{ url: "https://a.com" }, { url: "nope" }]);
  assert.deepStrictEqual(loadLinks(dir), [{ title: "a.com", url: "https://a.com/" }]);
});

test("phone drop picks a private LAN address and safe file names", () => {
  const ifaces = { lo: [{ family: "IPv4", internal: true, address: "127.0.0.1" }], vpn: [{ family: "IPv4", internal: false, address: "8.8.8.8" }], wifi: [{ family: "IPv4", internal: false, address: "192.168.1.20" }] };
  assert.strictEqual(lanAddress(ifaces), "192.168.1.20");
  assert.strictEqual(lanAddress({}), "");
  assert.strictEqual(safeName("../../evil.exe"), "evil.exe");
  assert.strictEqual(safeName('a<b>:"c".txt'), "a_b___c_.txt");
  assert.strictEqual(safeName(".."), "file");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "drop-"));
  fs.writeFileSync(path.join(dir, "a.txt"), "");
  assert.strictEqual(path.basename(freePath(dir, "a.txt")), "a (2).txt");
});

test("links: a failed save throws and keeps the stored list", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "islet-links-"));
  saveLinks(dir, [{ url: "https://a.com" }]);
  fs.mkdirSync(path.join(dir, "links.json.tmp"));
  assert.throws(() => saveLinks(dir, [{ url: "https://b.com" }]));
  assert.deepStrictEqual(loadLinks(dir).map(l => l.url), ["https://a.com/"]);
});

// #361: shortcuts another app already owns are reported, not silently dropped
test("hotkeys that couldn't be registered are named for the tray menu", () => {
  const { hotkeys } = require("../src/hotkeys");
  const owned = new Set(["Control+Alt+N"]);
  const fake = { register: a => !owned.has(a), unregister() {} };
  const warn = console.warn; console.warn = () => {};
  try {
    const keys = hotkeys(fake);
    assert.strictEqual(keys.register("Control+Alt+M", () => {}), true);
    assert.strictEqual(keys.notice(), null);
    assert.strictEqual(keys.register("Control+Alt+N", () => {}), false);
    assert.strictEqual(keys.register("Alt+Space", () => {}), true);
    assert.strictEqual(keys.notice(), "Shortcut taken by another app: Ctrl+Alt+N");
    owned.add("Alt+Space");
    keys.unregister("Alt+Space");
    assert.strictEqual(keys.register("Alt+Space", () => {}), false);
    assert.strictEqual(keys.notice(), "Shortcut taken by another app: Ctrl+Alt+N, Alt+Space");
    keys.forget("Alt+Space"); // search turned off
    owned.delete("Control+Alt+N");
    assert.strictEqual(keys.register("Control+Alt+N", () => {}), true); // the other app let go
    assert.strictEqual(keys.notice(), null);
    assert.strictEqual(hotkeys({ register() { throw new Error("bad accelerator"); } }).register("X", () => {}), false);
  } finally { console.warn = warn; }
});
