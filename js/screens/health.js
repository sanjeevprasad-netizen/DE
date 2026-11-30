/* ==========================================================================
   Screen 5 — Asset health
   Gauge with Good / Watch / Critical bands, 30-day trend, usage stats,
   remaining useful life as an indicative RANGE, and fleet distribution.
   ========================================================================== */
(function (B) {
  'use strict';
  var U = B.util, C = B.ui, sel = B.sel, S = B.store, D = B.data, esc = U.esc;
  B.screens = B.screens || {};

  function pickPump(pumps, wanted) {
    var p = pumps.filter(function (x) { return x.id === wanted; })[0];
    if (p) return p;
    var live = pumps.filter(function (x) { return !x.isNew; }).sort(function (a, b) { return a.health - b.health; });
    return live[0] || pumps[0];
  }

  function pumpCard(p, pumps) {
    var selector = '<select class="select" id="hp-select" aria-label="Select pump">' + pumps.map(function (x) {
      return '<option value="' + x.id + '"' + (x.id === p.id ? ' selected' : '') + '>' + x.id + ' · ' + esc(x.district) + (x.isNew ? ' (collecting data)' : ' · ' + x.health) + '</option>';
    }).join('') + '</select>';
    var headline = '<div class="card-h"><div><h2 id="hp-h">' + p.id + '</h2><p>' + esc(p.model) + ' · ' + p.ratedKw + ' kW · ' + esc(p.district) + ', ' + esc(p.zone) + (S.get().role === 'bch' ? ' · ' + esc(p.vendorName) : '') + '</p></div>' + selector + '</div>';
    var stats = '<dl class="stat-grid">' +
      '<div class="stat"><dt>Lifetime runtime</dt><dd>' + U.fmtNum(p.runtimeHours) + '<small>hours</small></dd></div>' +
      '<div class="stat"><dt>Starts per day</dt><dd>' + (p.startsPerDay === null ? U.DASH : p.startsPerDay) + '<small>7-day average</small></dd></div>' +
      '<div class="stat"><dt>Installed</dt><dd style="font-size:15px">' + U.fmtDate(p.installDate) + '<small>' + (p.ageDays < 60 ? (p.ageDays + 1) + ' days in service' : (p.ageDays / 365).toFixed(1) + ' years') + '</small></dd></div>' +
      '<div class="stat"><dt>Average run-hours</dt><dd>' + p.hoursPerDay + '<small>per day</small></dd></div>' +
    '</dl>';
    if (p.isNew) {
      return '<section class="card" aria-labelledby="hp-h">' + headline + '<div class="card-b stack">' + C.notEnoughData(p) + stats + '</div></section>';
    }
    var b = sel.band(p.health);
    return '<section class="card" aria-labelledby="hp-h">' + headline +
      '<div class="card-b stack">' +
        '<div class="gauge-wrap">' + C.gauge(p.health) +
          '<div class="row">' + C.bandBadge(p.health) + C.trend(p.derived.healthChangePct, 'up') + '<span class="muted" style="font-size:12px">vs 30 days ago</span></div>' +
          '<div class="legend" aria-label="Health bands"><span><i style="background:var(--good)"></i>Good 70–100</span><span><i style="background:var(--medium)"></i>Watch 40–69</span><span><i style="background:var(--high)"></i>Critical below 40</span></div>' +
        '</div>' +
        '<div class="rul"><div><div class="muted" style="font-size:12px;font-weight:600">Remaining useful life</div><div class="v">' + p.rul.label + '</div>' +
          '<p>A range, not a single date. It narrows as more service and failure history becomes available.</p></div><span class="badge outline">' + C.icon('info') + 'Indicative</span></div>' +
        stats +
        (b.key !== 'good' ? '<a class="btn" href="#/maintenance">' + C.icon('wrench') + 'See maintenance outlook</a>' : '') +
      '</div></section>';
  }

  function trendCard(p) {
    var body = p.isNew ? C.empty({ icon: 'clock', title: 'No trend yet', body: 'The health trend line starts once the first week of readings is in.' }) : '<div class="chart-box" id="health-chart" role="img" aria-label="Health score trend for ' + p.id + ' over 30 days"></div>';
    return '<section class="card" aria-labelledby="ht-h"><div class="card-h"><div><h2 id="ht-h">Health trend</h2><p>Last 30 days</p></div>' +
      '<div class="legend"><span><i class="line" style="background:var(--chart-1)"></i>Health score</span><span><i class="dash" style="border-color:var(--good)"></i>Good from 70</span><span><i class="dash" style="border-color:var(--high)"></i>Critical below 40</span></div></div>' +
      '<div class="card-b">' + body + '</div>' +
      (p.isNew ? '' : '<div class="card-f">The score combines electrical stress, trips, starts, running hours and age into one number from 0 to 100.</div>') +
    '</section>';
  }

  function pumpInsights(p) {
    if (p.isNew) return '';
    var list = sel.openInsights([p]);
    return '<section class="card" aria-labelledby="pi-h"><div class="card-h"><div><h2 id="pi-h">Open insights for ' + p.id + '</h2><p>What is affecting this pump’s health</p></div></div>' +
      (list.length ? '<div class="insight-list">' + list.map(C.insightCard).join('') + '</div>'
        : C.empty({ icon: 'good', title: 'Nothing to act on', body: 'No open insights for this pump. Its health score is driven by normal age and usage.' })) +
    '</section>';
  }

  function fleetCard(pumps, selected) {
    var band = S.get().health.band || '';
    var counts = { good: 0, watch: 0, critical: 0, none: 0 };
    pumps.forEach(function (p) { counts[sel.band(p.health).key]++; });
    var total = pumps.length;
    var labels = { good: 'Good', watch: 'Watch', critical: 'Critical', none: 'Collecting data' };
    var dist = '<div class="dist-stack" aria-hidden="true">' + ['critical', 'watch', 'good', 'none'].map(function (k) { return counts[k] ? '<div class="dist-fill ' + k + '" style="flex:' + counts[k] + '"></div>' : ''; }).join('') + '</div>' +
      '<div class="chips" role="group" aria-label="Filter by health band">' +
        '<button class="chip" data-band="" aria-pressed="' + (band === '') + '">All <span class="n">' + total + '</span></button>' +
        ['critical', 'watch', 'good', 'none'].map(function (k) {
          return '<button class="chip" data-band="' + k + '" aria-pressed="' + (band === k) + '">' + labels[k] + ' <span class="n">' + counts[k] + '</span></button>';
        }).join('') + '</div>';
    var list = pumps.filter(function (p) { return !band || sel.band(p.health).key === band; })
      .sort(function (a, b) { return (a.health === null ? 999 : a.health) - (b.health === null ? 999 : b.health); });
    var pg = C.paginate(list, S.get().health.page, 8);
    var table = list.length ? '<div class="table-wrap"><table class="table"><thead><tr><th scope="col">Pump</th><th scope="col">Health</th><th scope="col">Band</th><th scope="col">Remaining life</th><th scope="col" class="r">Starts / day</th></tr></thead><tbody>' +
      pg.items.map(function (p) {
        var b = sel.band(p.health);
        return '<tr class="click' + (p.id === selected.id ? ' sel' : '') + '" data-pick="' + p.id + '" tabindex="0">' +
          '<td><span class="pid">' + p.id + '</span><span class="sub">' + esc(p.district) + '</span></td>' +
          '<td>' + (p.isNew ? U.DASH : '<div class="risk"><div class="risk-bar"><span class="' + (b.key === 'watch' ? 'medium' : b.key === 'critical' ? 'high' : 'good') + '" style="width:' + p.health + '%"></span></div><b>' + p.health + '</b></div>') + '</td>' +
          '<td>' + C.bandBadge(p.health) + '</td>' +
          '<td>' + (p.rul ? p.rul.label : U.DASH) + '</td>' +
          '<td class="r num">' + (p.startsPerDay === null ? U.DASH : p.startsPerDay) + '</td></tr>';
      }).join('') + '</tbody></table></div>' + C.pager('health', pg, 'pumps')
      : C.empty({ icon: 'good', title: 'No pumps in this band' });
    return '<section class="card mt3" id="fd-card" data-pager-anchor="fd-card" aria-labelledby="fd-h"><div class="card-h"><div><h2 id="fd-h">' + (S.get().role === 'bch' ? 'Fleet' : 'Your pumps') + ' by health band</h2><p>Lowest health first · click a row to open it above</p></div></div>' +
      '<div class="card-b tight" style="border-bottom:1px solid var(--border)">' + dist + '</div>' + table + '</section>';
  }

  B.screens.health = {
    title: 'Asset health',
    render: function (params) {
      var pumps = sel.visiblePumps();
      var head = '<div class="page-head"><div><h1>Asset health and lifespan</h1><p>Health score, usage and indicative remaining life for each pump</p></div></div>';
      if (!pumps.length) return head + C.filterBar(0) + '<div class="card">' + C.noMatches() + '</div>';
      var p = pickPump(pumps, params.id || S.get().health.pumpId);
      this._pump = p.id;
      return head + C.filterBar(pumps.length) +
        '<div class="grid grid-1-1 start">' + pumpCard(p, pumps) + '<div class="stack">' + trendCard(p) + pumpInsights(p) + '</div></div>' + fleetCard(pumps, p);
    },
    mount: function (root) {
      var id = this._pump;
      var go = function (pid) { S.get().health.pumpId = pid; location.hash = '#/health/' + pid; };
      var s = root.querySelector('#hp-select');
      if (s) s.addEventListener('change', function () { go(s.value); });
      root.querySelectorAll('[data-pick]').forEach(function (tr) {
        tr.addEventListener('click', function () { go(tr.getAttribute('data-pick')); });
        tr.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(tr.getAttribute('data-pick')); } });
      });
      root.querySelectorAll('[data-band]').forEach(function (b) {
        b.addEventListener('click', function () { S.set({ health: { band: b.getAttribute('data-band'), page: 1 } }); });
      });
      var el = root.querySelector('#health-chart');
      var p = D.byId[id];
      if (!el || !p || p.isNew) return;
      var labels = [];
      for (var d = 0; d < D.SIGNAL_DAYS; d++) labels.push(U.fmtDateShort(D.signalDate(d)));
      var flat = function (v) { return labels.map(function () { return v; }); };
      B.charts.mount(el, function (t, base) {
        return { type: 'line', data: { labels: labels, datasets: [
          B.charts.line(t, 'Health score', p.healthTrend, t.c1, { fill: 'origin', backgroundColor: t.band }),
          B.charts.line(t, 'Good from', flat(70), t.good, { borderDash: [4, 4], borderWidth: 1.2, _hideTooltip: true }),
          B.charts.line(t, 'Critical below', flat(40), t.high, { borderDash: [4, 4], borderWidth: 1.2, _hideTooltip: true })
        ] }, options: base(t, { yMin: 0, yMax: 100 }) };
      });
    }
  };
})(window.BCH);
