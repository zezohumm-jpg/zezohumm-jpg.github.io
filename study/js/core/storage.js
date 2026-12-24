// Safe wrapper around a localStorage-like backend. Never throws.
export function createStorage(backend) {
  return {
    read(key) {
      try { return backend.getItem(key); } catch { return null; }
    },
    write(key, value) {
      try { backend.setItem(key, value); return true; } catch { return false; }
    },
  };
}
