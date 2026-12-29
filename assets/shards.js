/* A few stained-glass shards drifting behind the page. Quiet on purpose:
   low opacity, slow, few. Off for reduced motion and when the tab is hidden. */
(function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var c = document.createElement('canvas'); c.id = 'shards'; c.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(c, document.body.firstChild);
  var x = c.getContext('2d'), W, H, dpr = Math.min(2, window.devicePixelRatio || 1);
  var COLORS = ['#ff7a8a', '#ffb86b', '#ffe27a', '#8ff0a4', '#7fd3ff', '#a98bff', '#ff7ad1', '#5fb6c6'];
  var N = Math.max(7, Math.min(14, Math.round(innerWidth / 110)));
  var S = [];
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function make(y) {
    var k = 3 + (Math.random() * 3 | 0), r = rnd(10, 26), pts = [];
    for (var i = 0; i < k; i++) { var a = i / k * Math.PI * 2 + rnd(-0.5, 0.5); pts.push([Math.cos(a) * r * rnd(0.6, 1.2), Math.sin(a) * r * rnd(0.6, 1.2)]); }
    return { x: rnd(0, W), y: y == null ? rnd(0, H) : y, vx: rnd(-0.08, 0.08), vy: rnd(-0.18, -0.05), a: rnd(0, 6.28), va: rnd(-0.003, 0.003), pts: pts, col: COLORS[Math.random() * COLORS.length | 0], o: rnd(0.10, 0.22) };
  }
  function size() { W = innerWidth; H = innerHeight; c.width = W * dpr; c.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); }
  size(); for (var i = 0; i < N; i++) S.push(make());
  addEventListener('resize', size);
  var raf, last = 0;
  function draw(t) {
    raf = requestAnimationFrame(draw);
    if (t - last < 33) return; last = t;
    x.clearRect(0, 0, W, H);
    S.forEach(function (s, i) {
      s.x += s.vx; s.y += s.vy; s.a += s.va;
      if (s.y < -40 || s.x < -40 || s.x > W + 40) S[i] = make(H + 30);
      x.save(); x.translate(s.x, s.y); x.rotate(s.a); x.globalAlpha = s.o;
      x.beginPath(); s.pts.forEach(function (p, j) { j ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); }); x.closePath();
      x.fillStyle = s.col; x.fill();
      x.globalAlpha = s.o * 1.6; x.lineWidth = 1.4; x.strokeStyle = 'rgba(40,48,60,0.55)'; x.stroke();
      x.globalAlpha = s.o * 1.4; x.beginPath(); x.moveTo(s.pts[0][0] * 0.5, s.pts[0][1] * 0.5); x.lineTo(s.pts[1][0] * 0.2, s.pts[1][1] * 0.2); x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = 1; x.stroke();
      x.restore();
    });
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) cancelAnimationFrame(raf); else raf = requestAnimationFrame(draw); });
  raf = requestAnimationFrame(draw);
})();
