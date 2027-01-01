(function () {
  'use strict';

  /* ------------------------------------------------------------------
     Layout: a grid of cells (9 x 6 unless changed in Setup), numbered left-to-right,
     top-to-bottom. Each grid is stored as one list in that order, so changing the
     number of columns re-flows the icons. The Setup button lives in the top bar.
     Cell 0 (top left) is the Back icon inside a sub-grid.
     Cell 1 inside a sub-grid repeats the icon that opened it ("Drink" then "Water").
     ------------------------------------------------------------------ */
  var BACK = 0, PARENT = 1;
  var CFG_HOLD_MS = 5000;
  // Version of this copy of the app. ALWAYS change this together with version.txt:
  // devices compare the two and reload themselves when they differ.
  var BUILD = '16';

  var K_BOARD = 'aac.board.v1', K_SET = 'aac.settings.v1';
  var COLORS = window.AAC_COLORS;
  var PALETTE = '😀 😢 😡 😨 😴 🤒 🤕 🥰 😋 🤗 👍 👎 👋 🙏 ✋ 👉 👀 👂 🙋 🙅 🤷 👩 👨 👧 👦 👶 👵 👴 👪 🧑‍🏫 🧑‍⚕️ 🐶 🐱 🍎 🍌 🍞 🧀 🍕 🍔 🍟 🍪 🍦 💧 🥛 🧃 🥤 🍽️ 🚽 🛁 🧼 🛏️ 🧸 ⚽ 🎮 📱 📺 📖 🎵 🎨 🧩 🚗 🚌 🏠 🏫 🏞️ 🛒 🏥 🌳 ☀️ 🌧️ ❄️ 👕 👖 🧦 👟 🧥 💊 🩹 ⏰ ❓ ✅ ❌ 🛑 🆘 ➕ ➖ 🔁 🔀 🏁 ❤️ ⭐ 🎉 💬'.split(' ');

  function $(s) { return document.querySelector(s); }
  var grid = $('#grid'), overlay = $('#overlay'), panel = $('#panel'), banner = $('#banner');
  var msgEl = $('#msg'), setupBtn = $('#setupBtn');
  var editbar = $('#editbar'), holdmsg = $('#holdmsg'), holdtext = $('#holdtext'), holdfill = $('#holdfill');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function load(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function save(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); return true; }
    catch (e) { alert('Could not save — storage is full. Try removing some photos.'); return false; }
  }
  function validBoard(b) { return !!b && Array.isArray(b.root); }

  var settings = Object.assign(
    { locked: false, voice: '', rate: 0.9, pitch: 1, holdMs: 600, homeAfter: false, landscape: true,
      cols: 9, rows: 6, topOffset: 0, fit: {}, fullscreen: false },
    load(K_SET) || {});
  var board = load(K_BOARD);
  if (!validBoard(board)) board = window.AAC_buildDefault();
  // Brings a board saved by an older version of the app up to date.
  function migrate(b) {
    var changed = false, N = 54, CFG = 8; // the layout those older versions used
    function walk(arr, fn) { arr.forEach(function (it) { if (it) { fn(it); if (it.children) walk(it.children, fn); } }); }
    if (!(b.version >= 2)) { // icons used to carry whole phrases; now they say just their word
      walk(b.root, function (it) { it.speak = ''; });
      b.version = 2; changed = true;
    }
    if (!(b.version >= 3)) { // cell 1 of every sub-grid now repeats its parent: slide icons along to free it
      walk(b.root, function (it) {
        var c = it.children, j, gap = -1;
        if (!c || !c[PARENT]) return;
        for (j = PARENT + 1; j < N; j++) { if (j !== CFG && !c[j]) { gap = j; break; } }
        if (gap < 0) return; // completely full: leave it as it is
        for (j = gap; j > PARENT; j--) {
          if (j === CFG) continue;
          c[j] = c[j - 1 === CFG ? j - 2 : j - 1];
        }
        c[PARENT] = null;
      });
      b.version = 3; changed = true;
    }
    return changed;
  }
  if (migrate(board)) save(K_BOARD, board);

  // Keep landscape: CSS turns the board sideways when the device is upright (works everywhere,
  // including iPad); where the browser allows a real orientation lock (Android), ask for that too.
  function applyLandscape() {
    document.documentElement.classList.toggle('keep-landscape', !!settings.landscape);
    try {
      var o = screen.orientation;
      if (o && o.lock && settings.landscape) { var r = o.lock('landscape'); if (r && r.catch) r.catch(function () {}); }
      else if (o && o.unlock && !settings.landscape) o.unlock();
    } catch (e) { /* not supported */ }
  }
  applyLandscape();

  var path = [];          // stack of opened items (sub-grids)
  var swapFrom = null;    // { cells, i } while moving an icon
  var modal = false;
  var ptrs = new Map();   // active pointers on the grid
  var cfg = { held: false, timer: null, tick: null, start: 0 };
  var editMode = false;   // drag to move, hold to edit
  var drag = null;        // the pointer currently dragging an icon

  // True when the board is drawn turned a quarter turn (keep-landscape on an upright device).
  function turned() {
    return document.documentElement.classList.contains('keep-landscape') &&
      !!window.matchMedia && window.matchMedia('(orientation: portrait)').matches;
  }
  function setEdit(on) {
    editMode = !!on;
    document.documentElement.classList.toggle('editing', editMode);
    editbar.hidden = !editMode;
    if (swapFrom) { swapFrom = null; banner.hidden = true; }
    render();
  }

  function cells() { return path.length ? path[path.length - 1].children : board.root; }
  function isReserved(i) { return path.length > 0 && (i === BACK || i === PARENT); }
  function count() { return settings.cols * settings.rows; }
  var FIT_KEYS = ['bar', 'left', 'top', 'width', 'height', 'gapX', 'gapY', 'right', 'bottom'];
  function applyGrid() {
    settings.cols = Math.max(3, Math.min(12, Math.round(+settings.cols) || 9));
    settings.rows = Math.max(2, Math.min(8, Math.round(+settings.rows) || 6));
    settings.topOffset = Math.max(0, Math.min(200, Math.round(+settings.topOffset) || 0));
    var st = document.documentElement.style;
    st.setProperty('--cols', settings.cols);
    st.setProperty('--rows', settings.rows);
    st.setProperty('--topoff', settings.topOffset + 'px');
    // Custom margins and gaps, in px. A missing value means "use the normal spacing".
    var f = settings.fit = settings.fit || {};
    FIT_KEYS.forEach(function (k) {
      if (typeof f[k] === 'number') st.setProperty('--fit-' + k, f[k] + 'px');
      else st.removeProperty('--fit-' + k);
    });
    function extra(k) { return typeof f[k] === 'number' ? f[k] - 5 : 0; } // 5 = --gap
    st.setProperty('--capw', typeof f.width === 'number' ? f.width + 5 + 'px' : '9999px');
    st.setProperty('--caph', typeof f.height === 'number' ? f.height + 5 + 'px' : '9999px');
    st.setProperty('--exw', extra('left') + extra('right') + extra('gapX') * (settings.cols - 1) + 'px');
    st.setProperty('--exh', extra('top') + extra('bottom') + extra('gapY') * (settings.rows - 1) + 'px');
  }
  applyGrid();
  function saveBoard() { return save(K_BOARD, board); }
  function saveSettings() { return save(K_SET, settings); }

  /* ---------------- speech ---------------- */
  var voices = [], lastUtterance = null;
  function loadVoices() { voices = window.speechSynthesis ? speechSynthesis.getVoices() : []; }
  if (window.speechSynthesis) {
    loadVoices();
    if (speechSynthesis.addEventListener) speechSynthesis.addEventListener('voiceschanged', loadVoices);
  }
  function speak(text) {
    if (!text || !window.speechSynthesis) return;
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      var v = voices.find(function (x) { return x.voiceURI === settings.voice; });
      if (v) { u.voice = v; u.lang = v.lang; }
      u.rate = settings.rate; u.pitch = settings.pitch;
      lastUtterance = u; // keep a reference so it isn't garbage-collected mid-sentence
      speechSynthesis.speak(u);
    } catch (e) { /* ignore */ }
  }

  function stopSpeaking() {
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { /* ignore */ }
  }

  /* ---------------- rendering ---------------- */
  function picHtml(it) {
    return it.image
      ? '<img class="pic" src="' + esc(it.image) + '" alt="" draggable="false">'
      : '<span class="pic">' + esc(it.emoji || '') + '</span>';
  }
  function render() {
    ptrs.forEach(function (p) { clearTimeout(p.timer); });
    ptrs.clear();
    if (drag) { if (drag.ghost) drag.ghost.remove(); drag = null; }
    cfgUp();
    setupBtn.innerHTML = editMode
      ? '<span class="pic">✅</span><span class="lbl">Done</span>'
      : '<span class="pic">' + (settings.locked ? '🔒' : '⚙️') + '</span><span class="lbl">Setup</span><span class="bar"></span>';
    var cs = cells(), frag = document.createDocumentFragment();
    for (var i = 0, n = count(); i < n; i++) {
      var d = document.createElement('div');
      d.className = 'cell';
      d.dataset.i = i;
      if (path.length && i === BACK) {
        d.classList.add('back');
        d.innerHTML = '<span class="pic">⬅️</span><span class="lbl">Back</span>';
      } else if (path.length && i === PARENT) {
        var par = path[path.length - 1];
        d.style.setProperty('--c', par.color || '#fff');
        d.innerHTML = picHtml(par) + '<span class="lbl">' + esc(par.label || '') + '</span>';
      } else if (cs[i]) {
        var it = cs[i];
        d.style.setProperty('--c', it.color || '#fff');
        d.innerHTML = picHtml(it) + '<span class="lbl">' + esc(it.label || '') + '</span>';
        if (it.children) d.classList.add('sub');
        if (it.disabled) d.classList.add('off');
      } else {
        d.classList.add('empty');
      }
      if (swapFrom && swapFrom.cells === cs && swapFrom.i === i) d.classList.add('swapsrc');
      frag.appendChild(d);
    }
    grid.textContent = '';
    grid.appendChild(frag);
  }
  function cellEl(i) { return grid.children[i]; }

  /* ---------------- Setup icon: hold 5 s (edit mode, or unlock when locked) / chord to edit ---------------- */
  function holdTick() {
    var t = Date.now() - cfg.start, left = Math.max(1, Math.ceil((CFG_HOLD_MS - t) / 1000));
    holdtext.textContent = 'Hold for ' + left + ' second' + (left === 1 ? '' : 's') + ' to ' + (settings.locked ? 'unlock' : 'edit');
    holdfill.style.width = Math.min(100, t / CFG_HOLD_MS * 100) + '%';
    if (t >= 250) holdmsg.hidden = false; // a quick tap shouldn't flash the countdown
  }
  function cfgDown() {
    if (modal || cfg.held || editMode) return;
    cfg.held = true;
    cfg.start = Date.now();
    void setupBtn.offsetWidth;
    setupBtn.classList.add('holding');
    holdTick();
    cfg.tick = setInterval(holdTick, 50);
    cfg.timer = setTimeout(function () {
      cfgUp();
      if (settings.locked) { settings.locked = false; saveSettings(); render(); } // 5 s hold unlocks
      else setEdit(true);
    }, CFG_HOLD_MS);
  }
  function cfgUp() {
    cfg.held = false;
    clearTimeout(cfg.timer);
    clearInterval(cfg.tick);
    holdmsg.hidden = true;
    setupBtn.classList.remove('holding');
  }
  // Another cell was pressed while Setup is held down.
  function chord(i) {
    if (settings.locked || isReserved(i)) return; // no editing while locked
    cfgUp();
    openEditor(i);
  }

  /* ---------------- pointer handling (multi-touch) ---------------- */
  grid.addEventListener('pointerdown', function (e) {
    var el = e.target.closest ? e.target.closest('.cell') : null;
    if (!el || modal) return;
    e.preventDefault();
    var i = +el.dataset.i;
    var p = { i: i, el: el, consumed: false, timer: null };
    ptrs.set(e.pointerId, p);
    if (cfg.held) { p.consumed = true; chord(i); return; }

    var reserved = isReserved(i), it = reserved ? null : cells()[i];

    if (editMode && !swapFrom) { // tap = open / add, hold = edit, drag = move
      if (drag) { p.consumed = true; return; }
      p.edit = true; p.x0 = e.clientX; p.y0 = e.clientY;
      el.classList.add('pressed');
      if (!reserved) {
        p.timer = setTimeout(function () {
          if (p.dragging) return;
          p.consumed = true;
          openEditor(i);
        }, Math.max(500, settings.holdMs));
      }
      return;
    }

    if (it && it.disabled && !swapFrom) { p.consumed = true; return; } // switched-off icons do nothing
    if (!it && !reserved && !swapFrom) return;
    el.classList.add('pressed');
    if (it && it.children) {
      p.timer = setTimeout(function () {
        p.consumed = true;
        openSub(it);
      }, settings.holdMs);
    }
  });

  function pointerEnd(e, cancelled) {
    var p = ptrs.get(e.pointerId);
    if (!p) return;
    ptrs.delete(e.pointerId);
    clearTimeout(p.timer);
    p.el.classList.remove('pressed');
    if (p.dragging) { endDrag(p, cancelled); return; }
    if (cancelled || p.consumed || modal) return;
    var at = document.elementFromPoint(e.clientX, e.clientY);
    if (!at || !at.closest || at.closest('.cell') !== p.el) return; // slid off the icon
    if (p.edit) { editTap(p.i); return; }
    activate(p.i);
  }
  window.addEventListener('pointerup', function (e) { pointerEnd(e, false); });
  window.addEventListener('pointercancel', function (e) { pointerEnd(e, true); });

  /* ---------------- Setup button (top bar) ---------------- */
  var cfgPtr = null, exitArmed = false;
  setupBtn.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    if (modal) return;
    if (editMode) { exitArmed = true; setupBtn.classList.add('pressed'); return; } // tap = Done
    cfgPtr = e.pointerId;
    cfgDown();
  });
  setupBtn.addEventListener('pointerup', function () {
    setupBtn.classList.remove('pressed');
    if (exitArmed) { exitArmed = false; setEdit(false); }
  });
  function cfgRelease(e) {
    if (e.pointerId === cfgPtr) { cfgPtr = null; cfgUp(); }
    if (e.type === 'pointercancel') { exitArmed = false; setupBtn.classList.remove('pressed'); }
  }
  window.addEventListener('pointerup', cfgRelease);
  window.addEventListener('pointercancel', cfgRelease);

  /* ---------------- message bar: the words pressed so far ---------------- */
  var msg = [];
  function renderMsg() {
    msgEl.innerHTML = msg.map(function (m) {
      return '<span class="w">' + esc(m.label || m.say) + '</span>';
    }).join('');
    msgEl.scrollLeft = msgEl.scrollWidth; // keep the newest word in view
  }
  function addWord(it) {
    msg.push({ label: it.label || '', say: it.speak || it.label || '' });
    if (msg.length > 200) msg.shift();
    renderMsg();
  }
  $('#msgPlay').addEventListener('click', function () {
    speak(msg.map(function (m) { return m.say; }).join(' '));
  });
  $('#msgBack').addEventListener('click', function () { msg.pop(); renderMsg(); });
  // Clear also silences the board: speech stops the moment the button is touched.
  $('#msgClear').addEventListener('pointerdown', stopSpeaking);
  $('#msgClear').addEventListener('click', function () { stopSpeaking(); msg = []; renderMsg(); });

  /* ---------------- edit mode: tap, and drag to move ---------------- */
  function editTap(i) {
    if (path.length && i === BACK) { goBack(); return; }
    if (isReserved(i)) return;
    var it = cells()[i];
    if (!it) { openEditor(i); return; }
    if (it.children) { openSub(it); return; }
    speak(it.speak || it.label);
  }
  window.addEventListener('pointermove', function (e) {
    var p = ptrs.get(e.pointerId);
    if (!p || !p.edit || p.consumed) return;
    if (!p.dragging) {
      if (isReserved(p.i) || !cells()[p.i]) return;
      if (Math.abs(e.clientX - p.x0) + Math.abs(e.clientY - p.y0) < 16) return;
      startDrag(p);
    }
    moveDrag(p, e);
  });
  function startDrag(p) {
    clearTimeout(p.timer);
    p.dragging = true; p.target = -1; drag = p;
    p.el.classList.remove('pressed');
    var r = p.el.getBoundingClientRect();
    var g = document.createElement('div'), c = p.el.cloneNode(true);
    g.id = 'ghost';
    g.style.width = r.width + 'px'; g.style.height = r.height + 'px';
    c.style.width = p.el.offsetWidth + 'px'; c.style.height = p.el.offsetHeight + 'px';
    if (turned()) c.classList.add('turned');
    g.appendChild(c);
    document.body.appendChild(g);
    p.ghost = g; p.gw = r.width; p.gh = r.height;
    p.el.classList.add('dragsrc');
  }
  function moveDrag(p, e) {
    p.ghost.style.left = (e.clientX - p.gw / 2) + 'px';
    p.ghost.style.top = (e.clientY - p.gh / 2) + 'px';
    var at = document.elementFromPoint(e.clientX, e.clientY);
    var c = at && at.closest ? at.closest('#grid .cell') : null, j = c ? +c.dataset.i : -1;
    if (j === p.i || (path.length && j === PARENT)) j = -1;
    if (j === p.target) return;
    if (p.target >= 0) cellEl(p.target).classList.remove('droptarget');
    if (j >= 0) cellEl(j).classList.add('droptarget');
    p.target = j;
  }
  function endDrag(p, cancelled) {
    var from = p.i, to = p.target;
    if (!cancelled && to >= 0) dropIcon(from, to);
    render(); // also removes the ghost
  }
  // Dropping on another cell swaps the two; dropping on Back moves the icon up to the grid above.
  function dropIcon(from, to) {
    var cs = cells(), moving = cs[from];
    if (!moving) return;
    if (path.length && to === BACK) {
      var deep = path.length > 1, up = deep ? path[path.length - 2].children : board.root, slot = -1;
      for (var j = 0, n = count(); j < n; j++) {
        if (deep && (j === BACK || j === PARENT)) continue;
        if (!up[j]) { slot = j; break; }
      }
      if (slot < 0) { alert('There is no empty space in the grid above.'); return; }
      up[slot] = moving; cs[from] = null;
    } else {
      cs[from] = cs[to] || null; cs[to] = moving;
    }
    saveBoard();
  }
  $('#ebDone').addEventListener('click', function () { setEdit(false); });
  $('#ebSettings').addEventListener('click', function () { if (!modal) openMenu(); });

  function openSub(it) { path.push(it); render(); }
  function goBack() { if (path.length) { path.pop(); render(); } }

  function activate(i) {
    if (path.length && i === BACK) { goBack(); return; }
    var isParent = path.length > 0 && i === PARENT;
    if (swapFrom) { if (!isParent) finishSwap(i); return; }
    var it = isParent ? path[path.length - 1] : cells()[i];
    if (!it || it.disabled) return;
    speak(it.speak || it.label);
    addWord(it);
    if (settings.homeAfter && path.length && !isParent) {
      path = [];
      render();
      return;
    }
    var el = cellEl(i);
    el.classList.add('spoke');
    setTimeout(function () { el.classList.remove('spoke'); }, 450);
  }

  /* ---------------- moving icons ---------------- */
  function contains(item, arr) { // is `arr` the sub-grid of item or of anything inside it?
    if (!item || !item.children) return false;
    if (item.children === arr) return true;
    return item.children.some(function (c) { return contains(c, arr); });
  }
  function startSwap(cs, i) {
    swapFrom = { cells: cs, i: i };
    banner.textContent = 'Tap where this icon should go · hold an icon to open its sub-grid  ✕ cancel';
    banner.hidden = false;
    render();
  }
  function endSwap() { swapFrom = null; banner.hidden = true; render(); }
  function finishSwap(i) {
    var cs = cells(), moving = swapFrom.cells[swapFrom.i], other = cs[i];
    if (contains(moving, cs) || contains(other, swapFrom.cells)) {
      alert('An icon cannot be moved inside its own sub-grid.');
    } else {
      swapFrom.cells[swapFrom.i] = other || null;
      cs[i] = moving;
      saveBoard();
    }
    endSwap();
  }
  banner.addEventListener('click', endSwap);

  /* ---------------- modal plumbing ---------------- */
  function showModal(html) {
    ptrs.forEach(function (p) { clearTimeout(p.timer); if (p.el) p.el.classList.remove('pressed'); });
    ptrs.clear();
    cfgUp();
    modal = true;
    panel.innerHTML = html;
    panel.scrollTop = 0;
    overlay.hidden = false;
  }
  function closeModal() { modal = false; overlay.hidden = true; panel.innerHTML = ''; }
  function on(id, ev, fn) { var el = panel.querySelector('#' + id); if (el) el.addEventListener(ev, fn); return el; }

  /* ---------------- fit to a screen overlay (keyguard) ---------------- */
  var fitEl = $('#fit'), fitTimer = null;
  var FIT_CSS = { left: 'paddingLeft', top: 'paddingTop', gapX: 'columnGap', gapY: 'rowGap' };
  function fitNow(k) {
    if (k === 'width') return cellEl(0).offsetWidth;
    if (k === 'height') return cellEl(0).offsetHeight;
    return k === 'bar' ? $('#topbar').offsetHeight : parseFloat(getComputedStyle(grid)[FIT_CSS[k]]) || 0;
  }
  function openFit() {
    closeModal();
    setEdit(false);  // the edit bar would push the grid down and spoil the alignment
    modal = true;    // the board is only a preview while this is open
    var before = JSON.stringify(settings.fit);
    var names = { bar: 'Top bar height', left: 'Start X (left edge)', top: 'Start Y (top edge)', width: 'Button width', height: 'Button height',
      gapX: 'Space between columns', gapY: 'Space between rows' };
    var shown = Object.keys(names);
    fitEl.innerHTML = '<h2>Fit to a screen overlay</h2>' +
      '<p>Tap − or + to move by 1 pixel, or hold to move faster.</p>' +
      shown.map(function (k) {
        return '<div class="row"><span>' + names[k] + '</span><button data-k="' + k + '" data-d="-1" aria-label="Less">−</button>' +
          '<b id="fit-' + k + '"></b><button data-k="' + k + '" data-d="1" aria-label="More">+</button></div>';
      }).join('') +
      '<p id="fitNote"></p>' +
      '<div class="btns"><button id="fitReset">Reset</button><button id="fitCancel">Cancel</button><button id="fitDone" class="primary">Save</button></div>';
    fitEl.hidden = false;
    function show() {
      shown.forEach(function (k) {
        // X and Y are shown as measured from the corner of the screen
        var v = fitNow(k) + (k === 'top' ? grid.offsetTop : 0);
        $('#fit-' + k).textContent = Math.round(v) + ' px';
      });
      var f = settings.fit;
      $('#fitNote').textContent = typeof f.width === 'number' && fitNow('width') < f.width || typeof f.height === 'number' && fitNow('height') < f.height
        ? 'The buttons have filled the screen, so they cannot be any bigger.' : '';
    }
    function step(k, d) {
      var old = JSON.stringify(settings.fit), low = { bar: 40, width: 30, height: 30 }[k] || 0;
      settings.fit[k] = Math.max(low, Math.round(fitNow(k)) + d);
      // A fixed size replaces the margin on the far side.
      if (k === 'width') settings.fit.right = 0;
      if (k === 'height') settings.fit.bottom = 0;
      applyGrid();
      var c = cellEl(0);
      if (d > 0 && (c.offsetWidth < 30 || c.offsetHeight < 30)) { // never squeeze the buttons away
        settings.fit = JSON.parse(old);
        applyGrid();
      }
      show();
    }
    function close() {
      clearTimeout(fitTimer);
      fitEl.hidden = true; fitEl.innerHTML = '';
      modal = false;
      render();
    }
    fitEl.onpointerdown = function (e) {
      var b = e.target.closest && e.target.closest('button[data-k]');
      if (!b) return;
      e.preventDefault();
      clearTimeout(fitTimer);
      var k = b.dataset.k, d = +b.dataset.d;
      step(k, d);
      (function again(ms) { fitTimer = setTimeout(function () { step(k, d); again(40); }, ms); })(450);
    };
    $('#fitReset').onclick = function () { settings.fit = {}; applyGrid(); show(); };
    $('#fitCancel').onclick = function () { settings.fit = JSON.parse(before); applyGrid(); close(); };
    $('#fitDone').onclick = function () { saveSettings(); close(); };
    show();
  }
  ['pointerup', 'pointercancel', 'blur'].forEach(function (t) {
    window.addEventListener(t, function () { clearTimeout(fitTimer); });
  });

  /* ---------------- Setup menu ---------------- */
  var fsEl = document.documentElement;
  var reqFs = fsEl.requestFullscreen || fsEl.webkitRequestFullscreen;
  function goFullscreen() {
    try {
      var r = reqFs && reqFs.call(fsEl);
      if (r && r.then) r.then(applyLandscape, function () {}); // a real orientation lock needs full screen
    } catch (e) { /* not supported */ }
  }
  function isFullscreen() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function leaveFullscreen() {
    var x = document.exitFullscreen || document.webkitExitFullscreen;
    try { var r = x && isFullscreen() && x.call(document); if (r && r.catch) r.catch(function () {}); } catch (e) { /* ignore */ }
  }
  // Opened from a Home Screen icon: there are no browser bars to hide.
  function isInstalled() {
    return navigator.standalone === true ||
      (!isFullscreen() && !!window.matchMedia && window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches);
  }
  var installed = isInstalled();
  // A reload (or a swipe) drops full screen, and browsers only allow going back in on a tap:
  // so the next tap on the board restores it. Not while typing, which browsers dislike in full screen.
  function restoreFullscreen(e) {
    if (!reqFs || installed || modal || isFullscreen() || !(settings.fullscreen || settings.locked)) return;
    if (!e.target.closest || !e.target.closest('#grid, #topbar')) return;
    goFullscreen();
  }
  window.addEventListener('pointerup', restoreFullscreen, true);
  window.addEventListener('click', restoreFullscreen, true);

  function openMenu() {
    loadVoices();
    var lang = (navigator.language || 'en').slice(0, 2);
    var vs = voices.slice().sort(function (a, b) {
      var d = (b.lang.indexOf(lang) === 0) - (a.lang.indexOf(lang) === 0);
      return d || a.name.localeCompare(b.name);
    });
    var opts = '<option value="">Device default</option>' + vs.map(function (v) {
      return '<option value="' + esc(v.voiceURI) + '"' + (v.voiceURI === settings.voice ? ' selected' : '') + '>' +
        esc(v.name) + ' (' + esc(v.lang) + ')</option>';
    }).join('');

    showModal(
      '<h2>Setup</h2>' +
      '<p class="note"><b>Editing icons:</b> hold the Setup icon for 5 seconds to enter edit mode. There, drag an icon to move it, ' +
      'hold it to edit it, or tap an empty space to add one. Tap Done to finish.</p>' +

      '<h3>Lock</h3>' +
      '<p>Locking switches off edit mode and this menu, and goes full screen where the device allows it.</p>' +
      '<p class="note"><b>To unlock:</b> hold the lock icon (top right) for 5 seconds.</p>' +
      '<div class="btns"><button id="mLock" class="primary">' + (settings.locked ? '🔓 Unlock the board' : '🔒 Lock the board') + '</button></div>' +

      '<h3>Voice</h3>' +
      '<label>Voice<select id="mVoice">' + opts + '</select></label>' +
      '<label>Speed <small id="mRateV"></small><input id="mRate" type="range" min="0.5" max="1.5" step="0.05" value="' + settings.rate + '"></label>' +
      '<label>Pitch <small id="mPitchV"></small><input id="mPitch" type="range" min="0.5" max="1.5" step="0.05" value="' + settings.pitch + '"></label>' +
      '<div class="btns"><button id="mTest">🔊 Test voice</button></div>' +

      '<h3>Touch</h3>' +
      '<label>Hold time to open a sub-grid <small id="mHoldV"></small><input id="mHold" type="range" min="300" max="2000" step="100" value="' + settings.holdMs + '"></label>' +
      '<label class="chk"><input id="mHome" type="checkbox"' + (settings.homeAfter ? ' checked' : '') + '> Return to the main grid after speaking from a sub-grid</label>' +

      '<h3>Grid</h3>' +
      '<label>Columns <small id="mColsV"></small><input id="mCols" type="range" min="3" max="12" step="1" value="' + settings.cols + '"></label>' +
      '<label>Rows <small id="mRowsV"></small><input id="mRows" type="range" min="2" max="8" step="1" value="' + settings.rows + '"></label>' +
      '<label>Space above the top bar <small id="mTopV"></small><input id="mTop" type="range" min="0" max="200" step="2" value="' + settings.topOffset + '"></label>' +
      '<p><small>Icons keep their order, so changing the number of columns re-flows the rows. Icons that no longer fit are kept and come back when the grid is made bigger.</small></p>' +
      '<div class="btns"><button id="mFit">📐 Fit to a screen overlay…</button></div>' +
      '<p><small>Sets the top bar height, where the grid starts, and the size and spacing of the buttons, with the board visible while you adjust. Choose the columns and rows first.</small></p>' +

      '<h3>Screen</h3>' +
      (reqFs && !installed ? '<label class="chk"><input id="mFs" type="checkbox"' + (settings.fullscreen ? ' checked' : '') +
        '> Keep the board full screen. After a reload, the first tap on the board brings it back.</label>' : '') +
      '<label class="chk"><input id="mLand" type="checkbox"' + (settings.landscape ? ' checked' : '') + '> Always show the board in landscape, even when the tablet is held upright</label>' +

      '<h3>Board</h3>' +
      '<div class="btns"><button id="mExport">Save a backup file</button><button id="mImport">Load a backup file</button>' +
      '<button id="mReset" class="danger">Reset to the starter board</button></div>' +
      '<input id="mFile" type="file" accept="application/json,.json" hidden>' +
      '<p><small>The backup holds the icons, the voice, touch and screen settings, the grid size and the screen fit.</small></p>' +

      '<h3>Updates</h3>' +
      '<p>Version ' + esc(BUILD) + '. The board checks for a newer version by itself and reloads when nobody is using it. <span id="mUpdV"></span></p>' +
      '<div class="btns"><button id="mUpdate">Check for updates</button><button id="mReload">Reload the board</button></div>' +

      '<div class="btns end"><button id="mClose" class="primary">Done</button></div>');

    function labels() {
      panel.querySelector('#mRateV').textContent = '(' + (+settings.rate).toFixed(2) + '×)';
      panel.querySelector('#mPitchV').textContent = '(' + (+settings.pitch).toFixed(2) + ')';
      panel.querySelector('#mHoldV').textContent = '(' + (settings.holdMs / 1000).toFixed(1) + ' s)';
      panel.querySelector('#mColsV').textContent = '(' + settings.cols + ')';
      panel.querySelector('#mRowsV').textContent = '(' + settings.rows + ')';
      panel.querySelector('#mTopV').textContent = '(' + settings.topOffset + ' px)';
    }
    labels();

    on('mLock', 'click', function () {
      settings.locked = !settings.locked;
      saveSettings();
      closeModal();
      if (settings.locked) { goFullscreen(); path = []; setEdit(false); }
      else render();
    });
    on('mFs', 'change', function (e) {
      settings.fullscreen = e.target.checked; saveSettings();
      if (settings.fullscreen) goFullscreen(); else leaveFullscreen();
    });
    on('mVoice', 'change', function (e) { settings.voice = e.target.value; saveSettings(); speak('Hello, this is my voice.'); });
    on('mRate', 'input', function (e) { settings.rate = +e.target.value; labels(); saveSettings(); });
    on('mPitch', 'input', function (e) { settings.pitch = +e.target.value; labels(); saveSettings(); });
    on('mHold', 'input', function (e) { settings.holdMs = +e.target.value; labels(); saveSettings(); });
    function gridSet(key) {
      return function (e) { settings[key] = +e.target.value; applyGrid(); labels(); saveSettings(); render(); };
    }
    on('mCols', 'input', gridSet('cols'));
    on('mRows', 'input', gridSet('rows'));
    on('mTop', 'input', gridSet('topOffset'));
    on('mFit', 'click', openFit);
    on('mHome', 'change', function (e) { settings.homeAfter = e.target.checked; saveSettings(); });
    on('mLand', 'change', function (e) { settings.landscape = e.target.checked; saveSettings(); applyLandscape(); });
    on('mTest', 'click', function () { speak('Hello, this is my voice.'); });
    on('mClose', 'click', function () { closeModal(); render(); });
    function updMsg(t) { var el = panel.querySelector('#mUpdV'); if (el) el.innerHTML = '<b>' + esc(t) + '</b>'; }
    on('mUpdate', 'click', function () {
      updMsg('Checking…');
      checkUpdate().then(function (newer) {
        if (newer) { updMsg('Updating to version ' + remoteBuild + '…'); applyUpdate(true); }
        else updMsg('This is the latest version.');
      }, function () { updMsg('Could not check — is the internet connected?'); });
    });
    on('mReload', 'click', function () { updMsg('Reloading…'); applyUpdate(true); });

    on('mExport', 'click', function () {
      var layout = { cols: settings.cols, rows: settings.rows, topOffset: settings.topOffset, fit: settings.fit };
      var prefs = { voice: settings.voice, rate: settings.rate, pitch: settings.pitch,
        holdMs: settings.holdMs, homeAfter: settings.homeAfter, landscape: settings.landscape, fullscreen: settings.fullscreen };
      var blob = new Blob([JSON.stringify(Object.assign({}, board, { layout: layout, prefs: prefs }))], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'talk-board-backup.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    });
    var file = on('mFile', 'change', function () {
      var f = file.files[0];
      if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        var b = null;
        try { b = JSON.parse(r.result); } catch (e) { /* handled below */ }
        if (!validBoard(b)) { alert('That file is not a Talk Board backup.'); return; }
        if (!confirm(b.prefs ? 'Replace the current board, voice and touch settings with this backup?'
          : 'Replace the current board with this backup?')) return;
        var lay = b.layout, pr = b.prefs;
        delete b.layout; delete b.prefs; // these belong in the settings, not the board
        if (pr && typeof pr === 'object') {
          // A voice this device doesn't have falls back to the device default when speaking.
          if (typeof pr.voice === 'string') settings.voice = pr.voice;
          [['rate', 0.5, 1.5], ['pitch', 0.5, 1.5], ['holdMs', 300, 2000]].forEach(function (r) {
            if (typeof pr[r[0]] === 'number') settings[r[0]] = Math.max(r[1], Math.min(r[2], pr[r[0]]));
          });
          ['homeAfter', 'landscape', 'fullscreen'].forEach(function (k) { if (typeof pr[k] === 'boolean') settings[k] = pr[k]; });
          applyLandscape();
          saveSettings();
        }
        board = b; path = [];
        migrate(board);
        if (lay && typeof lay === 'object' &&
            confirm('Also use the grid size and screen fit from this backup?\n\nChoose Cancel if this tablet or its overlay is a different size.')) {
          settings.cols = lay.cols; settings.rows = lay.rows; settings.topOffset = lay.topOffset;
          settings.fit = {};
          FIT_KEYS.forEach(function (k) {
            var v = lay.fit && lay.fit[k];
            if (typeof v === 'number' && v >= 0 && v <= 2000) settings.fit[k] = v;
          });
          applyGrid();
          saveSettings();
        }
        saveBoard(); closeModal(); render();
      };
      r.readAsText(f);
    });
    on('mImport', 'click', function () { file.click(); });
    on('mReset', 'click', function () {
      if (!confirm('Replace the whole board with the starter board? All your changes will be lost.')) return;
      board = window.AAC_buildDefault(); path = [];
      saveBoard(); closeModal(); render();
    });
  }

  /* ---------------- icon editor ---------------- */
  // Shows the picture in a square frame so it can be moved and zoomed, then hands back a 256 px JPEG.
  function openCropper(file, done) {
    var url = URL.createObjectURL(file), im = new Image();
    im.onerror = function () { URL.revokeObjectURL(url); alert('That picture could not be read.'); };
    im.onload = function () {
      // Work on a reduced copy: camera photos are far bigger than an icon needs.
      var k = Math.min(1, 1280 / Math.max(im.naturalWidth, im.naturalHeight));
      var src = document.createElement('canvas');
      var w = src.width = Math.max(1, Math.round(im.naturalWidth * k));
      var h = src.height = Math.max(1, Math.round(im.naturalHeight * k));
      src.getContext('2d').drawImage(im, 0, 0, w, h);
      URL.revokeObjectURL(url);

      var box = document.createElement('div');
      box.id = 'cropper';
      box.innerHTML = '<h2>Frame the picture</h2><p>Drag the picture to move it. Pinch, or use the slider, to zoom.</p>' +
        '<div id="cropFrame"></div>' +
        '<input id="cropZoom" type="range" min="1" max="5" step="0.01" value="1" aria-label="Zoom">' +
        '<div class="btns end"><button id="cropCancel">Cancel</button><button id="cropOk" class="primary">Use this picture</button></div>';
      panel.style.display = 'none';
      overlay.appendChild(box);
      var frame = box.querySelector('#cropFrame'), slider = box.querySelector('#cropZoom');
      frame.style.height = frame.offsetWidth + 'px'; // square
      frame.appendChild(src);

      var F = frame.clientWidth, s0 = F / Math.min(w, h), z = 1, ox = 0, oy = 0; // offsets are in frame pixels
      function draw() {
        var s = s0 * z, mx = Math.max(0, (w * s - F) / 2), my = Math.max(0, (h * s - F) / 2);
        ox = Math.max(-mx, Math.min(mx, ox)); oy = Math.max(-my, Math.min(my, oy));
        src.style.transform = 'translate(-50%, -50%) translate(' + ox + 'px, ' + oy + 'px) scale(' + s + ')';
      }
      function zoomTo(nz) {
        nz = Math.max(1, Math.min(5, nz));
        ox *= nz / z; oy *= nz / z; z = nz;
        slider.value = z;
        draw();
      }
      draw();

      var pts = {};
      function count() { return Object.keys(pts).length; }
      function spread() { var k = Object.keys(pts), a = pts[k[0]], b = pts[k[1]]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; }
      frame.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        pts[e.pointerId] = { x: e.clientX, y: e.clientY };
        try { frame.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      });
      frame.addEventListener('pointermove', function (e) {
        var p = pts[e.pointerId];
        if (!p) return;
        var dx = e.clientX - p.x, dy = e.clientY - p.y, before = count() === 2 ? spread() : 0;
        p.x = e.clientX; p.y = e.clientY;
        if (count() === 1) {
          if (turned()) { ox += dy; oy -= dx; } else { ox += dx; oy += dy; }
          draw();
        } else if (count() === 2) {
          zoomTo(z * spread() / before);
        }
      });
      function lift(e) { delete pts[e.pointerId]; }
      frame.addEventListener('pointerup', lift);
      frame.addEventListener('pointercancel', lift);
      slider.addEventListener('input', function () { zoomTo(+slider.value); });

      function close() { box.remove(); panel.style.display = ''; }
      box.querySelector('#cropCancel').addEventListener('click', close);
      box.querySelector('#cropOk').addEventListener('click', function () {
        var S = 256, c = document.createElement('canvas'), q = S / F, s = s0 * z;
        c.width = c.height = S;
        var x = c.getContext('2d');
        x.fillStyle = '#fff'; x.fillRect(0, 0, S, S);
        x.drawImage(src, S / 2 + (ox - w * s / 2) * q, S / 2 + (oy - h * s / 2) * q, w * s * q, h * s * q);
        close();
        done(c.toDataURL('image/jpeg', 0.85));
      });
    };
    im.src = url;
  }

  function openEditor(i) {
    var cs = cells(), orig = cs[i];
    var it = orig ? Object.assign({}, orig) : { label: '', speak: '', emoji: '', color: COLORS.plain };

    showModal(
      '<h2>' + (orig ? 'Edit icon' : 'New icon') + '</h2>' +
      '<div class="edrow"><div class="preview" id="ePv"></div><div class="edfields">' +
      '<label>Word shown<input id="eLabel" type="text" maxlength="24" autocomplete="off" value="' + esc(it.label) + '"></label>' +
      '<label>What it says <small>(blank = say the word)</small><input id="eSpeak" type="text" autocomplete="off" value="' + esc(it.speak || '') + '"></label>' +
      '</div></div>' +
      '<label>Picture <small>— type an emoji, pick one below, or use a photo</small>' +
      '<input id="eEmoji" type="text" autocomplete="off" value="' + esc(it.emoji || '') + '"></label>' +
      '<div class="palette" id="ePal">' + PALETTE.map(function (e) { return '<span>' + e + '</span>'; }).join('') + '</div>' +
      '<div class="btns"><button id="eCamera">📷 Take a picture</button><button id="ePhoto">🖼️ Choose a photo</button><button id="eNoPhoto">Remove photo</button></div>' +
      '<input id="eCam" type="file" accept="image/*" capture="environment" hidden>' +
      '<input id="eFile" type="file" accept="image/*" hidden>' +
      '<label>Colour</label><div class="swatches" id="eSw">' +
      Object.keys(COLORS).map(function (k) { return '<span data-c="' + COLORS[k] + '" title="' + k + '" style="background:' + COLORS[k] + '"></span>'; }).join('') +
      '</div>' +
      '<label class="chk"><input id="eSub" type="checkbox"' + (it.children ? ' checked' : '') + '> Has a sub-grid (hold the icon to open it)</label>' +
      '<label class="chk"><input id="eOff" type="checkbox"' + (it.disabled ? ' checked' : '') + '> Disabled — greyed out and cannot be pressed</label>' +
      '<div class="btns"><button id="eOpenSub">Open its sub-grid</button><button id="eTest">🔊 Test</button>' +
      '<button id="eMove">↔ Move to another grid</button><button id="eClear" class="danger">Clear this cell</button></div>' +
      '<div class="btns end"><button id="eCancel">Cancel</button><button id="eSave" class="primary">Save</button></div>');

    var q = function (id) { return panel.querySelector('#' + id); };
    function read() {
      it.label = q('eLabel').value.trim();
      it.speak = q('eSpeak').value.trim();
      it.emoji = q('eEmoji').value.trim();
    }
    function preview() {
      read();
      var pv = q('ePv');
      pv.style.background = it.color || '#fff';
      pv.innerHTML = picHtml(it) + '<span class="lbl">' + esc(it.label) + '</span>';
      Array.prototype.forEach.call(q('eSw').children, function (s) {
        s.classList.toggle('on', s.dataset.c === it.color);
      });
      q('eNoPhoto').style.display = it.image ? '' : 'none';
    }
    // Writes the edited icon into the board. Returns false if the user backed out.
    function commit(forceSub) {
      read();
      var wantSub = forceSub || q('eSub').checked;
      if (wantSub && !it.children) it.children = [];
      if (!wantSub && it.children) {
        if (it.children.some(Boolean) && !confirm('Remove this icon\'s sub-grid and everything in it?')) return false;
        delete it.children;
      }
      if (q('eOff').checked) it.disabled = true; else delete it.disabled;
      var blank = !it.label && !it.emoji && !it.image && !it.children;
      cs[i] = blank ? null : it;
      saveBoard();
      return true;
    }

    preview();
    ['eLabel', 'eSpeak', 'eEmoji'].forEach(function (id) { on(id, 'input', preview); });
    on('ePal', 'click', function (e) {
      if (e.target.tagName !== 'SPAN') return;
      q('eEmoji').value = e.target.textContent;
      delete it.image;
      preview();
    });
    on('eSw', 'click', function (e) {
      if (!e.target.dataset.c) return;
      it.color = e.target.dataset.c;
      preview();
    });
    function picked(e) {
      var f = e.target.files[0];
      e.target.value = ''; // so choosing the same picture again still works
      if (f) openCropper(f, function (url) { it.image = url; preview(); });
    }
    var file = on('eFile', 'change', picked), cam = on('eCam', 'change', picked);
    on('ePhoto', 'click', function () { file.click(); });
    on('eCamera', 'click', function () { cam.click(); });
    on('eNoPhoto', 'click', function () { delete it.image; preview(); });
    on('eTest', 'click', function () { read(); speak(it.speak || it.label); });
    on('eCancel', 'click', function () { closeModal(); render(); });
    on('eSave', 'click', function () { if (commit(false)) { closeModal(); render(); } });
    on('eOpenSub', 'click', function () {
      if (!commit(true)) return;
      closeModal();
      path.push(cs[i]);
      render();
    });
    on('eMove', 'click', function () {
      if (!commit(false)) return;
      closeModal();
      if (cs[i]) startSwap(cs, i); else render();
    });
    on('eClear', 'click', function () {
      if (orig && !confirm('Clear this cell' + (orig.children ? ' and its sub-grid' : '') + '?')) return;
      cs[i] = null;
      saveBoard(); closeModal(); render();
    });
  }

  /* ---------------- keyboard fallback for computers: hold C = hold Setup ---------------- */
  function typing(e) { return /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName); }
  window.addEventListener('keydown', function (e) {
    if ((e.key === 'c' || e.key === 'C') && !e.repeat && !modal && !editMode && !typing(e)) cfgDown();
  });
  window.addEventListener('keyup', function (e) {
    if (e.key === 'c' || e.key === 'C') cfgUp();
  });

  /* ---------------- keeping people on the board ---------------- */
  document.addEventListener('contextmenu', function (e) { if (!typing(e)) e.preventDefault(); });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  document.addEventListener('dblclick', function (e) { e.preventDefault(); });
  document.addEventListener('touchmove', function (e) {
    if (!(e.target.closest && e.target.closest('#panel, #cropZoom, #fit'))) e.preventDefault();
  }, { passive: false });

  // Swallow the browser/Android Back button: it steps out of a sub-grid instead of leaving.
  try {
    history.pushState({ aac: 1 }, '');
    window.addEventListener('popstate', function () {
      history.pushState({ aac: 1 }, '');
      if (!modal) goBack();
    });
  } catch (e) { /* ignore */ }

  window.addEventListener('beforeunload', function (e) {
    if (settings.locked && !reloading) { e.preventDefault(); e.returnValue = ''; }
  });

  /* ---------------- updates ---------------- */
  var remoteBuild = null, reloading = false, lastTouch = Date.now(), autoTimer = null;
  var APP_FILES = ['./', 'index.html', 'style.css', 'vocab.js', 'app.js'];
  window.addEventListener('pointerdown', function () { lastTouch = Date.now(); }, true);

  // Resolves true when the server has a different version from the one running here.
  function checkUpdate() {
    return fetch('version.txt?t=' + Date.now(), { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('version check failed');
      return r.text();
    }).then(function (t) {
      remoteBuild = t.trim();
      return !!remoteBuild && remoteBuild !== BUILD;
    });
  }
  // Pull fresh copies of every file past all caches, then reload.
  function applyUpdate(force) {
    if (reloading) return;
    var tried = null;
    try { tried = sessionStorage.getItem('aac.triedBuild'); } catch (e) { /* ignore */ }
    if (!force && tried === remoteBuild) return; // already reloaded for this version once; don't loop
    try { sessionStorage.setItem('aac.triedBuild', remoteBuild || ''); } catch (e) { /* ignore */ }
    reloading = true;
    var sw = navigator.serviceWorker && navigator.serviceWorker.getRegistration
      ? navigator.serviceWorker.getRegistration().then(function (r) { return r && r.update(); }).catch(function () {})
      : Promise.resolve();
    var files = Promise.all(APP_FILES.map(function (f) {
      return fetch(f, { cache: 'reload' }).catch(function () {});
    }));
    var go = function () { location.reload(); };
    Promise.all([sw, files]).then(go, go);
    setTimeout(go, 8000); // never get stuck waiting on a slow connection
  }
  // Automatic path: wait until nobody has touched the board for a while and nothing is being edited.
  function autoUpdate() {
    clearTimeout(autoTimer);
    if (modal || swapFrom || editMode || Date.now() - lastTouch < 20000) { autoTimer = setTimeout(autoUpdate, 5000); return; }
    applyUpdate(false);
  }
  function backgroundCheck() {
    if (document.visibilityState !== 'visible' || reloading) return;
    checkUpdate().then(function (newer) { if (newer) autoUpdate(); }, function () {});
  }
  if (/^https?:$/.test(location.protocol)) {
    setTimeout(backgroundCheck, 3000);
    setInterval(backgroundCheck, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', backgroundCheck);
    window.addEventListener('pageshow', backgroundCheck);
    window.addEventListener('online', backgroundCheck);
  }

  // Keep the screen awake while the board is showing.
  var wake = null;
  function keepAwake() {
    if (!navigator.wakeLock || wake || document.visibilityState !== 'visible') return;
    navigator.wakeLock.request('screen').then(function (w) {
      wake = w;
      w.addEventListener('release', function () { wake = null; });
    }).catch(function () {});
  }
  document.addEventListener('visibilitychange', keepAwake);
  window.addEventListener('pointerdown', keepAwake);

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }

  render();
})();
