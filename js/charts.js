/* ==========================================================================
   charts.js — thin Chart.js wrapper. Reads colours from CSS variables so
   light/dark mode stays in sync, and destroys old charts on every render.
   If Chart.js is unavailable, charts degrade to a friendly message.
   ========================================================================== */
(function (B) {
  'use strict';
  var U = B.util;
  var live = [];

  function theme() {
    return {
      text: U.cssVar('--text-3'),
      grid: U.cssVar('--chart-grid'),
      c1: U.cssVar('--chart-1'),
      c2: U.cssVar('--chart-2'),
      c3: U.cssVar('--chart-3'),
      band: U.cssVar('--chart-band'),
      cost: U.cssVar('--chart-cost'),
      high: U.cssVar('--high'),
      medium: U.cssVar('--medium'),
      good: U.cssVar('--good'),
      surface: U.cssVar('--surface'),
      tooltipBg: U.cssVar('--text'),
      tooltipFg: U.cssVar('--surface'),
      font: U.cssVar('--font') || 'system-ui'
    };
  }

  function baseOptions(t, o) {
    o = o || {};
    var scales = {
      x: {
        grid: { display: false },
        border: { color: t.grid },
        ticks: { color: t.text, maxRotation: 0, autoSkip: true, autoSkipPadding: 16, font: { size: 11 } }
      },
      y: {
        beginAtZero: !!o.beginAtZero,
        suggestedMin: o.yMin, suggestedMax: o.yMax,
        grid: { color: t.grid, drawTicks: false },
        border: { display: false },
        ticks: { color: t.text, padding: 8, font: { size: 11 }, callback: function (v) { return U.fmtNum(v, o.yDp || 0) + (o.ySuffix || ''); } },
        title: o.yTitle ? { display: true, text: o.yTitle, color: t.text, font: { size: 11, weight: '600' } } : undefined
      }
    };
    if (o.y1) {
      scales.y1 = {
        position: 'right',
        grid: { display: false },
        border: { display: false },
        ticks: { color: t.text, padding: 8, font: { size: 11 }, callback: function (v) { return (o.y1Prefix || '') + U.fmtNum(v, o.y1Dp || 0); } },
        title: o.y1Title ? { display: true, text: o.y1Title, color: t.text, font: { size: 11, weight: '600' } } : undefined
      };
    }
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: 'index', intersect: false },
      layout: { padding: { top: 4, right: 4 } },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: t.tooltipBg, titleColor: t.tooltipFg, bodyColor: t.tooltipFg,
          padding: 10, cornerRadius: 8, displayColors: true, boxWidth: 8, boxHeight: 8, usePointStyle: true,
          filter: function (item) { return item.raw !== null && !item.dataset._hideTooltip; },
          callbacks: {
            label: function (ctx) {
              var ds = ctx.dataset;
              var v = ds._fmt ? ds._fmt(ctx.raw) : U.fmtNum(ctx.raw, o.yDp || 0) + (o.ySuffix || '');
              return ' ' + ds.label + ': ' + v;
            }
          }
        }
      },
      scales: scales
    };
  }

  B.charts = {
    theme: theme,
    available: function () { return typeof window.Chart !== 'undefined'; },
    destroyAll: function () {
      live.forEach(function (c) { try { c.destroy(); } catch (e) { /* ignore */ } });
      live = [];
    },
    /* Mount a chart into a .chart-box element. build(theme) → {type, data, options} */
    mount: function (el, build) {
      if (!el) return null;
      if (!this.available()) {
        el.innerHTML = '<div class="empty" style="padding:24px"><p>Charts need an internet connection to load the charting library.</p></div>';
        return null;
      }
      var t = theme();
      if (window.Chart.defaults) {
        window.Chart.defaults.font.family = t.font;
        window.Chart.defaults.color = t.text;
      }
      var canvas = document.createElement('canvas');
      el.innerHTML = '';
      el.appendChild(canvas);
      var cfg = build(t, baseOptions);
      var chart = new window.Chart(canvas.getContext('2d'), cfg);
      live.push(chart);
      return chart;
    },
    line: function (t, label, data, color, extra) {
      return Object.assign({
        label: label, data: data, borderColor: color, backgroundColor: color,
        borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, pointHoverBorderWidth: 2,
        pointHoverBackgroundColor: t.surface, tension: 0.3, spanGaps: false
      }, extra || {});
    }
  };
})(window.BCH);
