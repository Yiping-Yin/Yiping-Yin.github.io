(function () {
  function openPreviewBookmark() {
    if (location.hash !== '#macro' && location.hash !== '#basket') return false;
    location.replace('./desk.html' + location.hash);
    return true;
  }
  if (openPreviewBookmark()) return;
  addEventListener('hashchange', openPreviewBookmark);
  var root = document.documentElement;
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    var settled = false, mo = null;
    var take = function () {
      if (settled) return;
      var b = document.getElementById('home-query'); if (!b) return;
      var a = document.activeElement;
      if (a === b || (a && a !== document.body && a !== root)) { settled = true; }
      else { root.classList.add('focus-auto'); b.focus({ preventScroll: true }); settled = document.activeElement === b; }
      if (settled && mo) mo.disconnect();
    };
    mo = new MutationObserver(take); mo.observe(root, { childList: true, subtree: true });
    var tick = function () { take(); if (!settled && document.readyState !== 'complete') requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    addEventListener('load', function () { take(); settled = true; if (mo) mo.disconnect(); });
    var mine = function (e) {
      if (e.type === 'pointerdown' ? !root.classList.contains('opening') : e.key === 'Tab') root.classList.remove('focus-auto');
    };
    addEventListener('pointerdown', mine, true); addEventListener('keydown', mine, true);
    addEventListener('focusout', function (e) { if (e.target && e.target.id === 'home-query' && e.relatedTarget) root.classList.remove('focus-auto'); }, true);
  }
  var seen = null;
  try { seen = sessionStorage.getItem('trading-lab.pages.home-opening.v1'); } catch (e) {}
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches, hidden = document.visibilityState === 'hidden';
  if (still || hidden || seen) return;
  root.classList.add('opening');
  try { sessionStorage.setItem('trading-lab.pages.home-opening.v1', '1'); } catch (e) {}
  window.__openT0 = performance.now();
  var playing = function () { return root.classList.contains('opening'); };
  var swallow = function (e) { if (e.cancelable) e.preventDefault(); e.stopImmediatePropagation(); };
  window.__openEnd = function (e) {
    root.classList.remove('opening'); window.__openOff();
    var b = document.getElementById('home-query'), a = document.activeElement;
    if (b && window.__openTypes(e) && (!a || a === document.body || a === root)) b.focus();
  };
  window.__openTypes = function (e) {
    return !!(e && e.type === 'keydown' && e.key && e.key.length === 1 && e.key !== ' ' && !e.metaKey && !e.ctrlKey && !e.altKey
      && !e.isComposing && e.keyCode !== 229);
  };
  setTimeout(function () { window.__openEnd(); }, 2000);
  var onKey = function (e) {
    if (!playing()) return;
    var k = e.key, comp = e.isComposing || e.keyCode === 229, mod = e.metaKey || e.ctrlKey || e.altKey;
    var quiet = !comp && !mod && (k === 'Enter' || k === ' ' || k === 'Spacebar' || k === 'Escape');
    window.__openEnd(e);
    if (quiet && !e.target.closest?.('a[href]')) swallow(e);
  };
  var onComp = function (e) { if (playing()) window.__openEnd(e); };
  var onMove = function () { if (playing()) window.__openEnd(); };
  var held = false;
  var onPress = function (e) {
    if (!playing()) { held = false; return; }
    window.__openEnd(e);
    if (e.target.closest?.('a[href]')) { held = false; return; }
    held = true; swallow(e);
  };
  var tail = function (e) {
    if (!held) return;
    if (e.type === 'pointercancel' || e.type === 'keydown') { held = false; return; }
    if ((e.type === 'click' || e.type === 'auxclick') && !e.detail && !e.pointerType) { held = false; return; }
    swallow(e);
    if (e.type === 'click' || e.type === 'auxclick') held = false;
  };
  var TAIL = ['pointerup', 'pointercancel', 'mousedown', 'mouseup', 'click', 'auxclick', 'dblclick', 'contextmenu', 'keydown'];
  TAIL.forEach(function (k) { addEventListener(k, tail, true); });
  addEventListener('pointerdown', onPress, { capture: true, passive: false });
  addEventListener('keydown', onKey, true);
  addEventListener('compositionstart', onComp, true);
  ['wheel', 'touchmove'].forEach(function (k) { addEventListener(k, onMove, { capture: true, passive: true }); });
  window.__openOff = function () {
    removeEventListener('keydown', onKey, true);
    removeEventListener('compositionstart', onComp, true);
    ['wheel', 'touchmove'].forEach(function (k) { removeEventListener(k, onMove, { capture: true }); });
  };
})();
