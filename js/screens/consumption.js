/* ==========================================================================
   Screen 3 — Consumption
   History + dotted forecast + shaded confidence range, Day/Week/Month,
   fleet or vendor total and per-pump table. Cost estimate is TBC and
   hidden behind a clearly labelled toggle.
   ========================================================================== */
(function (B) {
  'use strict';
  var U = B.util, C = B.ui, sel = B.sel, S = B.store, D = B.data, esc = U.esc;
  B.screens = B.screens || {};

  function chartPumps(pumps) {
    var id = S.get().consumption.pumpId;
    var one = pumps.filter(function (p) { return p.id === id; })[0];
    return one ? [one] : pumps;
  }

  function stat(label, value, sub) {
    return '<div class="card kpi"><div class="kpi-label">' + label + '</div><div class="kpi-value" style="font-size:24px">' + value + '</div><div class="kpi-sub">' + sub + '</div></div>';
  }

  B.screens.consumption = {
    title: 'Consumption',
    render: function () {
      var st = S.get(), cs = st.consumption, bch = st.role === 'bch';
      var pumps = sel.visiblePumps();
      var head = '<div class="page-head"><div><h1>Electricity consumption</h1><p>History and forecast for ' + esc(sel.scopeLabel()) + ' · daily readings from ' + U.fmtDate(D.HISTORY_START) + ' to ' + U.fmtDate(U.TODAY) + '</p></div></div>';
      if (!pumps.length) return head + C.filterBar(0) + '<div class="card">' + C.noMatches() + '</div>';

      var cp = chartPumps(pumps);
      var single = cp.length === 1 && cs.pumpId ? cp[0] : null;
      var ser = B.series.build(cp, cs.period);
      var names = B.series.periodNames(cs.period);
      var nowV = ser.actual[ser.actual.length - 1], prevV = ser.actual[ser.actual.length - 2];
      var nextV = ser.mean[0], nextLo = ser.lo[0], nextHi = ser.hi[0];
      var anomalies = pumps.filter(function (p) { return !p.isNew && p.derived.overBaselinePct > 20; });

      function periodBtn(k, l) { return '<button data-period="' + k + '" aria-pressed="' + (cs.period === k) + '">' + l + '</button>'; }

      var controls = '<div class="card" style="margin-bottom:24px"><div class="card-b tight row" style="justify-content:space-between;gap:16px">' +
        '<div class="row" style="gap:16px">' +
          '<div class="seg" role="group" aria-label="Period">' + periodBtn('day', 'Day') + periodBtn('week', 'Week') + periodBtn('month', 'Month') + '</div>' +
          '<label class="row" style="gap:8px"><span class="muted" style="font-size:13px">Show</span><select class="select" id="cons-pump" aria-label="Chart scope">' +
            '<option value="">' + (bch ? 'Fleet total' : 'All my pumps') + ' (' + pumps.length + ')</option>' +
            pumps.map(function (p) { return '<option value="' + p.id + '"' + (cs.pumpId === p.id ? ' selected' : '') + '>' + p.id + ' · ' + esc(p.district) + (p.isNew ? ' (collecting data)' : '') + '</option>'; }).join('') +
          '</select></label>' +
        '</div>' +
        '<label class="switch"><input type="checkbox" id="cost-toggle"' + (cs.cost ? ' checked' : '') + '><span class="track" aria-hidden="true"></span>Cost estimate (TBC)</label>' +
      '</div></div>';

      var stats = '<div class="grid grid-kpi" style="margin-bottom:24px">' +
        stat('Latest ' + names.unit + ' · ' + esc(names.current), U.fmtNum(nowV) + '<small>kWh</small>', C.trend(U.pctChange(nowV, prevV), 'neutral') + '<span>vs ' + esc(names.previous) + '</span>') +
        stat('Forecast · ' + esc(names.next), (nextV === null ? U.DASH : U.fmtNum(nextV)) + '<small>kWh</small>', nextV === null ? '<span>Not enough data yet</span>' : '<span>Likely range ' + U.fmtNum(nextLo) + '–' + U.fmtNum(nextHi) + ' kWh</span>') +
        stat('Pumps above their usual level', anomalies.length + '<small>of ' + pumps.length + '</small>', anomalies.length ? '<span class="flag">' + C.icon('medium') + anomalies.map(function (p) { return p.id; }).join(', ') + '</span>' : '<span>All within their normal range</span>') +
        (cs.cost
          ? stat('Estimated cost · ' + esc(names.next) + ' <span class="badge low" style="margin-left:4px">TBC</span>', nextV === null ? U.DASH : U.fmtCurrency(nextV * D.TARIFF), '<span>Placeholder tariff ₹' + D.TARIFF.toFixed(2) + ' per kWh</span>')
          : stat('Forecast · next 30 days', U.fmtNum(sel.kpis(cp).forecast30) + '<small>kWh</small>', C.trend(sel.kpis(cp).forecastChange, 'neutral') + '<span>vs last 30 days</span>')) +
      '</div>';

      var chartTitle = single ? 'Consumption · ' + single.id : (bch ? (st.filters.vendor ? sel.vendorName(st.filters.vendor) + ' total' : 'Fleet total') : sel.vendorName(st.vendorId) + ' total');
      var chartBody = single && single.isNew ? C.notEnoughData(single) : '<div class="chart-box" id="cons-chart" role="img" aria-label="' + esc(chartTitle) + ' consumption chart with forecast"></div>';
      var chart = '<section class="card" aria-labelledby="cc-h" style="margin-bottom:24px"><div class="card-h"><div><h2 id="cc-h">' + esc(chartTitle) + '</h2><p>kWh per ' + names.unit + ' · forecast continues as a dotted line</p></div>' +
        '<div class="legend"><span><i class="line" style="background:var(--chart-1)"></i>Actual</span><span><i class="dash" style="border-color:var(--chart-1)"></i>Forecast</span><span><i style="background:var(--chart-band)"></i>Likely range</span>' +
        (cs.cost ? '<span><i class="line" style="background:var(--chart-cost)"></i>Cost estimate (TBC), right axis</span>' : '') + '</div></div>' +
        '<div class="card-b">' + chartBody + '</div>' +
        '<div class="card-f">The forecast follows each pump’s recent weekly pattern. The shaded range shows where actual use is likely to fall; it widens further ahead.' + (cs.cost ? ' Cost uses a placeholder tariff until the tariff source is confirmed.' : '') + '</div></section>';

      var rows = pumps.map(function (p) { return { p: p, r: B.series.pumpRow(p, cs.period) }; })
        .sort(function (a, b) { return (b.r.now || 0) - (a.r.now || 0); });
      var pg = C.paginate(rows, cs.page, 8);
      var table = '<section class="card" id="pt-card" data-pager-anchor="pt-card" aria-labelledby="pt-h"><div class="card-h"><div><h2 id="pt-h">By pump</h2><p>Latest ' + names.unit + ' (' + esc(names.current) + ') compared with ' + esc(names.previous) + '. Click a row to chart that pump.</p></div></div>' +
        '<div class="table-wrap"><table class="table"><thead><tr>' +
          '<th scope="col">Pump</th>' + (bch ? '<th scope="col">Vendor</th>' : '') + '<th scope="col">Status</th>' +
          '<th scope="col" class="r">kWh · ' + esc(names.current) + '</th><th scope="col" class="r">Change vs ' + esc(names.previous) + '</th><th scope="col" class="r">Forecast · ' + esc(names.next) + '</th>' +
          '<th scope="col">Against usual level</th>' + (cs.cost ? '<th scope="col" class="r">Est. cost (TBC)</th>' : '') +
        '</tr></thead><tbody>' +
        pg.items.map(function (x) {
          var p = x.p, r = x.r;
          var flag = p.isNew ? '<span class="badge none">' + C.icon('clock') + 'Collecting data</span>'
            : r.anomaly ? '<span class="flag">' + C.icon('medium') + U.fmtSigned(r.overBaselinePct, 0) + ' above usual</span>'
            : '<span class="muted">Normal</span>';
          return '<tr class="click' + (cs.pumpId === p.id ? ' sel' : '') + '" data-pump="' + p.id + '" tabindex="0">' +
            '<td><span class="pid">' + p.id + '</span><span class="sub">' + esc(p.district) + ', ' + esc(p.zone) + '</span></td>' +
            (bch ? '<td>' + esc(p.vendorName) + '</td>' : '') +
            '<td>' + C.statusTag(p.status) + '</td>' +
            '<td class="r num">' + U.fmtNum(r.now) + '</td>' +
            '<td class="r">' + C.trend(r.change, 'neutral') + '</td>' +
            '<td class="r num">' + U.fmtNum(r.next) + '</td>' +
            '<td>' + flag + '</td>' +
            (cs.cost ? '<td class="r num">' + U.fmtCurrency(r.now === null ? null : r.now * D.TARIFF) + '</td>' : '') +
          '</tr>';
        }).join('') + '</tbody></table></div>' + C.pager('consumption', pg, 'pumps') +
        '<div class="card-f">' + U.DASH + ' means no reading was received (for example, the pump is offline). A value of 0 means the pump was confirmed off.</div></section>';

      var zones = '<details class="card collapse" id="zone-det"' + (cs.zoneOpen ? ' open' : '') + ' style="margin-bottom:24px">' +
        '<summary><span><strong>By zone</strong><span class="muted"> · ' + esc(names.current) + ' compared with ' + esc(names.previous) + '</span></span>' + C.icon('chevron') + '</summary>' +
        '<div class="card-b"><div class="chart-box xs" id="zone-chart" role="img" aria-label="Consumption by zone"></div></div></details>';
      return head + C.filterBar(pumps.length) + controls + stats + chart + zones + table;
    },
    mount: function (root) {
      var st = S.get(), cs = st.consumption;
      root.querySelectorAll('[data-period]').forEach(function (b) {
        b.addEventListener('click', function () { S.set({ consumption: { period: b.getAttribute('data-period') } }); });
      });
      var sp = root.querySelector('#cons-pump');
      if (sp) sp.addEventListener('change', function () { S.set({ consumption: { pumpId: sp.value } }); });
      var ct = root.querySelector('#cost-toggle');
      if (ct) ct.addEventListener('change', function () { S.set({ consumption: { cost: ct.checked } }); });
      root.querySelectorAll('tr[data-pump]').forEach(function (tr) {
        var go = function () { var id = tr.getAttribute('data-pump'); S.set({ consumption: { pumpId: cs.pumpId === id ? '' : id } }); };
        tr.addEventListener('click', go);
        tr.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      });

      var det = root.querySelector('#zone-det');
      var drawZones = function () {
        var box = root.querySelector('#zone-chart');
        if (!box || !det.open) return;
        var vis = sel.visiblePumps();
        var zs = D.ZONES.filter(function (z) { return vis.some(function (p) { return p.zone === z; }); });
        var agg = function (field) {
          return zs.map(function (z) {
            return U.round(vis.filter(function (p) { return p.zone === z; }).reduce(function (acc, p) { var v = B.series.pumpRow(p, cs.period)[field]; return acc + (v || 0); }, 0), 0);
          });
        };
        var nm = B.series.periodNames(cs.period);
        B.charts.mount(box, function (t, base) {
          var o = base(t, { beginAtZero: true, yTitle: 'kWh' });
          o.plugins.legend = { display: true, position: 'bottom', labels: { boxWidth: 10, boxHeight: 10, color: t.text, font: { size: 11 } } };
          var fmt = function (v) { return U.fmtNum(v) + ' kWh'; };
          return { type: 'bar', data: { labels: zs, datasets: [
            { label: nm.previous, data: agg('prev'), backgroundColor: t.band, borderColor: t.c1, borderWidth: 1, borderRadius: 4, maxBarThickness: 36, _fmt: fmt },
            { label: nm.current, data: agg('now'), backgroundColor: t.c1, borderRadius: 4, maxBarThickness: 36, _fmt: fmt }
          ] }, options: o };
        });
      };
      if (det) {
        det.addEventListener('toggle', function () { S.get().consumption.zoneOpen = det.open; drawZones(); });
        drawZones();
      }

      var el = root.querySelector('#cons-chart');
      if (!el) return;
      var pumps = chartPumps(sel.visiblePumps());
      var ser = B.series.build(pumps, cs.period);
      var H = ser.actual.length, F = ser.mean.length;
      var labels = ser.labels.concat(ser.fcLabels);
      var nulls = function (n) { var a = []; for (var i = 0; i < n; i++) a.push(null); return a; };
      var last = ser.actual[H - 1];
      var actual = ser.actual.concat(nulls(F));
      var fc = nulls(H - 1).concat([last]).concat(ser.mean);
      var hi = nulls(H - 1).concat([last]).concat(ser.hi);
      var lo = nulls(H - 1).concat([last]).concat(ser.lo);
      var kwh = function (v) { return U.fmtNum(v) + ' kWh'; };

      B.charts.mount(el, function (t, base) {
        var ds = [
          B.charts.line(t, 'Likely range (high)', hi, 'transparent', { pointHoverRadius: 0, _fmt: kwh, borderWidth: 0 }),
          B.charts.line(t, 'Likely range (low)', lo, 'transparent', { fill: '-1', backgroundColor: t.band, pointHoverRadius: 0, _fmt: kwh, borderWidth: 0 }),
          B.charts.line(t, 'Actual', actual, t.c1, { _fmt: kwh, pointRadius: cs.period === 'day' ? 0 : 3, pointBackgroundColor: t.c1 }),
          B.charts.line(t, 'Forecast', fc, t.c1, { borderDash: [6, 5], _fmt: kwh, pointRadius: cs.period === 'day' ? 0 : 3, pointBackgroundColor: t.surface })
        ];
        var opts = { yTitle: 'kWh', beginAtZero: false };
        if (cs.cost) {
          var cost = ser.actual.concat(ser.mean).map(function (v) { return v === null ? null : Math.round(v * D.TARIFF); });
          ds.push(B.charts.line(t, 'Cost estimate (TBC)', cost, t.cost, {
            yAxisID: 'y1', borderWidth: 1.5, _fmt: function (v) { return U.fmtCurrency(v); },
            segment: { borderDash: function (ctx) { return ctx.p1DataIndex >= H ? [6, 5] : undefined; } }
          }));
          opts.y1 = true; opts.y1Title = 'Estimated cost (₹, TBC)'; opts.y1Prefix = '₹';
        }
        return { type: 'line', data: { labels: labels, datasets: ds }, options: base(t, opts) };
      });
    }
  };
})(window.BCH);
