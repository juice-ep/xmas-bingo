export const PROMPTS = [
  'Has eaten plum cake this month', 'Can hum a Christmas tune for 10 seconds', 'Has baked or made a cake at home',
  'Is wearing red today', 'Owns a Santa cap', 'Has taken a selfie with a Christmas tree', 'Has clicked mall Christmas décor',
  'Has hung a star lantern at home', 'Has decorated a Christmas tree', 'Can sing "Jingle Bells" fully', 'Can do a Santa walk and wave',
  'Has something with a star, tree or Santa on them', 'Has been to a Christmas fair or market', 'Has visited a church during Christmas',
  'Has a friend who sends them Christmas cake', 'Has celebrated Christmas in Goa', 'Has seen festive lights in Bandra, Park Street or similar',
  'Has shopped a year-end sale this month', 'Has ordered a festive dessert online', 'Has a favourite Christmas movie',
  "Has New Year's Eve plans", 'Is taking year-end leave', "Can name three of Santa's reindeer", 'Can do a Santa "Ho Ho Ho"',
];
export const FREE = -1;
export const MODES = { three: '3 in a row wins', perRow: '1 Free Santa per row' };

const rand = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
export const uid = () => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');
export const roomCode = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[rand(31)]).join('');

export function makeCard(mode) {
  const deck = PROMPTS.map((_, i) => i);
  for (let i = deck.length - 1; i > 0; i--) { const j = rand(i + 1); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  const free = mode === 'perRow' ? [0, 1, 2, 3].map((r) => r * 4 + rand(4)) : [[5, 6, 9, 10][rand(4)]];
  let n = 0;
  return Array.from({ length: 16 }, (_, i) => (free.includes(i) ? FREE : deck[n++]));
}

function windows(len) {
  const out = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++)
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      const cells = Array.from({ length: len }, (_, k) => [r + dr * k, c + dc * k]);
      if (cells.every(([y, x]) => y >= 0 && y < 4 && x >= 0 && x < 4)) out.push(cells.map(([y, x]) => y * 4 + x));
    }
  return out;
}
const LINES = { three: windows(3), perRow: windows(4) };

export const winningLines = (card, marks, mode) =>
  LINES[mode].filter((line) => line.every((i) => card[i] === FREE || marks.includes(i)));

/* ---- host-side rules: the host is the only place state changes ---- */
export const newRoom = () => ({ code: roomCode(), phase: 'lobby', round: 1, mode: 'three', players: {}, feed: [], called: [] });

export const currentTile = (room) => room.called?.at(-1) ?? null;
/* only prompts that sit on somebody's card and have not been called yet */
export const remaining = (room) => [...new Set(Object.values(room.players).flatMap((p) => p.card))]
  .filter((i) => i !== FREE && !(room.called || []).includes(i));
export function drawTile(room) {
  const left = remaining(room);
  if (room.phase !== 'play' || !left.length) return;
  const id = left[rand(left.length)];
  room.called = [...(room.called || []), id];
  log(room, 'Admin', `drew “${PROMPTS[id]}”`);
}

const blank = (mode) => ({ card: makeCard(mode), marks: [], proof: {}, bingoAt: null });

function rescore(room, p) {
  const won = winningLines(p.card, p.marks, room.mode).length > 0;
  p.bingoAt = won ? p.bingoAt || Date.now() : null;
}
const log = (room, name, text) => { room.feed = [{ id: uid(), t: Date.now(), name, text }, ...room.feed].slice(0, 60); };

export function join(room, pid, rawName) {
  if (room.players[pid]) return;
  if (Object.keys(room.players).length >= 100) return;
  const base = String(rawName || '').trim().slice(0, 24) || 'Elf';
  const taken = new Set(Object.values(room.players).map((p) => p.name.toLowerCase()));
  let name = base;
  for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${base} ${n}`;
  room.players[pid] = { name, ...blank(room.mode) };
  log(room, name, 'joined the room');
}

export function setMark(room, pid, { round, idx, on }) {
  const p = room.players[pid];
  if (!p || room.phase !== 'play' || round !== room.round) return;
  if (!Number.isInteger(idx) || idx < 0 || idx > 15 || p.card[idx] === FREE) return;
  if (p.card[idx] !== currentTile(room)) return; // earlier tiles are locked, later ones not drawn yet
  if (p.marks.includes(idx) === !!on) return;
  p.marks = on ? [...p.marks, idx] : p.marks.filter((i) => i !== idx);
  // a proof request survives untick/retick; an earlier rejection turns back into a request
  if (on && p.proof[idx] === 'rejected') p.proof[idx] = 'asked';
  if (p.proof[idx] === 'ok') delete p.proof[idx];
  const had = !!p.bingoAt;
  rescore(room, p);
  log(room, p.name, `${on ? 'ticked' : 'unticked'} “${PROMPTS[p.card[idx]]}”`);
  if (!had && p.bingoAt) log(room, p.name, 'has BINGO! 🎄');
}

export function judge(room, pid, idx, verdict) {
  const p = room.players[pid];
  if (!p || !p.marks.includes(idx)) return;
  p.proof[idx] = verdict;
  if (verdict === 'rejected') p.marks = p.marks.filter((i) => i !== idx);
  rescore(room, p);
  log(room, p.name, `${verdict === 'asked' ? 'was asked for proof of' : verdict === 'ok' ? 'proved' : 'lost'} “${PROMPTS[p.card[idx]]}”`);
}

export function newRound(room) {
  room.round += 1; room.phase = 'play'; room.feed = []; room.called = [];
  for (const p of Object.values(room.players)) Object.assign(p, blank(room.mode));
}
export function setMode(room, mode) {
  if (room.phase !== 'lobby') return;
  room.mode = mode;
  for (const p of Object.values(room.players)) Object.assign(p, blank(mode));
}

export const leaderboard = (room) => Object.entries(room.players)
  .map(([pid, p]) => ({ pid, name: p.name, ticks: p.marks.length, lines: winningLines(p.card, p.marks, room.mode).length, bingoAt: p.bingoAt }))
  .sort((a, b) => b.lines - a.lines || (a.bingoAt ?? Infinity) - (b.bingoAt ?? Infinity) || b.ticks - a.ticks);

/* what one player is allowed to see: their own card, and names + scores of others */
export const viewFor = (room, pid) => ({
  code: room.code, phase: room.phase, round: room.round, mode: room.mode,
  you: room.players[pid],
  current: currentTile(room),
  called: room.called || [],
  board: leaderboard(room).map(({ pid: id, ...row }) => ({ ...row, me: id === pid })),
});
