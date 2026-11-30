/* ==========================================================================
   Screen 1 — Overview
   KPIs, latest insights (sorted by severity), BCH “By vendor” comparison.
   ========================================================================== */
(function (B) {
  'use strict';
  var U = B.util, C = B.ui, sel = B.sel, S = B.store, esc = U.esc;
  B.screens = B.screens || {};

  function kpis(pumps) {
    var k = sel.kpis(pumps);
    var fleet = B.series.build(k.livePumps, 'week');
    var sparkVals = fleet.actual.concat(fleet.mean);
    var hBand = sel.band(k.avgHealth);
    return '<div class="grid grid-kpi">' +
      C.kpi({
        key: 'forecast', href: '#/consumption', icon: 'bolt', label: 'Forecast consumption',
        value: U.fmtNum(k.forecast30) + '<small>kWh</small>',
        sub: C.trend(k.forecastChange, 'neutral') + '<span>next 30 days vs last 30</span>',
        spark: C.spark(sparkVals, fleet.actual.length)
      }) +
      C.kpi({
        key: 'atrisk', href: '#/maintenance', icon: 'high', tone: k.atRisk.length ? 'high' : 'good', label: 'At-risk pumps',
        value: k.atRisk.length + '<small>of ' + k.livePumps.length + '</small>',
        sub: k.atRisk.length ? '<span>' + k.atRisk.map(function (p) { return p.id; }).join(', ') + ' · trip risk ≥ 60% or Critical health</span>' : '<span>No pumps at risk right now</span>'
      }) +
      C.kpi({
        key: 'service', href: '#/maintenance', icon: 'calendar', tone: k.serviceDue.length ? 'medium' : 'good', label: 'Service due soon',
        value: k.serviceDue.length + '<small>' + U.plural(k.serviceDue.length, 'pump') + '</small>',
        sub: '<span>within the next 14 days</span>'
      }) +
      C.kpi({
        key: 'health', href: '#/health', icon: 'heart', tone: hBand.key === 'good' ? 'good' : hBand.key === 'watch' ? 'medium' : 'high', label: 'Average health score',
        value: (k.avgHealth === null ? U.DASH : k.avgHealth) + '<small>/ 100</small>',
        sub: C.bandBadge(k.avgHealth) + C.trend(U.pctChange(k.avgHealth, k.avgHealthPrev), 'up') + '<span>vs last month</span>'
      }) +
    '</div>';
  }

  function insightsCard(pumps) {
    var st = S.get().overview;
    var all = sel.insightsFor(pumps);
    var byCat = st.category ? all.filter(function (i) { return i.category === st.category; }) : all;
    var open = byCat.filter(function (i) { return i.state !== 'resolved'; });
    var resolved = byCat.filter(function (i) { return i.state === 'resolved'; });
    var list = st.tab === 'open' ? open : st.tab === 'resolved' ? resolved : byCat;
    function tab(key, label, n) { return '<button data-tab="' + key + '" aria-pressed="' + (st.tab === key) + '">' + label + ' <span class="muted num">' + n + '</span></button>'; }
    function chip(key, label) { return '<button class="chip" data-cat="' + key + '" aria-pressed="' + (st.category === key) + '">' + label + '</button>'; }
    var emptyMsg = st.tab === 'resolved'
      ? { icon: 'check', title: 'Nothing resolved yet', body: 'Insights you mark as resolved will appear here.' }
      : { icon: 'good', title: 'No open insights', body: 'Everything in this view looks normal. New insights appear here as soon as they are detected.' };
    var pg = C.paginate(list, st.page, 5);
    return '<section class="card" id="li-card" data-pager-anchor="li-card" aria-labelledby="li-h">' +
      '<div class="card-h"><div><h2 id="li-h">Latest insights</h2><p>Most urgent first</p></div>' +
        '<div class="seg" role="group" aria-label="Insight state">' + tab('open', 'Open', open.length) + tab('resolved', 'Resolved', resolved.length) + tab('all', 'All', byCat.length) + '</div></div>' +
      '<div class="card-b tight" style="border-bottom:1px solid var(--border)"><div class="chips" role="group" aria-label="Category">' +
        chip('', 'All categories') + chip('consumption', 'Consumption') + chip('maintenance', 'Maintenance') + chip('lifespan', 'Lifespan') + '</div></div>' +
      (list.length ? '<div class="insight-list">' + pg.items.map(C.insightCard).join('') + '</div>' + C.pager('overview', pg, 'insights') : C.empty(emptyMsg)) +
    '</section>';
  }

  B.screens.overview = {
    title: 'Overview',
    render: function () {
      var pumps = sel.visiblePumps();
      var head = '<div class="page-head"><div><h1>Overview</h1><p>AI predictions for electricity use, maintenance and asset life · data as of ' + U.fmtDate(U.TODAY) + '</p></div></div>';
      if (!pumps.length) return head + C.filterBar(0) + '<div class="card">' + C.noMatches() + '</div>';
      return head + C.filterBar(pumps.length) +
        '<div class="stack">' + kpis(pumps) + insightsCard(pumps) + '</div>';
    },
    mount: function (root) {
      root.querySelectorAll('[data-tab]').forEach(function (b) {
        b.addEventListener('click', function () { S.set({ overview: { tab: b.getAttribute('data-tab'), page: 1 } }); });
      });
      root.querySelectorAll('[data-cat]').forEach(function (b) {
        b.addEventListener('click', function () { S.set({ overview: { category: b.getAttribute('data-cat'), page: 1 } }); });
      });
    }
  };
})(window.BCH);
