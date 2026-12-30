// Blood Arena, the page. Everything important works without this file; it adds the scene, the film and the small duel.
const SUPPORT_LINK = '';            // put the address of the support page here (Ko-fi or similar) and the button appears

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, ua = navigator.userAgent;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

if (SUPPORT_LINK) { const a = $('[data-support]'); a.href = SUPPORT_LINK; a.hidden = false; }

// ---------------------------------------------------------------- who is looking
const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const inApp = /Instagram|FBAN|FBAV|TikTok|musical_ly|Snapchat|Line\//.test(ua);
if (ios) $('[data-ios]').hidden = false;
if (inApp && !ios) for (const a of $$('[data-dl]')) a.addEventListener('click', () => setTimeout(() => { $('[data-inapp]').hidden = false; }, 1800));

// ---------------------------------------------------------------- the button that follows, only while no other one is on the screen
{
  const bar = $('[data-bar]'), seen = new Set();
  const io = new IntersectionObserver((list) => {
    for (const e of list) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target);
    const on = seen.size === 0 && scrollY > 200;
    bar.classList.toggle('on', on); bar.inert = !on;
  });
  for (const a of $$('main [data-dl], .duel, .moment')) io.observe(a);
}

// ---------------------------------------------------------------- the film: loaded only when it comes near, stopped when it is gone
{
  const v = $('.film video'), b = $('.film-btn'), tall = matchMedia('(max-aspect-ratio: 1/1)').matches;
  if (tall) v.poster = v.dataset.posterTall;
  let wanted = !calm.matches && !navigator.connection?.saveData, near = false;
  const run = () => { if (!v.src) v.src = tall ? v.dataset.tall : v.dataset.wide; if (near && wanted) v.play().catch((e) => { if (e.name === 'NotAllowedError') { wanted = false; label(); } }); /* a play cut short by scrolling past is no refusal */ else v.pause(); label(); };
  const label = () => { b.hidden = false; b.textContent = wanted ? 'Pause' : 'Play'; b.setAttribute('aria-label', wanted ? 'Pause the film' : 'Play the film'); };
  label();
  new IntersectionObserver(([e], o) => { if (e.isIntersecting && wanted) { v.preload = 'auto'; v.src = tall ? v.dataset.tall : v.dataset.wide; o.disconnect(); } }, { rootMargin: '500px 0px' }).observe(v);
  new IntersectionObserver(([e]) => { near = e.isIntersecting; if (wanted) run(); else v.pause(); }, { threshold: 0.15 }).observe(v);
  b.addEventListener('click', () => { wanted = !wanted; near = true; run(); });
}

// ---------------------------------------------------------------- the scene: after the first picture, only where it can run
const windows = $$('[data-scene]');
async function scene() {
  if (calm.matches || navigator.connection?.saveData) return;
  const canvas = $('#scene');
  try { const t = document.createElement('canvas'); const gl = t.getContext('webgl2', { failIfMajorPerformanceCaveat: true }); if (!gl) return; gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch { return; }
  let S;
  try { const m = await import('./scene.js'); S = await m.start({ canvas, onDuel: said, onSlow: () => root.classList.remove('has-3d') }); } catch (e) { console.info('The 3D scene is off:', e?.message); return; }
  root.classList.add('has-3d');

  const words = $('.moment-words');
  const look = () => {
    let best = null, most = 0; const h = innerHeight;
    for (const w of windows) { const r = w.getBoundingClientRect(), part = Math.min(r.bottom, h) - Math.max(r.top, 0); if (part > most) { most = part; best = [w, r]; } }
    S.active(!!best && root.classList.contains('has-3d'));
    if (!best) return;
    const [w, r] = best, kind = w.dataset.scene;
    const p = kind === 'moment' ? clamp((h * 0.5 - r.top) / r.height) : clamp(-r.top / r.height);
    S.show(kind, p);
    if (kind === 'moment') { words.style.setProperty('--a', clamp((p - 0.24) * 9).toFixed(2)); words.style.setProperty('--b', clamp((p - 0.42) * 9).toFixed(2)); }
    if (kind !== 'duel') { if (playing) stop(); }
  };
  addEventListener('scroll', look, { passive: true }); addEventListener('resize', look);

  // a finger or the mouse turns the sword
  let x = null;
  const hero = $('.hero'), last = $('.last');
  for (const w of [hero, last]) {
    w.addEventListener('pointerdown', (e) => { x = e.clientX; });
    w.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') S.look(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1)); if (x !== null) { S.turn((e.clientX - x) * 0.05); x = e.clientX; } });
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) w.addEventListener(n, () => { x = null; });
  }

  // one deflect
  const duel = $('.duel'), btn = $('#duel-btn'), word = $('#duel-btn span'), say = $('.duel-say'), call = $('.call'), posture = $('.posture i'), hurt = $('.hurt');
  let playing = false;
  const shout = (t, cls = '') => { call.className = 'call plate'; void call.offsetWidth; $('span', call).textContent = t; call.classList.add(...`${cls}`.split(' ').filter(Boolean)); };
  const stop = () => { playing = false; S.duelStop(); word.textContent = 'Start'; };
  const begin = () => { playing = true; posture.style.setProperty('--v', 0); call.className = 'call plate'; say.textContent = 'Wait for the blade. One tap, just before it lands.'; word.textContent = 'Deflect'; S.duelStart(); };
  function press() { if (playing) S.press(); }
  said.now = (what, n) => {
    if (what === 'hit') { shout('Hit', 'go bad'); hurt.classList.remove('go'); void hurt.offsetWidth; hurt.classList.add('go'); posture.style.setProperty('--v', 0); say.textContent = 'You bleed. Wait for the blade, then tap once.'; return; }
    posture.style.setProperty('--v', n / 3); navigator.vibrate?.(what === 'broken' ? [20, 40, 50] : 18);
    if (what === 'broken') { playing = false; shout('Posture broken', 'stay'); say.textContent = 'Now they stand open. In the game, this is where you finish it.'; word.textContent = 'Again'; } else { shout('Deflect', 'go'); say.textContent = n === 1 ? 'Good. Two more and the guard breaks.' : 'One more.'; }
  };
  btn.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (playing) press(); });
  btn.addEventListener('click', (e) => { if (!playing) begin(); else if (e.detail === 0) press(); });
  duel.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; press(); });
  look();
}
function said(what, n) { said.now?.(what, n); }

if (root.classList.contains('move')) import('./move.js').catch((e) => { root.classList.remove('move'); console.info('The moving parts are off:', e?.message); });

// the pictures of the four steps come when they are near
{ const o = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) { e.target.poster = e.target.dataset.poster; o.unobserve(e.target); } }, { rootMargin: '900px 0px' }); for (const v of $$('.steps video')) o.observe(v); }

const later = () => ('requestIdleCallback' in window ? requestIdleCallback(scene, { timeout: 1500 }) : setTimeout(scene, 300));
document.readyState === 'complete' ? later() : addEventListener('load', later);
