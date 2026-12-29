/* ============================================================
   PER SEA — a tiny time-killer, two skins of one game.
     • sea   : a cuttlefish gathers bubbles, jets backward and
               stuns jellyfish with a blob of ink.
     • cradle: a silkworm gathers leaves, flicks a thread back
               to stun beetles.
   Plain canvas shapes. The loop runs only while open (cancelled
   on close / pause / tab-hidden), so it's idle-free. Secret:
   drop 3–6 stones on the logo dot.
   ============================================================ */
(function () {
  var W = 460, H = 330;
  var CRADLE = !!document.querySelector('link[href*="cradle.css"], link[href*="creative.css"]');
  // super-power: a brief shield with a long recharge — translucent camouflage / a spun cocoon
  var POWER_DUR = CRADLE ? 4.6 : 4.2, POWER_CD = 15;

  // neon palettes — hero + matching "good" pickups + ink share a hue
  var PRESETS = [
    { id: 'gold', label: 'gold', hero: '#FFC64B', glow: '#FFB200', good: '#FFD66B', ink: '#FFE49A' },
    { id: 'rose', label: 'rose', hero: '#FF6FA5', glow: '#FF3D86', good: '#FF8FBC', ink: '#FFC2DC' },
    { id: 'blue', label: 'blue', hero: '#4FB8FF', glow: '#1E90FF', good: '#7FCEFF', ink: '#BEE6FF' },
    { id: 'teal', label: 'teal', hero: '#3FE0D0', glow: '#12C9B6', good: '#7DEDE1', ink: '#BFF6EF' },
    { id: 'white', label: 'white', hero: '#F4F4F4', glow: '#FFFFFF', good: '#FFFFFF', ink: '#E6E8F0' }
  ];
  var presetIdx = CRADLE ? 1 : 0;
  try { var sp = localStorage.getItem('perSea.gcolor'); if (sp) { var pi = PRESETS.findIndex(function (p) { return p.id === sp; }); if (pi >= 0) presetIdx = pi; } } catch (e) {}

  var ctrl = 'cursor';
  try { var sc = localStorage.getItem('perSea.gctrl'); if (sc === 'keys' || sc === 'cursor') ctrl = sc; } catch (e) {}

  var FIELD = CRADLE ? '#160712' : '#071C24';   // play field, a touch off the card
  var T = CRADLE
    ? { title: 'Silk<b>worm</b>', name: 'Silkworm', good: 'leaves', shootWord: 'thread',
        powerWord: 'cocoon', powerVerb: 'spin a cocoon',
        instr: ['Gather the <b>leaves</b>.', 'Dodge the <b>beetles</b> — flick a <b>thread</b> to stun them.'],
        overs: ['the worm curls away.', 'spun out — for now.', 'back to the mulberry leaf.', 'a tangled thread.'] }
    : { title: 'Cuttle<b>fish</b>', name: 'Cuttlefish', good: 'bubbles', shootWord: 'ink',
        powerWord: 'camo', powerVerb: 'turn translucent',
        instr: ['Gather the <b>bubbles</b>.', 'Dodge the <b>jellyfish</b> — <b>ink</b> them to stun.'],
        overs: ['the cuttlefish slips away.', 'inked and gone.', 'lost in the blue.', 'she jets off backward.'] };
  var WINMSG = ['not bad at all.', 'a tidy haul.', 'the reef approves.', 'nicely done.', 'one for the logbook.'];

  var overlay, canvas, ctx, scoreEl, bestEl, heartsEl, hint, retry, inkBtn, pauseBtn, sndBtn, ctrlBtn, fireBtn, swatchWrap, joyThumb, raf, last;
  var powerEl, powerFill, powerLabel, powerBtn;
  var hero, goods, bads, ink, keys, score, lives, spawnT, badT, playing, paused, dead, started, invuln, cooldown, camo, powerCd;
  var pointer = { x: W / 2, y: H / 2, active: false };
  var joy = { active: false, dx: 0, dy: 0 };
  var best = 0, BKEY = CRADLE ? 'perSea.silkBest' : 'perSea.cuttleBest';
  try { best = +(localStorage.getItem(BKEY) || 0) || 0; } catch (e) {}

  function P() { return PRESETS[presetIdx]; }

  function css() {
    if (document.getElementById('psg-style')) return;
    var s = document.createElement('style'); s.id = 'psg-style';
    s.textContent =
      '.psg-overlay{position:fixed;inset:0;z-index:120;display:none;align-items:center;justify-content:center;padding:1.2rem;background:rgba(6,18,22,0.82);font-family:"DM Mono",ui-monospace,monospace;}' +
      '.psg-overlay.open{display:flex;}' +
      '.psg-card{position:relative;background:#0b242a;border:1px solid rgba(120,190,200,0.22);border-radius:14px;padding:1.05rem;box-shadow:0 40px 90px -30px rgba(0,0,0,0.8);max-width:96vw;max-height:94vh;overflow-y:auto;}' +
      '.psg-card.cradle{background:#1a0a10;border-color:rgba(203,164,106,0.28);}' +
      '.psg-top{display:flex;align-items:center;justify-content:space-between;gap:0.8rem;margin-bottom:0.55rem;}' +
      '.psg-title{font-family:"Raleway",sans-serif;font-weight:700;font-size:1.02rem;color:#EAF6F5;}' +
      '.psg-title b{color:#6BBFBE;} .psg-card.cradle .psg-title b{color:#CBA46A;}' +
      '.psg-hud{display:flex;align-items:center;gap:0.9rem;font-size:0.72rem;letter-spacing:0.06em;color:#9fc4c7;}' +
      '.psg-hud b{color:#E7B765;} .psg-hearts{letter-spacing:2px;font-size:1.15rem;line-height:1;color:#ff5d6c;}' +
      '.psg-hearts .dead{opacity:0.2;}' +
      '.psg-stage{position:relative;border-radius:9px;overflow:hidden;}' +
      '.psg-stage canvas{display:block;width:' + W + 'px;max-width:100%;height:auto;border-radius:9px;touch-action:none;}' +
      '.psg-touch{display:none;align-items:center;justify-content:space-between;gap:1rem;margin-top:0.7rem;}' +
      '.psg-touch.on{display:flex;}' +
      '.psg-joy{position:relative;width:118px;height:118px;border-radius:50%;background:rgba(255,255,255,0.05);border:1.5px solid rgba(120,190,200,0.30);touch-action:none;flex-shrink:0;}' +
      '.psg-card.cradle .psg-joy{border-color:rgba(203,164,106,0.34);}' +
      '.psg-joy::after{content:"";position:absolute;inset:0;margin:auto;width:5px;height:5px;border-radius:50%;background:rgba(190,220,222,0.5);}' +
      '.psg-joy-thumb{position:absolute;left:50%;top:50%;width:52px;height:52px;margin:-26px 0 0 -26px;border-radius:50%;background:rgba(107,191,190,0.85);border:2px solid #fff;box-shadow:0 4px 14px rgba(0,0,0,0.45);pointer-events:none;}' +
      '.psg-card.cradle .psg-joy-thumb{background:rgba(203,164,106,0.9);}' +
      '.psg-fire{position:relative;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;width:88px;height:88px;border-radius:50%;border:2px solid rgba(255,255,255,0.42);background:rgba(107,191,190,0.16);color:#EAF6F5;cursor:pointer;-webkit-tap-highlight-color:transparent;flex-shrink:0;transition:opacity .15s;}' +
      '.psg-fire.cooling{opacity:0.5;}' +
      '.psg-fire .pf-cool{position:absolute;left:0;bottom:0;width:100%;height:0;background:rgba(6,20,26,0.5);transition:height .08s linear;pointer-events:none;}' +
      '.psg-fire .pf-ico,.psg-fire .pf-txt{position:relative;z-index:1;}' +
      '.psg-card.cradle .psg-fire{background:rgba(203,164,106,0.18);}' +
      '.psg-fire .pf-ico{font-size:1.5rem;line-height:1;}' +
      '.psg-fire .pf-txt{font-family:"DM Mono",monospace;font-size:0.6rem;letter-spacing:0.08em;text-transform:uppercase;opacity:0.9;}' +
      '.psg-fire:active{background:rgba(107,191,190,0.4);transform:scale(0.95);}' +
      '.psg-keys{display:none;grid-template-columns:repeat(3,34px);gap:5px;justify-content:center;align-content:center;flex-shrink:0;}' +
      '.psg-keys.on{display:grid;}' +
      '.psg-keys kbd{display:flex;align-items:center;justify-content:center;height:34px;font-family:"DM Mono",monospace;font-size:0.74rem;color:#cfe6e6;background:rgba(255,255,255,0.06);border:1.5px solid rgba(120,190,200,0.3);border-radius:6px;transition:background .1s,border-color .1s,color .1s;}' +
      '.psg-keys kbd.wide{grid-column:1/-1;height:26px;font-size:0.62rem;letter-spacing:0.06em;}' +
      '.psg-keys kbd.on{background:rgba(107,191,190,0.5);border-color:#6BBFBE;color:#fff;}' +
      '.psg-card.cradle .psg-keys kbd.on{background:rgba(203,164,106,0.55);border-color:#CBA46A;}' +
      '.psg-msg{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0.5rem;text-align:center;color:#EAF6F5;background:rgba(8,22,26,0.74);padding:1.2rem;}' +
      '.psg-msg.hidden{display:none;}' +
      '.psg-msg .big{font-family:"Raleway",sans-serif;font-weight:700;font-size:1.4rem;}' +
      '.psg-rules{font-size:0.76rem;letter-spacing:0.01em;color:#bcdadb;line-height:1.5;list-style:none;padding:0;margin:0.2rem 0 0;text-align:left;max-width:32ch;}' +
      '.psg-rules li{position:relative;padding-left:1.1rem;margin:0.32rem 0;}' +
      '.psg-rules li::before{content:"";position:absolute;left:0;top:0.5em;width:5px;height:5px;border-radius:50%;background:#6BBFBE;}' +
      '.psg-card.cradle .psg-rules li::before{background:#CBA46A;}' +
      '.psg-rules b{color:#EAF6F5;font-weight:600;} .psg-rules kbd{font-family:"DM Mono",monospace;background:rgba(255,255,255,0.12);border-radius:4px;padding:0 0.32em;color:#fff;}' +
      '.psg-sub{font-size:0.74rem;color:#a9cccd;line-height:1.6;max-width:34ch;}' +
      '.psg-btn{margin-top:0.5rem;font-family:"DM Mono",monospace;font-size:0.76rem;letter-spacing:0.06em;color:#06212a;background:#6BBFBE;border:none;border-radius:100px;padding:0.55rem 1.2rem;cursor:pointer;}' +
      '.psg-card.cradle .psg-btn{background:#CBA46A;}' +
      '.psg-btn:hover{filter:brightness(1.1);}' +
      '.psg-foot{display:flex;align-items:center;justify-content:space-between;gap:0.6rem;margin-top:0.6rem;flex-wrap:wrap;}' +
      '.psg-tools{display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap;}' +
      '.psg-ico{background:none;border:1px solid rgba(120,190,200,0.3);color:#cfe6e6;border-radius:8px;font-size:0.82rem;line-height:1;padding:0.4rem 0.55rem;cursor:pointer;min-width:32px;}' +
      '.psg-ico:hover{border-color:#6BBFBE;color:#fff;} .psg-ico[disabled]{opacity:0.4;cursor:default;}' +
      '.psg-sw{width:18px;height:18px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0;box-shadow:0 0 7px rgba(0,0,0,0.4);} .psg-sw.on{border-color:#fff;}' +
      '.psg-x{background:none;border:1px solid rgba(120,190,200,0.3);color:#9fc4c7;border-radius:100px;font-family:"DM Mono",monospace;font-size:0.66rem;letter-spacing:0.05em;padding:0.4rem 0.8rem;cursor:pointer;}' +
      '.psg-x:hover{border-color:#6BBFBE;color:#fff;}' +
      '.psg-power{display:inline-flex;align-items:center;gap:0.34rem;font-family:"DM Mono",monospace;font-size:0.66rem;letter-spacing:0.05em;text-transform:uppercase;color:#9fc4c7;background:none;border:1px solid rgba(120,190,200,0.3);border-radius:100px;padding:0.22rem 0.55rem;cursor:pointer;transition:color .2s,border-color .2s,opacity .2s,box-shadow .2s;}' +
      '.psg-power .pw-ico{font-size:0.82rem;line-height:1;}' +
      '.psg-power .pw-bar{display:block;width:24px;height:3px;border-radius:2px;background:rgba(255,255,255,0.16);overflow:hidden;}' +
      '.psg-power .pw-fill{display:block;height:100%;width:0;background:#6BBFBE;border-radius:2px;transition:width .12s linear;}' +
      '.psg-card.cradle .psg-power .pw-fill{background:#CBA46A;}' +
      '.psg-power.ready{color:#EAF6F5;border-color:#6BBFBE;box-shadow:0 0 10px rgba(107,191,190,0.4);}' +
      '.psg-card.cradle .psg-power.ready{border-color:#CBA46A;box-shadow:0 0 10px rgba(203,164,106,0.4);}' +
      '.psg-power.active{color:#EAF6F5;border-color:#6BBFBE;}' +
      '.psg-card.cradle .psg-power.active{border-color:#CBA46A;}' +
      '.psg-power.cooling{opacity:0.5;cursor:default;}' +
      '.psg-actions{display:flex;align-items:center;gap:0.7rem;flex-shrink:0;}' +
      '.psg-pwr{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;width:66px;height:66px;border-radius:50%;border:2px solid rgba(120,190,200,0.42);background:rgba(107,191,190,0.10);color:#EAF6F5;cursor:pointer;-webkit-tap-highlight-color:transparent;flex-shrink:0;transition:opacity .2s,box-shadow .2s,transform .1s;}' +
      '.psg-card.cradle .psg-pwr{border-color:rgba(203,164,106,0.46);background:rgba(203,164,106,0.12);}' +
      '.psg-pwr .pp-ico{font-size:1.12rem;line-height:1;}' +
      '.psg-pwr .pp-txt{font-family:"DM Mono",monospace;font-size:0.52rem;letter-spacing:0.05em;text-transform:uppercase;opacity:0.9;}' +
      '.psg-pwr.ready{box-shadow:0 0 13px rgba(107,191,190,0.55);}' +
      '.psg-card.cradle .psg-pwr.ready{box-shadow:0 0 13px rgba(203,164,106,0.55);}' +
      '.psg-pwr.cooling{opacity:0.4;}' +
      '.psg-pwr:active{transform:scale(0.94);}';
    document.head.appendChild(s);
  }

  function build() {
    css();
    overlay = document.createElement('div'); overlay.className = 'psg-overlay';
    var swatches = PRESETS.map(function (p, i) { return '<button class="psg-sw' + (i === presetIdx ? ' on' : '') + '" data-i="' + i + '" title="' + p.label + '" style="background:' + p.hero + ';box-shadow:0 0 8px ' + p.glow + '"></button>'; }).join('');
    overlay.innerHTML =
      '<div class="psg-card' + (CRADLE ? ' cradle' : '') + '" role="dialog" aria-label="' + T.name + ' game">' +
        '<div class="psg-top"><div class="psg-title">' + T.title + '</div>' +
          '<div class="psg-hud"><button class="psg-power" id="psg-power" type="button" title="' + T.powerVerb + '"><span class="pw-ico">\u25C8</span><span class="pw-label" id="psg-power-label">' + T.powerWord + '</span><span class="pw-bar"><span class="pw-fill" id="psg-power-fill"></span></span></button><span class="psg-hearts" id="psg-hearts"></span><span>' + T.good + ' <b id="psg-score">0</b></span><span>best <span id="psg-best">' + best + '</span></span></div></div>' +
        '<div class="psg-stage"><canvas width="' + W + '" height="' + H + '"></canvas>' +
          '<div class="psg-msg" id="psg-msg"><div class="big" id="psg-big">' + T.name + '</div>' +
          '<ul class="psg-rules" id="psg-rules"></ul><div class="psg-sub" id="psg-sub" style="display:none"></div>' +
          '<button class="psg-btn" id="psg-retry">dive in \u2192</button></div></div>' +
        '<div class="psg-touch" id="psg-touch">' +
          '<div class="psg-joy" id="psg-joy"><div class="psg-joy-thumb" id="psg-joy-thumb"></div></div>' +
          '<div class="psg-keys" id="psg-keys"><span></span><kbd data-k="up">W</kbd><span></span><kbd data-k="left">A</kbd><kbd data-k="down">S</kbd><kbd data-k="right">D</kbd><kbd class="wide" data-k="fire">space · ' + T.shootWord + '</kbd><kbd class="wide" data-k="power">shift · ' + T.powerWord + '</kbd></div>' +
          '<div class="psg-actions">' +
            '<button class="psg-pwr" id="psg-pwr" aria-label="' + T.powerVerb + '"><span class="pp-ico">\u25C8</span><span class="pp-txt">' + T.powerWord + '</span></button>' +
            '<button class="psg-fire" id="psg-fire" aria-label="release ' + T.shootWord + '"><span class="pf-cool" id="psg-fire-cool"></span><span class="pf-ico">\u25C9</span><span class="pf-txt">' + T.shootWord + '</span></button>' +
          '</div>' +
        '</div>' +
        '<div class="psg-foot"><div class="psg-tools">' +
          '<button class="psg-ico" id="psg-ctrl" title="controls"></button>' +
          '<button class="psg-ico" id="psg-pause" title="pause (P)">\u275A\u275A</button>' +
          '<button class="psg-ico" id="psg-snd" title="sound"></button>' +
          '<span class="psg-sw-wrap" style="display:inline-flex;gap:0.35rem;margin-left:0.25rem;">' + swatches + '</span>' +
          '</div><button class="psg-x" id="psg-close">close (esc)</button></div>' +
      '</div>';
    document.body.appendChild(overlay);
    canvas = overlay.querySelector('canvas'); ctx = canvas.getContext('2d');
    scoreEl = overlay.querySelector('#psg-score'); bestEl = overlay.querySelector('#psg-best');
    heartsEl = overlay.querySelector('#psg-hearts'); hint = overlay.querySelector('#psg-msg');
    retry = overlay.querySelector('#psg-retry'); pauseBtn = overlay.querySelector('#psg-pause');
    sndBtn = overlay.querySelector('#psg-snd'); ctrlBtn = overlay.querySelector('#psg-ctrl');
    fireBtn = overlay.querySelector('#psg-fire'); swatchWrap = overlay.querySelector('.psg-sw-wrap');
    powerEl = overlay.querySelector('#psg-power'); powerFill = overlay.querySelector('#psg-power-fill');
    powerLabel = overlay.querySelector('#psg-power-label'); powerBtn = overlay.querySelector('#psg-pwr');

    retry.addEventListener('click', function () { if (paused) resume(); else startRun(); });
    overlay.querySelector('#psg-close').addEventListener('click', close);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    pauseBtn.addEventListener('click', function () { if (paused) resume(); else pause(); });
    sndBtn.addEventListener('click', function () { if (window.__perSeaSound) window.__perSeaSound.toggle(); syncSnd(); });
    ctrlBtn.addEventListener('click', function () { ctrl = (ctrl === 'cursor') ? 'keys' : 'cursor'; try { localStorage.setItem('perSea.gctrl', ctrl); } catch (e) {} syncCtrl(); });
    fireBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); shoot(); });
    powerEl.addEventListener('click', power);
    powerBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); power(); });
    swatchWrap.addEventListener('click', function (e) {
      var b = e.target.closest('.psg-sw'); if (!b) return;
      presetIdx = +b.getAttribute('data-i');
      try { localStorage.setItem('perSea.gcolor', P().id); } catch (er) {}
      Array.prototype.forEach.call(swatchWrap.children, function (s, i) { s.classList.toggle('on', i === presetIdx); });
      if (!playing) render();
    });
    syncSnd(); syncCtrl();

    var coarse = matchMedia('(pointer:coarse)').matches;
    function toLocal(e) {
      var r = canvas.getBoundingClientRect();
      pointer.x = (e.clientX - r.left) * (W / r.width);
      pointer.y = (e.clientY - r.top) * (H / r.height) - (coarse ? 46 : 0);
      pointer.active = true;
    }
    // cursor steering is desktop-only; on touch the joystick drives movement
    document.addEventListener('pointermove', function (e) { if (overlay.classList.contains('open') && playing && ctrl === 'cursor' && !coarse) toLocal(e); });
    canvas.addEventListener('pointerdown', function (e) {
      if (ctrl === 'cursor' && !coarse) toLocal(e);   // click steers in cursor mode (desktop)
      shoot();                                          // tap the field always fires
    });

    // virtual joystick (touch) — analog movement vector, lives outside the field
    var joyEl = overlay.querySelector('#psg-joy');
    joyThumb = overlay.querySelector('#psg-joy-thumb');
    function joyMove(e) {
      var r = joyEl.getBoundingClientRect();
      var max = r.width / 2 - 6;
      var dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      var d = Math.hypot(dx, dy); if (d > max) { dx = dx / d * max; dy = dy / d * max; }
      joy.dx = dx / max; joy.dy = dy / max;
      joyThumb.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    }
    function joyEnd() { joy.active = false; joy.dx = 0; joy.dy = 0; if (joyThumb) joyThumb.style.transform = 'translate(0,0)'; }
    joyEl.addEventListener('pointerdown', function (e) { e.preventDefault(); joy.active = true; try { joyEl.setPointerCapture(e.pointerId); } catch (er) {} joyMove(e); });
    joyEl.addEventListener('pointermove', function (e) { if (joy.active) joyMove(e); });
    joyEl.addEventListener('pointerup', joyEnd);
    joyEl.addEventListener('pointercancel', joyEnd);
  }

  function syncSnd() { if (!sndBtn) return; var on = window.__perSeaSound ? window.__perSeaSound.isOn() : false; sndBtn.textContent = on ? '\u266A' : '\u00D7\u266A'; sndBtn.title = on ? 'sound on' : 'sound off'; }
  function syncCtrl() {
    if (!ctrlBtn) return;
    ctrlBtn.textContent = ctrl === 'cursor' ? '\u2316 cursor' : '\u2328 keys';
    ctrlBtn.title = ctrl === 'cursor' ? 'control: cursor (click to ink)' : 'control: keys (space to ink)';
    var touch = matchMedia('(pointer:coarse)').matches;
    var keysMode = ctrl === 'keys';
    var bar = overlay.querySelector('#psg-touch');
    var joyEl = overlay.querySelector('#psg-joy');
    var pad = overlay.querySelector('#psg-keys');
    if (bar) bar.classList.toggle('on', touch || keysMode);
    if (joyEl) joyEl.style.display = (touch && !keysMode) ? '' : 'none';
    if (pad) pad.classList.toggle('on', keysMode);
    ctrlBtn.style.display = '';   // always offer the cursor/keys toggle, joystick or not
  }
  function sfx(k) { if (window.__perSeaPlaySfx) window.__perSeaPlaySfx(k); }
  function power() {
    if (!playing || paused || dead || camo > 0 || powerCd > 0) return;
    camo = POWER_DUR; sfx('stun'); updatePowerHud();
  }
  function updatePowerHud() {
    if (!powerEl) return;
    var st, frac, label;
    if (camo > 0) { st = 'active'; frac = camo / POWER_DUR; label = Math.ceil(camo) + 's'; }
    else if (powerCd > 0) { st = 'cooling'; frac = 1 - powerCd / POWER_CD; label = Math.ceil(powerCd) + 's'; }
    else { st = 'ready'; frac = 1; label = T.powerWord; }
    if (powerEl.dataset.st !== st || powerLabel.textContent !== label) {
      powerEl.className = 'psg-power ' + st; powerEl.dataset.st = st;
      powerLabel.textContent = label;
      if (powerBtn) powerBtn.className = 'psg-pwr ' + st;
    }
    powerFill.style.width = Math.max(0, Math.min(1, frac)) * 100 + '%';
    if (fireBtn) {
      var fc = fireBtn.querySelector('#psg-fire-cool');
      if (fc) fc.style.height = (cooldown > 0 ? Math.min(1, cooldown / 1.4) * 100 : 0) + '%';
      fireBtn.classList.toggle('cooling', cooldown > 0);
    }
    var kpad = overlay.querySelector('#psg-keys');
    if (kpad && kpad.classList.contains('on')) {
      var mark = function (sel, on) { var el = kpad.querySelector(sel); if (el) el.classList.toggle('on', !!on); };
      mark('[data-k=up]', keys.up); mark('[data-k=down]', keys.down); mark('[data-k=left]', keys.left); mark('[data-k=right]', keys.right);
      mark('[data-k=fire]', cooldown > 0); mark('[data-k=power]', camo > 0);
    }
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function spawnGood() { goods.push({ x: rnd(24, W - 24), y: rnd(24, H - 24), r: 8, vy: rnd(-0.5, -0.1), ph: Math.random() * 6 }); }
  function spawnBad() { var L = Math.random() < 0.5; bads.push({ x: L ? -28 : W + 28, y: rnd(30, H - 50), r: rnd(16, 20), vx: (L ? 1 : -1) * rnd(0.5, 0.85) * (1 + score * 0.015), ph: Math.random() * 6, stun: 0 }); }

  function startRun() {
    hero = { x: W / 2, y: H - 50, ang: -Math.PI / 2, t: 0 };   // ang = facing radians
    goods = []; bads = []; ink = []; keys = {};
    score = 0; lives = 3; spawnT = 0; badT = 3.4; cooldown = 0; invuln = 0; camo = 0; powerCd = 0;
    dead = false; started = true; playing = true; paused = false;
    pointer.active = false; joy.active = false; joy.dx = 0; joy.dy = 0;
    if (joyThumb) joyThumb.style.transform = 'translate(0,0)';
    scoreEl.textContent = '0'; drawHearts(); updatePowerHud(); pauseBtn.textContent = '\u275A\u275A';
    for (var i = 0; i < 4; i++) spawnGood();
    hint.classList.add('hidden');
    last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  }
  function drawHearts() { var s = ''; for (var i = 0; i < 3; i++) s += '<span class="' + (i < lives ? '' : 'dead') + '">\u2665</span>'; heartsEl.innerHTML = s; }

  function shoot() {
    if (!playing || paused || dead || cooldown > 0) return;
    cooldown = 1.4;
    // fires forward, from the arm/head side (the facing direction)
    var fx = Math.cos(hero.ang), fy = Math.sin(hero.ang);
    ink.push({ x: hero.x + fx * 18, y: hero.y + fy * 18, vx: fx * 330, vy: fy * 330, life: 0.8, r: 7, seed: Math.random() * 6 });
    sfx('ink');
  }

  function loop(now) { var dt = Math.min(0.05, (now - last) / 1000); last = now; if (!paused) { update(dt); render(); } if (playing) raf = requestAnimationFrame(loop); }

  function update(dt) {
    hero.t += dt; if (cooldown > 0) cooldown -= dt; if (invuln > 0) invuln -= dt;
    if (camo > 0) { camo -= dt; if (camo <= 0) { camo = 0; powerCd = POWER_CD; } }
    else if (powerCd > 0) { powerCd -= dt; if (powerCd < 0) powerCd = 0; }
    updatePowerHud();
    var sp = 235, tx = 0, ty = 0, want = false;
    var mx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), my = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    if (joy.active && (joy.dx || joy.dy)) { tx = joy.dx; ty = joy.dy; var jm = Math.hypot(tx, ty); if (jm > 1) { tx /= jm; ty /= jm; } want = true; }
    else if (ctrl === 'keys') { if (mx || my) { var ml = Math.hypot(mx, my); tx = mx / ml; ty = my / ml; want = true; } }
    else if (pointer.active) { var dx = pointer.x - hero.x, dy = pointer.y - hero.y, d = Math.hypot(dx, dy); if (d > 3) { tx = dx / d; ty = dy / d; want = true; } }
    if (want) {
      hero.x += tx * sp * dt; hero.y += ty * sp * dt;
      var ta = Math.atan2(ty, tx), da = Math.atan2(Math.sin(ta - hero.ang), Math.cos(ta - hero.ang));
      hero.ang += da * Math.min(1, 15 * dt);   // smooth rotation -> any angle, not just 8
    }
    hero.x = Math.max(18, Math.min(W - 18, hero.x)); hero.y = Math.max(16, Math.min(H - 16, hero.y));

    for (var i = goods.length - 1; i >= 0; i--) {
      var g = goods[i]; g.y += g.vy * 60 * dt; g.x += Math.sin((hero.t * 60 + g.ph) * 0.04) * 0.3 * 60 * dt * 0.5;
      if (g.y < -14) { goods.splice(i, 1); continue; }
      if (Math.hypot(g.x - hero.x, g.y - hero.y) < g.r + 14) { goods.splice(i, 1); score++; scoreEl.textContent = score; sfx('collect'); }
    }
    spawnT -= dt; if (spawnT <= 0 && goods.length < 6) { spawnGood(); spawnT = Math.max(0.5, 1.4 - score * 0.02); }

    badT -= dt; if (badT <= 0 && bads.length < 2 + Math.min(3, (score / 6) | 0)) { spawnBad(); badT = Math.max(1.1, 2.6 - score * 0.04); }
    for (var j = bads.length - 1; j >= 0; j--) {
      var b = bads[j];
      if (b.stun > 0) { b.stun -= dt; b.y += Math.sin(hero.t * 2 + b.ph) * 4 * dt; }
      else { b.x += b.vx * 60 * dt; b.y += Math.sin(hero.t * 1.6 + b.ph) * 8 * dt; }
      if (b.x < -40 || b.x > W + 40) { bads.splice(j, 1); continue; }
      if (b.stun <= 0 && invuln <= 0 && camo <= 0 && Math.hypot(b.x - hero.x, b.y - hero.y) < b.r + 11) { lives--; drawHearts(); invuln = 1.3; sfx('hurt'); if (lives <= 0) return gameOver(); }
    }
    for (var k = ink.length - 1; k >= 0; k--) {
      var p = ink[k]; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.life <= 0 || p.x < -12 || p.x > W + 12 || p.y < -12 || p.y > H + 12) { ink.splice(k, 1); continue; }
      for (var b2 = 0; b2 < bads.length; b2++) { if (bads[b2].stun <= 0 && Math.hypot(bads[b2].x - p.x, bads[b2].y - p.y) < bads[b2].r + p.r) { bads[b2].stun = 2.8; ink.splice(k, 1); sfx('stun'); break; } }
    }
  }

  function render() {
    ctx.fillStyle = FIELD; ctx.fillRect(0, 0, W, H);
    var pal = P(), i;
    for (i = 0; i < goods.length; i++) drawGood(goods[i], pal);
    for (i = 0; i < ink.length; i++) drawInk(ink[i], pal);
    for (i = 0; i < bads.length; i++) drawBad(bads[i]);
    if (hero) drawHero(pal);
  }
  function neon(c, glow, blur) { ctx.shadowColor = glow; ctx.shadowBlur = blur; }
  function darken(hex, f) { var n = parseInt(hex.slice(1), 16); return 'rgb(' + Math.round(((n >> 16) & 255) * f) + ',' + Math.round(((n >> 8) & 255) * f) + ',' + Math.round((n & 255) * f) + ')'; }
  function drawGood(g, pal) {
    if (CRADLE) {   // mulberry leaf — always green
      ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(Math.sin(g.ph) * 0.5);
      neon(0, '#3f7d1e', 5); ctx.beginPath(); ctx.ellipse(0, 0, g.r, g.r * 0.58, 0, 0, 7); ctx.fillStyle = '#84C23A'; ctx.fill(); ctx.shadowBlur = 0;
      ctx.strokeStyle = '#3f6b1e'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-g.r, 0); ctx.lineTo(g.r, 0); ctx.stroke(); ctx.restore();
    } else {   // bubble — matches hero hue
      neon(0, pal.glow, 6); ctx.beginPath(); ctx.arc(g.x, g.y, g.r, 0, 7); ctx.lineWidth = 2.4; ctx.strokeStyle = pal.good; ctx.stroke(); ctx.shadowBlur = 0;
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.stroke();
      ctx.beginPath(); ctx.arc(g.x - g.r * 0.32, g.y - g.r * 0.32, g.r * 0.24, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill();
    }
  }
  function drawInk(p, pal) {
    ctx.save(); ctx.globalAlpha = Math.min(1, p.life * 2.2); neon(0, CRADLE ? pal.glow : '#6c63c4', 6);
    ctx.fillStyle = CRADLE ? pal.ink : '#3a3470';
    ctx.beginPath();
    for (var a = 0; a < 7; a++) { var ang = a / 7 * Math.PI * 2, rr = p.r * (0.78 + 0.3 * Math.sin(ang * 3 + p.seed + p.life * 6)); var x = p.x + Math.cos(ang) * rr, y = p.y + Math.sin(ang) * rr; if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
    ctx.lineWidth = 1; ctx.strokeStyle = CRADLE ? 'rgba(0,0,0,0.25)' : '#8a82d6'; ctx.stroke();
    ctx.restore();
  }
  function drawBad(b) {
    var st = b.stun > 0, pal = P(); ctx.save(); ctx.translate(b.x, b.y); ctx.globalAlpha = st ? 0.55 : 1;
    if (CRADLE) {   // beetle — hero hue, darker & dimmer
      neon(0, st ? '#888' : pal.glow, st ? 0 : 2);
      ctx.beginPath(); ctx.ellipse(0, 0, b.r, b.r * 0.8, 0, 0, 7); ctx.fillStyle = st ? '#6a6858' : darken(pal.hero, 0.34); ctx.fill(); ctx.shadowBlur = 0;
      ctx.strokeStyle = darken(pal.hero, 0.18); ctx.lineWidth = 1.6; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -b.r * 0.8); ctx.lineTo(0, b.r * 0.8); ctx.stroke();
      ctx.lineWidth = 1.3; for (var L = -1; L <= 1; L += 2) for (var s = -1; s <= 1; s++) { ctx.beginPath(); ctx.moveTo(L * b.r * 0.5, s * 4); ctx.lineTo(L * (b.r + 5), s * 5 + (st ? 0 : Math.sin(hero.t * 6 + s) * 2)); ctx.stroke(); }
    } else {   // jellyfish — neon pink
      neon(0, st ? '#9aa6b8' : '#FF5D9E', st ? 0 : 7);
      ctx.beginPath(); ctx.arc(0, 0, b.r, Math.PI, 0); ctx.closePath();
      ctx.fillStyle = st ? 'rgba(150,160,175,0.6)' : 'rgba(255,93,158,0.4)'; ctx.fill(); ctx.shadowBlur = 0;
      ctx.strokeStyle = st ? 'rgba(200,210,225,0.95)' : '#FF7FB2'; ctx.lineWidth = 2; ctx.stroke();
      ctx.lineWidth = 1.6; for (var k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(k * b.r * 0.32, 0); ctx.quadraticCurveTo(k * b.r * 0.32 + (st ? 0 : Math.sin(hero.t * 3 + k) * 3), b.r * 0.9, k * b.r * 0.32, b.r * 1.5); ctx.stroke(); }
    }
    ctx.restore();
  }
  function drawHero(pal) {
    ctx.save(); ctx.translate(hero.x, hero.y);
    ctx.rotate(hero.ang);
    if (Math.cos(hero.ang) < 0) ctx.scale(1, -1);   // keep belly/eye oriented
    // when a life was just lost: desaturate + blink translucent (stronger blink)
    var blinking = invuln > 0 && Math.floor(hero.t * 11) % 2 === 0;
    if (blinking) { ctx.globalAlpha = 0.28; ctx.filter = 'grayscale(0.85)'; }
    var camoOn = camo > 0, camoEnding = camoOn && camo < 1.2 && Math.floor(hero.t * 9) % 2 === 0;
    if (camoOn && !CRADLE && !blinking) { ctx.globalAlpha = camoEnding ? 0.5 : 0.24; }   // cuttlefish vanishes into the water
    if (CRADLE) {   // silkworm — segmented, head (+x) leads so you can read direction
      var N = 6;
      for (var sg = 0; sg < N; sg++) {
        var px = (sg - (N - 1) / 2) * 8.4, py = Math.sin(hero.t * 7 - sg * 0.6) * 2.1;
        var rr = (sg === N - 1) ? 8.4 : 6 + 2.8 * Math.sin(sg / (N - 1) * Math.PI);
        neon(0, pal.glow, 7); ctx.beginPath(); ctx.arc(px, py, rr, 0, 7); ctx.fillStyle = pal.hero; ctx.fill(); ctx.shadowBlur = 0;
        ctx.lineWidth = 1.3; ctx.strokeStyle = darken(pal.hero, 0.5); ctx.stroke();
      }
      var hx = ((N - 1) - (N - 1) / 2) * 8.4;
      ctx.fillStyle = '#2a1a10'; ctx.beginPath(); ctx.arc(hx + 2, -2.5, 2, 0, 7); ctx.fill();   // eye
      ctx.strokeStyle = pal.hero; ctx.lineWidth = 1.5; ctx.lineCap = 'round';   // antennae point forward
      ctx.beginPath(); ctx.moveTo(hx + 4, -4); ctx.lineTo(hx + 10, -10); ctx.moveTo(hx + 4, -1.5); ctx.lineTo(hx + 11, -5); ctx.stroke();
    } else {   // cuttlefish — rounder mantle, arm crown at front (+x)
      neon(0, pal.glow, 6);
      ctx.beginPath(); ctx.moveTo(22, 0);
      ctx.bezierCurveTo(19, -16, -14, -16, -27, -5);
      ctx.bezierCurveTo(-31, -1.5, -31, 1.5, -27, 5);
      ctx.bezierCurveTo(-14, 16, 19, 16, 22, 0); ctx.closePath();
      ctx.fillStyle = pal.hero; ctx.fill(); ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(0,0,0,0.32)'; ctx.lineWidth = 1.8; ctx.stroke();   // crisp outline
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;   // fin frill
      ctx.beginPath(); for (var fx = -24; fx <= 17; fx += 2) { var y = 13.5 + Math.sin(fx * 0.6 + hero.t * 8) * 2.4; if (fx === -24) ctx.moveTo(fx, y); else ctx.lineTo(fx, y); } ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.16)'; ctx.lineWidth = 1; for (var bnd = -16; bnd <= 12; bnd += 5) { ctx.beginPath(); ctx.moveTo(bnd, -11); ctx.lineTo(bnd, 11); ctx.stroke(); }
      ctx.strokeStyle = pal.hero; ctx.lineWidth = 2.2; ctx.lineCap = 'round';   // arm crown
      for (var t = -2; t <= 2; t++) { ctx.beginPath(); ctx.moveTo(21, t * 2.6); ctx.quadraticCurveTo(29, t * 2.6 + Math.sin(hero.t * 7 + t) * 2.5, 34 + Math.sin(hero.t * 5 + t) * 2, t * 4.2); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(8, -5, 4.6, 0, 7); ctx.fillStyle = '#fbf4e2'; ctx.fill();   // eye
      ctx.strokeStyle = '#06212a'; ctx.lineWidth = 1.3; ctx.stroke();
      ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(6, -5); ctx.lineTo(7, -3.5); ctx.lineTo(8, -5); ctx.lineTo(9, -3.5); ctx.lineTo(10, -5); ctx.stroke();   // W pupil
    }
    if (camoOn && CRADLE) drawCocoon(camoEnding);   // silkworm wraps itself in silk
    ctx.restore(); ctx.shadowBlur = 0;
  }
  function drawCocoon(ending) {
    ctx.save();
    ctx.globalAlpha = ending ? 0.62 : 0.94;
    neon(0, '#fff6e0', 9);
    ctx.beginPath(); ctx.ellipse(2, 0, 30, 13.5, 0, 0, 7);
    ctx.fillStyle = '#F1E1BD'; ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(120,90,50,0.32)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1;   // wrapping silk
    for (var w = -26; w <= 30; w += 4.5) {
      var hh = 13 * Math.sqrt(Math.max(0, 1 - Math.pow((w - 2) / 30, 2)));
      ctx.beginPath(); ctx.moveTo(w, -hh); ctx.lineTo(w + 6, hh); ctx.stroke();
    }
    ctx.fillStyle = '#E6CFA0';   // spun-out pointed ends
    ctx.beginPath(); ctx.moveTo(-27, 0); ctx.lineTo(-35, -3.5); ctx.lineTo(-35, 3.5); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(31, 0); ctx.lineTo(39, -3.5); ctx.lineTo(39, 3.5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function showMsg(big, rulesHTML, subHTML, btn) {
    overlay.querySelector('#psg-big').textContent = big;
    var r = overlay.querySelector('#psg-rules'), su = overlay.querySelector('#psg-sub');
    if (rulesHTML) { r.innerHTML = rulesHTML; r.style.display = ''; } else r.style.display = 'none';
    if (subHTML) { su.innerHTML = subHTML; su.style.display = ''; } else su.style.display = 'none';
    retry.textContent = btn; hint.classList.remove('hidden');
  }
  function gameOver() {
    playing = false; dead = true; cancelAnimationFrame(raf);
    if (score > best) { best = score; try { localStorage.setItem(BKEY, best); } catch (e) {} }
    bestEl.textContent = best;
    var msg = score >= best && score > 0 ? 'a new best — ' + score + ' ' + T.good + '!' : WINMSG[Math.floor(Math.random() * WINMSG.length)];
    showMsg(T.overs[Math.floor(Math.random() * T.overs.length)], '', '<b style="color:#EAF6F5">' + msg + '</b><br>' + score + ' ' + T.good + ' gathered \u00b7 press space or tap to play again.', 'again \u2192');
    render();
  }
  function startRules() {
    if (matchMedia('(pointer:coarse)').matches) {
      return '<li>' + T.instr[0] + '</li><li>' + T.instr[1] + '</li>' +
        '<li>Drag the <b>joystick</b> to move.</li>' +
        '<li>Tap <b>' + T.shootWord + '</b> (or the field) to release it \u00b7 you have <b>3</b> \u2665</li>' +
        '<li>Tap <b>' + T.powerWord + '</b> to ' + T.powerVerb + ' \u2014 briefly unhittable, with a long recharge.</li>';
    }
    var fire = '<kbd>space</kbd> or <kbd>click</kbd>';
    return '<li>' + T.instr[0] + '</li><li>' + T.instr[1] + '</li>' +
      '<li>Move with <kbd>\u2190\u2191\u2193\u2192</kbd> / <kbd>WASD</kbd>, or your cursor.</li>' +
      '<li>' + fire + ' to release ' + T.shootWord + ' \u00b7 you have <b>3</b> \u2665</li>' +
      '<li><kbd>shift</kbd> to ' + T.powerVerb + ' (<b>' + T.powerWord + '</b>) \u2014 briefly unhittable, long recharge.</li>';
  }
  function pause() {
    if (!playing || dead || !started || paused) return;
    paused = true; pauseBtn.textContent = '\u25B6';
    showMsg('paused', '', 'press <kbd>P</kbd> or tap resume.', 'resume \u2192');
  }
  function resume() {
    if (!paused) return;
    paused = false; pauseBtn.textContent = '\u275A\u275A'; hint.classList.add('hidden');
    last = performance.now();
  }

  function setKey(e, on) {
    var k = e.key.toLowerCase(), hit = true;
    if (k === 'arrowup' || k === 'w') keys.up = on; else if (k === 'arrowdown' || k === 's') keys.down = on;
    else if (k === 'arrowleft' || k === 'a') keys.left = on; else if (k === 'arrowright' || k === 'd') keys.right = on; else hit = false;
    if (hit && ctrl === 'keys') e.preventDefault(); return hit;
  }
  document.addEventListener('keydown', function (e) {
    if (!overlay || !overlay.classList.contains('open')) return;
    var k = e.key.toLowerCase();
    if (k === 'escape') { close(); return; }
    if (k === 'p') { if (paused) resume(); else pause(); return; }
    if (k === ' ') { e.preventDefault(); if (dead || !started) startRun(); else if (paused) resume(); else shoot(); return; }
    if (k === 'enter') { if (dead || !started) { e.preventDefault(); startRun(); } return; }
    if (k === 'shift') { e.preventDefault(); power(); return; }
    setKey(e, true);
  });
  document.addEventListener('keyup', function (e) { if (overlay && overlay.classList.contains('open')) setKey(e, false); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && playing && !paused && !dead && started) pause(); });

  function open() {
    if (!overlay) build();
    overlay.classList.add('open'); overlay.setAttribute('aria-hidden', 'false');
    started = false; dead = false; playing = false; paused = false;
    camo = 0; powerCd = 0;
    syncSnd(); syncCtrl(); drawHearts(); updatePowerHud();
    showMsg(T.name, startRules(), '', 'dive in \u2192');
    pauseBtn.textContent = '\u275A\u275A';
    ctx.fillStyle = FIELD; ctx.fillRect(0, 0, W, H);
  }
  function close() { playing = false; paused = false; cancelAnimationFrame(raf); if (overlay) { overlay.classList.remove('open'); overlay.setAttribute('aria-hidden', 'true'); } }

  // secret: keep dropping stones on the logo dot (3–6 ripples) and it surfaces.
  // a faint whisper escalates as you tap, so a curious visitor knows to keep going.
  (function () {
    var dot = document.querySelector('.nav-logo .dot');
    if (!dot) return;
    var n = 0, target = 3 + Math.floor(Math.random() * 4), t, hint;
    function whisper(txt) {
      if (!hint) {
        hint = document.createElement('span');
        hint.setAttribute('style', 'position:fixed;z-index:9999;font-family:"DM Mono",monospace;'
          + 'font-size:0.6rem;letter-spacing:0.04em;color:' + (CRADLE ? '#f0d9a8' : '#bfeeec') + ';'
          + 'background:rgba(9,26,30,0.82);padding:2px 8px;border-radius:8px;'
          + 'box-shadow:0 2px 9px rgba(0,0,0,0.3);'
          + 'opacity:0;pointer-events:none;transition:opacity .4s ease;white-space:nowrap;');
        document.body.appendChild(hint);
      }
      var r = dot.getBoundingClientRect();
      hint.textContent = txt;
      var hw = hint.offsetWidth || 48;
      var leftPos = r.left - hw - 9;
      if (leftPos < 6) {            // no room on the left — sit just below-right of the dot, clear of the cursor
        hint.style.left = (r.right + 6) + 'px';
        hint.style.top = (r.bottom + 8) + 'px';
      } else {                       // tuck it to the left of the dot, vertically centred
        hint.style.left = leftPos + 'px';
        hint.style.top = (r.top + r.height / 2 - 8) + 'px';
      }
      hint.style.opacity = '0.92';
      clearTimeout(hint.__h); hint.__h = setTimeout(function () { hint.style.opacity = '0'; }, 1000);
    }
    dot.addEventListener('click', function () {
      n++; clearTimeout(t); t = setTimeout(function () { n = 0; target = 3 + Math.floor(Math.random() * 4); }, 1300);
      if (n >= target) { n = 0; target = 3 + Math.floor(Math.random() * 4); if (hint) hint.style.opacity = '0'; open(); }
      else if (n === 2) whisper('again?');
      else if (n >= 3) whisper('keep going\u2026');
    });
  })();

  window.PerSeaGame = { open: open, close: close };
})();
