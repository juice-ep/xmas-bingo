import { Button, ElevatedCard } from '@cred/neopop-web/lib/components';
import { PROMPTS, FREE, MODES, winningLines } from './game';

export const C = { red: '#C8102E', green: '#146B3A', gold: '#F2B705', cream: '#FFF9EF', white: '#FFFFFF', ink: '#1F1A17' };
const KINDS = {
  red: { bg: C.red, fg: C.white, side: '#8E0B20', base: '#6E0819' },
  green: { bg: C.green, fg: C.white, side: '#0E4D29', base: '#093A1F' },
  gold: { bg: C.gold, fg: C.ink, side: '#B98B03', base: '#8F6B02' },
  white: { bg: C.white, fg: C.ink, side: '#CDBFA4', base: '#A8987A' },
};

export function Btn({ tone = 'red', size = 'medium', children, ...props }) {
  const k = KINDS[tone];
  return (
    <Button kind="elevated" variant="primary" colorMode="light" size={size} {...props}
      colorConfig={{
        backgroundColor: k.bg, color: k.fg, borderColor: k.bg,
        edgeColors: { top: k.bg, left: k.bg, right: k.side, bottom: k.base },
        disabledColors: { backgroundColor: '#E8E1D3', color: '#8A8071', borderColor: '#E8E1D3' },
      }}>
      {children}
    </Button>
  );
}

export const Card = ({ children, edge = 'green', className }) => (
  <div className={`card-wrap ${className || ''}`}>
    <ElevatedCard backgroundColor={C.white} fullWidth edgeColors={{ right: KINDS[edge].side, bottom: KINDS[edge].base }}>
      <div className="card-body">{children}</div>
    </ElevatedCard>
  </div>
);

export function Grid({ card, marks, proof = {}, mode, onTap, locked, selected, current, called }) {
  const winners = new Set(winningLines(card, marks, mode).flat());
  return (
    <div className="grid">
      {card.map((item, i) => {
        const free = item === FREE, on = free || marks.includes(i), p = proof[i];
        const now = item === current, missed = called && !on && !now && called.includes(item);
        const cls = ['tile', now && 'now', missed && 'missed', free && 'free', on && !free && 'on', winners.has(i) && 'win', p, selected === i && 'sel'].filter(Boolean).join(' ');
        return (
          <button key={i} className={cls} aria-pressed={on} disabled={free || locked || !onTap || (called && !now)} onClick={() => onTap(i)}>
            <span>{free ? '🎅 Free Santa' : PROMPTS[item]}</span>
            {!p && now && <em>Now</em>}
            {p && <em>{p === 'asked' ? 'Proof?' : p === 'ok' ? 'Proved ✓' : 'Rejected'}</em>}
          </button>
        );
      })}
    </div>
  );
}

export function Board({ rows }) {
  if (!rows.length) return <p className="muted">No players yet.</p>;
  return (
    <ol className="board">
      {rows.map((r, i) => (
        <li key={i} className={r.me ? 'me' : ''}>
          <b>{i + 1}</b><span>{r.name}{r.me ? ' (you)' : ''}</span>
          <small>{r.ticks} ticked</small>{r.lines > 0 && <mark>BINGO ×{r.lines}</mark>}
        </li>
      ))}
    </ol>
  );
}

export const Taken = ({ onTake }) => (
  <Card edge="red"><h2>Open in another tab</h2><p>Your game is running in a newer tab. Nothing is lost.</p><Btn onClick={onTake}>Use this tab</Btn></Card>
);

export { MODES };
