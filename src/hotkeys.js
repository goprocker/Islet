// Global shortcuts. Another app can already own one (Ctrl+Alt+N is a common pick), and
// Windows then just refuses it; the ones that failed are kept so the tray menu can say so
// instead of the key silently doing nothing (#361).
const NAMES = { "Control+Alt+N": "Ctrl+Alt+N", "Control+Alt+M": "Ctrl+Alt+M", "Alt+Space": "Alt+Space" };
const shown = accel => NAMES[accel] || accel.replace(/Control/g, "Ctrl");

function hotkeys(globalShortcut) {
  const taken = new Set();
  return {
    register(accel, fn) {
      let ok = false;
      try { ok = globalShortcut.register(accel, fn); } catch (e) { console.warn("hotkey", accel, e.message); }
      if (ok) taken.delete(accel); else { taken.add(accel); console.warn(`${shown(accel)} is already taken by another app`); }
      return ok;
    },
    unregister(accel) { globalShortcut.unregister(accel); taken.delete(accel); },
    forget(accel) { taken.delete(accel); }, // a key that failed and isn't wanted any more
    // the tray menu line, or null when every shortcut works
    notice: () => (taken.size ? `Shortcut taken by another app: ${[...taken].map(shown).join(", ")}` : null),
  };
}

module.exports = { hotkeys };
