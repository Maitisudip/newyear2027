// All sound is synthesised here, so there is no copyrighted music in the page or the video.
function synth(name, sr) {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const make = (sec, f) => { const a = new Float32Array(sec * sr | 0); for (let i = 0; i < a.length; i++) a[i] = f(i / sr); return a; };
  if (name === 'boom') { let l = 0; return make(1.6, t => { l += (rnd() - l) * 0.09; return Math.min(1, t * 200) * (Math.sin(6.283 * (48 * t + 6 * (1 - Math.exp(-t * 14)))) * Math.exp(-t * 5) * .5 + l * Math.exp(-t * 4) * .9 + (rnd() > .985 ? rnd() * .22 : 0) * Math.exp(-t * 2.4) * Math.min(1, t * 4)); }); }
  if (name === 'whoosh') { let l = 0; return make(1.1, t => { l += (rnd() - l) * (.05 + t * .25); return l * Math.sin(Math.min(1, t / 1.1) * 3.1416) * .4 + Math.sin(6.283 * (500 * t + 500 * t * t)) * .03 * Math.sin(t / 1.1 * 3.1416); }); }
  if (name === 'pop') { let l = 0; return make(.5, t => { l += (rnd() - l) * .4; return l * Math.exp(-t * 22) * 1.1 + Math.sin(6.283 * (260 * t - 200 * t * t)) * Math.exp(-t * 25) * .5; }); }
  if (name === 'clink') return make(2, t => [2093, 3520, 5274, 6645].reduce((s, f, i) => s + Math.sin(6.283 * f * t) * Math.exp(-t * (3 + i * 2)) / (i + 1.5), 0) * .28 * Math.min(1, t * 900));
  if (name === 'beat') return make(.6, t => [[0, 1], [.2, .7]].reduce((s, [d, v]) => { const u = t - d; return u < 0 ? s : s + v * Math.min(1, u * 300) * Math.exp(-u * 16) * (Math.sin(6.283 * (62 * u + 2.2 * (1 - Math.exp(-u * 30)))) + .35 * Math.sin(6.283 * 150 * u) * Math.exp(-u * 20)); }, 0));
  if (name === 'chime') return make(1.6, t => [1175, 1760, 2349].reduce((s, f, i) => { const u = t - i * .07; return u < 0 ? s : s + Math.sin(6.283 * f * u) * Math.exp(-u * 5) * .13; }, 0));
  // music: a slow music-box waltz-like loop in D major, 16 bars of 4 beats
  const beat = 60 / 78, len = Math.round(64 * beat * sr), out = new Float32Array(len);
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const note = (b, m, v, decay, kind) => {
    const f = hz(m), st = Math.round(b * beat * sr), n = Math.round(Math.min(decay * 5, 7) * sr);
    for (let i = 0; i < n; i++) {
      const t = i / sr; let s;
      if (kind === 'pad') s = (Math.sin(6.283 * f * t) + .5 * Math.sin(6.283 * f * 1.003 * t) + .2 * Math.sin(12.566 * f * t)) * Math.min(1, t / .8) * Math.max(0, 1 - Math.max(0, t - 2.4) / 1.4);
      else s = (Math.sin(6.283 * f * t) + .35 * Math.sin(12.566 * f * t) * Math.exp(-t * 3) + .16 * Math.sin(6.283 * 4.02 * f * t) * Math.exp(-t * 9)) * Math.exp(-t / decay) * Math.min(1, t * 300);
      out[(st + i) % len] += s * v;
    }
  };
  const ch = [[50,57,62,66],[49,57,61,64],[47,54,62,66],[43,55,59,62],[50,57,62,66],[52,55,59,64],[45,57,61,64],[45,55,61,64],
              [47,54,62,66],[43,55,59,62],[50,57,62,66],[49,57,61,64],[43,55,59,62],[42,57,62,66],[45,57,62,64],[50,57,62,66]];
  const mel = [[0,78,2],[2,76,1],[3,74,1],[4,73,3],[7,69,1],[8,74,2],[10,76,1],[11,78,1],[12,79,3],[15,78,1],
    [16,78,2],[18,81,2],[20,79,1.5],[21.5,78,.5],[22,76,2],[24,74,1],[25,76,2],[28,73,3],[31,76,1],
    [32,78,1.5],[33.5,81,.5],[34,83,2],[36,81,2],[38,79,2],[40,78,3],[43,76,1],[44,76,2],[46,73,2],
    [48,79,2],[50,78,1],[51,76,1],[52,78,2],[54,74,2],[56,76,2],[58,73,2],[60,74,4]];
  ch.forEach((c, i) => {
    c.forEach((m, j) => { note(i * 4, m, j ? .022 : .05, 1, 'pad'); });
    [0,1,2,3,2,1,2,3].forEach((k, j) => note(i * 4 + j * .5, c[k] + 12, .045, .5));
  });
  mel.forEach(([b, m, d]) => { note(b, m, .15, .45 + d * .25); });
  // soft echo, wrapped so the loop has no seam
  const d1 = Math.round(beat * .75 * sr), src = out.slice();
  for (let i = 0; i < len; i++) out[i] += .28 * src[(i - d1 + len) % len] + .12 * src[(i - 2 * d1 + len) % len];
  return out;
}
