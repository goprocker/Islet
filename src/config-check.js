// config.json can be edited by hand. Known settings with the wrong type or an impossible
// value fall back to their default, so nothing later trips over them; unknown keys stay.
const studio = require("./theme-studio");
const bool = v => typeof v === "boolean";
const text = v => typeof v === "string";
const clock = v => text(v) && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const time = v => v === "" || clock(v);
const number = v => typeof v === "number" && Number.isFinite(v);
const CHECKS = {
  spotifyClientId: text, calendarIcsUrl: text, weatherCity: text, downloadsFolder: text,
  // the theme trims userName and customPet names a pets folder: a number or object there broke startup (#200)
  userName: text, customPet: text,
  displayId: v => v === null || number(v),
  notifications: bool, hideInFullscreen: bool, lyrics: bool, dnd: bool, clipboardHistory: bool, volumeHud: bool, focusDnd: bool, universalSearch: bool,
  idleHide: bool, hideWindowsBanners: bool, screenshotShelf: bool, agentUpdates: bool, powerAnim: bool, pet: bool,
  permissionWaitSeconds: v => number(v) && v >= 0 && v <= 24,
  dndFrom: time, dndTo: time, dndSkipUntil: number,
  weatherUnit: v => v === "C" || v === "F",
  size: v => ["compact", "normal", "large"].includes(v),
  accent: v => v === "album" || (text(v) && /^#[0-9a-f]{6}$/i.test(v)),
  powerAnimStyle: v => v === "cinematic" || v === "subtle",
  themeBase: v => Object.hasOwn(studio.THEMES, v), pillShape: v => Object.hasOwn(studio.SHAPES, v), motion: v => Object.hasOwn(studio.MOTIONS, v),
};

// returns the settings to use and the names of the fields that were rejected
function checkConfig(saved, defaults) {
  const config = { ...defaults, ...saved }, invalid = [];
  for (const [key, ok] of Object.entries(CHECKS)) {
    if (key in saved && !ok(saved[key])) { config[key] = defaults[key]; invalid.push(key); }
  }
  return { config, invalid };
}

// The calendar field in Settings (#334). A link pasted without its scheme gets https://, a
// webcal:// link becomes https://, stray quotes or <> around it are dropped, and an empty
// field turns the calendar off. Anything else that isn't a web address is refused with a
// reason, so the caller can keep the previous link instead of saving an empty one.
// -> { ok: true, url } or { ok: false, error }
function calendarLink(input) {
  let s = typeof input === "string" ? input.trim().replace(/^["'<\s]+|["'>\s]+$/g, "") : "";
  if (!s) return { ok: true, url: "" };
  s = s.replace(/^webcal:\/\//i, "https://");
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s) && /^[^\s/]+\.[^\s/]+(\/|$)/.test(s)) s = "https://" + s;
  let u;
  try { u = new URL(s); } catch {}
  if (!u || !/^https?:$/.test(u.protocol) || !u.hostname.includes(".") || /\s/.test(s) || s.length > 2000) {
    return { ok: false, error: "That calendar link isn't a web address, so the previous one was kept. Paste the full private iCal (.ics) link." };
  }
  return { ok: true, url: s };
}

module.exports = { checkConfig, clock, calendarLink };
