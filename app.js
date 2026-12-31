(function () {
  'use strict';

  /* ------------------------------------------------------------------
     Layout: 9 x 6 = 54 cells, numbered left-to-right, top-to-bottom.
     Cell 8 (top right) is always the Setup icon.
     Cell 0 (top left) is the Back icon inside a sub-grid.
     Cell 1 inside a sub-grid repeats the icon that opened it ("Drink" then "Water").
     ------------------------------------------------------------------ */
  var N = 54, CFG = 8, BACK = 0, PARENT = 1;
  var CFG_HOLD_MS = 5000;
  // Version of this copy of the app. ALWAYS change this together with version.txt:
  // devices compare the two and reload themselves when they differ.
  var BUILD = '7';

  var K_BOARD = 'aac.board.v1', K_SET = 'aac.settings.v1';
  var COLORS = window.AAC_COLORS;
  var PALETTE = '😀 😢 😡 😨 😴 🤒 🤕 🥰 😋 🤗 👍 👎 👋 🙏 ✋ 👉 👀 👂 🙋 🙅 🤷 👩 👨 👧 👦 👶 👵 👴 👪 🧑‍🏫 🧑‍⚕️ 🐶 🐱 🍎 🍌 🍞 🧀 🍕 🍔 🍟 🍪 🍦 💧 🥛 🧃 🥤 🍽️ 🚽 🛁 🧼 🛏️ 🧸 ⚽ 🎮 📱 📺 📖 🎵 🎨 🧩 🚗 🚌 🏠 🏫 🏞️ 🛒 🏥 🌳 ☀️ 🌧️ ❄️ 👕 👖 🧦 👟 🧥 💊 🩹 ⏰ ❓ ✅ ❌ 🛑 🆘 ➕ ➖ 🔁 🔀 🏁 ❤️ ⭐ 🎉 💬'.split(' ');

  function $(s) { return document.querySelector(s); }
  var grid = $('#grid'), overlay = $('#overlay'), panel = $('#panel'), banner = $('#banner');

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
  function validBoard(b) { return !!b && Array.isArray(b.root) && b.root.length === N; }

  var settings = Object.assign(
    { locked: false, voice: '', rate: 0.9, pitch: 1, holdMs: 600, homeAfter: false, landscape: true },
    load(K_SET) || {});
  var board = load(K_BOARD);
  if (!validBoard(board)) board = window.AAC_buildDefault();
  // Brings a board saved by an older version of the app up to date.
  function migrate(b) {
    var changed = false;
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
  var cfg = { held: false, timer: null };

  function cells() { return path.length ? path[path.length - 1].children : board.root; }
  function isReserved(i) { return i === CFG || (path.length > 0 && (i === BACK || i === PARENT)); }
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

  /* ---------------- rendering ---------------- */
  function picHtml(it) {
    return it.image
      ? '<img class="pic" src="' + esc(it.image) + '" alt="" draggable="false">'
      : '<span class="pic">' + esc(it.emoji || '') + '</span>';
  }
  function render() {
    ptrs.forEach(function (p) { clearTimeout(p.timer); });
    ptrs.clear();
    cfgUp();
    var cs = cells(), frag = document.createDocumentFragment();
    for (var i = 0; i < N; i++) {
      var d = document.createElement('div');
      d.className = 'cell';
      d.dataset.i = i;
      if (i === CFG) {
        d.classList.add('cfg');
        d.innerHTML = '<span class="pic">' + (settings.locked ? '🔒' : '⚙️') + '</span><span class="lbl">Setup</span><span class="bar"></span>';
      } else if (path.length && i === BACK) {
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

  /* ---------------- Setup icon: hold 5 s (menu, or unlock when locked) / chord to edit ---------------- */
  function cfgDown() {
    if (modal || cfg.held) return;
    cfg.held = true;
    var el = cellEl(CFG);
    if (el) { void el.offsetWidth; el.classList.add('holding'); }
    cfg.timer = setTimeout(function () {
      cfgUp();
      if (settings.locked) { settings.locked = false; saveSettings(); render(); } // 5 s hold unlocks
      else openMenu();
    }, CFG_HOLD_MS);
  }
  function cfgUp() {
    cfg.held = false;
    clearTimeout(cfg.timer);
    var el = cellEl(CFG);
    if (el) el.classList.remove('holding');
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
    if (i === CFG) { ptrs.set(e.pointerId, { i: i, el: el, cfg: true }); cfgDown(); return; }

    var p = { i: i, el: el, consumed: false, timer: null };
    ptrs.set(e.pointerId, p);
    if (cfg.held) { p.consumed = true; chord(i); return; }

    var it = isReserved(i) ? null : cells()[i];
    if (!it && !isReserved(i) && !swapFrom) return;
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
    if (p.cfg) { cfgUp(); return; }
    clearTimeout(p.timer);
    p.el.classList.remove('pressed');
    if (cancelled || p.consumed || modal) return;
    var at = document.elementFromPoint(e.clientX, e.clientY);
    if (!at || !at.closest || at.closest('.cell') !== p.el) return; // slid off the icon
    activate(p.i);
  }
  window.addEventListener('pointerup', function (e) { pointerEnd(e, false); });
  window.addEventListener('pointercancel', function (e) { pointerEnd(e, true); });

  function openSub(it) { path.push(it); render(); }
  function goBack() { if (path.length) { path.pop(); render(); } }

  function activate(i) {
    if (path.length && i === BACK) { goBack(); return; }
    var isParent = path.length > 0 && i === PARENT;
    if (swapFrom) { if (!isParent) finishSwap(i); return; }
    var it = isParent ? path[path.length - 1] : cells()[i];
    if (!it) return;
    speak(it.speak || it.label);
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
    banner.textContent = 'Tap the cell to move this icon to  ✕ cancel';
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

  /* ---------------- Setup menu ---------------- */
  var fsEl = document.documentElement;
  var reqFs = fsEl.requestFullscreen || fsEl.webkitRequestFullscreen;
  function goFullscreen() {
    try {
      var r = reqFs && reqFs.call(fsEl);
      if (r && r.then) r.then(applyLandscape, function () {}); // a real orientation lock needs full screen
    } catch (e) { /* not supported */ }
  }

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
      '<p class="note"><b>Editing icons:</b> hold the Setup icon with one finger and tap any other cell with another finger. ' +
      'On a computer, hold the <b>C</b> key instead of the Setup icon.</p>' +

      '<h3>Lock</h3>' +
      '<p>Locking switches off icon editing and this menu, and goes full screen where the device allows it.</p>' +
      '<p class="note"><b>To unlock:</b> hold the lock icon (top right) for 5 seconds.</p>' +
      '<div class="btns"><button id="mLock" class="primary">' + (settings.locked ? '🔓 Unlock the board' : '🔒 Lock the board') + '</button>' +
      (reqFs ? '<button id="mFs">Full screen</button>' : '') + '</div>' +

      '<h3>Voice</h3>' +
      '<label>Voice<select id="mVoice">' + opts + '</select></label>' +
      '<label>Speed <small id="mRateV"></small><input id="mRate" type="range" min="0.5" max="1.5" step="0.05" value="' + settings.rate + '"></label>' +
      '<label>Pitch <small id="mPitchV"></small><input id="mPitch" type="range" min="0.5" max="1.5" step="0.05" value="' + settings.pitch + '"></label>' +
      '<div class="btns"><button id="mTest">🔊 Test voice</button></div>' +

      '<h3>Touch</h3>' +
      '<label>Hold time to open a sub-grid <small id="mHoldV"></small><input id="mHold" type="range" min="300" max="2000" step="100" value="' + settings.holdMs + '"></label>' +
      '<label class="chk"><input id="mHome" type="checkbox"' + (settings.homeAfter ? ' checked' : '') + '> Return to the main grid after speaking from a sub-grid</label>' +

      '<h3>Screen</h3>' +
      '<label class="chk"><input id="mLand" type="checkbox"' + (settings.landscape ? ' checked' : '') + '> Always show the board in landscape, even when the tablet is held upright</label>' +

      '<h3>Board</h3>' +
      '<div class="btns"><button id="mExport">Save a backup file</button><button id="mImport">Load a backup file</button>' +
      '<button id="mReset" class="danger">Reset to the starter board</button></div>' +
      '<input id="mFile" type="file" accept="application/json,.json" hidden>' +

      '<h3>Updates</h3>' +
      '<p>Version ' + esc(BUILD) + '. The board checks for a newer version by itself and reloads when nobody is using it. <span id="mUpdV"></span></p>' +
      '<div class="btns"><button id="mUpdate">Check for updates</button><button id="mReload">Reload the board</button></div>' +

      '<div class="btns end"><button id="mClose" class="primary">Done</button></div>');

    function labels() {
      panel.querySelector('#mRateV').textContent = '(' + (+settings.rate).toFixed(2) + '×)';
      panel.querySelector('#mPitchV').textContent = '(' + (+settings.pitch).toFixed(2) + ')';
      panel.querySelector('#mHoldV').textContent = '(' + (settings.holdMs / 1000).toFixed(1) + ' s)';
    }
    labels();

    on('mLock', 'click', function () {
      settings.locked = !settings.locked;
      saveSettings();
      if (settings.locked) { goFullscreen(); path = []; if (swapFrom) { swapFrom = null; banner.hidden = true; } }
      closeModal();
      render();
    });
    on('mFs', 'click', goFullscreen);
    on('mVoice', 'change', function (e) { settings.voice = e.target.value; saveSettings(); });
    on('mRate', 'input', function (e) { settings.rate = +e.target.value; labels(); saveSettings(); });
    on('mPitch', 'input', function (e) { settings.pitch = +e.target.value; labels(); saveSettings(); });
    on('mHold', 'input', function (e) { settings.holdMs = +e.target.value; labels(); saveSettings(); });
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
      var blob = new Blob([JSON.stringify(board)], { type: 'application/json' });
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
        if (!confirm('Replace the current board with this backup?')) return;
        board = b; path = [];
        migrate(board);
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
  function readImage(file, cb) {
    var r = new FileReader();
    r.onload = function () {
      var im = new Image();
      im.onload = function () {
        var max = 256, s = Math.min(1, max / Math.max(im.width, im.height));
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.width * s));
        c.height = Math.max(1, Math.round(im.height * s));
        var x = c.getContext('2d');
        x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
        x.drawImage(im, 0, 0, c.width, c.height);
        cb(c.toDataURL('image/jpeg', 0.82));
      };
      im.onerror = function () { alert('That picture could not be read.'); };
      im.src = r.result;
    };
    r.readAsDataURL(file);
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
      '<div class="btns"><button id="ePhoto">📷 Use a photo…</button><button id="eNoPhoto">Remove photo</button></div>' +
      '<input id="eFile" type="file" accept="image/*" hidden>' +
      '<label>Colour</label><div class="swatches" id="eSw">' +
      Object.keys(COLORS).map(function (k) { return '<span data-c="' + COLORS[k] + '" title="' + k + '" style="background:' + COLORS[k] + '"></span>'; }).join('') +
      '</div>' +
      '<label class="chk"><input id="eSub" type="checkbox"' + (it.children ? ' checked' : '') + '> Has a sub-grid (hold the icon to open it)</label>' +
      '<div class="btns"><button id="eOpenSub">Open its sub-grid</button><button id="eTest">🔊 Test</button>' +
      '<button id="eMove">↔ Move</button><button id="eClear" class="danger">Clear this cell</button></div>' +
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
      if (wantSub && !it.children) it.children = new Array(N).fill(null);
      if (!wantSub && it.children) {
        if (it.children.some(Boolean) && !confirm('Remove this icon\'s sub-grid and everything in it?')) return false;
        delete it.children;
      }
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
    var file = on('eFile', 'change', function () {
      if (file.files[0]) readImage(file.files[0], function (url) { it.image = url; preview(); });
    });
    on('ePhoto', 'click', function () { file.click(); });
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
    if ((e.key === 'c' || e.key === 'C') && !e.repeat && !modal && !typing(e)) cfgDown();
  });
  window.addEventListener('keyup', function (e) {
    if (e.key === 'c' || e.key === 'C') cfgUp();
  });

  /* ---------------- keeping people on the board ---------------- */
  document.addEventListener('contextmenu', function (e) { if (!typing(e)) e.preventDefault(); });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  document.addEventListener('dblclick', function (e) { e.preventDefault(); });
  document.addEventListener('touchmove', function (e) {
    if (!(e.target.closest && e.target.closest('#panel'))) e.preventDefault();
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
    if (modal || swapFrom || Date.now() - lastTouch < 20000) { autoTimer = setTimeout(autoUpdate, 5000); return; }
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
