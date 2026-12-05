// capture.mjs — drives headless Chromium over CDP (Node's built-in WebSocket,
// no packages) to playtest Far Ledger and take its screenshots. Usage:
//   node capture.mjs test    — load, launch, fly, ping, survey; report errors
//   node capture.mjs shots   — capture the four staged screenshots
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const CHROME = process.env.CHROME || '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const BASE = process.env.BASE || 'http://localhost:8123';
const mode = process.argv[2] || 'test';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function connect() {
  const chrome = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
    '--remote-debugging-port=9333', '--window-size=1280,800', 'about:blank',
  ], { stdio: 'ignore' });
  let wsUrl = null;
  for (let i = 0; i < 40 && !wsUrl; i++) {
    try {
      const res = await fetch('http://localhost:9333/json');
      const targets = await res.json();
      wsUrl = targets.find((t) => t.type === 'page')?.webSocketDebuggerUrl;
    } catch { await sleep(250); }
  }
  if (!wsUrl) throw new Error('chromium did not open a debug port');
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0;
  const pending = new Map();
  const events = [];
  ws.onmessage = (msg) => {
    const data = JSON.parse(msg.data);
    if (data.id && pending.has(data.id)) {
      const { resolve, reject } = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) reject(new Error(JSON.stringify(data.error)));
      else resolve(data.result);
    } else if (data.method) events.push(data);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const mid = ++id;
    pending.set(mid, { resolve, reject });
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
  return { chrome, ws, send, events };
}

async function evaluate(send, expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error('page error: ' + JSON.stringify(result.exceptionDetails).slice(0, 400));
  return result.result.value;
}

async function key(send, code, type, waitMs = 60) {
  const keyMap = { Enter: 'Enter', Space: ' ', KeyW: 'w', KeyE: 'e', KeyS: 's', KeyA: 'a', KeyD: 'd' };
  await send('Input.dispatchKeyEvent', { type, key: keyMap[code] || code, code, windowsVirtualKeyCode: 0 });
  if (waitMs) await sleep(waitMs);
}

async function shot(send, name) {
  const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 84 });
  const dir = join(here, 'screenshots');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, name), Buffer.from(data, 'base64'));
  console.log('captured', name);
}

async function main() {
  const { chrome, send, events } = await connect();
  try {
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Log.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

    if (mode === 'shots') {
      const scenes = [
        ['1-cover.jpg', 'cover'],
        ['2-title.jpg', 'title'],
        ['3-discovery.jpg', 'discovery'],
        ['4-depot.jpg', 'depot'],
      ];
      for (const [file, scene] of scenes) {
        await send('Page.navigate', { url: `${BASE}/index.html?shot=${scene}&seed=7` });
        for (let i = 0; i < 40; i++) {
          await sleep(300);
          if (await evaluate(send, 'window.__shotReady === true')) break;
        }
        await sleep(250);
        await shot(send, file);
      }
    } else {
      await send('Page.navigate', { url: `${BASE}/index.html?seed=7` });
      await sleep(1200);
      const report = [];
      report.push(['state at load', await evaluate(send, 'window.__farLedger.state')]);
      await key(send, 'Enter', 'keyDown'); await key(send, 'Enter', 'keyUp');
      await sleep(300);
      report.push(['state after Enter', await evaluate(send, 'window.__farLedger.state')]);
      const before = await evaluate(send, '({x: __farLedger.ship.x, y: __farLedger.ship.y, fuel: __farLedger.ship.fuel})');
      await key(send, 'KeyW', 'keyDown', 0);
      await sleep(1600);
      await key(send, 'KeyW', 'keyUp');
      const after = await evaluate(send, '({x: __farLedger.ship.x, y: __farLedger.ship.y, fuel: __farLedger.ship.fuel})');
      report.push(['ship moved', Math.hypot(after.x - before.x, after.y - before.y).toFixed(1)]);
      report.push(['fuel spent', (before.fuel - after.fuel).toFixed(2)]);
      await key(send, 'Space', 'keyDown'); await key(send, 'Space', 'keyUp');
      await sleep(150);
      report.push(['pings in flight', await evaluate(send, '__farLedger.scanner.pings.length')]);
      // Teleport beside the first planet and hold E: the survey must complete.
      await evaluate(send, '(() => { const g = __farLedger; const p = g.world.planets[0]; g.ship.x = p.x + p.radius + 30; g.ship.y = p.y; g.ship.vx = 0; g.ship.vy = 0; return p.name; })()');
      await key(send, 'KeyE', 'keyDown', 0);
      await sleep(3200);
      await key(send, 'KeyE', 'keyUp');
      report.push(['planets found', await evaluate(send, '__farLedger.ledger.planetsFound')]);
      report.push(['data banked', await evaluate(send, '__farLedger.data')]);
      // Dock at the depot with E.
      await evaluate(send, '(() => { const g = __farLedger; g.ship.x = g.world.depot.x + 80; g.ship.y = g.world.depot.y; g.ship.vx = 0; g.ship.vy = 0; return 1; })()');
      await key(send, 'KeyE', 'keyDown'); await key(send, 'KeyE', 'keyUp');
      await sleep(250);
      report.push(['state at depot', await evaluate(send, '__farLedger.state')]);
      await key(send, 'KeyS', 'keyDown'); await key(send, 'KeyS', 'keyUp');
      await sleep(200);
      report.push(['state after leaving depot', await evaluate(send, '__farLedger.state')]);
      for (const [k, v] of report) console.log(k.padEnd(28), v);
      await shot(send, 'playtest.jpg');
    }

    const errors = events.filter((e) =>
      (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') ||
      (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') ||
      e.method === 'Runtime.exceptionThrown');
    console.log('console/page errors:', errors.length);
    for (const e of errors.slice(0, 5)) console.log(JSON.stringify(e.params).slice(0, 300));
  } finally {
    chrome.kill();
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
