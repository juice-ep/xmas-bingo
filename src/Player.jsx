import { PROMPTS } from './game';
import { usePlayer, useTabLock } from './net';
import { Btn, Card, Grid, Board, Taken, MODES } from './ui';

export default function Player({ onExit }) {
  const [lock, take] = useTabLock('xb-player');
  if (lock === 'taken') return <Taken onTake={take} />;
  if (lock !== 'mine') return null;
  return <Play onExit={onExit} />;
}

function Play({ onExit }) {
  const { me, connected, toggle } = usePlayer(true);
  if (!me) return null;
  if (me.gone) return (
    <Card edge="red">
      <h2>{me.gone === 'ended' ? 'The host ended this room' : 'You were removed from this room'}</h2>
      <Btn onClick={onExit}>Back to start</Btn>
    </Card>
  );
  const leave = () => confirm('Leave this room? Your card will be forgotten on this device.') && onExit();
  const v = me.view;
  if (!v) return (
    <Card><h2>Joining room {me.code}…</h2><p>Make sure the host has the game open.</p><button className="link" onClick={leave}>Cancel</button></Card>
  );
  const pending = me.pending || {};
  const marks = [...new Set([...v.you.marks, ...Object.keys(pending).map(Number)])].filter((i) => pending[i] ?? true);
  const bingo = v.board.find((r) => r.me)?.lines > 0;
  const asked = Object.values(v.you.proof).includes('asked');
  return (
    <>
      <div className="row between">
        <b>{v.you.name}</b>
        <small className={connected ? 'pill' : 'pill off'}>{connected ? `Room ${v.code} · Round ${v.round}` : 'Reconnecting…'}</small>
      </div>
      {v.phase === 'lobby' ? (
        <Card><h2>You’re in! 🎄</h2><p>Waiting for the admin to start. Mode: {MODES[v.mode]}.</p></Card>
      ) : (
        <>
          {bingo && <div className="banner gold">🔔 BINGO! Tell the admin.</div>}
          {asked && v.phase === 'play' && <div className="banner red">The admin wants proof for a marked square.</div>}
          {v.phase === 'locked' && <div className="banner green">Cards are locked. Results below.</div>}
          {v.phase === 'play' && (
            <div className="now-call" aria-live="polite">
              {v.current == null ? <strong>Waiting for the first tile…</strong> : (
                <>
                  <small>TILE {v.called.length}</small>
                  <strong>{PROMPTS[v.current]}</strong>
                  <small>{v.you.card.includes(v.current) ? 'It is on your card. Tap it if it is true.' : 'Not on your card.'}</small>
                </>
              )}
            </div>
          )}
          <Grid card={v.you.card} marks={marks} proof={v.you.proof} mode={v.mode} onTap={toggle} locked={v.phase !== 'play'}
            current={v.phase === 'play' ? v.current : null} called={v.phase === 'play' ? v.called : undefined} />
          {v.phase === 'play' && <p className="muted">Only the drawn tile can be ticked or unticked. {MODES[v.mode]}.</p>}
        </>
      )}
      <Card edge="gold"><h2>{v.phase === 'locked' ? '🏆 Results' : 'Players'}</h2><Board rows={v.board} /></Card>
      <button className="link" onClick={leave}>Leave room</button>
    </>
  );
}
