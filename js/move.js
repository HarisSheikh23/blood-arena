// Blood Arena, everything that moves with the scroll. One loop; it sleeps as soon as nothing changes.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const wide = () => innerWidth >= innerHeight, saver = !!navigator.connection?.saveData;
const set = (e, n, v) => { v = typeof v === 'number' ? v.toFixed(4) : v; if (e['_' + n] !== v) { e['_' + n] = v; e.style.setProperty(n, v); } };

// the first cut runs along the diagonal of this screen
document.documentElement.style.setProperty('--slant', `${-Math.atan(0.32 * innerHeight / innerWidth) * 57.3}deg`);

// ---------------------------------------------------------------- titles, letter by letter (screen readers get the whole word)
for (const h of $$('h2 span, h2, .steps h3, .moment .plate span')) {
  if (h.closest('.sr') || h.querySelector('span') || h.dataset.cut) continue;
  h.dataset.cut = 1; const text = h.textContent; let n = 0;
  h.setAttribute('aria-label', text); if (h.tagName === 'SPAN') h.setAttribute('role', 'text');
  h.innerHTML = text.split(' ').map((w) => `<span class="letters" aria-hidden="true">${[...w].map((c) => `<i style="--i:${n++}">${c}</i>`).join('')}</span>`).join(' ');
}
const eye = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) e.target.classList.add('seen'); else if (e.boundingClientRect.top > 0) e.target.classList.remove('seen'); }, { threshold: 0.35 });
for (const e of $$('h2, .steps li, .together dl > div, .how li, .moment .plate')) eye.observe(e);

// ---------------------------------------------------------------- films: loaded when they come near, only the ones in view play
const play = (v, on) => { if (on) { if (!v.src) { const s = v.dataset.src; v.src = s.endsWith('.mp4') ? s : `${s}-${wide() ? 'wide' : 'tall'}.mp4`; } if (v.paused) v.play().catch(() => {}); } else if (!v.paused) v.pause(); };
const steps = $$('.steps li');
const stepFilms = steps.map((l) => $('video', l)); let stepNow = -1;
function runStep(n) { if (saver || n === stepNow) return; stepNow = n; stepFilms.forEach((f, i) => { if (i === n) play(f, true); else { if (!f.paused) f.pause(); if (n >= 0 && i === n + 1 && !f.src) { f.preload = 'auto'; f.src = `${f.dataset.src}-${wide() ? 'wide' : 'tall'}.mp4`; } } }); }     // they lie over each other: only the one on top runs

// ---------------------------------------------------------------- the face-off: a take of the game, one picture per bit of scroll
const face = $('.face'), view = $('.face-view canvas'), pen = view.getContext('2d', { alpha: false }), words = $$('.face-words p'), flash = $('.face .flash');
const COUNT = 59, HIT = 54, shots = []; let shown = -1, kind = '';
function loadFace() {
  const k = wide() ? 'w' : 't'; if (kind === k || saver) return; kind = k; shots.length = 0; shown = -1;
  const order = [...Array(COUNT).keys()].sort((a, b) => (a % 8 ? a % 4 ? a % 2 ? 3 : 2 : 1 : 0) - (b % 8 ? b % 4 ? b % 2 ? 3 : 2 : 1 : 0) || a - b);       // first every eighth, then what lies between
  let i = 0; const next = () => { if (i >= order.length || kind !== k) return; const n = order[i++], im = new Image(); im.onload = async () => { try { await im.decode(); } catch {} if (kind === k) { shots[n] = im; shown = -1; if (n === 0 || shots.filter(Boolean).length > 7) face.classList.add('ready'); wake(); } next(); }; im.onerror = next; im.src = `face/${k}${String(n).padStart(2, '0')}.webp`; };
  for (let c = 0; c < 5; c++) next();
}
new IntersectionObserver((l, o) => { if (l[0].isIntersecting) { o.disconnect(); loadFace(); } }, { rootMargin: '140% 0px' }).observe(face);
function drawFace(p) {
  const at = clamp(p / 0.93) * (COUNT - 1); let n = Math.round(at), d = 0;
  while (!shots[n] && d < COUNT) { d++; n = shots[Math.round(at) - d] ? Math.round(at) - d : shots[Math.round(at) + d] ? Math.round(at) + d : -1; if (n < 0) n = Math.round(at); }
  const im = shots[n]; if (im && (shown !== n || view._w !== view.clientWidth)) {
    const r = Math.min(devicePixelRatio || 1, 1.5), w = view.clientWidth, h = view.clientHeight; if (view._w !== w || view._h !== h) { view.width = w * r; view.height = h * r; view._w = w; view._h = h; }
    const s = Math.max(view.width / im.width, view.height / im.height), iw = im.width * s, ih = im.height * s; pen.drawImage(im, (view.width - iw) / 2, (view.height - ih) * 0.4, iw, ih); shown = n;
  }
  for (const w of words) { const a = +w.dataset.from, b = +w.dataset.to, on = smooth((p - a) / 0.05) * (1 - smooth((p - b + 0.05) / 0.05)); set(w, '--o', on); set(w, '--e', 1 - smooth((p - a) / 0.07)); }
  const x = (at - HIT) / 1.6; set(flash, '--f', x < 0 ? 0 : 0.5 * Math.exp(-x * 1.7));
}

// ---------------------------------------------------------------- six fighters, each one cut away for the next
const fighters = $('.fighters'), cards = $$('.cast li'), live = cards.map((c) => $('.live', c));
// each card lies in a slanted window; the window moves away, what is in it stands still (two moves the graphics chip does alone, nothing is painted again)
const panes = cards.map((c) => { const w = document.createElement('div'); w.className = 'w'; w.append(...c.childNodes); c.append(w); return w; });
let slantA = 0;
for (const v of live) v.poster = v.dataset.poster;
const count = document.createElement('div'); count.className = 'count'; count.setAttribute('aria-hidden', 'true'); count.innerHTML = cards.map((_, i) => `<i style="--n:${i}"></i>`).join(''); $('.fighters .pin').append(count);
$('.cast').removeAttribute('tabindex');
function drawFighters(p, near) {
  const at = clamp(p) * (cards.length - 0.35), cur = Math.min(cards.length - 1, Math.floor(at));
  cards.forEach((c, i) => {
    const out = i < cards.length - 1 ? smooth((at - i - 0.72) / 0.28) : 0, came = i ? smooth((at - i + 0.24) / 0.3) : 1, vis = near && at > i - 0.3 && at < i + 1.001;
    c.style.zIndex = cards.length - i; set(c, '--vis', vis ? 'visible' : 'hidden'); if (!vis) return void (saver || live[i].paused || live[i].pause());
    const T = out > 0 ? (0.32 + 1.55 * out) * innerWidth : 0; if (c._T !== T) { c._T = T; c.style.transform = T ? `translate3d(${T}px,0,0) skewX(${-slantA}deg)` : 'none'; panes[i].style.transform = T ? `skewX(${slantA}deg) translate3d(${-T}px,0,0)` : 'none'; }
    set(c, '--in', came);
    if (!saver) { play(live[i], near && (out < 0.98) && (i === cur || came > 0.05)); const nx = live[i + 1]; if (nx && i === cur && !nx.src) { nx.preload = 'auto'; nx.src = nx.dataset.src; } }
    });
  const dot = Math.round(clamp(at - 0.36, 0, cards.length - 1)); if (count._d !== dot) { count._d = dot; [...count.children].forEach((e, i) => e.classList.toggle('on', i === dot)); }
}

// ---------------------------------------------------------------- twelve arenas: a flight
const arenas = $('.arenas'), places = $$('.places li'), name = document.createElement('p'); name.className = 'place-name plate'; name.innerHTML = '<span></span>'; name.setAttribute('aria-hidden', 'true'); $('.arenas .pin').append(name);
let said = -1;
// one canvas instead of twelve moving layers: a real phone (Mali-G52) drew the layers at 16 pictures a second
const flight = document.createElement('canvas'), brush = flight.getContext('2d', { alpha: false }), shotsA = []; flight.className = 'flight'; $('.arenas .pin').prepend(flight); let drawnA = '';
const srcA = places.map((e) => (wide() ? $('img', e).getAttribute('src') : $('source', e).getAttribute('srcset'))); let nextA = 0;
async function loadA() { while (nextA < srcA.length) { const i = nextA++, im = new Image(); im.src = srcA[i]; try { await im.decode(); shotsA[i] = await createImageBitmap(im); } catch { if (im.naturalWidth) shotsA[i] = im; } drawnA = ''; wake(); } }
new IntersectionObserver((l, o) => { if (!l[0].isIntersecting) return; o.disconnect(); for (let c = 0; c < 4; c++) loadA(); }, { rootMargin: '450% 0px' }).observe(arenas);       // early and four at a time: on a slow line they must be there before the visitor is
function put(im, x, y, w, h, z) {                                 // the picture fills w x h like "cover", z times bigger, cut off at the edges
  const W = flight.width, H = flight.height, iw = im.width || im.naturalWidth, ih = im.height || im.naturalHeight, s = Math.max(W / iw, H / ih) * z, sw = w / s, sh = h / s;
  brush.drawImage(im, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}
function drawArenas(p) {
  const at = clamp(p) * (places.length - 1);                     // the next one stands in a golden frame in the distance, comes nearer, and one is in it
  const r = Math.min(devicePixelRatio || 1, 1.5), W = Math.round(innerWidth * r), H = Math.round(pinH * r), key = `${at.toFixed(4)} ${W} ${H}`;
  if (key !== drawnA) {
    drawnA = key; if (flight.width !== W || flight.height !== H) { flight.width = W; flight.height = H; }
    const i = Math.min(places.length - 1, Math.floor(at)), g = at - i, a = shotsA[i] || shotsA.slice(0, i).findLast(Boolean), b = shotsA[i + 1];
    if (a) put(a, 0, 0, W, H, 1 + 0.55 * g);
    if (b && g > 0.02) { const open = Math.pow(g, 2.2), w = W * (0.22 + 0.78 * open), h = H * (0.18 + 0.82 * open), x = (W - w) / 2, y = (H - h) / 2; brush.globalAlpha = clamp((g - 0.02) * 9); put(b, x, y, w, h, 0.62 + 0.38 * open); brush.globalAlpha *= 1 - open * open; brush.strokeStyle = '#f3d592'; brush.lineWidth = 2 * r; brush.strokeRect(x, y, w, h); brush.globalAlpha = 1; }
  }
  const n = Math.min(places.length - 1, Math.round(at + 0.12)); if (n !== said) { said = n; $('span', name).textContent = $('h3', places[n]).textContent; }
}

// ---------------------------------------------------------------- ash, or rain beside the painting: a few dots on one canvas
const air = $('.air'), sky = air.getContext('2d'), dots = Array.from({ length: innerWidth < 700 ? 26 : 46 }, () => ({ x: Math.random(), y: Math.random(), v: 0.4 + Math.random(), s: Math.random(), a: Math.random() * 6 }));
let airOn = false, rain = 0, lastAir = 0; const solids = $$('.film, .fight, .fighters, .together, .arenas, .install, .face'), together = $('.together');
let pinH = innerHeight;
function sizeAir() { const r = innerWidth < 900 ? 0.75 : 1; air.width = air.clientWidth * r; air.height = air.clientHeight * r; }
function drawAir(now) {
  if (now - lastAir < 32) return; const dt = Math.min(0.06, (now - lastAir) / 1000); lastAir = now; const w = air.width, h = air.height; sky.clearRect(0, 0, w, h);
  const tb = at(together), wet = tb.top - scrollY < innerHeight * 0.5 && tb.top + tb.height - scrollY > innerHeight * 0.3; rain += ((wet ? 1 : 0) - rain) * 0.08;
  for (const d of dots) {
    d.y += dt * (rain * (1.5 + d.v) - (1 - rain) * 0.05 * d.v); d.x += dt * (rain * -0.12 + (1 - rain) * Math.sin(now / 900 + d.a) * 0.02); if (d.y < -0.05) { d.y = 1.05; d.x = Math.random(); } if (d.y > 1.08) { d.y = -0.08; d.x = Math.random(); } if (d.x < -0.05) d.x = 1.04;
    if (rain > 0.5) { sky.strokeStyle = `rgba(255,205,200,${0.10 + d.s * 0.2})`; sky.lineWidth = w / innerWidth * 0.8; sky.beginPath(); sky.moveTo(d.x * w, d.y * h); sky.lineTo((d.x + 0.004) * w, (d.y - 0.045 - 0.03 * d.v) * h); sky.stroke(); }
    else { sky.fillStyle = `rgba(255,${120 + d.s * 70 | 0},50,${(0.25 + 0.55 * Math.abs(Math.sin(now / 500 * d.v + d.a))) * (1 - rain)})`; const r = Math.max(1, (1.1 + d.s * 2.2) * w / innerWidth); sky.fillRect(d.x * w, d.y * h, r, r); }
  }
}

// ---------------------------------------------------------------- one loop
const list = $('.steps'), filmBox = $('.film-frame'), art = $('.together-art'), how = $('.how'), pos = new Map(); let raf = 0, last = 0;
// where every part lies on the page, measured only when the page changes its size (measuring in every picture made a real phone stutter)
const spots = new Map(); const at = (e) => { let s = spots.get(e); if (!s) { const r = e.getBoundingClientRect(); s = { top: r.top + scrollY, height: r.height }; spots.set(e, s); } return s; };
new ResizeObserver(() => { spots.clear(); wake(); }).observe($('main'));
const pinned = (e) => { const s = at(e), top = s.top - scrollY; return [-top / Math.max(1, s.height - pinH), top < innerHeight && top + s.height > 0]; };
const enter = (e, a = 1, b = 0.25) => clamp((a * innerHeight - (at(e).top - scrollY)) / ((a - b) * innerHeight));
function ease(key, to, k) { const had = pos.get(key); const v = had === undefined || Math.abs(had - to) > 0.5 ? to : had + (to - had) * k; pos.set(key, Math.abs(v - to) < 0.0002 ? to : v); return pos.get(key); }
function tick(now) {
  raf = 0; const dt = Math.min(0.1, (now - last) / 1000); last = now; const k = 1 - Math.exp(-dt * 11); let busy = false;
  const go = (key, to, f) => { const v = ease(key, to, k); f(v); if (v !== to) busy = true; };
  let [p, on] = pinned(face); if (on) go('face', clamp(p), drawFace);
  [p, on] = pinned(fighters); if (on) go('fight', clamp(p), (v) => drawFighters(v, true)); else if (fighters._on) drawFighters(p, false); fighters._on = on;
  [p, on] = pinned(arenas); if (on) go('fly', clamp(p), drawArenas);
  set(filmBox, '--v', smooth(enter(filmBox, 1, 0.3))); set(art, '--s', enter(art, 1, -0.2));
  { const s = at(how); set(how, '--run', clamp((innerHeight * 0.62 - s.top + scrollY) / s.height)); }
  { const s = at(list); for (let i = 0; i < steps.length - 1; i++) set(steps[i], '--b', clamp(1 - (s.top + (i + 1) * s.height / steps.length - scrollY) / innerHeight)); const p = (scrollY - s.top) / (s.height / steps.length); runStep(p > -0.8 && p < steps.length ? Math.max(0, Math.min(steps.length - 1, Math.round(p))) : -1); }
  airOn = solids.some((e) => { const s = at(e), t = s.top - scrollY; return t < innerHeight * 0.8 && t + s.height > innerHeight * 0.2; });
  if (airOn) { drawAir(now); busy = true; } else if (air._on) sky.clearRect(0, 0, air.width, air.height); air._on = airOn;
  if (busy && !document.hidden) raf = requestAnimationFrame(tick);
}
function wake() { if (!raf && !document.hidden) { last = performance.now() - 16; raf = requestAnimationFrame(tick); } }
addEventListener('scroll', wake, { passive: true }); document.addEventListener('visibilitychange', () => { if (document.hidden) { stepNow = -1; for (const v of [...live, ...stepFilms]) v.pause(); } else wake(); });
let was = innerWidth; addEventListener('resize', () => { sizeAir(); measure(); if (innerWidth !== was) { was = innerWidth; if (kind) loadFace(); } wake(); });
function measure() { pinH = $('.arenas .pin').clientHeight; set(document.documentElement, '--bar', `${Math.max(0, pinH - innerHeight)}px`);        // how much of it a phone's address bar hides just now
  slantA = Math.atan(0.5 * innerWidth / pinH) * 57.3; }
sizeAir(); measure(); drawFighters(0, false); drawArenas(0); wake();
