// node src/build.mjs page   -> rebuilds only the one-file page
// node src/build.mjs from N -> same, but keeps the first N frames of the current video (30 a second)
// node src/build.mjs        -> rebuilds the page and the video (needs Google Chrome and ffmpeg)
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn, execFileSync } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url';
const src = path.dirname(fileURLToPath(import.meta.url)), root = path.dirname(src), PARTS = 4, sleep = ms => new Promise(r => setTimeout(r, ms));
const audio = fs.readFileSync(src + '/audio.js', 'utf8'), page = root + '/Happy-2027-Ritu.html';
const data = [1,2,3,4,5,6,7].map(n => 'data:image/jpeg;base64,' + fs.readFileSync(`${src}/photos/${n}.jpg`).toString('base64'));
fs.writeFileSync(page, fs.readFileSync(src + '/index.html', 'utf8').replace('<script src="audio.js"></script>', () => `<script>\n${audio}</script>`).replace(/const PHOTOS = .*\/\*PHOTOS\*\//, () => `const PHOTOS = ${JSON.stringify(data)};`));

export async function open(tmp, port, url, w, h) {
  const proc = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${tmp}/p${port}`, '--hide-scrollbars', '--no-first-run', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
  let t; for (let i = 0; i < 80 && !t; i++) { await sleep(250); try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); let id = 0; const wait = {}, errors = [];
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description); if (wait[d.id]) { wait[d.id](d); delete wait[d.id]; } };
  const cmd = (method, params = {}) => new Promise(r => { wait[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  const ev = async e => { const r = (await cmd('Runtime.evaluate', { expression: e, returnByValue: true })).result; if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value; };
  await cmd('Runtime.enable'); await cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await cmd('Page.navigate', { url });
  for (let i = 0; !await ev('window.READY||0'); i++) { if (i > 150) throw new Error('page did not load'); await sleep(200); }
  // the video must never be drawn with fallback fonts: reload until all four web fonts are in
  for (let i = 0; url.endsWith('#rec') && await ev("[...document.fonts].filter(f=>f.status=='loaded').length") < 4; i++) { if (i === 5) throw new Error('web fonts did not load, check the internet connection'); await cmd('Page.reload'); await sleep(1500); while (!await ev('window.READY||0')) await sleep(200); }
  return { cmd, ev, errors, close: async () => { ws.close(); proc.kill(); await new Promise(r => proc.exitCode !== null || proc.signalCode ? r() : proc.on('exit', r)); } };
}
const small = "cv.width=39;cv.height=69;K=.1;H=693;L=0;"; // tiny canvas: runs the story quickly without real drawing cost
export async function renderPart(t, from, to, file) {
  await t.ev(`(()=>{${small}for(let i=0;i<${from * 2};i++)frame(1/60);size()})()`);
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=1080:1920', '-c:v', 'libx264', '-b:v', '1250k', '-maxrate', '3500k', '-bufsize', '5000k', '-preset', 'medium', '-threads', '2', '-pix_fmt', 'yuv420p', file], { stdio: ['pipe', 'inherit', 'inherit'] }), done = new Promise(r => ff.on('close', r));
  for (let n = from; n < to; n++) { const b = Buffer.from((await t.ev("frame(1/60);frame(1/60);cv.toDataURL('image/jpeg',.92)")).slice(23), 'base64'); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); }
  ff.stdin.end(); if (await done) throw new Error('ffmpeg failed');
}
async function video() {
  const tmp = fs.mkdtempSync(os.tmpdir() + '/ritu-'), url = pathToFileURL(page) + '#rec', tabs = [];
  try {
    for (const t of await Promise.all(Array.from({ length: PARTS }, (_, i) => open(tmp, 9401 + i, url, 390, 693)))) tabs.push(t);
    const plan = await tabs[0].ev(`(()=>{${small}let n=0,end=1e9,at=[];while(n<end&&n<6000){frame(1/60);frame(1/60);n++;if(cur!==(at.at(-1)||[])[0])at.push([cur,+now.toFixed(1)]);if(cur===8&&end===1e9)end=n+Math.round(11*30)}return {n,at,log:sfxLog,fonts:[...document.fonts].filter(f=>f.status=='loaded').length}})()`);
    console.log('fonts', plan.fonts, 'scenes', JSON.stringify(plan.at), 'seconds', plan.n / 30);
    await tabs[0].close(); tabs[0] = await open(tmp, 9401 + PARTS, url, 390, 693);
    const keep = process.argv[2] === 'from' ? +process.argv[3] : 0, cut = i => Math.round(keep + (plan.n - keep) * i / PARTS), list = Array.from({ length: PARTS }, (_, i) => `v${i}`);
    if (keep) { execFileSync('ffmpeg', ['-v', 'error', '-i', root + '/Happy-2027-Ritu.mp4', '-an', '-c', 'copy', '-f', 'segment', '-segment_frames', String(keep), '-reset_timestamps', '1', tmp + '/old%d.mp4']); list.unshift('old0'); const got = +execFileSync('ffprobe', ['-v', 'error', '-count_packets', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', tmp + '/old0.mp4']).toString().replace(',', ''); if (got !== keep) throw new Error('frame ' + keep + ' is not a clean cut point'); }
    await Promise.all(tabs.map((t, i) => renderPart(t, cut(i), cut(i + 1), `${tmp}/v${i}.mp4`)));
    const synth = new Function(audio + ';return synth')(), sr = 44100, len = Math.ceil(plan.n / 30 * sr), mix = new Float32Array(len), music = synth('music', sr), cache = {};
    for (let i = 0; i < len; i++) mix[i] = music[i % music.length] * .8 * Math.min(1, i / sr / 1.5, (len - i) / sr / 3);
    for (const [at, name, v] of plan.log) { const s = cache[name] ??= synth(name, sr), o = Math.round(at * sr); for (let i = 0; i < s.length && o + i < len; i++) mix[o + i] += s[i] * v * .6 * Math.min(1, (len - o - i) / sr / 2); }
    fs.writeFileSync(tmp + '/a.raw', Buffer.from(mix.buffer)); fs.writeFileSync(tmp + '/list.txt', list.map(f => `file '${f}.mp4'`).join('\n'));
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-i', tmp + '/list.txt', '-f', 'f32le', '-ar', String(sr), '-ac', '1', '-i', tmp + '/a.raw', '-af', 'loudnorm=I=-16:TP=-1.5', '-ar', '44100', '-ac', '2', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', root + '/Happy-2027-Ritu.mp4'], { stdio: 'inherit' });
  } finally { await Promise.all(tabs.map(t => t.close())); fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv[2] !== 'page') await video();
