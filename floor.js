(function () {
  'use strict';
  var $ = function (q, r) { return (r || document).querySelector(q); };
  var all = function (q, r) { return Array.prototype.slice.call((r || document).querySelectorAll(q)); };
  document.documentElement.classList.add('js');

  /* Film: jump to a chapter, and show which one is playing */
  var film = $('#movie'), marks = all('.chapters button');
  marks.forEach(function (b) {
    b.addEventListener('click', function () {
      film.currentTime = parseFloat(b.dataset.t);
      var p = film.play(); if (p && p.catch) p.catch(function () {});
      film.scrollIntoView({ block: 'nearest' });
    });
  });
  var start = $('#play'); start.hidden = false;
  start.addEventListener('click', function () { film.play(); film.focus(); });
  film.addEventListener('play', function () { start.hidden = true; });
  film.addEventListener('timeupdate', function () {
    var now = null;
    marks.forEach(function (b) { if (film.currentTime >= parseFloat(b.dataset.t) - 0.05) now = b; });
    marks.forEach(function (b) { if (b === now) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  });

  /* Painting against completed floor */
  var cmp = $('#compare'), st = $('.stage', cmp), range = $('input[type=range]', cmp);
  function slide() { st.style.setProperty('--x', range.value + '%'); }
  range.addEventListener('input', slide); slide();
  $('#mark').addEventListener('change', function () { cmp.classList.toggle('marked', this.checked); });

  /* The plan: glide to a scene, drag, pinch, zoom */
  var W = 4802, H = 6202, CROP = 1120;               // size of the full drawing, and of each detail picture
  var stage = $('#stage'), sheet = $('#sheet'), base = $('.base', sheet), mark = $('#mark2');
  var picks = {}, hots = {}, fine = {}, open = null, w0 = 1, h0 = 1, v = { x: 0, y: 0, k: 1 }, home = 1;
  all('.pick').forEach(function (b) { picks[b.dataset.s] = b; });
  all('.hot').forEach(function (b) { hots[b.dataset.s] = b; });

  /* While it moves, the sheet is scaled. Once it rests, it is laid out at its real size instead,
     so that no browser stretches a picture it had drawn small. Both look the same, only sharper. */
  var rest = null, calm = 0;                           // where the sheet rests at its real size, if it does
  function lay(k) { sheet.style.width = w0 * k + 'px'; sheet.style.height = h0 * k + 'px'; }
  function put(p, k) {
    sheet.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px)' + (k === 1 ? '' : ' scale(' + k + ')');
    sheet.style.setProperty('--k', k);
  }
  function draw(glide) {
    clearTimeout(calm);
    if (rest && !glide && rest.k === v.k) {            // dragged: only the place changes
      rest = { x: v.x, y: v.y, k: v.k }; put(v, 1); return;
    }
    if (rest) { sheet.classList.remove('move'); lay(1); put(rest, rest.k); sheet.getBoundingClientRect(); rest = null; }
    sheet.classList.toggle('move', !!glide);
    put(v, v.k);
    stage.classList.toggle('near', v.k > 1.04);
    if (v.k > 1.04) calm = setTimeout(settle, glide ? 1400 : 200);
  }
  function settle() {
    rest = { x: v.x, y: v.y, k: v.k }; sheet.classList.remove('move'); lay(v.k); put(v, 1);
  }
  function hold() {                                    // never lose the floor off the edge
    var sw = stage.clientWidth, sh = stage.clientHeight, w = w0 * v.k, h = h0 * v.k, m = 40;
    v.x = w <= sw ? (sw - w) / 2 : Math.min(m, Math.max(sw - w - m, v.x));
    v.y = h <= sh ? (sh - h) / 2 : Math.min(m, Math.max(sh - h - m, v.y));
  }
  function size() {
    var sw = stage.clientWidth, sh = stage.clientHeight, pad = 28;
    w0 = Math.min(sw - pad, (sh - pad) * W / H); h0 = w0 * H / W;
    clearTimeout(calm); rest = null; lay(1);
    if (open) go(open, false); else whole(false);
  }
  function whole(glide) { v.k = 1; hold(); draw(glide); }
  function detail(id) {                                // sharper picture of one scene, loaded only when needed
    var key = id + (mark.checked ? '-blue' : '-gold');
    if (!fine[key]) {
      var b = picks[id], im = new Image();
      im.className = 'fine'; im.alt = '';
      im.style.left = (b.dataset.x * 100 - CROP / 2 / W * 100) + '%'; im.style.top = (b.dataset.y * 100 - CROP / 2 / H * 100) + '%';
      im.style.width = CROP / W * 100 + '%'; im.style.height = CROP / H * 100 + '%';
      im.onload = function () { fine[key].ready = true; shown(); };
      im.src = 'img/scenes/' + key + '.webp';
      fine[key] = { im: im, ready: false }; sheet.insertBefore(im, base.nextSibling);
    }
    shown();
  }
  function shown() {
    var suffix = mark.checked ? '-blue' : '-gold';
    Object.keys(fine).forEach(function (k) { fine[k].im.classList.toggle('on', fine[k].ready && k.slice(2) === suffix); });
  }
  function go(id, glide) {
    var b = picks[id], sw = stage.clientWidth, sh = stage.clientHeight, side = 1060 / W * w0;
    v.k = Math.min(sw, sh) / side;
    v.x = sw / 2 - b.dataset.x * w0 * v.k; v.y = sh / 2 - b.dataset.y * h0 * v.k;
    draw(glide); detail(id);
  }
  function choose(id, fromPlan) {
    if (open === id && !fromPlan) { close(); whole(true); return; }
    close(); open = id;
    var b = picks[id], li = b.parentNode;
    li.classList.add('open'); b.setAttribute('aria-expanded', 'true'); hots[id].classList.add('lit');
    go(id, true);
    setTimeout(function () { if (open === id) reveal(li); }, 430);
  }
  function reveal(li) {                               // keep the opened description in sight
    var l = $('#list'), r = li.getBoundingClientRect(), inner = l.scrollHeight > l.clientHeight + 4, box = inner ? l.getBoundingClientRect() : null;
    var top = inner ? box.top + 12 : $('.view').getBoundingClientRect().bottom + 8, bottom = inner ? box.bottom - 12 : window.innerHeight - 12, by = 0;
    if (r.bottom > bottom) by = r.bottom - bottom;
    if (r.top - by < top) by = r.top - top;
    if (Math.abs(by) > 1) (inner ? l : window).scrollBy({ top: by, behavior: 'smooth' });
  }
  function close() {
    if (!open) return;
    picks[open].parentNode.classList.remove('open'); picks[open].setAttribute('aria-expanded', 'false'); hots[open].classList.remove('lit'); open = null;
  }
  Object.keys(picks).forEach(function (id) {
    picks[id].addEventListener('click', function () { choose(id, false); });
    picks[id].addEventListener('mouseenter', function () { hots[id].classList.add('lit'); });
    picks[id].addEventListener('mouseleave', function () { if (open !== id) hots[id].classList.remove('lit'); });
  });
  function zoom(f, cx, cy, glide) {
    var k = Math.max(1, Math.min(9, v.k * f)); f = k / v.k;
    v.x = cx - (cx - v.x) * f; v.y = cy - (cy - v.y) * f; v.k = k; hold(); draw(glide);
  }
  $('#whole').addEventListener('click', function () { close(); whole(true); });
  $('#in').addEventListener('click', function () { zoom(1.6, stage.clientWidth / 2, stage.clientHeight / 2, true); });
  $('#out').addEventListener('click', function () { zoom(1 / 1.6, stage.clientWidth / 2, stage.clientHeight / 2, true); });
  mark.addEventListener('change', function () { base.src = 'img/plan-' + (mark.checked ? 'blue' : 'gold') + '.webp'; if (open) detail(open); else shown(); });

  var pts = {}, moved = 0, last = null;
  function at(e) { var r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  stage.addEventListener('pointerdown', function (e) { if (e.button) return; pts[e.pointerId] = at(e); moved = 0; last = null; });
  window.addEventListener('pointermove', function (e) {
    if (!pts[e.pointerId]) return;
    var p = at(e), o = pts[e.pointerId], ids = Object.keys(pts); pts[e.pointerId] = p;
    if (ids.length === 1) {
      moved += Math.abs(p.x - o.x) + Math.abs(p.y - o.y);
      if (v.k > 1.04 && moved > 5) { v.x += p.x - o.x; v.y += p.y - o.y; hold(); draw(false); stage.classList.add('drag'); }
    } else {
      var a = pts[ids[0]], b = pts[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y); moved = 99;
      if (last) zoom(d / last, (a.x + b.x) / 2, (a.y + b.y) / 2, false); last = d;
    }
  });
  function lift(e) { delete pts[e.pointerId]; last = null; stage.classList.remove('drag'); }
  window.addEventListener('pointerup', lift); window.addEventListener('pointercancel', lift);
  stage.addEventListener('click', function (e) { var h = e.target.closest('.hot'); if (h && moved < 6) choose(h.dataset.s, true); });
  stage.addEventListener('dragstart', function (e) { e.preventDefault(); });
  stage.addEventListener('wheel', function (e) {       // pinch on a trackpad, or Ctrl and scroll; plain scrolling moves the page
    if (!e.ctrlKey) return; e.preventDefault(); var p = at(e); zoom(Math.exp(-e.deltaY * 0.01), p.x, p.y, false);
  }, { passive: false });

  if (window.ResizeObserver) new ResizeObserver(size).observe(stage); else window.addEventListener('resize', size);
  size();
})();
