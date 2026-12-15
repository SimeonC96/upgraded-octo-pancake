import { render } from 'preact';
import { Dev } from './pages/Dev.tsx';
import { Home } from './pages/Home.tsx';
import { Plan } from './pages/Plan.tsx';
import { Host } from './pages/Host.tsx';
import { Play } from './pages/Play.tsx';
import { Screen } from './pages/Screen.tsx';
import { enableLocal } from './net.ts';
import './style.css';

const path = location.pathname.replace(/\/+$/, '');
const params = new URLSearchParams(location.search);
const code = (params.get('room') ?? '').toUpperCase();
const team = params.get('team') ?? undefined;

// /dev plays everything in this page, with no server, so it also works on static hosting.
if (path === '/dev') enableLocal();

function App() {
  if (path === '/host') return <Host />;
  if (path === '/dev') return <Dev />;
  if (path === '/plan') return <Plan />;
  if (path === '/screen' && code) return <Screen code={code} />;
  if (path === '/play' && code) return <Play code={code} team={team} />;
  return <Home />;
}

render(<App />, document.getElementById('app')!);
