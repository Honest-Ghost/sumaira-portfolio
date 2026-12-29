/* Sumera Ruhi portfolio — page behaviour: navigation, menu, in-page jumps,
   the services filter, the project panel, flip cards, the card that carries a message.
   No dependencies. Everything here also works with motion switched off. */
(function () {
  'use strict';

  var root = document.documentElement;
  var body = document.body;
  var $ = function (id) { return document.getElementById(id); };
  var all = function (sel, el) { return [].slice.call((el || document).querySelectorAll(sel)); };

  var WA = 'https://wa.me/918077769078?text=';
  var MAILTO = 'mailto:sumeraruhisbl@gmail.com';
  var HELLO = 'Hi Sumera, I have an idea I\u2019d like to bring to life.';

  var nav = $('nav');
  var mainEl = document.querySelector('main');
  var footerEl = document.querySelector('body > footer');
  var navLinks = all('.nav__links > a[href^="#"]:not(.nav__menu-cta)');
  /* a link can stand for several sections: "Work" stays current through the logos and the print room */
  var spy = navLinks.map(function (a) { return (a.getAttribute('data-spy') || a.getAttribute('href').slice(1)).split(' '); });
  var toggle = nav.querySelector('.nav__toggle');
  var filters = $('filters');
  var pill = $('filters-pill');
  var sentinel = $('filters-sentinel');
  var workBody = document.querySelector('.work__body');
  var grid = $('work-grid');
  var status = $('filter-status');
  var veil = $('veil');
  var dialog = $('project');
  var tiles = all('.card', grid);   /* everything in the grid, the closing strip included */
  var cards = tiles.filter(function (c) { return c.hasAttribute('data-id'); });
  var dock = $('dock'), introEl = $('intro'), contactEl = $('contact'), askStrip = $('ask-link');

  function api() { return window.Scroll || {}; }
  function call(name) { var a = api(); if (typeof a[name] === 'function') a[name](); }
  function pageTop(el) { return el.getBoundingClientRect().top + window.scrollY; }
  function motionOn() { return root.classList.contains('motion'); }
  function plural(n) { return n + (n === 1 ? ' project' : ' projects'); }

  $('year').textContent = new Date().getFullYear();

  /* ---------------- Navigation state ---------------- */
  var themed = all('main > section[data-theme]');
  var tops = [], stickFrom = 0, stickTo = 0, navH = 0, dockFrom = 0, dockTo = 0;
  var lastY = window.scrollY, travel = 0, ticking = false, holdNav = 0;
  var st = { hidden: false, solid: false, light: false, current: '', stuck: false, dock: false };

  function measure() {
    tops = themed.map(function (s) { return pageTop(s); });
    navH = nav.offsetHeight;
    if (sentinel) {
      stickFrom = pageTop(sentinel);
      stickTo = pageTop(workBody) + workBody.offsetHeight - filters.offsetHeight;
    }
    /* the dock waits for the hero to go by and leaves as the contact section arrives */
    if (dock && introEl && contactEl) {
      dockFrom = pageTop(introEl) - window.innerHeight * 0.4;
      dockTo = pageTop(contactEl) - window.innerHeight * 0.55;
    }
    update();
  }

  function update() {
    ticking = false;
    var y = window.scrollY, dy = y - lastY;
    lastY = y;

    /* The bar leaves after a stretch of reading downwards and returns on a short
       move back up. Distance is added up since the last change of direction, so a
       fast display and a slow one behave the same. */
    if (dy !== 0) travel = (dy > 0) === (travel > 0) ? travel + dy : dy;
    var hidden = st.hidden;
    if (holdNav > 0) { holdNav--; travel = 0; hidden = false; }
    else if (y < 80 || travel < -14) hidden = false;
    else if (travel > 44 && y > 400) hidden = true;

    var idx = 0;
    for (var i = 0; i < tops.length; i++) if (tops[i] <= y + 30) idx = i;
    var sec = themed[idx];
    var light = !!sec && sec.getAttribute('data-theme') === 'light';
    var solid = y > 24;
    var current = sec ? sec.id : '';
    /* the filter bar pins under the navigation while that shows, at the top edge otherwise */
    var off = hidden ? 0 : navH;
    var stuck = !!sentinel && y >= stickFrom - off - 0.5 && y < stickTo - off;
    var docked = !!dock && y > dockFrom && y < dockTo && !menuOpen && !dialog.open;
    /* the strip that closes the list has its own WhatsApp link: the dock steps aside for it */
    if (docked && askStrip && window.innerWidth <= 820) {
      var ar = askStrip.getBoundingClientRect();
      if (ar.height > 0 && ar.top < window.innerHeight - 20 && ar.bottom > 0) docked = false;
    }

    if (hidden !== st.hidden) { st.hidden = hidden; nav.classList.toggle('is-hidden', hidden); if (filters) filters.classList.toggle('nav-shown', !hidden); }
    if (solid !== st.solid) { st.solid = solid; nav.classList.toggle('is-solid', solid); }
    if (light !== st.light) {
      st.light = light;
      nav.classList.toggle('on-light', light);
      nav.setAttribute('data-ground', light ? 'light' : 'dark');
    }
    if (stuck !== st.stuck) { st.stuck = stuck; filters.classList.toggle('is-stuck', stuck); }
    if (docked !== st.dock) { st.dock = docked; dock.classList.toggle('is-on', docked); }
    if (current !== st.current) {
      st.current = current;
      navLinks.forEach(function (a, i) {
        var on = spy[i].indexOf(current) >= 0;
        a.classList.toggle('is-current', on);
        if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
      /* the hero has its own two buttons; the bar does not repeat them */
      nav.classList.toggle('in-hero', current === 'hero');
    }
  }
  if (filters) filters.classList.add('nav-shown');

  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });

  var rsz;
  function queueMeasure() { clearTimeout(rsz); rsz = setTimeout(function () { measure(); placePill(true); }, 150); }
  window.addEventListener('resize', queueMeasure);
  window.addEventListener('load', function () { measure(); placePill(true); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measure(); placePill(true); });
  if (window.ResizeObserver) new ResizeObserver(queueMeasure).observe(body);

  /* The scrollbar gutter shows the page canvas. While a dark layer covers the
     page (menu, project panel) the canvas goes dark too, so no pale strip shows. */
  function syncLock() {
    var on = menuOpen || dialog.open;
    body.classList.toggle('is-locked', on);
    root.classList.toggle('is-dark-lock', on);
    if (dock) update();
  }

  /* ---------------- Mobile menu ---------------- */
  var menuOpen = false;
  function setMenu(open) {
    if (open === menuOpen) return;
    menuOpen = open;
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    mainEl.inert = open;
    if (footerEl) footerEl.inert = open;
    syncLock();
    if (open) { var first = nav.querySelector('.nav__links > a'); if (first) first.focus(); }
  }
  toggle.addEventListener('click', function () { setMenu(!menuOpen); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && menuOpen) { setMenu(false); toggle.focus(); }
  });
  var wide = window.matchMedia('(min-width: 821px)');
  var onWide = function (e) { if (e.matches) setMenu(false); };
  if (wide.addEventListener) wide.addEventListener('change', onWide); else if (wide.addListener) wide.addListener(onWide);

  /* ---------------- In-page jumps (instant, behind a short veil) ---------------- */
  function jumpTo(id) {
    var target = id === 'top' ? $('hero') : $(id);
    if (!target) return false;
    var heading = target.querySelector('h1, h2') || target;
    var y = 0;
    if (id !== 'top') {
      var navH = nav.offsetHeight;
      y = Math.max(0, Math.round(pageTop(heading) - navH - 36));
      /* never land above the section's own top edge */
      y = Math.max(y, Math.round(pageTop(target)));
      if (target === heading) y = Math.round(pageTop(target));
    }
    var dark = target.getAttribute('data-theme') === 'dark';

    function go() {
      holdNav = 4;
      window.scrollTo(0, y);
      call('snap');
      update();
      if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
      heading.focus({ preventScroll: true });
    }

    if (motionOn() && Math.abs(window.scrollY - y) > 40) {
      veil.classList.toggle('is-dark', dark);
      veil.classList.add('is-on');
      setTimeout(function () {
        go();
        requestAnimationFrame(function () { requestAnimationFrame(function () { veil.classList.remove('is-on'); }); });
      }, 190);
    } else {
      go();
    }
    return true;
  }

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!a) return;
    var id = a.getAttribute('href').slice(1);
    if (!id) return;
    if (menuOpen) setMenu(false);
    /* one of the six services: the work is shown already narrowed to it */
    var to = a.getAttribute('data-filter-to');
    if (to) setFilter(to, true);
    if (jumpTo(id)) {
      e.preventDefault();
      try { if (location.hash !== '#' + id) history.pushState(null, '', '#' + id); } catch (err) { /* file:// in some browsers */ }
    }
  });

  /* ---------------- Filter ---------------- */
  var filterBtns = filters ? all('.filter', filters) : [];
  var currentCat = 'all';
  var flipTimer = 0;

  function countFor(cat) {
    return cards.filter(function (c) { return cat === 'all' || c.getAttribute('data-cat') === cat; }).length;
  }

  /* the count beside each service comes from the cards */
  var catName = {};
  filterBtns.forEach(function (b) {
    var n = countFor(b.getAttribute('data-filter'));
    var name = b.querySelector('.filter__name');
    var label = name.textContent.trim();
    catName[b.getAttribute('data-filter')] = label;
    var s = document.createElement('span');
    s.className = 'filter__n'; s.setAttribute('aria-hidden', 'true'); s.textContent = n;
    b.insertBefore(s, name.nextSibling);
    b.setAttribute('aria-label', label + ', ' + plural(n));
  });

  /* the mark of the chosen service: a pill behind a tab, a rule beside a row */
  function placePill(instant) {
    if (!pill) return;
    var btn = filters.querySelector('.filter.is-active');
    if (!btn) return;
    if (instant) pill.style.transition = 'none';
    pill.style.width = btn.offsetWidth + 'px';
    pill.style.height = btn.offsetHeight + 'px';
    pill.style.transform = 'translate(' + btn.offsetLeft + 'px,' + btn.offsetTop + 'px)';
    if (instant) { void pill.offsetWidth; pill.style.transition = ''; }
  }

  /* the strip that closes the list asks about the service being looked at */
  var askQ = $('ask-q'), askLink = $('ask-link');
  function setAsk(btn) {
    if (!askQ || !askLink) return;
    var need = btn.getAttribute('data-need');
    askQ.textContent = btn.getAttribute('data-q') || 'Have an idea?';
    askLink.href = WA + encodeURIComponent(need ? 'Hi Sumera, I\u2019d like help with ' + need + '.' : HELLO);
  }

  function setFilter(cat, quiet) {
    var btn = filters ? filters.querySelector('.filter[data-filter="' + cat + '"]') : null;
    if (!btn || cat === currentCat) return;
    currentCat = cat;
    filterBtns.forEach(function (b) {
      var on = b === btn;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    placePill(quiet);
    setAsk(btn);
    var left = btn.offsetLeft - (filters.clientWidth - btn.offsetWidth) / 2;
    if (filters.scrollTo) filters.scrollTo({ left: Math.max(0, left), behavior: quiet || !motionOn() ? 'auto' : 'smooth' });

    var animate = motionOn() && !quiet;
    var first = null;
    if (animate) {
      first = [];
      tiles.forEach(function (c, i) { first[i] = c.hidden ? null : c.getBoundingClientRect(); });
    }
    clearTimeout(flipTimer);
    tiles.forEach(function (c) {
      c.classList.remove('is-moving', 'is-entering', 'is-entered');
      c.style.transform = ''; c.style.transitionDelay = ''; c.style.transition = '';
    });

    /* While the grid re-flows the browser would shift the page to keep some card
       where it was. Where the page goes after a filter is decided below. */
    body.style.overflowAnchor = 'none';
    requestAnimationFrame(function () { requestAnimationFrame(function () { body.style.overflowAnchor = ''; }); });

    var n = 0;
    cards.forEach(function (c) {
      var show = cat === 'all' || c.getAttribute('data-cat') === cat;
      c.hidden = !show;
      if (show) n++;
    });
    status.textContent = plural(n) + ' shown';
    measure();
    call('refresh');
    /* a shorter list is read from its first row: the services in their pinned place, the grid beside or below */
    var rail = getComputedStyle(filters).flexDirection === 'column';
    var home = Math.ceil(stickFrom) - navH - (rail ? 20 : 0);
    if (!quiet && window.scrollY > home) { holdNav = 4; window.scrollTo(0, home); call('snap'); update(); }
    if (!animate) return;

    /* FLIP: cards that stay glide from where they were, new ones fade up */
    var moved = [], entering = [];
    tiles.forEach(function (c, i) {
      if (c.hidden) return;
      var f = first[i];
      if (!f) { c.classList.add('is-entering'); entering.push(c); return; }
      var r = c.getBoundingClientRect();
      var dx = f.left - r.left, dy = f.top - r.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      c.style.transition = 'none';
      c.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
      moved.push(c);
    });
    void grid.offsetWidth;
    requestAnimationFrame(function () {
      moved.forEach(function (c) { c.style.transition = ''; c.classList.add('is-moving'); c.style.transform = ''; });
      entering.forEach(function (c, i) {
        c.style.transitionDelay = Math.min(i, 8) * 45 + 'ms';
        c.classList.add('is-entered');
        c.classList.remove('is-entering');
      });
      flipTimer = setTimeout(function () {
        tiles.forEach(function (c) { c.classList.remove('is-moving', 'is-entered'); c.style.transitionDelay = ''; });
      }, 1300);
    });
  }

  if (filters) {
    /* a tab reached with the keyboard is brought fully into the bar */
    filters.addEventListener('focusin', function (e) {
      var b = e.target.closest('.filter');
      if (!b || filters.scrollWidth <= filters.clientWidth + 1) return;
      var pad = parseFloat(getComputedStyle(filters).paddingLeft) || 0;
      var l = b.offsetLeft - pad, r = b.offsetLeft + b.offsetWidth + pad - filters.clientWidth;
      if (filters.scrollLeft > l) filters.scrollLeft = Math.max(0, l);
      else if (filters.scrollLeft < r) filters.scrollLeft = r;
    });
    filters.addEventListener('click', function (e) {
      var btn = e.target.closest('.filter');
      if (btn) setFilter(btn.getAttribute('data-filter'), false);
    });
  }
  measure();
  placePill(true);

  /* ---------------- Project panel ---------------- */
  var panelBody = $('project-body');
  var count = $('project-count');
  var prevName = $('project-prev'), nextName = $('project-next');
  var allIds = cards.map(function (c) { return c.getAttribute('data-id'); });
  var list = allIds, kindName = '', index = 0, opener = null, closing = false;

  function idOf(c) { return c.getAttribute('data-id'); }
  function idsIn(cat) { return cards.filter(function (c) { return c.getAttribute('data-cat') === cat; }).map(idOf); }
  function cardFor(id) { return cards[allIds.indexOf(id)]; }
  function titleOf(id) { var t = cardFor(id).querySelector('.card__title'); return t ? t.textContent : ''; }

  function render() {
    var id = list[index];
    var card = cardFor(id);
    var detail = card.querySelector('.card__detail');
    panelBody.innerHTML = '';
    var copy = detail.cloneNode(true);
    while (copy.firstChild) panelBody.appendChild(copy.firstChild);
    /* the panel takes the project's own mat colour */
    panelBody.style.setProperty('--mat', card.style.getPropertyValue('--mat') || '');
    var dark = !!card.querySelector('.mat[data-ground="dark"]');
    all('.plate__mat', panelBody).forEach(function (m) {
      var plate = m.parentNode;
      if (dark && !plate.style.getPropertyValue('--mat')) m.setAttribute('data-ground', 'dark');
      /* each flat piece is laid out as a proof: at its real size, inside crop marks */
      var img = m.firstElementChild;
      if (!img || img.tagName !== 'IMG' || plate.classList.contains('plate--mark') || plate.classList.contains('plate--bare')) return;
      var proof = document.createElement('span');
      proof.className = 'proof';
      proof.style.setProperty('--nw', img.getAttribute('width'));
      m.insertBefore(proof, img);
      proof.appendChild(img);
    });
    var title = panelBody.querySelector('.project__title');
    if (title) { title.id = 'project-title'; title.setAttribute('tabindex', '-1'); }

    /* every project ends with a way to ask for something like it */
    var name = titleOf(id);
    var msg = 'Hi Sumera, I saw "' + name + '" in your portfolio and would like something similar.';
    var ask = document.createElement('div');
    ask.className = 'project__ask';
    ask.innerHTML = '<p class="project__ask-q">Need something like this?</p>' +
      '<p class="project__ask-a"><a class="btn btn--ink" target="_blank" rel="noopener">Ask on WhatsApp' +
      '<span class="visually-hidden"> (opens in a new tab)</span></a><a class="text-link">Send an email instead</a></p>';
    var askLinks = ask.querySelectorAll('a');
    askLinks[0].href = WA + encodeURIComponent(msg);
    askLinks[1].href = MAILTO + '?subject=' + encodeURIComponent('Enquiry: ' + name) + '&body=' + encodeURIComponent(msg + '\n\n');
    panelBody.appendChild(ask);

    var n = list.length;
    /* stepping through one kind of work says so, which also explains the shorter count */
    count.textContent = (kindName ? kindName + ', ' : '') + (index + 1) + ' of ' + n;
    prevName.textContent = titleOf(list[(index - 1 + n) % n]);
    nextName.textContent = titleOf(list[(index + 1) % n]);
    panelBody.scrollTop = 0;
    /* stepping with Previous or Next keeps focus on that button; the count announces the new project */
    var ae = document.activeElement;
    var onStep = ae && ae.closest && ae.closest('.project__step');
    if (title && dialog.open && !onStep) title.focus({ preventScroll: true });
    warm(list[(index + 1) % n]);
    warm(list[(index - 1 + n) % n]);
  }

  /* the pictures of the projects either side are fetched ahead, so stepping does not wait for them */
  var warmed = {};
  function warm(id) {
    if (warmed[id]) return;
    warmed[id] = true;
    var go = function () {
      all('.card__detail img', cardFor(id)).forEach(function (im) { var pre = new Image(); pre.src = im.currentSrc || im.src; });
    };
    if (window.requestIdleCallback) window.requestIdleCallback(go, { timeout: 1500 }); else setTimeout(go, 300);
  }

  /* scope: true = the cards the grid is showing now; a category = that kind of
     work only; nothing = every project */
  function openProject(id, source, scope, fromHistory) {
    if (allIds.indexOf(id) < 0 || typeof dialog.showModal !== 'function') return;
    var cat = scope === true ? currentCat : scope || 'all';
    var set = cat === 'all' ? allIds : idsIn(cat);
    list = set.indexOf(id) >= 0 ? set : allIds;
    kindName = list === allIds ? '' : catName[cat] || '';
    index = list.indexOf(id);
    if (!dialog.open) {
      opener = source || null;
      dialog.classList.remove('is-closing');
      panelBody.classList.remove('is-step');
      render();
      dialog.showModal();
      syncLock();
      call('pause');
      var title = panelBody.querySelector('.project__title');
      if (title) title.focus({ preventScroll: true });
      if (!fromHistory) { try { history.pushState({ project: id }, '', '#p-' + id); } catch (err) { /* ignore */ } }
    } else {
      render();
    }
  }

  function finishClose() {
    if (!dialog.open || closing) return;
    closing = true;
    dialog.classList.add('is-closing');
    setTimeout(function () { if (dialog.open) dialog.close(); else afterClose(); }, motionOn() ? 250 : 0);
  }
  /* Runs on the dialog's own close event, so the page is put back however the
     panel came to be closed. */
  function afterClose() {
    dialog.classList.remove('is-closing');
    closing = false;
    syncLock();
    call('resume');
    if (opener && document.contains(opener) && typeof opener.focus === 'function') opener.focus({ preventScroll: true });
    opener = null;
    /* closed while its address was still in the bar: step back to the page's own */
    try { if (history.state && history.state.project) history.back(); } catch (err) { /* ignore */ }
  }
  dialog.addEventListener('close', afterClose);

  function requestClose() {
    if (history.state && history.state.project) { history.back(); return; }
    finishClose();
  }

  function step(d) {
    index = (index + d + list.length) % list.length;
    /* the new project comes in from the side it was asked for */
    panelBody.style.setProperty('--dir', d);
    panelBody.classList.add('is-step');
    render();
    try { if (history.state && history.state.project) history.replaceState({ project: list[index] }, '', '#p-' + list[index]); } catch (err) { /* ignore */ }
  }

  window.addEventListener('popstate', function () {
    var want = history.state && history.state.project;
    if (want && allIds.indexOf(want) >= 0) { if (!closing) openProject(want, null, false, true); }   /* Forward re-opens it */
    else if (dialog.open) finishClose();
    if (menuOpen) setMenu(false);
    call('snap');
  });

  grid.addEventListener('click', function (e) {
    var btn = e.target.closest('.card__btn');
    if (!btn) return;
    openProject(btn.closest('.card').getAttribute('data-id'), btn, true);
  });
  document.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[data-open]') : null;
    if (btn) openProject(btn.getAttribute('data-open'), btn, false);
  });

  dialog.addEventListener('cancel', function (e) { e.preventDefault(); requestClose(); });
  /* only a press that starts on the backdrop closes: a text selection may end there */
  var downOnBackdrop = false;
  dialog.addEventListener('pointerdown', function (e) { downOnBackdrop = e.target === dialog; });
  dialog.addEventListener('click', function (e) {
    if (e.target === dialog) { if (downOnBackdrop) requestClose(); return; }
    if (e.target.closest('.project__close')) { requestClose(); return; }
    var s = e.target.closest('.project__step');
    if (s) { step(Number(s.getAttribute('data-step'))); return; }
    var flip = e.target.closest('.flip__btn');
    if (flip) {
      var on = flip.classList.toggle('is-flipped');
      flip.setAttribute('aria-pressed', String(on));
    }
  });
  dialog.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
  });
  /* touch: a quick sideways swipe across the panel steps to the next or previous project */
  var swipe = null;
  dialog.addEventListener('touchstart', function (e) {
    var t = e.touches[0];
    /* a drag that starts at the very edge of the screen belongs to the system's own back gesture */
    swipe = e.touches.length === 1 && t.clientX > 24 && t.clientX < window.innerWidth - 24 ? { x: t.clientX, y: t.clientY, t: e.timeStamp } : null;
  }, { passive: true });
  dialog.addEventListener('touchend', function (e) {
    if (!swipe || !e.changedTouches.length) return;
    var dx = e.changedTouches[0].clientX - swipe.x, dy = e.changedTouches[0].clientY - swipe.y, dt = e.timeStamp - swipe.t;
    swipe = null;
    if (dt < 600 && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2) step(dx < 0 ? 1 : -1);
  }, { passive: true });
  dialog.addEventListener('touchcancel', function () { swipe = null; }, { passive: true });

  /* ---------------- The card: a message set in type, and Sumera's details on the back ---------------- */
  var kcard = $('kcard'), turnBtn = $('kcard-turn');
  var front = $('kcard-front'), back = $('kcard-back');
  function setTurned(on) {
    kcard.classList.toggle('is-turned', on);
    /* only the side that faces the reader is read out */
    front.setAttribute('aria-hidden', String(on));
    back.setAttribute('aria-hidden', String(!on));
    if (turnBtn) turnBtn.textContent = on ? 'Turn the card back' : 'Turn the card over';
  }
  if (kcard && front && back) {
    setTurned(false);
    var turn = function () { setTurned(!kcard.classList.contains('is-turned')); };
    kcard.addEventListener('click', turn);
    if (turnBtn) turnBtn.addEventListener('click', turn);
  }

  var brief = $('brief');
  if (brief) {
    var boxes = all('input[type="checkbox"]', brief);
    var out = $('brief-out'), wa = $('wa-link'), mail = $('mail-link');
    var MAIL = MAILTO + '?subject=' + encodeURIComponent('An idea for a design') + '&body=';
    var write = function () {
      var picked = boxes.filter(function (c) { return c.checked; }).map(function (c) { return c.value; });
      var text = HELLO;
      if (picked.length === 1 && picked[0] === 'something else') text = 'Hi Sumera, I have an idea that is not on your list.';
      else if (picked.length) {
        var last = picked.pop();
        text = 'Hi Sumera, I\u2019d like help with ' + (picked.length ? picked.join(', ') + ' and ' : '') + last + '.';
      }
      out.textContent = text;
      /* a longer message is set a size smaller, so it always fits the card */
      if (kcard) kcard.setAttribute('data-len', text.length > 112 ? 'l' : text.length > 64 ? 'm' : 's');
      wa.href = WA + encodeURIComponent(text);
      mail.href = MAIL + encodeURIComponent(text + '\n\n');
    };
    brief.addEventListener('change', function () {
      write();
      /* the message is on the front: bring it back into view */
      if (kcard && kcard.classList.contains('is-turned')) setTurned(false);
    });
    write();
  }

  /* "Save to contacts": the card as a file. Some phones only accept it as a blob. */
  var vcf = $('vcf');
  if (vcf && window.Blob && window.URL && URL.createObjectURL) {
    var vcfDone = false;
    vcf.addEventListener('click', function () {
      if (vcfDone) return;
      vcfDone = true;
      try {
        var data = decodeURIComponent(vcf.getAttribute('href').split(',')[1]);
        vcf.href = URL.createObjectURL(new Blob([data], { type: 'text/vcard' }));
      } catch (err) { /* the plain link still works */ }
    });
  }

  /* copy the email address */
  var copyBtn = $('copy-email'), copyStatus = $('copy-status');
  if (copyBtn) {
    var copyT;
    var legacyCopy = function (text) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0';
      body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      body.removeChild(ta);
      copyBtn.focus({ preventScroll: true });
      return ok;
    };
    var copied = function (ok, text) {
      copyBtn.textContent = ok ? 'Copied' : 'Not copied';
      copyBtn.classList.toggle('is-done', ok);
      copyStatus.textContent = ok ? 'Email address copied.' : 'Could not copy. The address is ' + text;
      clearTimeout(copyT);
      copyT = setTimeout(function () { copyBtn.textContent = 'Copy'; copyBtn.classList.remove('is-done'); copyStatus.textContent = ''; }, 2400);
    };
    copyBtn.addEventListener('click', function () {
      var text = copyBtn.getAttribute('data-copy');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { copied(true, text); }, function () { copied(legacyCopy(text), text); });
      } else {
        copied(legacyCopy(text), text);
      }
    });
  }

  /* a shared link such as index.html#p-velora opens that project */
  var m = /^#p-(.+)$/.exec(location.hash);
  if (m && allIds.indexOf(m[1]) >= 0) {
    try { history.replaceState(null, '', location.pathname + location.search + '#work'); } catch (err) { /* ignore */ }
    window.addEventListener('load', function () { openProject(m[1], null, false); });
  }
})();
