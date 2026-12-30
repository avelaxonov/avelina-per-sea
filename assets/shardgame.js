/* Steklo: click the dot in the logo, collect the drifting shards, and the window comes back together. */
(function () {
  var dot = document.querySelector('.nav-logo .dot'); if (!dot) return;
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var C = ['#ff7a8a', '#ffb86b', '#7fd3ff', '#a98bff', '#8ff0a4', '#ffe27a'], st = document.createElement('style');
  st.textContent = '#sg{position:fixed!important;inset:0;z-index:2000!important;margin:0!important;background:#080a18f2;display:none;color:#eef;font-family:Jost,Inter,sans-serif;text-align:center;touch-action:manipulation}#sg.on{display:block}#sg svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}#sg .pc{cursor:pointer;transition:transform 1s cubic-bezier(.2,.8,.2,1),opacity .6s;stroke:#0b0e1f;stroke-width:3;stroke-linejoin:round}#sg .pc.in{cursor:default;pointer-events:none}#sg .gh{fill:none;stroke:#8fa0e055;stroke-width:1.5}#sg p{position:absolute;left:0;right:0;top:18px;margin:0;font-size:19px;pointer-events:none;padding:0 90px}#sg button{position:absolute;font:600 17px Jost,Inter,sans-serif;color:#eef;background:#2a2f5c;border:0;border-radius:30px;padding:11px 20px;cursor:pointer}#sg .x{top:12px;right:14px;z-index:2}#sg .again{bottom:26px;left:50%;transform:translateX(-50%);display:none;z-index:2}#sg.done .again{display:block}#sg.done .win{filter:drop-shadow(0 0 22px #a98bffaa)}.nav-logo .dot{cursor:pointer}';
  document.head.appendChild(st);
  var o = document.createElement('div'); o.id = 'sg'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Shard game');
  o.innerHTML = '<p aria-live="polite"></p><button class="x" type="button">Close</button><svg viewBox="-300 -300 600 600"><g class="win"></g></svg><button class="again" type="button">Break it again</button>';
  document.body.appendChild(o);
  var msg = o.querySelector('p'), win = o.querySelector('.win'), svg = o.querySelector('svg'), P = [], got = 0, raf, last;
  function pt(r, a) { a = a * Math.PI / 180; return [(r * Math.cos(a)).toFixed(1), (r * Math.sin(a)).toFixed(1)]; }
  function shapes() {
    var L = [];
    for (var i = 0; i < 6; i++) { var a = i * 60; L.push('M0 0L' + pt(58, a - 30) + 'L' + pt(96, a) + 'L' + pt(58, a + 30) + 'Z'); }
    for (i = 0; i < 6; i++) { a = i * 60; L.push('M' + pt(58, a - 30) + 'L' + pt(96, a) + 'L' + pt(158, a) + 'A158 158 0 0 0 ' + pt(158, a - 30) + 'Z'); L.push('M' + pt(58, a + 30) + 'L' + pt(96, a) + 'L' + pt(158, a) + 'A158 158 0 0 1 ' + pt(158, a + 30) + 'Z'); }
    return L;
  }
  function say() { msg.textContent = got === P.length ? 'You found all of them.' : got ? got + ' of ' + P.length : 'Tap the shards'; }
  function put(p) { p.e.setAttribute('transform', ''); p.e.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px) rotate(' + p.a + 'deg) translate(' + -p.cx + 'px,' + -p.cy + 'px)'; }
  function start() {
    got = 0; P = []; win.innerHTML = ''; o.classList.remove('done');
    var r = svg.getBoundingClientRect(), k = Math.min(r.width, r.height) / 600, W = r.width / k / 2 - 40, H = r.height / k / 2 - 50;
    shapes().forEach(function (d) { win.insertAdjacentHTML('beforeend', '<path class="gh" d="' + d + '"/>'); });
    shapes().forEach(function (d, i) {
      win.insertAdjacentHTML('beforeend', '<path class="pc" d="' + d + '" fill="' + C[(i < 6 ? i : i * 5 + (i >> 1)) % 6] + '"/>');
      var e = win.lastChild, b = e.getBBox(), a = Math.random() * 6.28, s = .72 + Math.random() * .28;
      var p = { e: e, cx: b.x + b.width / 2, cy: b.y + b.height / 2, x: Math.cos(a) * W * s, y: Math.sin(a) * H * s, a: Math.random() * 360, vx: (Math.random() - .5) * .7, vy: (Math.random() - .5) * .7, va: (Math.random() - .5) * .5, W: W, H: H };
      e.style.transition = 'none'; put(p); P.push(p);
      e.addEventListener('pointerdown', function () { if (p.in) return; p.in = true; e.style.transition = ''; e.getBoundingClientRect(); e.style.transform = 'none'; e.classList.add('in'); got++; say(); if (got === P.length) setTimeout(function () { o.classList.add('done'); }, 900); });
    });
    say(); cancelAnimationFrame(raf); if (!calm) raf = requestAnimationFrame(tick);
  }
  function tick() { raf = requestAnimationFrame(tick); var f = 1 + got * .09; P.forEach(function (p) { if (p.in) return; p.x += p.vx * f; p.y += p.vy * f; p.a += p.va; if (Math.abs(p.x) > p.W) p.vx = -Math.abs(p.vx) * Math.sign(p.x); if (Math.abs(p.y) > p.H) p.vy = -Math.abs(p.vy) * Math.sign(p.y); put(p); }); }
  function open(e) { e.preventDefault(); e.stopImmediatePropagation(); o.classList.add('on'); start(); o.querySelector('.x').focus(); }
  function close() { o.classList.remove('on'); cancelAnimationFrame(raf); }
  dot.addEventListener('click', open, true); o.querySelector('.x').onclick = close; o.querySelector('.again').onclick = start;
  addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
})();
