import { useCallback, useEffect, useRef, useState } from 'react';
import Peer from 'peerjs';
import * as G from './game';
import { load, save, HOST, PLAYER } from './store';

const env = import.meta.env;
const PEER_OPTS = env.VITE_PEER_HOST
  ? { host: env.VITE_PEER_HOST, port: Number(env.VITE_PEER_PORT), path: '/', secure: false }
  : {};
const hostPeerId = (code) => `xmasbingo-v1-${code}`;

/* Only one tab per role is live. The newest tab wins, so closing or reopening never strands a session. */
export function useTabLock(name) {
  const [status, setStatus] = useState('waiting');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!navigator.locks) { setStatus('mine'); return; }
    let release, gone = false;
    navigator.locks.request(name, { steal: true }, () => {
      if (gone) return;
      setStatus('mine');
      return new Promise((r) => { release = r; });
    }).catch(() => { if (!gone) setStatus('taken'); });
    return () => { gone = true; release?.(); };
  }, [name, attempt]);
  return [status, () => setAttempt((a) => a + 1)];
}

function useWakeLock() {
  useEffect(() => {
    let lock;
    const get = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => {});
    get();
    document.addEventListener('visibilitychange', get);
    return () => { document.removeEventListener('visibilitychange', get); lock?.release().catch(() => {}); };
  }, []);
}

export function useHost(live) {
  const ref = useRef(load(HOST));
  const [room, setRoom] = useState(ref.current);
  const [online, setOnline] = useState([]);
  const [status, setStatus] = useState('Connecting…');
  const conns = useRef(new Map()); // pid -> {conn, seen}
  useWakeLock();

  const send = (pid) => {
    const c = conns.current.get(pid);
    if (c?.conn.open && ref.current.players[pid]) c.conn.send({ t: 'state', view: G.viewFor(ref.current, pid) });
  };
  const commit = useCallback((change) => {
    const next = structuredClone(ref.current);
    change(next);
    ref.current = next;
    save(HOST, next);
    setRoom(next);
    conns.current.forEach((_, pid) => send(pid));
  }, []);

  useEffect(() => {
    if (!live || !ref.current) return;
    let peer, retry, stopped = false;
    const refresh = () => setOnline([...conns.current].filter(([, c]) => Date.now() - c.seen < 15000).map(([p]) => p));
    const onConn = (conn) => {
      let pid = null, since = 0, count = 0;
      conn.on('data', (m) => {
        // rate limit: at most 30 messages per 10 s from one phone (normal use is a handful)
        if (Date.now() - since > 10000) { since = Date.now(); count = 0; }
        if (++count > 30) return;
        if (m?.t === 'hello' && typeof m.pid === 'string' && /^[a-f0-9]{24}$/.test(m.pid)) {
          pid = m.pid;
          const old = conns.current.get(pid);
          if (old && old.conn !== conn) old.conn.close();
          conns.current.set(pid, { conn, seen: Date.now() });
          if (ref.current.players[pid]) send(pid);
          else if (m.name) commit((r) => G.join(r, pid, m.name));
          else conn.send({ t: 'removed' });
          refresh();
          return;
        }
        const c = pid && conns.current.get(pid);
        if (!c || c.conn !== conn) return;
        c.seen = Date.now();
        if (m?.t === 'ping') conn.send({ t: 'pong' });
        if (m?.t === 'mark') { commit((r) => G.setMark(r, pid, m)); }
      });
      conn.on('close', () => { if (conns.current.get(pid)?.conn === conn) { conns.current.delete(pid); refresh(); } });
    };
    const start = () => {
      if (stopped) return;
      peer = new Peer(hostPeerId(ref.current.code), PEER_OPTS);
      peer.on('open', () => setStatus('Room is open'));
      peer.on('connection', onConn);
      peer.on('disconnected', () => { setStatus('Reconnecting…'); setTimeout(() => !peer.destroyed && peer.reconnect(), 2000); });
      peer.on('error', (e) => {
        // 'unavailable-id' happens for a few seconds after a reload, until the old session expires
        if (peer.destroyed || e.type === 'unavailable-id' || !peer.open) {
          setStatus('Reopening room…');
          peer.destroy();
          clearTimeout(retry);
          retry = setTimeout(start, 3000);
        }
      });
    };
    start();
    const tick = setInterval(refresh, 5000);
    const bye = () => peer?.destroy();
    window.addEventListener('pagehide', bye);
    return () => {
      stopped = true; clearTimeout(retry); clearInterval(tick);
      window.removeEventListener('pagehide', bye);
      peer?.destroy(); conns.current.clear();
    };
  }, [live, commit]);

  const end = () => { conns.current.forEach((c) => c.conn.open && c.conn.send({ t: 'ended' })); save(HOST, null); };
  const remove = (pid) => {
    conns.current.get(pid)?.conn.send({ t: 'removed' });
    conns.current.delete(pid);
    commit((r) => { delete r.players[pid]; });
  };
  return { room, commit, online, status, end, remove };
}

export function usePlayer(live) {
  const ref = useRef(load(PLAYER)); // {pid, name, code, view, pending, gone}
  const [me, setMe] = useState(ref.current);
  const [connected, setConnected] = useState(false);
  const connRef = useRef(null);
  useWakeLock();

  const update = useCallback((patch) => {
    ref.current = { ...ref.current, ...patch };
    save(PLAYER, ref.current);
    setMe(ref.current);
  }, []);
  const flush = () => {
    const { view, pending = {} } = ref.current;
    Object.entries(pending).forEach(([idx, on]) => connRef.current?.send({ t: 'mark', round: view.round, idx: Number(idx), on }));
  };

  useEffect(() => {
    if (!live || !ref.current || ref.current.gone) return;
    let peer, timer, beat, seen = 0, stopped = false;
    const restart = () => {
      if (stopped) return;
      clearInterval(beat); clearTimeout(timer);
      setConnected(false); connRef.current = null;
      peer?.destroy();
      timer = setTimeout(start, 2500);
    };
    const start = () => {
      if (stopped) return;
      const mine = new Peer(PEER_OPTS);
      peer = mine;
      const fail = () => { if (peer === mine && !mine.destroyed) restart(); };
      timer = setTimeout(fail, 12000);
      mine.on('error', fail);
      mine.on('disconnected', () => { if (!connRef.current?.open) fail(); });
      mine.on('open', () => {
        const conn = mine.connect(hostPeerId(ref.current.code), { reliable: true });
        let first = true;
        conn.on('open', () => {
          connRef.current = conn;
          conn.send({ t: 'hello', pid: ref.current.pid, name: ref.current.name });
          seen = Date.now();
          beat = setInterval(() => { if (Date.now() - seen > 15000) fail(); else if (conn.open) conn.send({ t: 'ping' }); }, 4000);
        });
        conn.on('data', (m) => {
          seen = Date.now();
          if (m.t === 'ended' || m.t === 'removed') { stopped = true; update({ gone: m.t }); mine.destroy(); return; }
          if (m.t !== 'state') return;
          clearTimeout(timer);
          const { view } = m, sameRound = ref.current.view?.round === view.round;
          // drop queued taps once the host reflects them, or once they can no longer apply
          const pending = Object.fromEntries(Object.entries(ref.current.pending || {}).filter(
            ([i, on]) => sameRound && view.phase === 'play' && view.you.card[i] === view.current && view.you.marks.includes(Number(i)) !== on));
          update({ view, pending, name: view.you.name });
          setConnected(true);
          if (first) { first = false; flush(); }
        });
        conn.on('close', fail);
        conn.on('error', fail);
      });
    };
    start();
    const wake = () => document.visibilityState === 'visible' && connRef.current && Date.now() - seen > 8000 && restart();
    document.addEventListener('visibilitychange', wake);
    const bye = () => peer?.destroy();
    window.addEventListener('pagehide', bye);
    return () => {
      stopped = true; clearTimeout(timer); clearInterval(beat);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('pagehide', bye);
      peer?.destroy();
    };
  }, [live, update]);

  const toggle = (idx) => {
    const { view, pending = {} } = ref.current;
    if (view?.phase !== 'play' || view.you.card[idx] !== view.current) return;
    const current = idx in pending ? pending[idx] : view.you.marks.includes(idx);
    update({ pending: { ...pending, [idx]: !current } });
    if (connRef.current?.open) connRef.current.send({ t: 'mark', round: view.round, idx, on: !current });
  };
  return { me, connected, toggle };
}
