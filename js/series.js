/* ==========================================================================
   series.js — consumption bucketing (Day / Week / Month) for any set of
   pumps. History, forecast and its confidence range come from data.js, so
   the Overview KPI and the Consumption screen always agree.
   ========================================================================== */
(function (B) {
  'use strict';
  var U = B.util, D = B.data;

  function buckets(period) {
    var H = D.HISTORY_DAYS, hist = [], fc = [];
    if (period === 'day') {
      for (var k = H - 30; k < H; k++) hist.push({ a: k, b: k, label: U.fmtDateShort(D.historyDate(k)) });
      for (var f = 0; f < 14; f++) fc.push({ a: f, b: f, label: U.fmtDateShort(D.forecastDate(f)) });
    } else if (period === 'week') {
      for (var w = 0; w * 7 < H; w++) hist.push({ a: w * 7, b: Math.min(H - 1, w * 7 + 6), label: 'w/c ' + U.fmtDateShort(D.historyDate(w * 7)) });
      for (var fw = 0; fw < 4; fw++) fc.push({ a: fw * 7, b: fw * 7 + 6, label: 'w/c ' + U.fmtDateShort(D.forecastDate(fw * 7)) });
    } else {
      // Calendar months: history Sep–Nov, forecast Dec–Feb
      var groups = {};
      for (var m = 0; m < H; m++) {
        var dt = D.historyDate(m), key = dt.getFullYear() * 12 + dt.getMonth();
        if (!groups[key]) { groups[key] = { a: m, b: m, label: U.MONTHS[dt.getMonth()] + ' ' + dt.getFullYear() }; hist.push(groups[key]); }
        groups[key].b = m;
      }
      var fg = {};
      for (var q = 0; q < D.FORECAST_DAYS; q++) {
        var fd = D.forecastDate(q), fk = fd.getFullYear() * 12 + fd.getMonth();
        if (!fg[fk]) { fg[fk] = { a: q, b: q, label: U.MONTHS[fd.getMonth()] + ' ' + fd.getFullYear() }; fc.push(fg[fk]); }
        fg[fk].b = q;
      }
      fc = fc.slice(0, 3);
    }
    return { hist: hist, fc: fc };
  }

  function sumRange(arr, a, b) { return arr ? U.sum(arr.slice(a, b + 1)) : null; }
  function addNullable(x, y) { return x === null ? y : y === null ? x : x + y; }

  /* Aggregate for a set of pumps. */
  function build(pumps, period) {
    var bk = buckets(period);
    var actual = bk.hist.map(function (b) {
      return pumps.reduce(function (acc, p) { return addNullable(acc, sumRange(p.kwh, b.a, b.b)); }, null);
    });
    function fcAgg(field) {
      return bk.fc.map(function (b) {
        return pumps.reduce(function (acc, p) { return addNullable(acc, p.forecast ? sumRange(p.forecast[field], b.a, b.b) : null); }, null);
      });
    }
    return {
      period: period,
      labels: bk.hist.map(function (b) { return b.label; }),
      fcLabels: bk.fc.map(function (b) { return b.label; }),
      actual: actual,
      mean: fcAgg('mean'),
      lo: fcAgg('lo'),
      hi: fcAgg('hi'),
      buckets: bk
    };
  }

  /* Per-pump table row for the latest complete period. */
  function pumpRow(p, period) {
    var bk = buckets(period);
    var cur = bk.hist[bk.hist.length - 1], prev = bk.hist[bk.hist.length - 2], next = bk.fc[0];
    var now = sumRange(p.kwh, cur.a, cur.b);
    var before = sumRange(p.kwh, prev.a, prev.b);
    return {
      now: now,
      prev: before,
      change: U.pctChange(now, before),
      next: p.forecast ? sumRange(p.forecast.mean, next.a, next.b) : null,
      anomaly: !p.isNew && p.derived.overBaselinePct > 20,
      overBaselinePct: p.isNew ? null : p.derived.overBaselinePct
    };
  }

  function periodNames(period) {
    var bk = buckets(period);
    return {
      current: bk.hist[bk.hist.length - 1].label,
      previous: bk.hist[bk.hist.length - 2].label,
      next: bk.fc[0].label,
      unit: period === 'day' ? 'day' : period === 'week' ? 'week' : 'month'
    };
  }

  B.series = { build: build, pumpRow: pumpRow, periodNames: periodNames };
})(window.BCH);
