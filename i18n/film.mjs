/* Save the project animations as MP4 files, in the three languages.
   Needs Node 22+, ffmpeg and Chrome, and the site served locally:
     python -m http.server 8899 --bind 127.0.0.1
     node i18n/film.mjs            all of them
     node i18n/film.mjs gate fr    one of them
   CHROME gives another path to the browser. */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SITE = 'http://127.0.0.1:8899', FPS = 24, SECONDS = 5.5, SIZE = 1080;
const [only, onlyLang] = process.argv.slice(2);
const profile = mkdtempSync(join(tmpdir(), 'film-'));
const chrome = spawn(process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--hide-scrollbars', 'about:blank']);
const port = await new Promise((resolve, reject) => {
  chrome.on('error', reject);
  chrome.stderr.on('data', d => { const m = /127\.0\.0\.1:(\d+)/.exec(d); if (m) resolve(m[1]); });
});
const [tab] = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).filter(p => p.type === 'page');
const socket = new WebSocket(tab.webSocketDebuggerUrl);
await once(socket, 'open');

let id = 0;
const waiting = new Map();
socket.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (!waiting.has(m.id)) return;
  const [resolve, reject] = waiting.get(m.id);
  waiting.delete(m.id);
  m.error || m.result.exceptionDetails ? reject(new Error(JSON.stringify(m.error ?? m.result.exceptionDetails))) : resolve(m.result);
};
const send = (method, params = {}) => new Promise((resolve, reject) => {
  waiting.set(++id, [resolve, reject]);
  socket.send(JSON.stringify({ id, method, params }));
});
const run = async expression => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value;
const open = async url => {
  await send('Page.navigate', { url });
  for (let i = 0; i < 100; i++) {
    await new Promise(r => setTimeout(r, 100));
    if (await run(`location.href === ${JSON.stringify(url)} && document.readyState === 'complete' && !!window.animations`)) return run('document.fonts.ready.then(() => 1)');
  }
  throw new Error(`no animations on ${url}`);
};

try {
  await send('Emulation.setDeviceMetricsOverride', { width: SIZE, height: SIZE, deviceScaleFactor: 1, mobile: false });
  for (const lang of ['fr', 'en', 'ar'].filter(l => !onlyLang || l === onlyLang)) {
    for (const page of ['/', '/studio/']) {
      const url = SITE + (lang === 'fr' ? '' : `/${lang}`) + page;
      await open(url);
      for (const name of await run('animations.map(a => a.figure.dataset.anim)')) {
        if (only && name !== only) continue;
        await open(url);
        /* the figure leaves its section, which may be hidden until it is scrolled to */
        const steps = await run(`(() => { const a = animations.find(a => a.figure.dataset.anim === '${name}'); window.film = a;
          a.figure.classList.add('film'); document.body.append(a.figure); document.body.classList.add('film-page'); a.seek(0); return a.steps; })()`);
        await run('document.fonts.ready.then(() => new Promise(r => setTimeout(r, 400)))');
        const file = `assets/anim/${name}-${lang}.mp4`;
        const ffmpeg = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', FPS, '-i', '-',
          '-vf', 'tpad=stop_mode=clone:stop_duration=1.5,scale=out_range=tv', '-c:v', 'libx264', '-crf', '24', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file],
          { stdio: ['pipe', 'inherit', 'inherit'] });
        const total = Math.round(steps * SECONDS * FPS);
        for (let frame = 0; frame <= total; frame++) {
          await run(`film.seek(${frame / total * steps})`);
          const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
          if (!ffmpeg.stdin.write(Buffer.from(data, 'base64'))) await once(ffmpeg.stdin, 'drain');
        }
        ffmpeg.stdin.end();
        const [code] = await once(ffmpeg, 'close');
        if (code) throw new Error(`ffmpeg failed on ${file}`);
        console.log(file);
      }
    }
  }
} finally {
  const closed = once(chrome, 'exit');
  send('Browser.close').catch(() => chrome.kill());
  await closed;
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
