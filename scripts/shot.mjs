// Usage: node scripts/shot.mjs <url> <out.png> <width> <height> <css selector to wait for>
// Drives headless Chromium over CDP in real time, so WebSocket-fed pages finish rendering before capture.
// SHOT_STORAGE='{"key":"value"}' seeds localStorage first (e.g. a saved host or player login).
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const [url, out, w, h, selector] = process.argv.slice(2);
const port = Number(process.env.SHOT_PORT ?? 9333); // give parallel runs different ports
const chrome = spawn('chromium', ['--headless=new', `--remote-debugging-port=${port}`, `--window-size=${w},${h}`, 'about:blank'], {
  stdio: 'ignore',
});
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  let targets;
  for (let i = 0; i < 50 && !targets; i++) {
    await wait(200);
    targets = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json(), () => null);
  }
  const page = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pending = new Map();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    pending.get(m.id)?.(m.result);
  };
  const cmd = (method, params = {}) =>
    new Promise((r) => {
      pending.set(++id, r);
      ws.send(JSON.stringify({ id, method, params }));
    });
  await cmd('Emulation.setDeviceMetricsOverride', { width: +w, height: +h, deviceScaleFactor: 1, mobile: false });
  if (process.env.SHOT_STORAGE) {
    // Storage is per origin, so open the target's origin first and seed it there.
    await cmd('Page.navigate', { url: new URL('/', url).href });
    await wait(500);
    const seed = `for (const [k, v] of Object.entries(${process.env.SHOT_STORAGE})) localStorage.setItem(k, v);`;
    await cmd('Runtime.evaluate', { expression: seed });
  }
  await cmd('Page.navigate', { url });
  let found = false;
  for (let i = 0; i < 50 && !found; i++) {
    await wait(200);
    const r = await cmd('Runtime.evaluate', { expression: `!!document.querySelector(${JSON.stringify(selector)})` });
    found = r?.result?.value === true;
  }
  // SHOT_CLICK='<selector>' taps an element once the page is ready; SHOT_AFTER is how long to wait before capturing.
  if (process.env.SHOT_CLICK) await cmd('Runtime.evaluate', { expression: `document.querySelector(${JSON.stringify(process.env.SHOT_CLICK)})?.click()` });
  // SHOT_JS='<js>' runs a script in the page (awaited if it returns a promise), e.g. to tap through a flow.
  if (process.env.SHOT_JS) await cmd('Runtime.evaluate', { expression: process.env.SHOT_JS, awaitPromise: true });
  await wait(Number(process.env.SHOT_AFTER ?? 500)); // let images and animations land
  // SHOT_EVAL='<js expression>' prints its value from the page, e.g. to measure horizontal overflow.
  if (process.env.SHOT_EVAL) {
    const r = await cmd('Runtime.evaluate', { expression: process.env.SHOT_EVAL, returnByValue: true });
    console.log('eval:', JSON.stringify(r?.result?.value));
  }
  const shot = await cmd('Page.captureScreenshot', { format: 'png' });
  writeFileSync(out, Buffer.from(shot.data, 'base64'));
  console.log(found ? 'ok' : 'selector not found');
  ws.close();
} finally {
  chrome.kill();
}
