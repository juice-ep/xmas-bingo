import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import * as G from './game';
import { useHost, useTabLock } from './net';
import { Btn, Card, Grid, Board, Taken, MODES } from './ui';

export default function Host({ onExit }) {
  const [lock, take] = useTabLock('xb-host');
  if (lock === 'taken') return <Taken onTake={take} />;
  if (lock !== 'mine') return null;
  return <Admin onExit={onExit} />; // mounted fresh each time this tab takes over, so it reloads saved state
}

function Admin({ onExit }) {
  const { room, commit, online, status, end, remove } = useHost(true);
  const [open, setOpen] = useState(null);
  const [cell, setCell] = useState(null);
  const [qr, setQr] = useState('');
  const [copied, setCopied] = useState(false);
  const link = room && `${location.origin}${location.pathname}?room=${room.code}`;
  useEffect(() => { if (link) QRCode.toDataURL(link, { margin: 1, width: 360, color: { dark: '#146B3A', light: '#FFFFFF' } }).then(setQr); }, [link]);
  if (!room) return null;

  const rows = G.leaderboard(room);
  const asked = rows.flatMap((r) => Object.values(room.players[r.pid].proof)).filter((v) => v === 'asked').length;
  const p = open && room.players[open];
  const tapped = p && cell != null && p.marks.includes(cell);
  const current = G.currentTile(room), left = G.remaining(room).length;
  const onIt = current == null ? [] : Object.values(room.players).filter((x) => x.card.includes(current));
  const ticked = onIt.filter((x) => x.marks.includes(x.card.indexOf(current)));
  const verdict = (v) => { commit((r) => G.judge(r, open, cell, v)); setCell(null); };

  return (
    <>
      <Card>
        <div className="row between"><small className="muted">ROOM · ROUND {room.round}</small><small className="pill">{status}</small></div>
        <h1 className="code">{room.code}</h1>
        {room.phase === 'lobby' && (
          <>
            {qr && <img className="qr" src={qr} alt={`QR code to join room ${room.code}`} />}
            <div className="seg">
              {Object.entries(MODES).map(([k, v]) => (
                <button key={k} className={room.mode === k ? 'on' : ''} onClick={() => commit((r) => G.setMode(r, k))}>{v}</button>
              ))}
            </div>
          </>
        )}
        <div className="row">
          <Btn tone="white" size="small" onClick={() => navigator.clipboard?.writeText(link).then(() => setCopied(true))}>{copied ? 'Link copied' : 'Copy invite link'}</Btn>
          {room.phase === 'lobby' && <Btn tone="green" disabled={!rows.length} onClick={() => commit((r) => { r.phase = 'play'; r.called = []; })}>Start game</Btn>}
          {room.phase === 'play' && left > 0 && <Btn onClick={() => commit(G.drawTile)}>{current == null ? 'Draw first tile' : 'Next: lock & draw'}</Btn>}
          {room.phase === 'play' && <Btn tone={left ? 'white' : 'red'} size={left ? 'small' : 'medium'} onClick={() => confirm('End this round and lock every card?') && commit((r) => { r.phase = 'locked'; })}>End round</Btn>}
          {room.phase === 'locked' && <Btn tone="green" onClick={() => confirm('Deal new cards to everyone? This round’s ticks are cleared.') && (setCell(null), commit(G.newRound))}>Start new round</Btn>}
        </div>
        {room.phase === 'play' && current != null && (
          <div className="now-call" aria-live="polite">
            <small>TILE {room.called.length}</small>
            <strong>{G.PROMPTS[current]}</strong>
            <small>{ticked.length} of {onIt.length} with this tile ticked it</small>
          </div>
        )}
        <p className="muted">Keep this screen open: your device runs the room.</p>
      </Card>

      <Card edge="gold">
        <h2>Players ({rows.length}){asked > 0 && <mark>{asked} awaiting proof</mark>}</h2>
        {!rows.length && <p className="muted">Waiting for players to join…</p>}
        {rows.map((r) => (
          <div key={r.pid} className="player">
            <button className="player-head" aria-expanded={open === r.pid} onClick={() => { setOpen(open === r.pid ? null : r.pid); setCell(null); }}>
              <i className={online.includes(r.pid) ? 'dot live' : 'dot'} />
              <span>{r.name}</span><small>{r.ticks} ticked</small>{r.lines > 0 && <mark>BINGO ×{r.lines}</mark>}
              <small>{open === r.pid ? '▲' : '▼'}</small>
            </button>
            {open === r.pid && p && (
              <>
                <Grid card={p.card} marks={p.marks} proof={p.proof} mode={room.mode} selected={cell}
                  onTap={(i) => p.marks.includes(i) && setCell(i)} />
                {tapped ? (
                  <div className="judge">
                    <p>“{G.PROMPTS[p.card[cell]]}”</p>
                    <div className="row">
                      <Btn tone="gold" size="small" onClick={() => verdict('asked')}>Ask proof</Btn>
                      <Btn tone="green" size="small" onClick={() => verdict('ok')}>Accept</Btn>
                      <Btn size="small" onClick={() => verdict('rejected')}>Reject</Btn>
                    </div>
                  </div>
                ) : <p className="muted">Tap a ticked square to ask for proof.</p>}
                <button className="link" onClick={() => confirm(`Remove ${r.name}?`) && (setOpen(null), remove(r.pid))}>Remove player</button>
              </>
            )}
          </div>
        ))}
      </Card>

      {room.phase === 'locked' && <Card edge="red"><h2>🏆 Results</h2><Board rows={rows} /></Card>}

      <Card><h2>Live clicks</h2>
        {!room.feed.length && <p className="muted">Ticks show up here.</p>}
        <ul className="feed">{room.feed.map((f) => <li key={f.id}><b>{f.name}</b> {f.text}</li>)}</ul>
      </Card>
      <button className="link" onClick={() => confirm('End this room for everyone? This erases it.') && (end(), onExit())}>End room</button>
    </>
  );
}
