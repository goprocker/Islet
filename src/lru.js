// A Map-like cache that keeps at most `max` entries and drops the least recently used
// one first. Islet runs for weeks, so per-song, per-app and per-thread caches need a cap.
function lru(max) {
  const m = new Map();
  return {
    get(k) {
      if (!m.has(k)) return undefined;
      const v = m.get(k);
      m.delete(k); m.set(k, v); // now the most recent
      return v;
    },
    set(k, v) {
      m.delete(k); m.set(k, v);
      while (m.size > max) m.delete(m.keys().next().value);
      return this;
    },
    has: k => m.has(k),
    delete: k => m.delete(k),
    get size() { return m.size; },
  };
}

module.exports = { lru };
