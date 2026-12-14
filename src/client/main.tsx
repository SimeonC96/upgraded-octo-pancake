import { render } from 'preact';
import { Dev } from './pages/Dev.tsx';
import { Home } from './pages/Home.tsx';
import { Host } from './pages/Host.tsx';
import { Play } from './pages/Play.tsx';
import { Screen } from './pages/Screen.tsx';
import './style.css';

const path = location.pathname.replace(/\/+$/, '');
const params = new URLSearchParams(location.search);
const code = (params.get('room') ?? '').toUpperCase();
const team = params.get('team') ?? undefined;

function App() {
  if (path === '/host') return <Host />;
  if (path === '/dev') return <Dev />;
  if (path === '/screen' && code) return <Screen code={code} />;
  if (path === '/play' && code) return <Play code={code} team={team} />;
  return <Home />;
}

render(<App />, document.getElementById('app')!);
