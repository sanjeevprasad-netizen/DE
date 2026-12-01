/* ==========================================================================
   util.js — shared helpers: seeded random, dates, formatting, escaping.
   Everything hangs off one global namespace (BCH) so the prototype runs
   from file:// without a build step or ES modules.
   ========================================================================== */
window.BCH = window.BCH || {};

(function (B) {
  'use strict';
  var U = (B.util = {});

  /* Deterministic PRNG (mulberry32). Same seed → same data, every load. */
  U.mulberry32 = function (seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /* The prototype is a frozen snapshot: “today” is fixed so numbers never drift. */
  U.TODAY = new Date(2026, 10, 30); // 30 Nov 2026 (months are 0-based)
  U.DAY_MS = 86400000;

  U.addDays = function (d, n) {
    var x = new Date(d.getTime());
    x.setDate(x.getDate() + n);
    return x;
  };
  U.daysBetween = function (a, b) {
    return Math.round((b.getTime() - a.getTime()) / U.DAY_MS);
  };

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  U.MONTHS = MONTHS;
  U.MONTHS_LONG = MONTHS_LONG;

  U.fmtDate = function (d) {
    return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  };
  U.fmtDateShort = function (d) {
    return d.getDate() + ' ' + MONTHS[d.getMonth()];
  };
  U.fmtTime = function (d) {
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  };
  U.fmtDateTime = function (iso) {
    var d = new Date(iso);
    var hh = String(d.getHours()).padStart(2, '0');
    var mm = String(d.getMinutes()).padStart(2, '0');
    return U.fmtDate(d) + ', ' + hh + ':' + mm;
  };
  /* ISO string in local time without timezone drift. */
  U.isoLocal = function (d) {
    var p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':00';
  };

  /* Numbers: Indian digit grouping to suit the client; real minus sign. */
  U.MINUS = '−';
  U.DASH = '—';
  U.fmtNum = function (n, dp) {
    if (n === null || n === undefined || isNaN(n)) return U.DASH;
    dp = dp || 0;
    var s = Number(n).toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp });
    return s.replace('-', U.MINUS);
  };
  U.fmtSigned = function (n, dp, suffix) {
    if (n === null || n === undefined || isNaN(n)) return U.DASH;
    dp = dp || 0;
    suffix = suffix === undefined ? '%' : suffix;
    var v = Math.abs(n).toFixed(dp);
    if (Number(v) === 0) return '0' + suffix;
    return (n > 0 ? '+' : U.MINUS) + v + suffix;
  };
  U.fmtCurrency = function (n) {
    if (n === null || n === undefined || isNaN(n)) return U.DASH;
    return '₹' + U.fmtNum(n, 0);
  };

  U.clamp = function (v, lo, hi) { return Math.max(lo, Math.min(hi, v)); };
  U.round = function (v, dp) { var f = Math.pow(10, dp || 0); return Math.round(v * f) / f; };
  U.sum = function (arr) {
    var s = 0, any = false;
    for (var i = 0; i < arr.length; i++) if (arr[i] !== null && arr[i] !== undefined) { s += arr[i]; any = true; }
    return any ? s : null;
  };
  U.mean = function (arr) {
    var s = 0, c = 0;
    for (var i = 0; i < arr.length; i++) if (arr[i] !== null && arr[i] !== undefined) { s += arr[i]; c++; }
    return c ? s / c : null;
  };
  U.pctChange = function (now, prev) {
    if (now === null || prev === null || prev === 0 || now === undefined || prev === undefined) return null;
    return ((now - prev) / prev) * 100;
  };

  U.esc = function (s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };

  U.cssVar = function (name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  };

  U.plural = function (n, one, many) { return n === 1 ? one : (many || one + 's'); };
})(window.BCH);
