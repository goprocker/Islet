// Quick Settings panel: which tiles exist and how a reading becomes tile state.
// A tile is {id, label, kind: "radio"|"settings"|"captions", ...}; the panel also has volume and brightness sliders.
const TILES = [
  { id: "wifi", label: "Wi-Fi", kind: "radio" },
  { id: "bluetooth", label: "Bluetooth", kind: "radio" },
  { id: "airplane", label: "Airplane mode", kind: "radio" },
  { id: "accessibility", label: "Accessibility", kind: "settings", uri: "ms-settings:easeofaccess" },
  { id: "saver", label: "Energy saver", kind: "settings", uri: "ms-settings:batterysaver" },
  { id: "captions", label: "Live captions", kind: "captions" },
  { id: "lid", label: "Lid awake", kind: "lid" },
];

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const num = v => (typeof v === "number" && Number.isFinite(v) ? v : null);

// radios: {wifi: "On", bluetooth: "Off", airplane: false} from radios.ps1 (a missing radio is absent);
// levels: {vol, mute, bright} from quickset.ps1. Either may be null when its script failed.
// lid: whether "Lid awake" is on (undefined when not asked).
function state(radios, levels, lid) {
  const r = radios && typeof radios === "object" ? radios : {};
  const l = levels && typeof levels === "object" ? levels : {};
  const vol = num(l.vol), bright = num(l.bright);
  return {
    wifi: r.wifi === undefined ? null : r.wifi === "On",
    bluetooth: r.bluetooth === undefined ? null : r.bluetooth === "On",
    airplane: typeof r.airplane === "boolean" ? r.airplane : null,
    vol: vol === null ? null : clamp(vol, 0, 1),
    mute: !!l.mute,
    bright: bright === null ? null : clamp(bright, 0, 100),
    lid: typeof lid === "boolean" ? lid : null,
  };
}

// what the panel may ask main to do; anything else is dropped. Returns a normalised action or null.
function action(kind, value) {
  if (kind === "wifi" || kind === "bluetooth" || kind === "captions" || kind === "lid") return { kind };
  // airplane mode on means every radio off, so radios.ps1 gets the opposite state
  if (kind === "airplane") return { kind, on: !!value, radios: value ? "off" : "on" };
  if (kind === "mute") return { kind, on: !!value };
  if (kind === "vol") { const v = num(value); return v === null ? null : { kind, value: clamp(v, 0, 1) }; }
  if (kind === "bright") { const v = num(value); return v === null ? null : { kind, value: Math.round(clamp(v, 0, 100)) }; }
  const tile = TILES.find(t => t.id === kind && t.kind === "settings");
  return tile ? { kind, uri: tile.uri } : null;
}

// What to say after "radios.ps1 toggle <kind>" from search (#359). "No Wi-Fi found" only
// when the script itself says the radio is missing; any other failure (scripts blocked by
// policy, a WinRT error) says it couldn't change it, with the reason PowerShell gave.
function toggleMessage(kind, code, stdout, stderr) {
  const name = kind === "wifi" ? "Wi-Fi" : "Bluetooth";
  let r = null;
  try { r = JSON.parse(String(stdout || "").trim().split(/\r?\n/).pop()); } catch {}
  if (typeof r?.error === "string" && /^no /i.test(r.error)) return `No ${name} found on this PC`;
  if (code === 0 && typeof r?.[kind] === "string") return `${name} turned ${r[kind].toLowerCase()}`;
  // PowerShell's first error line, without the "C:\...\radios.ps1 : " it starts with
  const line = String(stderr || "").split(/\r?\n/).map(l => l.trim()).find(Boolean);
  const reason = line ? line.replace(/^.*?\.ps1\s*:\s*/i, "").slice(0, 160) : code ? `PowerShell exited with code ${code}` : "radios.ps1 gave no answer";
  return `Couldn't change ${name}: ${reason}`;
}

module.exports = { TILES, state, action, toggleMessage };
