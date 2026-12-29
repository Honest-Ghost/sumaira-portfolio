/* Sumera Ruhi portfolio — scroll engine, scenes and the pointer.
   One requestAnimationFrame loop. Pins are CSS position:sticky; this file only
   turns scroll position into damped progress numbers and writes transforms and
   opacity on a handful of cached nodes. No layout is read inside a frame.
   No dependencies, classic script, works from file://. */
(function () {
  'use strict';

  window.__motion = true;
  var root = document.documentElement;
  var noop = function () {};
  window.Scroll = { refresh: noop, pause: noop, resume: noop, snap: noop };
  if (!root.classList.contains('motion')) return;

  try { init(); } catch (err) {
    root.classList.remove('motion');
    root.classList.remove('has-cursor');
    if (window.console) console.error(err);
  }

  function init() {
    var $ = function (id) { return document.getElementById(id); };
    var all = function (sel, el) { return [].slice.call((el || document).querySelectorAll(sel)); };

    /* ---------- helpers ---------- */
    function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
    function seg(p, a, b) { return clamp((p - a) / (b - a)); }
    function ss(x) { return x * x * (3 - 2 * x); }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function pageTop(el) { return el.getBoundingClientRect().top + window.scrollY; }
    function setT(el, v) { if (el._t !== v) { el._t = v; el.style.transform = v; } }
    function setO(el, v) {
      v = Math.round(v * 100) / 100;
      if (el._o !== v) { el._o = v; el.style.opacity = v; el.style.visibility = v === 0 ? 'hidden' : ''; }
    }
    function setShade(el, v) { v = Math.round(v * 100) / 100; if (el._o !== v) { el._o = v; el.style.opacity = v; } }
    function setVis(el, on) { if (el._v !== on) { el._v = on; el.style.visibility = on ? 'visible' : 'hidden'; } }
    function wipe(el) { el.removeAttribute('style'); el._t = el._o = el._v = undefined; }

    var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    var TAU = fine ? 55 : 32;          /* damping time constant, ms */
    var vh = window.innerHeight, vw = root.clientWidth;
    var y = window.scrollY;
    var paused = false, stopped = false, snapNext = true, raf = 0, last = 0;

    function damp(s, target, dt) {
      if (snapNext) { s.cur = target; return false; }
      s.cur += (target - s.cur) * (1 - Math.exp(-dt / TAU));
      if (Math.abs(target - s.cur) < 0.0004) { s.cur = target; return false; }
      return true;
    }

    /* =================================================================
       HERO — pinned ring: crane back and step from piece to piece
       ================================================================= */
    var hero = $('hero');
    var hStage = hero.querySelector('.hero__stage');
    var hInner = hero.querySelector('.hero__inner');
    var hCopy = $('hero-copy');
    var hScene = hero.querySelector('.hero__scene');
    var rig = $('ring-rig'), spin = $('ring-spin');
    var words = all('span', $('ring-word'));
    var lead = $('hero-lead'), hint = $('hero-hint'), cap = $('hero-cap'), shade = $('hero-shade');
    var face = hero.querySelector('.ring__face');
    var glow = $('hero-glow');
    var hActions = hCopy.querySelector('.hero__actions');
    var H = { live: false, cur: 0, start: 0, scrub: 1, stageH: 1, R: 0, x0: 0, x1: 0, pull: 0.6, tilt: 16, steps: 5, stepA: 30, word: 0, inert: false,
      mx: 0, my: 0, px: 0, py: 0, gx: 0, gy: 0, tx: 0, ty: 0, drift: 0, hot: false, seen: false, narrow: false, wake: performance.now() };

    /* the word behind the ring names the kind of work that is at the front;
       the wide ring has twelve places, the narrow one eight */
    var wordAt = { wide: [], narrow: [] };
    all('.ring__item', spin).forEach(function (it) {
      var w = Number(it.getAttribute('data-w')) || 0;
      var i = it.style.getPropertyValue('--i'), j = it.style.getPropertyValue('--j');
      if (i !== '') wordAt.wide[Number(i)] = w;
      if (j !== '') wordAt.narrow[Number(j)] = w;
    });

    /* once the next section has slid over the hero its controls cannot be seen,
       so they leave the tab order; the heading stays reachable for "Back to top" */
    function setInert(on) {
      H.inert = on;
      hActions.inert = on;
    }
    function clearHero() {
      [rig, spin, lead, hint, cap, shade, hInner, hScene, glow].forEach(wipe);
      hero.classList.remove('is-pointed'); H.seen = false;
      setInert(false);
      setHot(false);
    }

    /* pointer: the ring leans toward it, a light follows it, pieces lift under it */
    function setHot(on) {
      if (H.hot === on) return;
      H.hot = on;
      spin.classList.toggle('is-hot', on);
    }
    if (fine) {
      hStage.addEventListener('pointermove', function (e) {
        if (!H.live) return;   /* the plain hero has no ring to lean and no light to move */
        var r = hStage.getBoundingClientRect();
        H.tx = e.clientX - r.left; H.ty = e.clientY - r.top;
        H.mx = (H.tx / r.width) * 2 - 1; H.my = (H.ty / r.height) * 2 - 1;
        if (!H.seen) { H.seen = true; H.gx = H.tx; H.gy = H.ty; hero.classList.add('is-pointed'); }
        setHot(!!(e.target.closest && e.target.closest('.ring__item')));
        H.wake = performance.now();
        request();
      });
      hStage.addEventListener('pointerleave', function () { H.mx = 0; H.my = 0; setHot(false); request(); });
    }

    function measureHero() {
      hero.classList.remove('is-static');
      var narrow = window.innerWidth <= 820;
      var sticky = getComputedStyle(hStage).position === 'sticky';
      if (sticky) {
        var need = narrow ? hCopy.offsetTop + hCopy.offsetHeight + 170 : hCopy.offsetHeight;
        if (need > hInner.clientHeight + 1) { hero.classList.add('is-static'); sticky = false; }
      }
      H.stageH = hStage.offsetHeight;
      H.start = pageTop(hero);
      H.scrub = hero.offsetHeight - 2 * H.stageH;
      var was = H.live;
      H.live = sticky && H.scrub > 1;
      H.R = face.offsetHeight * (narrow ? 1.25 : 1.6);
      /* the stylesheet places the ring; from there it eases a little toward the middle as it pulls back */
      H.x0 = 0;
      H.x1 = narrow ? 0 : -Math.min(window.innerWidth * 0.07, 100);
      H.narrow = narrow;
      H.pull = narrow ? 0.9 : 0.6;
      H.tilt = narrow ? 7 : 16;
      H.steps = narrow ? 1 : 2;
      H.stepA = narrow ? 45 : 30;
      if (was && !H.live) clearHero();
    }

    function frameHero(dt, now) {
      if (!H.live) return false;
      var target = clamp((y - H.start) / H.scrub) + clamp((y - H.start - H.scrub) / H.stageH);
      var moving = damp(H, target, dt);
      var p = Math.min(1, H.cur), c = Math.max(0, H.cur - 1);

      setO(hint, 1 - seg(p, 0, 0.08));

      /* eased pointer values */
      var active = c < 1 && !document.hidden;
      var e1 = snapNext ? 1 : 1 - Math.exp(-dt / 320);
      H.px += (H.mx - H.px) * e1; H.py += (H.my - H.py) * e1;
      H.gx += (H.tx - H.gx) * e1; H.gy += (H.ty - H.gy) * e1;
      /* The ring keeps turning for a moment after the reader last scrolled or
         moved the pointer here, then eases to rest by itself: nothing on the
         page moves for longer than that without being asked to. */
      var idle = now - H.wake;
      var go = 0;
      if (active && snapNext) go = idle < 4500 ? 1 : 0;   /* a jump poses the ring at once; it carries on from the next frame */
      else if (active) {
        if (idle < 2500) { H.rest = null; go = 1; if (!H.hot) H.drift += dt * 0.0032; }
        else {
          /* it settles on the next whole place, so a piece ends up facing the reader */
          if (H.rest === null || H.rest === undefined) H.rest = Math.ceil(H.drift / H.stepA + 0.15) * H.stepA;
          if (H.hot) H.rest = H.drift;
          H.drift += (H.rest - H.drift) * (1 - Math.exp(-dt / 600));
          if (Math.abs(H.rest - H.drift) > 0.02) go = 1; else H.drift = H.rest;
        }
      }
      if (H.seen) setT(glow, 'translate3d(' + H.gx.toFixed(1) + 'px,' + H.gy.toFixed(1) + 'px,0)');

      var k = ss(seg(p, 0.08, 0.9));
      setT(rig, 'translate3d(' + (lerp(H.x0, H.x1, k) + H.px * 14).toFixed(1) + 'px,' + (H.py * 8).toFixed(1) + 'px,0) translateZ(' +
        (-H.R * (1 + k * H.pull)).toFixed(1) + 'px) rotateX(' + (-(8 + H.tilt * k) - H.py * 5).toFixed(2) +
        'deg) rotateY(' + (H.px * 12).toFixed(2) + 'deg)');

      var t = seg(p, 0.06, 0.94) * H.steps;
      var i = Math.min(H.steps - 1, Math.floor(t));
      var turn = ss(seg(t - i, 0.2, 0.8));
      var pos = i + turn + ss(c) + H.drift / H.stepA;
      setT(spin, 'rotateY(' + (-pos * H.stepA).toFixed(2) + 'deg)');
      if (go) moving = true;
      /* the pointer's lean and the light are still catching up */
      else if (active && (Math.abs(H.mx - H.px) > 0.002 || Math.abs(H.my - H.py) > 0.002 ||
        Math.abs(H.tx - H.gx) > 0.3 || Math.abs(H.ty - H.gy) > 0.3)) moving = true;

      var places = H.narrow ? wordAt.narrow : wordAt.wide;
      var w = places[((Math.round(pos) % places.length) + places.length) % places.length] || 0;
      if (w !== H.word && words[w]) { words[H.word].classList.remove('is-on'); words[w].classList.add('is-on'); H.word = w; }

      setO(cap, seg(p, 0.7, 0.85) * (1 - seg(c, 0, 0.3)));
      setT(hInner, c > 0 ? 'scale(' + (1 - 0.06 * c).toFixed(4) + ')' : '');
      setShade(shade, 0.6 * c);
      setVis(hScene, c < 1);

      if (c > 0.5 && !H.inert) setInert(true);
      else if (c < 0.4 && H.inert) setInert(false);
      return moving;
    }

    /* =================================================================
       INTRO — the sentence develops word by word, pictures included
       ================================================================= */
    var introP = $('intro-text'), iw = [];
    (function () {
      /* words become spans; pictures join the same sequence; wrappers that keep a
         picture and its word on one line are walked into */
      function walk(from, into) {
        [].slice.call(from.childNodes).forEach(function (node) {
          if (node.nodeType === 3) {
            node.nodeValue.split(/(\s+)/).forEach(function (tok) {
              if (!tok) return;
              if (/^\s+$/.test(tok)) { into.appendChild(document.createTextNode(' ')); return; }
              var s = document.createElement('span');
              s.className = 'iw'; s.textContent = tok;
              into.appendChild(s); iw.push(s);
            });
          } else if (node.nodeType === 1) {
            if (node.classList.contains('ipill')) { into.appendChild(node); iw.push(node); return; }
            var shell = node.cloneNode(false);
            walk(node, shell);
            into.appendChild(shell);
          }
        });
      }
      var frag = document.createDocumentFragment();
      walk(introP, frag);
      introP.textContent = '';
      introP.appendChild(frag);
    })();
    var I = { top: 0, h: 1, n: 0 };
    function measureIntro() { I.top = pageTop(introP); I.h = introP.offsetHeight; }
    function frameIntro() {
      /* begins as the sentence enters and is complete once it sits mid-screen */
      var p = clamp((y + vh * 0.82 - I.top) / (vh * 0.32 + I.h / 2));
      var n = Math.round(p * iw.length);
      if (n === I.n) return;
      var a = Math.min(n, I.n), b = Math.max(n, I.n);
      for (var j = a; j < b; j++) iw[j].classList.toggle('is-lit', j < n);
      I.n = n;
    }

    /* =================================================================
       LOGO DESIGN — a sticky stack of sheets, each leaving a named lip showing.
       The stylesheet does the pinning; this only makes the sheets one height,
       and lets go of the pin where a whole sheet would not fit the window.
       ================================================================= */
    var stack = $('stack');
    var sheets = all('.sheet', stack);
    var bodies = sheets.map(function (s) { return s.querySelector('.sheet__body'); });
    var K = { live: false, nat: [], stick: [], h: 1 };

    function measureStack() {
      stack.classList.remove('stack--flat');
      stack.style.removeProperty('--sheet-h');
      var maxH = 0;
      bodies.forEach(function (b) { maxH = Math.max(maxH, b.offsetHeight); });
      var sticky = getComputedStyle(sheets[0]).position === 'sticky';
      K.stick = sheets.map(function (s) { return parseFloat(getComputedStyle(s).top) || 0; });
      if (sticky && maxH > vh - K.stick[sheets.length - 1] - 12) { stack.classList.add('stack--flat'); sticky = false; }
      /* pinned sheets cover one another exactly, so they share a height; in a plain list each keeps its own */
      if (sticky) stack.style.setProperty('--sheet-h', maxH + 'px');
      K.live = sticky;
      /* where each sheet would sit if nothing were pinned */
      var at = pageTop(stack) + (parseFloat(getComputedStyle(stack).paddingTop) || 0);
      K.nat = sheets.map(function (s) {
        var here = at;
        at += maxH + (parseFloat(getComputedStyle(s).marginBottom) || 0);
        return here;
      });
    }
    /* Focusing a button on a sheet that the next one covers brings that sheet
       into the clear. The check waits a frame: the browser moves focus first
       and scrolls the element into view afterwards, and on a pinned sheet that
       scroll is exactly what slides the next sheet over the button. */
    stack.addEventListener('focusin', function (e) {
      if (!K.live) return;
      var target = e.target;
      var n = sheets.indexOf(target.closest('.sheet'));
      if (n < 0 || n === sheets.length - 1) return;
      /* keyboard focus only: moving the page under a pointer mid-click would lose the click */
      var byKey = true;
      try { byKey = target.matches(':focus-visible'); } catch (err) { byKey = true; }
      if (!byKey) return;
      requestAnimationFrame(function () {
        if (!K.live || document.activeElement !== target) return;
        if (sheets[n + 1].getBoundingClientRect().top > target.getBoundingClientRect().bottom + 12) return;
        window.scrollTo(0, K.nat[n] - K.stick[n]);
        snap();
      });
    });

    /* =================================================================
       PRINT ROOM — two visiting cards are dealt face up, then the tri-fold
       opens on its creases
       ================================================================= */
    var pr = $('print');
    var pStage = pr.querySelector('.print__stage');
    var pInner = pr.querySelector('.print__inner');
    var pCopy = pr.querySelector('.print__copy');
    var pScene = $('print-scene');
    var deal = $('deal'), dealA = $('deal-a'), dealB = $('deal-b'), shine = $('deal-shine');
    var fold = $('fold'), foldL = $('fold-l'), foldR = $('fold-r');
    var panel = fold.querySelector('.fold__p');
    var shL = all('i', foldL), shR = all('i', foldR);
    var caps = all('.cap', pr);
    var P = { live: false, cur: 0, start: 0, len: 1, stageH: 1, W: 1, fh: 1, sw: 1, sh: 1, ch: 1, out: 1, narrow: false, capB: false };

    function clearPrint() {
      [deal, dealA, dealB, shine, fold, foldL, foldR].concat(shL, shR).forEach(wipe);
      pScene.style.removeProperty('--cw');
      caps[0].classList.add('is-on'); caps[1].classList.remove('is-on');
      P.capB = false;
    }
    function measurePrint() {
      pr.classList.remove('is-static');
      var narrow = window.innerWidth <= 820;
      var sticky = getComputedStyle(pStage).position === 'sticky';
      if (sticky) {
        var cs = getComputedStyle(pInner);
        var room = pInner.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
        var need = pCopy.offsetHeight + (narrow ? 250 : 0);
        if (need > room + 1) { pr.classList.add('is-static'); sticky = false; }
      }
      P.stageH = pStage.offsetHeight;
      P.start = pageTop(pr);
      P.len = pr.offsetHeight - P.stageH;
      var was = P.live;
      P.live = sticky && P.len > 1;
      if (P.live) {
        P.sw = pScene.clientWidth || 1; P.sh = pScene.clientHeight || 1;
        /* one width for both cards: never above the size they were made at, and
           small enough that the pair, one under the other, fits the scene */
        var cw = Math.floor(Math.min(504, P.sw * 0.84, P.sh * 0.76));
        pScene.style.setProperty('--cw', cw + 'px');
        P.ch = cw * 288 / 504;
        var box = pScene.getBoundingClientRect();
        P.out = vw - (box.left + box.width / 2) + cw * 0.62 + 40;   /* how far "off the table" is */
        P.W = panel.offsetWidth || 1; P.fh = panel.offsetHeight || 1;
        P.narrow = narrow;
      }
      if (was && !P.live) clearPrint();
    }
    function framePrint(dt) {
      if (!P.live) return false;
      var moving = damp(P, clamp((y - P.start) / P.len), dt);
      var p = P.cur, S = P.stageH;

      /* The cards lie on the table as one, lift to face the reader, and the
         lower one is dealt out from under the upper. Then both are slid off to
         the side, where there is nothing for them to cross. */
      var lift = ss(seg(p, 0, 0.14)), q = 1 - lift;
      var d = ss(seg(p, 0.1, 0.36)), ex = ss(seg(p, 0.46, 0.57));
      /* before the scene pins, while its sheet is still sliding up the screen,
         the cards drift into their place */
      var pre = 1 - ss(clamp((y - P.start + vh) / vh));
      var step = P.ch * 1.08;
      /* beside the caption the pair stays centred; under it, the upper card keeps its place */
      var cy = P.narrow ? 0 : -step * d / 2;
      setT(deal, 'translate3d(' + (ex * P.out).toFixed(1) + 'px,' + ((q * 0.14 + pre * 0.12) * S + cy).toFixed(1) + 'px,0) rotateX(' +
        (52 * q).toFixed(2) + 'deg) rotateZ(' + (-12 * q - 9 * pre + 6 * ex).toFixed(2) + 'deg) scale(' + (0.88 + 0.12 * lift).toFixed(4) + ')');
      setVis(deal, ex < 1);
      setT(dealB, 'translate3d(0,' + (step * d).toFixed(1) + 'px,0)');
      /* a light crosses the gold bars as that card comes out */
      setT(shine, 'translate3d(' + ((seg(p, 0.18, 0.42) * 2 - 1) * 32).toFixed(2) + '%,0,0)');

      if (!P.capB && p >= 0.56) { P.capB = true; caps[0].classList.remove('is-on'); caps[1].classList.add('is-on'); }
      else if (P.capB && p < 0.53) { P.capB = false; caps[1].classList.remove('is-on'); caps[0].classList.add('is-on'); }

      /* brochure: rises closed, cover opens left, flap opens right, lies flat */
      var r = ss(seg(p, 0.5, 0.61)), a = ss(seg(p, 0.61, 0.77)), b = ss(seg(p, 0.77, 0.91)), flat = ss(seg(p, 0.91, 0.97));
      var s = Math.min(1, 0.94 * P.sw / (P.W * (1 + a + b)), P.sh / P.fh);
      setVis(fold, p > 0.49);
      setT(fold, 'translate3d(' + (P.W / 2 * (a - b) * s).toFixed(1) + 'px,' + ((1 - r) * 0.8 * S).toFixed(1) + 'px,0) rotateX(' +
        (10 - 6 * r - 4 * flat).toFixed(2) + 'deg) rotateZ(' + (-3 * (1 - r)).toFixed(2) + 'deg) scale(' + s.toFixed(4) + ')');
      setT(foldL, 'translateZ(3px) rotateY(' + (179.5 * (1 - a)).toFixed(2) + 'deg)');
      setT(foldR, 'translateZ(0.5px) rotateY(' + (-179.8 * (1 - b)).toFixed(2) + 'deg)');
      var sl = Math.sin(Math.PI * a) * 0.38, sr = Math.sin(Math.PI * b) * 0.38;
      setShade(shL[0], sl); setShade(shL[1], sl); setShade(shR[0], sr); setShade(shR[1], sr);
      return moving;
    }
    /* keyboard: focusing a caption's button brings its half of the scene up */
    caps.forEach(function (capEl) {
      capEl.addEventListener('focusin', function () {
        if (!P.live || capEl.classList.contains('is-on')) return;
        window.scrollTo(0, P.start + P.len * parseFloat(capEl.getAttribute('data-at')));
        snap();
      });
    });

    /* =================================================================
       PROCESS — the rule fills as you read; the registration mark keeps your place
       ================================================================= */
    var stepsEl = $('steps'), fill = $('steps-fill'), mark = $('steps-mark');
    var stepEls = all('.step', stepsEl);
    var rail = stepsEl.querySelector('.steps__rail');
    var Rl = { top: 0, h: 1, len: 1, at: [], n: -1, horiz: false };
    function measureRail() {
      var horiz = rail.offsetWidth > rail.offsetHeight;
      if (horiz !== Rl.horiz) { wipe(fill); wipe(mark); }
      Rl.horiz = horiz;
      Rl.top = pageTop(stepsEl); Rl.h = stepsEl.offsetHeight;
      if (horiz) {
        Rl.len = rail.offsetWidth || 1;
        Rl.at = stepEls.map(function (s) { return s.offsetLeft / Rl.len; });
      } else {
        var rt = rail.offsetTop;
        Rl.len = rail.offsetHeight || 1;
        Rl.at = stepEls.map(function (s) { return (s.offsetTop + 22 - rt) / Rl.len; });
      }
    }
    function frameRail() {
      var p = Rl.horiz ? clamp((y + vh * 0.82 - Rl.top) / (vh * 0.6)) : clamp((y + vh * 0.7 - Rl.top) / (Rl.h + vh * 0.15));
      if (Rl.horiz) {
        setT(fill, 'scaleX(' + p.toFixed(4) + ')');
        setT(mark, 'translate3d(' + (p * Rl.len).toFixed(1) + 'px,0,0)');
      } else {
        setT(fill, 'scaleY(' + p.toFixed(4) + ')');
      }
      var n = 0;
      for (var j = 0; j < Rl.at.length; j++) if (p >= Rl.at[j] - 0.005) n = j + 1;
      if (n !== Rl.n) {
        stepEls.forEach(function (s, j) { s.classList.toggle('is-on', j < n); });
        Rl.n = n;
      }
    }

    /* reading progress along the top edge */
    var progress = $('progress');

    /* =================================================================
       CURSOR — a point inside four crop marks.
       The point is the pointer itself and never lags. The marks trail it as a
       small trim box; over anything that can be opened or pressed they travel
       to its corners and stay outside it, so nothing is ever drawn on the
       work. A short tab beside the point says what a click does where the
       thing itself does not. Mouse only: a touch or a pen hands the system
       cursor back.
       ================================================================= */
    var cur = $('cur');
    var curP = cur.querySelector('.cur__p'), curT = cur.querySelector('.cur__t'), curText = $('cur-t');
    var curM = all('.cur__m', cur);
    var TURN = ['', ' rotate(90deg)', ' rotate(180deg)', ' rotate(270deg)'];
    var canCursor = fine && !window.matchMedia('(forced-colors: active), (prefers-contrast: more)').matches;
    var C = { on: false, seen: false, x: 0, y: 0, x0: 0, y0: 0, x1: 0, y1: 0, half: 12, lock: null, el: null, pad: 0, flat: false,
      state: '', label: '', dark: false, mdark: false, free: false, out: false, down: false, fx: false, fy: false,
      painted: 0, waiting: 0, hit: 0, read: 0, moved: 0, dirty: false, idle: 0 };

    /* pieces that turn in space cannot be boxed: there the marks keep a wider box round the pointer */
    all('.ring__item').forEach(function (el) { el.setAttribute('data-free', ''); });

    function curOn() { if (!C.on && !stopped) { C.on = true; root.classList.add('has-cursor'); } }
    function curOff() { if (C.on) { C.on = false; root.classList.remove('has-cursor'); } }
    function curOut(out) { if (C.out !== out) { C.out = out; cur.classList.toggle('is-out', out); } }
    function onDark(el) {
      var g = el && el.closest ? el.closest('[data-ground], [data-theme]') : null;
      return !!g && (g.getAttribute('data-ground') || g.getAttribute('data-theme')) === 'dark';
    }
    /* the box the marks travel to, read once and kept until the page moves */
    function readLock() {
      var el = C.el, p = C.pad, l, t, w, h;
      /* a piece on its mat leans and lifts under the pointer; its marks keep to where it rests */
      var host = C.flat ? el.offsetParent : null;
      if (host) {
        var m = host.getBoundingClientRect();
        l = m.left + host.clientLeft + el.offsetLeft; t = m.top + host.clientTop + el.offsetTop;
        w = el.offsetWidth; h = el.offsetHeight;
      } else {
        var r = el.getBoundingClientRect();
        l = r.left; t = r.top; w = r.width; h = r.height;
      }
      C.read = performance.now();
      C.lock = w && h ? [Math.max(12, Math.round(l - p)), Math.max(12, Math.round(t - p)),
        Math.min(vw - 12, Math.round(l + w + p)), Math.min(vh - 12, Math.round(t + h + p))] : null;
    }
    function curState(target, calm) {
      var t = target && target.closest ? target : null;
      var lab = t ? t.closest('[data-cursor]') : null;
      var label = lab ? lab.getAttribute('data-cursor') : '';
      if (!label) lab = null;
      var link = !lab && t ? t.closest('a, button, summary, label, [role="button"]') : null;
      /* piece: a piece of work that opens. close: the backdrop of an open project. link: any other control. */
      var state = label === 'Close' ? 'close' : lab ? 'piece' : link ? 'link' : '';
      var dark = onDark(t);
      var el = null, pad = 0, half = 12, flat = false, seat = t;
      if (state === 'piece') {
        if (lab.hasAttribute('data-free')) half = 36;
        else {
          el = lab.querySelector('.piece');
          flat = !!el;
          pad = 10;
          if (!el) { el = lab; seat = lab.parentNode; }
          /* a logo plate fills its mat: its marks stand closer, out on the page */
          else if (el.classList.contains('piece--plate')) { pad = 6; seat = lab; }
          else seat = el.parentNode;
        }
      } else if (state === 'link') { el = link.closest('[data-lock]') || link; pad = 6; seat = el.parentNode; }
      /* the point and its tab take their tone from what is under the pointer,
         the marks from the ground they will stand on */
      var mdark = el ? onDark(seat) : dark;
      C.flat = flat;
      if (state !== C.state) {
        cur.classList.toggle('is-piece', state === 'piece');
        cur.classList.toggle('is-close', state === 'close');
        cur.classList.toggle('is-link', state === 'link');
        C.state = state;
      }
      if (label !== C.label) {
        if (label) curText.textContent = label;
        cur.classList.toggle('has-tag', !!label);
        C.label = label;
      }
      if (dark !== C.dark) { cur.classList.toggle('on-dark', dark); C.dark = dark; }
      if (mdark !== C.mdark) { cur.classList.toggle('marks-dark', mdark); C.mdark = mdark; }
      if ((half > 12) !== C.free) { C.free = half > 12; cur.classList.toggle('is-free', C.free); }
      C.half = half; C.el = el; C.pad = pad;
      /* nothing is boxed while the page is still moving under the pointer */
      if (el && calm) readLock(); else C.lock = null;
    }
    function corner(n, x, y) { setT(curM[n], 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)' + TURN[n]); }
    function frameCursor(dt, now) {
      if (!C.on) return false;
      var L = C.lock, h = C.half, d = C.down ? 4 : 0;
      var k = 1 - Math.exp(-dt / (L ? 110 : 85));
      var x0 = (L ? L[0] : C.x - h) + d, y0 = (L ? L[1] : C.y - h) + d;
      var x1 = (L ? L[2] : C.x + h) - d, y1 = (L ? L[3] : C.y + h) - d;
      C.x0 += (x0 - C.x0) * k; C.y0 += (y0 - C.y0) * k; C.x1 += (x1 - C.x1) * k; C.y1 += (y1 - C.y1) * k;
      var rest = Math.abs(x0 - C.x0) + Math.abs(y0 - C.y0) + Math.abs(x1 - C.x1) + Math.abs(y1 - C.y1) < 0.1;
      if (rest) { C.x0 = x0; C.y0 = y0; C.x1 = x1; C.y1 = y1; }
      /* the tab keeps to the side that has room */
      var fx = C.x > vw - 120, fy = C.y > vh - 120;
      if (fx !== C.fx) { C.fx = fx; cur.classList.toggle('flip-x', fx); }
      if (fy !== C.fy) { C.fy = fy; cur.classList.toggle('flip-y', fy); }
      var at = 'translate3d(' + C.x.toFixed(1) + 'px,' + C.y.toFixed(1) + 'px,0)';
      setT(curP, at);
      setT(curT, at);
      corner(0, C.x0, C.y0); corner(1, C.x1, C.y0); corner(2, C.x1, C.y1); corner(3, C.x0, C.y1);
      C.painted = now; C.waiting = 0;
      return !rest;
    }
    if (canCursor) {
      var idle = function () { cur.classList.add('is-idle'); };
      window.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse') { curOff(); return; }
        if (stopped) return;
        /* if frames have stopped arriving while the pointer keeps moving, give the system cursor back */
        var now = performance.now();
        if (C.on && now - C.painted > 500) {
          if (!C.waiting) C.waiting = now;
          else if (now - C.waiting > 500) { curOff(); canCursor = false; return; }
        }
        if (!canCursor) return;
        C.x = e.clientX; C.y = e.clientY;
        if (!C.seen) {
          C.x0 = C.x - 12; C.y0 = C.y - 12; C.x1 = C.x + 12; C.y1 = C.y + 12;
          curState(e.target, true); C.painted = now; C.seen = true;
        } else if (C.el && now - C.read > 240 && now - C.moved > 120) {
          /* a thing can move under a box that was read earlier (a bar that pins, a panel that slides) */
          readLock();
        }
        curOn();
        curOut(e.clientX >= root.clientWidth || e.clientY >= root.clientHeight);
        /* left alone, the marks step back */
        clearTimeout(C.idle); cur.classList.remove('is-idle'); C.idle = setTimeout(idle, 1200);
        request();
      }, { passive: true });
      document.addEventListener('pointerover', function (e) {
        if (e.pointerType === 'mouse') { curState(e.target, performance.now() - C.moved > 120); request(); }
      }, { passive: true });
      document.addEventListener('pointerdown', function (e) {
        if (e.pointerType !== 'mouse') { curOff(); return; }
        C.down = true; cur.classList.add('is-down'); request();
      }, { passive: true });
      var curUp = function () { C.down = false; cur.classList.remove('is-down'); request(); };
      window.addEventListener('pointerup', curUp, { passive: true });
      window.addEventListener('pointercancel', curUp, { passive: true });
      root.addEventListener('pointerleave', function () { curOut(true); });
      root.addEventListener('pointerenter', function () { curOut(false); });
      window.addEventListener('blur', function () { curOut(true); curUp(); });
      /* someone moving through the page with Tab is not pointing at anything: the
         marks step aside until the mouse moves again */
      document.addEventListener('keydown', function (e) { if (e.key === 'Tab' && C.on) curOut(true); });
      /* something has just finished moving into place (a sheet arriving, a panel
         sliding in): look once more at what is under the pointer and where it now is */
      var settled = function (e) {
        if (!C.on || (e.type === 'transitionend' && e.propertyName !== 'transform')) return;
        C.dirty = true; request();
      };
      document.addEventListener('transitionend', settled);
      document.addEventListener('animationend', settled);

      /* a modal dialog paints in the top layer; the marks have to live inside it to stay visible */
      var dialog = $('project');
      if (dialog && window.MutationObserver) {
        var look = function () { C.dirty = true; request(); };
        new MutationObserver(function () {
          var home = dialog.open ? dialog : document.body;
          if (cur.parentNode !== home) home.appendChild(cur);
          look();
        }).observe(dialog, { attributes: true, attributeFilter: ['open'] });
        /* the panel scrolls on its own */
        var panelBody = $('project-body');
        if (panelBody) panelBody.addEventListener('scroll', function () { C.moved = performance.now(); C.lock = null; look(); }, { passive: true });
      }
    }

    /* =================================================================
       Mouse extras: pieces and the card lean to the pointer, buttons lean in
       ================================================================= */
    /* a piece in the grid tilts toward the pointer and catches the light */
    var grid = $('work-grid'), hotBtn = null, hotRect = null, hotPiece = null;
    function coolCard() {
      if (hotPiece) ['--rx', '--ry', '--gx', '--gy'].forEach(function (k) { hotPiece.style.removeProperty(k); });
      hotBtn = hotRect = hotPiece = null;
    }
    if (fine && grid) {
      grid.addEventListener('pointermove', function (e) {
        if (stopped || e.pointerType !== 'mouse') return;
        var btn = e.target.closest('.card__btn');
        if (btn !== hotBtn) {
          coolCard();
          hotBtn = btn;
          if (btn) { hotPiece = btn.querySelector('.piece:not(.piece--plate)'); hotRect = btn.querySelector('.mat').getBoundingClientRect(); }
        }
        if (!hotPiece) return;
        var px = clamp((e.clientX - hotRect.left) / hotRect.width), py = clamp((e.clientY - hotRect.top) / hotRect.height);
        hotPiece.style.setProperty('--ry', ((px - 0.5) * 14).toFixed(2) + 'deg');
        hotPiece.style.setProperty('--rx', ((0.5 - py) * 12).toFixed(2) + 'deg');
        hotPiece.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
        hotPiece.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
      }, { passive: true });
      grid.addEventListener('pointerleave', coolCard);
    }

    /* the card in the contact section leans the same way; a click turns it over */
    var kcard = $('kcard'), kRect = null;
    function coolKcard() {
      if (kRect) { kcard.style.removeProperty('--rx'); kcard.style.removeProperty('--ry'); kRect = null; }
    }
    if (fine && kcard) {
      kcard.addEventListener('pointermove', function (e) {
        if (stopped || e.pointerType !== 'mouse') return;
        if (!kRect) kRect = kcard.getBoundingClientRect();
        var px = clamp((e.clientX - kRect.left) / kRect.width), py = clamp((e.clientY - kRect.top) / kRect.height);
        kcard.style.setProperty('--ry', ((px - 0.5) * 9).toFixed(2) + 'deg');
        kcard.style.setProperty('--rx', ((0.5 - py) * 8).toFixed(2) + 'deg');
      }, { passive: true });
      kcard.addEventListener('pointerleave', coolKcard);
    }

    /* the words inside the hero's two buttons lean a little toward the pointer;
       the button itself stays where it is, so what is pressed never moves */
    var mgEl = null, mgRect = null;
    function dropMagnet() { if (mgEl) { mgEl.style.transform = ''; mgEl = mgRect = null; } }
    if (fine) {
      document.addEventListener('pointermove', function (e) {
        if (stopped || e.pointerType !== 'mouse') return;
        var b = e.target.closest ? e.target.closest('.btn') : null;
        var inner = b ? b.querySelector('.btn__in') : null;
        if (inner !== mgEl) { dropMagnet(); mgEl = inner; mgRect = inner ? b.getBoundingClientRect() : null; }
        if (!inner) return;
        var lx = (e.clientX - mgRect.left - mgRect.width / 2) * 0.2, ly = (e.clientY - mgRect.top - mgRect.height / 2) * 0.3;
        inner.style.transform = 'translate(' + Math.max(-8, Math.min(8, lx)).toFixed(1) + 'px,' + Math.max(-6, Math.min(6, ly)).toFixed(1) + 'px)';
      }, { passive: true });
      root.addEventListener('pointerleave', dropMagnet);
    }

    /* =================================================================
       Engine
       ================================================================= */
    /* Smooth wheel scrolling for a notched mouse wheel: the wheel sets a target
       and the page eases to it. A trackpad already scrolls smoothly and carries
       its own momentum, so a gesture that begins with fine-grained steps is left
       to the browser, and so is anything over a box that scrolls on its own.
       Touch, keyboard, scrollbar and jumps stay native. */
    var S = { on: false, cur: 0, tgt: 0, max: 0, last: 0, skip: false };
    /* a notched wheel: whole lines or pages, or whole clicks of 120 where the browser reports them */
    function notched(e, mode) {
      if (mode !== 0) return true;
      var w = e.wheelDeltaY;
      if (typeof w === 'number' && w !== 0) return Math.abs(w) >= 120 && w % 120 === 0;
      return Math.abs(e.deltaY) >= 50;
    }
    function ownScroller(el) {
      for (; el && el !== document.body && el !== root; el = el.parentElement) {
        if (el.scrollHeight > el.clientHeight + 1) {
          var o = getComputedStyle(el).overflowY;
          if (o === 'auto' || o === 'scroll') return true;
        }
      }
      return false;
    }
    if (fine) {
      window.addEventListener('wheel', function (e) {
        var mode = e.deltaMode;   /* read first: one browser reports lines only if this is asked before the deltas */
        if (e.ctrlKey || e.defaultPrevented || paused || stopped || document.body.classList.contains('is-locked')) return;
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
        /* a gesture is judged by its first event and keeps that verdict until the wheel
           rests; one fine-grained step later in it is enough to hand it back for good */
        var gap = e.timeStamp - S.last;
        S.last = e.timeStamp;
        if (gap > 200 || gap < 0) S.skip = !notched(e, mode) || ownScroller(e.target);
        else if (!S.skip && !notched(e, mode)) S.skip = true;
        if (S.skip) { S.on = false; return; }
        e.preventDefault();
        var d = e.deltaY * (mode === 1 ? 36 : mode === 2 ? vh : 1);
        if (!S.on) { S.cur = S.tgt = window.scrollY; S.on = true; }
        S.tgt = Math.max(0, Math.min(S.max, S.tgt + d));
        request();
      }, { passive: false });
      window.addEventListener('scroll', function () {
        if (S.on && Math.abs(window.scrollY - S.cur) > 4) S.on = false;   /* something else scrolled */
      }, { passive: true });
      /* a key or a press takes over from a glide that is still running */
      window.addEventListener('keydown', function (e) {
        if (S.on && /^(Arrow(Up|Down)|Page(Up|Down)|Home|End| |Spacebar|Tab)$/.test(e.key)) S.on = false;
      });
      window.addEventListener('pointerdown', function () { S.on = false; }, { passive: true });
    }

    var beat = 16.7;   /* this display's frame time, as last measured */
    function frame(now) {
      raf = 0;
      if (stopped) return;
      /* a scene that throws must not leave the page half-posed: the plain page comes back */
      try { tick(now); } catch (err) { teardown(); if (window.console) console.error(err); }
    }
    function tick(now) {
      /* the first frame after a rest counts as one ordinary frame, not as the whole pause */
      var dt = beat;
      if (last) {
        dt = Math.min(64, now - last) || beat;
        if (dt < 40) beat += (dt - beat) * 0.2;
      }
      last = now;
      var moving = false;
      /* The cursor looks again at what it is over: at most every 140 ms while things
         move, and once more after they stop, which is when its marks may take hold
         of something. It asks before this frame writes anything, so the answer
         comes from the layout the last frame left behind. */
      if (C.dirty && C.on && now - C.hit > 140) {
        C.hit = now;
        var calm = now - C.moved > 120;
        C.dirty = !calm;   /* and once more when the page has come to rest */
        curState(document.elementFromPoint(C.x, C.y), calm);
      }
      if (!paused) {
        if (S.on) {
          S.cur += (S.tgt - S.cur) * (1 - Math.exp(-dt / 130));
          if (Math.abs(S.tgt - S.cur) < 0.5) { S.cur = S.tgt; S.on = false; } else moving = true;
          window.scrollTo(0, S.cur);
        }
        var was = y;
        y = window.scrollY;
        if (y !== was) H.wake = now;
        if (frameHero(dt, now)) moving = true;
        frameIntro();
        if (framePrint(dt)) moving = true;
        frameRail();
        setT(progress, 'scaleX(' + (S.max > 0 ? clamp(y / S.max) : 0).toFixed(4) + ')');
        if (y !== was) {
          /* the page moved under a still pointer: things that cached a position let go */
          if (mgEl) dropMagnet();
          if (hotBtn) coolCard();
          if (kRect) coolKcard();
          C.dirty = true; C.moved = now; C.lock = null;
        }
        snapNext = false;
      }
      if (C.dirty) { if (C.on) moving = true; else C.dirty = false; }
      if (frameCursor(dt, now)) moving = true;
      if (moving) request(); else last = 0;
    }
    function request() { if (!raf && !stopped) raf = requestAnimationFrame(frame); }
    function snap() { snapNext = true; S.on = false; request(); }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) request(); });

    function measureAll() {
      if (stopped) return;
      vh = window.innerHeight; vw = root.clientWidth;
      /* top to bottom: each of these can change the height of what follows it */
      measureHero(); measureIntro(); measureStack(); measurePrint(); measureRail();
      S.max = Math.max(0, document.documentElement.scrollHeight - vh);
      snap();
    }

    window.addEventListener('scroll', request, { passive: true });

    var lastW = window.innerWidth, lastH = window.innerHeight, rszT;
    window.addEventListener('resize', function () {
      /* ignore the small height changes of a phone's URL bar */
      if (window.innerWidth === lastW && Math.abs(window.innerHeight - lastH) < 130) return;
      lastW = window.innerWidth; lastH = window.innerHeight;
      clearTimeout(rszT); rszT = setTimeout(measureAll, 120);
    });
    window.addEventListener('load', measureAll);
    window.addEventListener('pageshow', function (e) { if (e.persisted) measureAll(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureAll);
    if (window.ResizeObserver) {
      var roT, roH = document.body.offsetHeight;
      new ResizeObserver(function () {
        var h = document.body.offsetHeight;
        if (h === roH) return;
        roH = h;
        clearTimeout(roT); roT = setTimeout(function () { measureAll(); roH = document.body.offsetHeight; }, 200);
      }).observe(document.body);
    }

    /* Everything the engine posed goes back to the plain page. Used when motion is
       turned off later in the system settings, and if a frame ever fails. */
    function teardown() {
      if (stopped) return;
      stopped = true;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      /* the plain page is shorter: keep the reader in the section they were in */
      var secs = all('main > section'), keep = null, off = 0;
      secs.forEach(function (s) { var t = s.getBoundingClientRect().top; if (t <= 1) { keep = s; off = -t / (s.offsetHeight || 1); } });
      S.on = false;
      root.classList.remove('motion');
      curOff(); dropMagnet(); coolCard(); coolKcard();
      clearHero(); clearPrint();
      [fill, mark, progress].forEach(wipe);
      stack.style.removeProperty('--sheet-h');
      K.live = P.live = H.live = false;
      if (keep) window.scrollTo(0, Math.round(pageTop(keep) + Math.min(1, off) * keep.offsetHeight));
    }
    var rm = window.matchMedia('(prefers-reduced-motion: reduce)');
    var onReduce = function (e) { if (e.matches) teardown(); };
    /* paper has no scroll position: the page prints as the plain one */
    window.addEventListener('beforeprint', teardown);
    if (rm.addEventListener) rm.addEventListener('change', onReduce); else if (rm.addListener) rm.addListener(onReduce);

    window.Scroll = {
      refresh: measureAll,
      pause: function () { paused = true; },
      resume: function () { paused = false; snap(); },
      snap: snap
    };

    /* =================================================================
       One-shot reveals
       ================================================================= */
    all('[data-rv="lines"]').forEach(function (h) {
      var parts = h.textContent.trim().split(/\s+/);
      h.setAttribute('aria-label', parts.join(' '));
      h.textContent = '';
      parts.forEach(function (word, n) {
        var m = document.createElement('span'); m.className = 'wm'; m.setAttribute('aria-hidden', 'true');
        var w = document.createElement('span'); w.className = 'w'; w.style.setProperty('--wi', n); w.textContent = word;
        m.appendChild(w); h.appendChild(m);
        if (n < parts.length - 1) h.appendChild(document.createTextNode(' '));
      });
    });

    function startReveals() {
      var targets = all('[data-rv], .card, .sheet');
      if (!('IntersectionObserver' in window)) { targets.forEach(function (t) { t.classList.add('is-in'); }); return; }
      var io = new IntersectionObserver(function (entries) {
        var n = 0;
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          en.target.style.setProperty('--d', (n++ * 70) + 'ms');
          en.target.classList.add('is-in');
          io.unobserve(en.target);
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
      targets.forEach(function (t) { io.observe(t); });
    }

    /* first frame renders in place (reload mid-page shows no animate-in) */
    root.classList.add('is-settling');
    measureAll();
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    frame(performance.now());
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        root.classList.remove('is-settling');
        hero.classList.add('is-ready');
        startReveals();
      });
    });
  }
})();
