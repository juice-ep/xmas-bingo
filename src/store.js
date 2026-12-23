const mem = {};
export const load = (k) => { try { return JSON.parse(localStorage.getItem(k)) ?? mem[k] ?? null; } catch { return mem[k] ?? null; } };
export const save = (k, v) => {
  mem[k] = v;
  try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ }
};
export const HOST = 'xb.host', PLAYER = 'xb.player', ROLE = 'xb.role';
