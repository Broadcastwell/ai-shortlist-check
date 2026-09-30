// Development only (never shipped): drives the Chrome already installed on this machine,
// headless, over the DevTools protocol on a pipe. No npm dependencies. Each launch uses a
// throwaway profile, so the owner's own Chrome profile is never touched.

import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';

export function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  return candidates.find((p) => existsSync(p)) || null;
}

export async function launch({ extensionDebugging = false } = {}) {
  const exe = findChrome();
  if (!exe) throw new Error('Chrome not found (set CHROME_PATH)');
  const profile = mkdtempSync(join(tmpdir(), 'shortlist-chrome-'));
  const args = [
    '--headless=new',
    '--remote-debugging-pipe',
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-sync',
    '--disable-default-apps',
    '--disable-features=Translate,OptimizationHints,MediaRouter',
    '--force-color-profile=srgb',
    '--mute-audio',
  ];
  if (extensionDebugging) args.push('--enable-unsafe-extension-debugging');
  args.push('about:blank');
  const proc = spawn(exe, args, { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
  const toChrome = proc.stdio[3];
  const fromChrome = proc.stdio[4];
  let stderr = '';
  proc.stderr.on('data', (d) => { stderr = (stderr + d).slice(-4000); });

  let nextId = 1;
  const pending = new Map();
  const listeners = new Set();
  let buffer = '';
  fromChrome.on('data', (chunk) => {
    buffer += chunk.toString('utf8');
    let at;
    while ((at = buffer.indexOf('\0')) >= 0) {
      const raw = buffer.slice(0, at);
      buffer = buffer.slice(at + 1);
      const msg = JSON.parse(raw);
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject, method } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(`${method}: ${msg.error.message}`));
        else resolve(msg.result);
      } else if (msg.method) {
        for (const fn of listeners) fn(msg);
      }
    }
  });
  const exited = new Promise((resolve) => proc.on('exit', resolve));

  function send(method, params = {}, sessionId) {
    const id = nextId++;
    const msg = { id, method, params };
    if (sessionId) msg.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`${method}: no answer in 30 s. ${stderr.slice(-400)}`));
      }, 30000);
      pending.set(id, {
        method,
        resolve: (v) => { clearTimeout(timer); resolve(v); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      });
      toChrome.write(JSON.stringify(msg) + '\0');
    });
  }

  const version = await send('Browser.getVersion');

  async function newPage({ width = 380, height = 600, scale = 1, dark = false, initScript } = {}) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const s = (method, params) => send(method, params, sessionId);
    const problems = [];
    const onEvent = (msg) => {
      if (msg.sessionId !== sessionId) return;
      const p = msg.params || {};
      if (msg.method === 'Runtime.consoleAPICalled' && (p.type === 'error' || p.type === 'warning' || p.type === 'assert')) {
        problems.push(`console.${p.type}: ${(p.args || []).map((a) => a.value ?? a.description).join(' ')}`);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        problems.push(`exception: ${p.exceptionDetails?.exception?.description || p.exceptionDetails?.text}`);
      } else if (msg.method === 'Log.entryAdded' && (p.entry.level === 'error' || p.entry.level === 'warning')) {
        problems.push(`log.${p.entry.level}: ${p.entry.text} ${p.entry.url || ''}`.trim());
      }
    };
    listeners.add(onEvent);
    await s('Page.enable');
    await s('Runtime.enable');
    await s('Log.enable');
    await s('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false });
    await s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] });
    if (initScript) await s('Page.addScriptToEvaluateOnNewDocument', { source: initScript });

    async function evaluate(expression) {
      const r = await s('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(`evaluate: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}`);
      return r.result.value;
    }
    async function goto(url, { waitFor } = {}) {
      const loaded = new Promise((resolve) => {
        const fn = (msg) => {
          if (msg.sessionId === sessionId && msg.method === 'Page.loadEventFired') { listeners.delete(fn); resolve(); }
        };
        listeners.add(fn);
      });
      const nav = await s('Page.navigate', { url });
      if (nav.errorText) throw new Error(`navigate ${url}: ${nav.errorText}`);
      await loaded;
      if (waitFor) {
        const until = Date.now() + 10000;
        while (!(await evaluate(waitFor))) {
          if (Date.now() > until) throw new Error(`timed out waiting for ${waitFor} on ${url}`);
          await new Promise((r) => setTimeout(r, 25));
        }
      }
      await evaluate('document.fonts.ready.then(() => true)');
    }
    async function screenshot(clip) {
      const params = { format: 'png', captureBeyondViewport: true };
      if (clip) params.clip = { ...clip, scale: 1 };
      const { data } = await s('Page.captureScreenshot', params);
      return Buffer.from(data, 'base64');
    }
    async function resize(w, h) {
      await s('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: false });
    }
    async function close() {
      listeners.delete(onEvent);
      await send('Target.closeTarget', { targetId }).catch(() => {});
    }
    return { send: s, evaluate, goto, screenshot, resize, close, problems };
  }

  async function close() {
    await send('Browser.close').catch(() => {});
    await Promise.race([exited, new Promise((r) => setTimeout(r, 5000))]);
    if (proc.exitCode === null) proc.kill();
    for (let i = 0; i < 10; i++) {
      try { rmSync(profile, { recursive: true, force: true }); break; } catch { await new Promise((r) => setTimeout(r, 300)); }
    }
  }

  return { send, newPage, close, version };
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

// A static server on 127.0.0.1 for rendering pages from disk with correct media types.
export function serve(root) {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (path === '/favicon.ico') {
        res.writeHead(204).end();
        return;
      }
      const file = normalize(join(root, path.endsWith('/') ? path + 'index.html' : path));
      if (!file.startsWith(normalize(root + sep)) || !existsSync(file) || !statSync(file).isFile()) {
        res.writeHead(404).end('not found');
        return;
      }
      res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(readFileSync(file));
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ origin: `http://127.0.0.1:${port}`, close: () => new Promise((r) => server.close(r)) });
    });
  });
}
