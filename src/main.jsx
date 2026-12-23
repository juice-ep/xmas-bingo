import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { InputField } from '@cred/neopop-web/lib/components';
import '@fontsource/mountains-of-christmas/latin-700.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-800.css';
import './style.css';
import { newRoom, uid } from './game';
import { load, save, HOST, PLAYER, ROLE } from './store';
import { Btn, Card, C } from './ui';
import Host from './Host';
import Player from './Player';
import InstallNudge from './install';

const invited = () => (new URLSearchParams(location.search).get('room') || '').toUpperCase().slice(0, 5);
const setUrl = (code) => history.replaceState(null, '', code ? `?room=${code}` : location.pathname);

function firstScreen() {
  const role = load(ROLE), player = load(PLAYER), code = invited();
  if (code && !(role === 'host' && load(HOST)?.code === code)) return player?.code === code ? 'player' : 'home';
  if (role === 'host' && load(HOST)) return 'host';
  if (role === 'player' && player) return 'player';
  return 'home';
}

function Home({ go }) {
  const [code, setCode] = useState(invited);
  const [name, setName] = useState(load(PLAYER)?.name || '');
  const hosted = load(HOST), joined = load(PLAYER);
  const field = { colorMode: 'light', colorConfig: { textColor: C.ink, labelColor: C.green, caretColor: C.red, placeholderColor: '#9A8F80' } };
  const join = (e) => {
    e.preventDefault();
    if (code.length !== 5 || !name.trim()) return;
    const same = joined?.code === code && !joined.gone;
    save(PLAYER, same ? joined : { pid: uid(), name: name.trim(), code });
    go('player');
  };
  const host = () => {
    if (!hosted) save(HOST, newRoom());
    go('host');
  };
  return (
    <>
      {joined && !joined.gone && <Btn tone="gold" fullWidth onClick={() => go('player')}>Resume my card · {joined.code}</Btn>}
      <Card edge="red">
        <h2>Join a room</h2>
        <form onSubmit={join}>
          <InputField {...field} label="Room code" placeholder="ABCDE" maxLength={5} value={code} autoComplete="off"
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
          <InputField {...field} label="Your name" placeholder="Priya" maxLength={24} value={name} onChange={(e) => setName(e.target.value)} />
          <Btn type="submit" fullWidth disabled={code.length !== 5 || !name.trim()}>Join game</Btn>
        </form>
      </Card>
      <Card>
        <h2>Admin</h2>
        <p>Run the room from this device.</p>
        <Btn tone="green" fullWidth onClick={host}>{hosted ? `Resume room ${hosted.code}` : 'Create a room'}</Btn>
      </Card>
    </>
  );
}

function App() {
  const [screen, setScreen] = useState(firstScreen);
  const go = (next) => {
    if (next !== 'home') save(ROLE, next);
    setUrl(next === 'player' ? load(PLAYER)?.code : null);
    setScreen(next);
  };
  return (
    <main>
      <header>
        <button onClick={() => go('home')}>🎄 Christmas Office Bingo</button>
      </header>
      {screen === 'home' && <><Home go={go} /><InstallNudge /></>}
      {screen === 'host' && <Host onExit={() => { save(ROLE, null); go('home'); }} />}
      {screen === 'player' && <Player onExit={() => { save(PLAYER, null); save(ROLE, null); go('home'); }} />}
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('./sw.js');
