/* ==========================================================================
   Screen 2 — Insight detail
   Plain-language explanation, impact, recommended action, why we flagged
   it, the relevant signal chart, and Acknowledge / Resolve.
   ========================================================================== */
(function (B) {
  'use strict';
  var U = B.util, C = B.ui, sel = B.sel, S = B.store, D = B.data, I = B.insights, esc = U.esc;
  B.screens = B.screens || {};

  var SIGNAL_TITLE = {
    voltage: ['Phase voltages', 'Daily average per phase, last 30 days'],
    trips: ['Trips per day', 'Protection trips recorded, last 30 days'],
    'current-flow': ['Current and flow', 'Daily average, last 30 days'],
    'kwh-baseline': ['Daily electricity use', 'Last 30 days compared with this pump’s usual level'],
    service: ['Run-hours since last service', 'Last 30 days and projection to the service interval'],
    health: ['Health score', 'Last 30 days, with band thresholds'],
    starts: ['Starts per day', 'Last 30 days'],
    pf: ['Power factor', 'Daily average, last 30 days'],
    signal: ['IoT signal strength', 'Daily average, last 30 days']
  };

  function sigLabels() {
    var out = [];
    for (var d = 0; d < D.SIGNAL_DAYS; d++) out.push(U.fmtDateShort(D.signalDate(d)));
    return out;
  }

  function legendFor(kind) {
    var L = {
      voltage: [['var(--chart-1)', 'L1'], ['var(--chart-2)', 'L2'], ['var(--chart-3)', 'L3']],
      trips: [['var(--high)', 'Trips', 'box']],
      'current-flow': [['var(--chart-1)', 'Current (A), left axis'], ['var(--chart-2)', 'Flow (m³/h), right axis']],
      'kwh-baseline': [['var(--chart-1)', 'Daily kWh'], ['var(--text-3)', 'Usual level', 'dash']],
      service: [['var(--chart-1)', 'Run-hours'], ['var(--chart-1)', 'Projection', 'dash'], ['var(--high)', 'Service interval', 'dash']],
      health: [['var(--chart-1)', 'Health score'], ['var(--good)', 'Good from 70', 'dash'], ['var(--high)', 'Critical below 40', 'dash']],
      starts: [['var(--chart-1)', 'Starts', 'box']],
      pf: [['var(--chart-1)', 'Power factor'], ['var(--medium)', 'Expected minimum 0.85', 'dash']],
      signal: [['var(--chart-1)', 'Signal strength (%)'], ['var(--medium)', 'Minimum 40%', 'dash']]
    }[kind] || (kind.indexOf('component:') === 0 ? [['var(--chart-1)', 'Health'], ['var(--chart-1)', 'Predicted', 'dash'], ['var(--chart-band)', 'Likely range', 'box'], ['var(--high)', 'Critical below 40', 'dash']] : []);
    return '<div class="legend">' + L.map(function (x) {
      var style = x[2] === 'dash' ? 'class="dash" style="border-color:' + x[0] + '"' : x[2] === 'box' ? 'style="background:' + x[0] + '"' : 'class="line" style="background:' + x[0] + '"';
      return '<span><i ' + style + '></i>' + x[1] + '</span>';
    }).join('') + '</div>';
  }

  function flat(n, v) { var a = []; for (var i = 0; i < n; i++) a.push(v); return a; }

  function mountSignal(el, kind, p) {
    var sg = p.signals, labels = sigLabels(), n = labels.length;
    B.charts.mount(el, function (t, base) {
      var line = function (l, d, c, x) { return B.charts.line(t, l, d, c, x); };
      if (kind === 'voltage') {
        return { type: 'line', data: { labels: labels, datasets: [line('L1', sg.voltage.L1, t.c1), line('L2', sg.voltage.L2, t.c2), line('L3', sg.voltage.L3, t.c3)] },
          options: base(t, { yTitle: 'Volts', yMin: 340, yMax: 430, ySuffix: ' V' }) };
      }
      if (kind === 'trips' || kind === 'starts') {
        var data = kind === 'trips' ? sg.trips : sg.starts;
        var o = base(t, { beginAtZero: true });
        o.scales.y.ticks.stepSize = 1;
        return { type: 'bar', data: { labels: labels, datasets: [{ label: kind === 'trips' ? 'Trips' : 'Starts', data: data, backgroundColor: kind === 'trips' ? t.high : t.c1, borderRadius: 4, maxBarThickness: 14 }] }, options: o };
      }
      if (kind === 'current-flow') {
        var cf = line('Current', sg.current, t.c1, { yAxisID: 'y', _fmt: function (v) { return U.fmtNum(v, 1) + ' A'; } });
        var fl = line('Flow', sg.flow, t.c2, { yAxisID: 'y1', _fmt: function (v) { return U.fmtNum(v, 1) + ' m³/h'; } });
        return { type: 'line', data: { labels: labels, datasets: [cf, fl] }, options: base(t, { yTitle: 'Current (A)', y1: true, y1Title: 'Flow (m³/h)', yDp: 1, y1Dp: 1 }) };
      }
      if (kind === 'kwh-baseline') {
        var k = p.kwh.slice(-n);
        return { type: 'line', data: { labels: labels, datasets: [
          line('Daily use', k, t.c1, { _fmt: function (v) { return U.fmtNum(v, 0) + ' kWh'; } }),
          line('Usual level', flat(n, U.round(p.derived.baselineDaily, 0)), t.text, { borderDash: [5, 4], borderWidth: 1.5, _fmt: function (v) { return U.fmtNum(v, 0) + ' kWh'; } })
        ] }, options: base(t, { yTitle: 'kWh per day', beginAtZero: true }) };
      }
      if (kind === 'service') {
        var ahead = p.serviceDays + 4, lab = labels.slice(), hist = [], proj = [], lim = [];
        for (var d = 0; d < n; d++) { hist.push(Math.round(p.runSinceService - (n - 1 - d) * p.hoursPerDay)); proj.push(d === n - 1 ? hist[d] : null); }
        for (var f = 1; f <= ahead; f++) { lab.push(U.fmtDateShort(U.addDays(U.TODAY, f))); hist.push(null); proj.push(Math.round(p.runSinceService + f * p.hoursPerDay)); }
        for (var j = 0; j < lab.length; j++) lim.push(p.serviceIntervalH);
        return { type: 'line', data: { labels: lab, datasets: [
          line('Run-hours', hist, t.c1, { _fmt: function (v) { return U.fmtNum(v) + ' h'; } }),
          line('Projected', proj, t.c1, { borderDash: [5, 4], _fmt: function (v) { return U.fmtNum(v) + ' h'; } }),
          line('Service interval', lim, t.high, { borderDash: [4, 4], borderWidth: 1.5, _fmt: function (v) { return U.fmtNum(v) + ' h'; } })
        ] }, options: base(t, { yTitle: 'Run-hours' }) };
      }
      if (kind === 'health') {
        return { type: 'line', data: { labels: labels, datasets: [
          line('Health', p.healthTrend, t.c1),
          line('Good from', flat(n, 70), t.good, { borderDash: [4, 4], borderWidth: 1.2, _hideTooltip: true }),
          line('Critical below', flat(n, 40), t.high, { borderDash: [4, 4], borderWidth: 1.2, _hideTooltip: true })
        ] }, options: base(t, { yMin: 0, yMax: 100 }) };
      }
      if (kind === 'signal') {
        var daily = B.assets.readings(p).daily.signal;
        return { type: 'line', data: { labels: labels, datasets: [
          line('Signal', daily, t.c1, { _fmt: function (v) { return v + '%'; } }),
          line('Minimum', flat(n, 40), t.medium, { borderDash: [4, 4], borderWidth: 1.2, _hideTooltip: true })
        ] }, options: base(t, { yMin: 0, yMax: 100, ySuffix: '%' }) };
      }
      if (kind.indexOf('component:') === 0) {
        var c = B.assets.get(p.id).byKey[kind.split(':')[1]].series;
        var lab = labels.slice(), nul = function (k) { var x = []; for (var i = 0; i < k; i++) x.push(null); return x; };
        for (var f = 0; f < 90; f++) lab.push(U.fmtDateShort(D.forecastDate(f)));
        var now = c.hist[29], j = function (arr) { return nul(29).concat([now]).concat(arr); };
        var o = base(t, { yMin: 0, yMax: 100 });
        o.scales.x.ticks.maxTicksLimit = 8;
        return { type: 'line', data: { labels: lab, datasets: [
          line('Likely range (high)', j(c.hi), 'transparent', { borderWidth: 0, pointHoverRadius: 0, _hideTooltip: true }),
          line('Likely range (low)', j(c.lo), 'transparent', { borderWidth: 0, fill: '-1', backgroundColor: t.band, pointHoverRadius: 0, _hideTooltip: true }),
          line('Health', c.hist.concat(nul(90)), t.c1),
          line('Predicted', j(c.fc), t.c1, { borderDash: [6, 5] }),
          line('Critical below', lab.map(function () { return 40; }), t.high, { borderDash: [3, 4], borderWidth: 1, _hideTooltip: true })
        ] }, options: o };
      }
      return { type: 'line', data: { labels: labels, datasets: [
        line('Power factor', sg.pf, t.c1, { _fmt: function (v) { return v.toFixed(2); } }),
        line('Expected minimum', flat(n, 0.85), t.medium, { borderDash: [4, 4], borderWidth: 1.2, _hideTooltip: true })
      ] }, options: base(t, { yMin: 0.7, yMax: 1, yDp: 2 }) };
    });
  }

  function snapshot(p) {
    return '<section class="card" aria-labelledby="ps-h"><div class="card-h"><h2 id="ps-h">Pump snapshot</h2><a class="btn btn-sm btn-ghost" href="#/assets/' + p.id + '">View asset' + C.icon('chevron') + '</a></div>' +
      '<div class="card-b"><dl class="kv">' +
        '<dt>Status</dt><dd>' + C.statusTag(p.status) + '</dd>' +
        '<dt>Health score</dt><dd><span class="num">' + p.health + '</span> / 100 &nbsp;' + C.bandBadge(p.health) + '</dd>' +
        '<dt>Trip risk, next 7 days</dt><dd class="num">' + p.tripRisk + '%</dd>' +
        '<dt>Next service</dt><dd>in ~' + p.serviceDays + ' days</dd>' +
        '<dt>Remaining life</dt><dd>' + p.rul.label + ' <span class="badge outline">Indicative</span></dd>' +
        '<dt>Model</dt><dd>' + esc(p.model) + '</dd>' +
        '<dt>Rated power</dt><dd>' + p.ratedKw + ' kW</dd>' +
      '</dl></div></section>';
  }

  B.screens.insight = {
    title: 'Insight detail',
    render: function (params) {
      var ins = I.byId[params.id];
      var back = '<a class="back" href="#/overview" data-action="back">' + C.icon('arrowLeft') + 'Back</a>';
      if (!ins) return back + '<div class="card">' + C.empty({ icon: 'search', title: 'Insight not found', body: 'It may have been removed or the link is out of date.' }) + '</div>';
      if (!sel.canSee(ins.pumpId)) {
        return back + '<div class="card">' + C.empty({ icon: 'lock', title: 'Not available in your view', body: 'This insight belongs to a pump operated by another vendor. Vendors only see insights for their own pumps.' }) + '</div>';
      }
      var p = D.byId[ins.pumpId];
      var kind = I.signalFor[ins.id];
      var comp = I.componentFor[ins.id];
      var st = SIGNAL_TITLE[kind] || (kind.indexOf('component:') === 0 ? [B.assets.COMPONENT[comp].name + ' health', 'Last 30 days and predicted next 90 days'] : ['Signal', '']);
      var others = sel.insightsFor([p]).filter(function (x) { return x.id !== ins.id; });
      var hist = I.history[ins.id];

      return back +
        '<header class="detail-head">' +
          '<div class="row">' + C.sevBadge(ins.severity, ' severity') + '<span class="badge outline">' + C.typeLabel(ins.type) + '</span><span class="badge accent">' + C.catLabel(ins.category) + '</span>' + C.stateTag(ins.state) + '</div>' +
          '<div class="detail-title"><h1>' + esc(ins.title) + '</h1>' +
            '<a class="btn btn-primary" href="#/assets/' + p.id + '">' + C.icon('pump') + 'View device history<span class="sr-only"> for ' + p.id + '</span>' + C.icon('chevron') + '</a></div>' +
          '<div class="detail-meta">' +
            '<span>Pump <a href="#/assets/' + p.id + '"><strong>' + p.id + '</strong></a></span>' +
            '<span>' + esc(p.district) + ', ' + esc(p.zone) + '</span>' +
            '<span>' + esc(p.vendorName) + '</span>' +
            '<span>' + C.trend(ins.trend, C.trendGood(ins)) + ' vs last month</span>' +
            '<span>Detected ' + U.fmtDateTime(ins.timestamp) + '</span>' +
          '</div>' +
        '</header>' +
        '<div class="grid grid-2-1">' +
          '<div class="stack">' +
            '<section class="card" aria-labelledby="wf-h"><div class="card-h"><h2 id="wf-h">What we found</h2></div><div class="card-b stack-sm">' +
              '<p class="prose">' + esc(ins.description) + '</p>' +
              '<div><h3 style="margin-bottom:6px">Impact</h3><p class="prose">' + esc(ins.impact) + '</p></div>' +
            '</div></section>' +
            '<section class="card" aria-labelledby="sg-h"><div class="card-h"><div><h2 id="sg-h">' + st[0] + '</h2><p>' + st[1] + '</p></div>' + legendFor(kind) + '</div>' +
              '<div class="card-b"><div class="chart-box" id="signal-chart" role="img" aria-label="' + esc(st[0] + ' chart for ' + p.id) + '"></div></div></section>' +
            (others.length ? '<section class="card" aria-labelledby="oi-h"><div class="card-h"><h2 id="oi-h">Other insights for ' + p.id + '</h2></div><div class="insight-list">' + others.map(C.insightCard).join('') + '</div></section>' : '') +
          '</div>' +
          '<div class="stack">' +
            '<section class="action-box" aria-labelledby="ra-h"><h3 id="ra-h">' + C.icon('target') + 'Recommended action</h3><p>' + esc(ins.recommendedAction) + '</p>' +
              (comp ? '<a class="btn btn-sm" style="margin-top:14px" href="#/assets/' + p.id + '/' + comp + '">' + C.icon(B.assets.COMPONENT[comp].icon) + 'View ' + esc(B.assets.COMPONENT[comp].name.toLowerCase()) + ' details</a>' : '') + '</section>' +
            '<section class="card" aria-labelledby="why-h"><div class="card-h"><h2 id="why-h">Why we flagged this</h2></div><div class="card-b"><ul class="factors">' +
              ins.contributingFactors.map(function (f) { return '<li>' + C.icon('check') + '<span>' + esc(f) + '</span></li>'; }).join('') +
            '</ul></div></section>' +
            '<section class="card" aria-labelledby="st-h"><div class="card-h"><h2 id="st-h">Status</h2>' + C.stateTag(ins.state) + '</div><div class="card-b stack-sm">' +
              '<div class="btn-row">' +
                '<button class="btn" data-action="ack"' + (ins.state !== 'new' ? ' disabled' : '') + '>' + C.icon('eye') + 'Acknowledge</button>' +
                '<button class="btn btn-primary" data-action="resolve"' + (ins.state === 'resolved' ? ' disabled' : '') + '>' + C.icon('check') + 'Resolve</button>' +
              '</div>' +
              '<ul class="timeline" aria-label="Status history">' + hist.slice().reverse().map(function (h) {
                var label = { new: 'Detected', acknowledged: 'Acknowledged', resolved: 'Resolved' }[h.state];
                return '<li><span class="tdot ' + h.state + '"></span><div><strong>' + label + '</strong> <span class="muted">by ' + esc(h.by) + '</span><div class="muted" style="font-size:12px">' + U.fmtDateTime(h.at) + '</div></div></li>';
              }).join('') + '</ul>' +
            '</div></section>' +
            snapshot(p) +
          '</div>' +
        '</div>';
    },
    mount: function (root, params) {
      var ins = I.byId[params.id];
      if (!ins || !sel.canSee(ins.pumpId)) return;
      mountSignal(root.querySelector('#signal-chart'), I.signalFor[ins.id], D.byId[ins.pumpId]);
      var ack = root.querySelector('[data-action="ack"]'), res = root.querySelector('[data-action="resolve"]');
      ack.addEventListener('click', function () { S.setInsightState(ins.id, 'acknowledged'); C.toast('Insight acknowledged'); });
      res.addEventListener('click', function () { S.setInsightState(ins.id, 'resolved'); C.toast('Insight marked as resolved'); });
    }
  };
})(window.BCH);
