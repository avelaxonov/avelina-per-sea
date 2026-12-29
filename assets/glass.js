/* Breaking glass between Weaver's Cradle and Steklo.
   Ported from the Steklo site. The first page covers the screen with a dark pane
   and cracks it where you clicked. The next page starts under the same pane and lets it fall. */
(function () {
  var KEY = 'perSea.glass', reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function rng(seed) { var h = 2166136261; seed = String(seed); for (var i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); } return function () { h += 0x6D2B79F5; var t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function clip(poly, x0, y0, x1, y1) {
    function cut(p, inside, inter) { var o = []; for (var i = 0; i < p.length; i++) { var a = p[i], b = p[(i + 1) % p.length], ia = inside(a), ib = inside(b); if (ia) o.push(a); if (ia !== ib) o.push(inter(a, b)); } return o; }
    function X(v) { return function (a, b) { var t = (v - a[0]) / (b[0] - a[0]); return [v, a[1] + t * (b[1] - a[1])]; }; }
    function Y(v) { return function (a, b) { var t = (v - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), v]; }; }
    var p = cut(poly, function (q) { return q[0] >= x0; }, X(x0)); if (!p.length) return p;
    p = cut(p, function (q) { return q[0] <= x1; }, X(x1)); if (!p.length) return p;
    p = cut(p, function (q) { return q[1] >= y0; }, Y(y0)); if (!p.length) return p;
    return cut(p, function (q) { return q[1] <= y1; }, Y(y1));
  }
  function pane(W, H, dpr) {
    var c = document.createElement('canvas'); c.width = W * dpr; c.height = H * dpr;
    var g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    var bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#1a2044'); bg.addColorStop(1, '#0b0e20'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    [[.25, .2, '110,150,255'], [.7, .15, '140,110,255'], [.55, .75, '224,110,150']].forEach(function (b) {
      var r = g.createRadialGradient(W * b[0], H * b[1], 0, W * b[0], H * b[1], Math.max(W, H) * .45);
      r.addColorStop(0, 'rgba(' + b[2] + ',.2)'); r.addColorStop(1, 'rgba(' + b[2] + ',0)'); g.fillStyle = r; g.fillRect(0, 0, W, H);
    });
    return c;
  }
  function make(cx, cy, seed) {
    var o = { W: innerWidth, H: innerHeight, dpr: Math.min(2, devicePixelRatio || 1) }, R = rng(seed), N = 13;
    o.cx = cx; o.cy = cy; o.tex = pane(o.W, o.H, o.dpr); o.N = N; o.ang = []; o.grid = [];
    for (var i = 0; i < N; i++) o.ang.push((i + R() * .7) / N * Math.PI * 2);
    o.max = Math.max(Math.hypot(cx, cy), Math.hypot(o.W - cx, cy), Math.hypot(cx, o.H - cy), Math.hypot(o.W - cx, o.H - cy)) + 4;
    o.rings = [0, .08, .22, .42, .66, 1.05].map(function (k) { return k * o.max; });
    for (var a = 0; a < N; a++) { o.grid.push([]); for (var r = 0; r < o.rings.length; r++) { var rr = o.rings[r]; if (r > 0 && r < o.rings.length - 1) rr *= .85 + R() * .3; o.grid[a].push([cx + Math.cos(o.ang[a]) * rr, cy + Math.sin(o.ang[a]) * rr]); } }
    o.R = R;
    var c = document.createElement('canvas'); c.id = 'glassbreak'; c.setAttribute('aria-hidden', 'true');
    c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:500;pointer-events:none';
    c.width = o.W * o.dpr; c.height = o.H * o.dpr; o.cv = c; o.x = c.getContext('2d'); o.x.setTransform(o.dpr, 0, 0, o.dpr, 0, 0);
    (document.body || document.documentElement).appendChild(c);
    return o;
  }
  function whole(o, al) { o.x.globalAlpha = al; o.x.drawImage(o.tex, 0, 0, o.W, o.H); o.x.globalAlpha = 1; }
  function cracks(o, k) {
    var x = o.x, n = Math.max(1, Math.ceil(k * (o.rings.length - 1)));
    x.save(); x.strokeStyle = 'rgba(226,232,255,.8)'; x.lineWidth = 1.3; x.shadowColor = 'rgba(160,180,255,.7)'; x.shadowBlur = 5;
    for (var i = 0; i < o.N; i++) { x.beginPath(); x.moveTo(o.cx, o.cy); for (var r = 1; r <= n; r++) x.lineTo(o.grid[i][r][0], o.grid[i][r][1]); x.stroke(); }
    x.restore();
  }
  function fall(o) {
    var S = [], R = o.R, N = o.N, G = o.grid;
    for (var a = 0; a < N; a++) for (var r = 0; r < o.rings.length - 1; r++) {
      var b = (a + 1) % N, p = r === 0 ? [G[a][0], G[a][1], G[b][1]] : [G[a][r], G[a][r + 1], G[b][r + 1], G[b][r]];
      p = clip(p, 0, 0, o.W, o.H); if (p.length < 3) continue;
      var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, mx = 0, my = 0;
      p.forEach(function (q) { mx += q[0] / p.length; my += q[1] / p.length; x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); });
      var w = Math.ceil(x1 - x0) + 4, h = Math.ceil(y1 - y0) + 4, s = document.createElement('canvas'); s.width = w * o.dpr; s.height = h * o.dpr;
      var g = s.getContext('2d'); g.setTransform(o.dpr, 0, 0, o.dpr, 0, 0); g.translate(2 - x0, 2 - y0); g.beginPath(); p.forEach(function (q, k) { k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.closePath();
      g.save(); g.clip(); g.drawImage(o.tex, 0, 0, o.W, o.H); g.restore();
      g.strokeStyle = 'hsla(' + Math.floor(R() * 360) + ',70%,80%,.7)'; g.lineWidth = 1.1; g.stroke();
      var dx = mx - o.cx, dy = my - o.cy, d = Math.hypot(dx, dy) || 1;
      S.push({ c: s, ox: x0 - 2 - mx, oy: y0 - 2 - my, w: w, h: h, x: mx, y: my, vx: dx / d * (1.4 + R() * 3), vy: dy / d * (1 + R() * 2) - 2.4 * R(), a: 0, va: (R() - .5) * .08, t: d / o.max * 140 });
    }
    var t0 = performance.now(), last = t0;
    (function f(now) {
      var t = now - t0, k = Math.min(3, Math.max(0, now - last) / 16.7), live = false, x = o.x; last = now; x.clearRect(0, 0, o.W, o.H);
      S.forEach(function (s) {
        var al = 1; if (t >= s.t) { s.vy += .4 * k; s.x += s.vx * k; s.y += s.vy * k; s.a += s.va * k; al = Math.max(0, 1 - (t - s.t) / 950); }
        if (al > 0 && s.y < o.H + 200) { live = true; x.save(); x.globalAlpha = al; x.translate(s.x, s.y); x.rotate(s.a); x.drawImage(s.c, s.ox, s.oy, s.w, s.h); x.restore(); }
      });
      if (live && t < 2200) requestAnimationFrame(f); else o.cv.remove();
    })(t0);
  }
  // leaving the Cradle
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-glass]');
    if (!a || reduce || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || document.getElementById('glassbreak')) return;
    e.preventDefault();
    var r = a.getBoundingClientRect(), cx = e.clientX || r.left + r.width / 2, cy = e.clientY || r.top + r.height / 2, seed = String(Date.now());
    try { sessionStorage.setItem(KEY, JSON.stringify({ x: cx, y: cy, s: seed, t: Date.now() })); } catch (err) {}
    var o = make(cx, cy, seed), t0 = performance.now(), gone = false;
    (function f(now) {
      var t = Math.max(0, now - t0); o.x.clearRect(0, 0, o.W, o.H); whole(o, Math.min(1, t / 170)); if (t > 170) cracks(o, Math.min(1, (t - 170) / 240));
      if (t < 420) requestAnimationFrame(f); else if (!gone) { gone = true; location.href = a.href; }
    })(t0);
  });
  addEventListener('pageshow', function (e) { if (e.persisted) { var c = document.getElementById('glassbreak'); if (c) c.remove(); } });
  // arriving at Steklo
  if (document.documentElement.hasAttribute('data-glass-in')) {
    var g = null; try { g = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); } catch (err) {}
    if (g && !reduce && Date.now() - g.t < 8000) {
      var o = make(g.x, g.y, g.s); whole(o, 1); cracks(o, 1);
      var go = function () { setTimeout(function () { fall(o); }, 90); };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
    }
  }
})();
