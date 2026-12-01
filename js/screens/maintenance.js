/* ==========================================================================
   Screen 4 — Maintenance outlook
   Prioritised, sortable and filterable table: predicted issue, service
   window, trip risk (next 7 days), priority and probable cause.
   ========================================================================== */
(function (B) {
  'use strict';
  var U = B.util, C = B.ui, sel = B.sel, S = B.store, I = B.insights, esc = U.esc;
  B.screens = B.screens || {};

  var COLS = [
    { key: 'pump', label: 'Pump' },
    { key: 'issue', label: 'Predicted issue' },
    { key: 'window', label: 'When' },
    { key: 'risk', label: 'Trip risk · next 7 days' },
    { key: 'priority', label: 'Priority' },
    { key: 'last', label: 'Last serviced' },
    { key: 'cause', label: 'Probable cause', nosort: true }
  ];

  function lastT(p) { var l = B.assets.get(p.id).maintenance.lastService; return l ? l.getTime() : 0; }
  function riskSev(v) { return v >= 80 ? 'high' : v >= 40 ? 'medium' : v >= 20 ? 'low' : 'good'; }

  function sorter(key, dir) {
    var m = dir === 'asc' ? 1 : -1;
    return function (a, b) {
      // Pumps still collecting data always sit at the bottom.
      if (!a.o || !b.o) return !a.o && !b.o ? 0 : !a.o ? 1 : -1;
      var x, y;
      switch (key) {
        case 'pump': x = a.p.id; y = b.p.id; break;
        case 'issue': x = a.o.issue; y = b.o.issue; break;
        case 'window': x = a.o.windowDays; y = b.o.windowDays; break;
        case 'risk': x = a.o.tripRisk; y = b.o.tripRisk; break;
        case 'last': x = lastT(a.p); y = lastT(b.p); break;
        default:
          x = I.SEV_RANK[a.o.priority] * 1000 + a.o.tripRisk; y = I.SEV_RANK[b.o.priority] * 1000 + b.o.tripRisk;
      }
      return x < y ? -m : x > y ? m : a.p.id < b.p.id ? -1 : 1;
    };
  }

  B.screens.maintenance = {
    title: 'Maintenance outlook',
    render: function () {
      var st = S.get(), ms = st.maintenance, bch = st.role === 'bch';
      var pumps = sel.visiblePumps();
      var head = '<div class="page-head"><div><h1>Maintenance outlook</h1><p>Predicted issues and service windows, most urgent first</p></div></div>';
      if (!pumps.length) return head + C.filterBar(0) + '<div class="card">' + C.noMatches() + '</div>';

      var rows = pumps.map(function (p) { return { p: p, o: I.outlook(p) }; });
      var counts = { high: 0, medium: 0, low: 0 };
      rows.forEach(function (r) { if (r.o) counts[r.o.priority]++; });
      var q = ms.q.trim().toLowerCase();
      var shown = rows.filter(function (r) {
        if (ms.priority && (!r.o || r.o.priority !== ms.priority)) return false;
        if (q) {
          var hay = (r.p.id + ' ' + r.p.district + ' ' + r.p.zone + ' ' + r.p.vendorName + ' ' + (r.o ? r.o.issue + ' ' + r.o.cause : '')).toLowerCase();
          if (hay.indexOf(q) < 0) return false;
        }
        return true;
      }).sort(sorter(ms.sort, ms.dir));

      function chip(k, l, n) { return '<button class="chip" data-prio="' + k + '" aria-pressed="' + (ms.priority === k) + '">' + (k ? C.icon(k) : '') + l + (n !== undefined ? ' <span class="n">' + n + '</span>' : '') + '</button>'; }
      var toolbar = '<div class="card-h"><div><h2 id="mo-h">Prioritised outlook</h2><p>' + (ms.view === 'chart' ? 'Highest trip risk first · click a bar for details' : 'Click a column to sort · click a row for details') + '</p></div>' +
        '<div class="row" style="gap:12px"><div class="seg" role="group" aria-label="View"><button data-view="table" aria-pressed="' + (ms.view !== 'chart') + '">Table</button><button data-view="chart" aria-pressed="' + (ms.view === 'chart') + '">Chart</button></div><div class="chips" role="group" aria-label="Priority filter">' + chip('', 'All') + chip('high', 'High', counts.high) + chip('medium', 'Medium', counts.medium) + chip('low', 'Low', counts.low) + '</div>' +
        '<input class="input" id="mo-q" type="search" placeholder="Search pump, district, issue…" aria-label="Search" value="' + esc(ms.q) + '"></div></div>';

      var cols = COLS.slice();
      if (bch) cols.splice(1, 0, { key: 'vendor', label: 'Vendor', nosort: true });
      var thead = '<thead><tr>' + cols.map(function (c) {
        if (c.nosort) return '<th scope="col" class="' + (c.cls || '') + '">' + c.label + '</th>';
        var active = ms.sort === c.key;
        var aria = active ? (ms.dir === 'asc' ? 'ascending' : 'descending') : 'none';
        return '<th scope="col" class="' + (c.cls || '') + '" aria-sort="' + aria + '"><button class="sort-btn" data-sort="' + c.key + '">' + c.label + C.icon(active ? (ms.dir === 'asc' ? 'sortAsc' : 'sortDesc') : 'sort') + '</button></th>';
      }).join('') + '</tr></thead>';

      var pg = C.paginate(shown, ms.page, 8);
      var body = pg.items.map(function (r) {
        var p = r.p, o = r.o;
        if (!o) {
          return '<tr><td><span class="pid">' + p.id + '</span><span class="sub">' + esc(p.district) + ', ' + esc(p.zone) + '</span></td>' + (bch ? '<td>' + esc(p.vendorName) + '</td>' : '') +
            '<td colspan="' + (cols.length - (bch ? 2 : 1)) + '" class="note-row"><span class="row">' + C.icon('clock') + C.NOT_ENOUGH + '</span></td></tr>';
        }
        var href = o.insightId ? '#/insight/' + o.insightId : '#/assets/' + p.id;
        var rs = riskSev(o.tripRisk);
        return '<tr class="click" data-href="' + href + '" tabindex="0">' +
          '<td><span class="pid">' + p.id + '</span><span class="sub">' + esc(p.district) + ', ' + esc(p.zone) + '</span></td>' +
          (bch ? '<td class="nw">' + esc(p.vendorName) + '</td>' : '') +
          '<td><strong>' + esc(o.issue) + '</strong><span class="sub">Next service in ~' + p.serviceDays + ' days</span></td>' +
          '<td class="nw"><strong>' + esc(o.window) + '</strong></td>' +
          '<td><div class="risk"><div class="risk-bar"><span class="' + rs + '" style="width:' + o.tripRisk + '%"></span></div><b>' + o.tripRisk + '%</b></div></td>' +
          '<td class="nw">' + C.priorityBadge(o.priority) + '</td>' +
          '<td class="nw">' + esc(B.assets.get(p.id).maintenance.lastServiceLabel) + '</td>' +
          '<td>' + esc(o.cause) + '</td>' +
        '</tr>';
      }).join('');

      var chartRows = shown.filter(function (r) { return r.o; }).sort(function (x, y) { return y.o.tripRisk - x.o.tripRisk; }).slice(0, 10);
      if (ms.view === 'chart') {
        B.screens.maintenance._chartRows = chartRows;
      }
      var table = ms.view === 'chart'
        ? (chartRows.length ? '<div class="card-b"><div class="chart-box" id="mo-chart" style="height:' + (60 + chartRows.length * 34) + 'px" role="img" aria-label="Top pumps by trip risk"></div><div class="legend" style="margin-top:12px"><span><i style="background:var(--high)"></i>High priority</span><span><i style="background:var(--medium)"></i>Medium</span><span><i style="background:var(--low)"></i>Low</span></div></div>' : C.empty({ icon: 'search', title: 'No pumps match' }))
        : shown.length
        ? '<div class="table-wrap"><table class="table">' + thead + '<tbody>' + body + '</tbody></table></div>' + C.pager('maintenance', pg, 'pumps')
        : C.empty({ icon: 'search', title: 'No pumps match', body: 'Nothing in this view matches the search or priority filter.', action: '<button class="btn btn-sm" data-action="mo-reset">Reset table filters</button>' });

      return head + C.filterBar(pumps.length) +
        '<section class="card" id="mo-card" data-pager-anchor="mo-card" aria-labelledby="mo-h">' + toolbar + table +
        '<div class="card-f">Trip risk is the chance of a protection trip (overload, dry run, single phasing, voltage or temperature) in the next 7 days. Service windows assume the current daily run-hours continue.</div></section>';
    },
    mount: function (root) {
      var ms = S.get().maintenance;
      root.querySelectorAll('[data-sort]').forEach(function (b) {
        b.addEventListener('click', function () {
          var k = b.getAttribute('data-sort');
          var dir = ms.sort === k ? (ms.dir === 'asc' ? 'desc' : 'asc') : (k === 'pump' || k === 'issue' || k === 'window' ? 'asc' : 'desc');
          S.set({ maintenance: { sort: k, dir: dir, page: 1 } });
        });
      });
      root.querySelectorAll('[data-prio]').forEach(function (b) {
        b.addEventListener('click', function () { S.set({ maintenance: { priority: b.getAttribute('data-prio'), page: 1 } }); });
      });
      var qi = root.querySelector('#mo-q');
      if (qi) {
        qi.addEventListener('input', function () {
          var pos = qi.selectionStart;
          S.set({ maintenance: { q: qi.value, page: 1 } });
          var again = document.getElementById('mo-q');
          if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (e) { /* ignore */ } }
        });
      }
      root.querySelectorAll('[data-view]').forEach(function (b) {
        b.addEventListener('click', function () { S.set({ maintenance: { view: b.getAttribute('data-view') } }); });
      });
      var box = root.querySelector('#mo-chart');
      var rowsC = this._chartRows;
      if (box && rowsC) {
        B.charts.mount(box, function (t, base) {
          var o = base(t, { beginAtZero: true, ySuffix: '' });
          o.indexAxis = 'y';
          o.scales = {
            x: { min: 0, max: 100, grid: { color: t.grid }, border: { display: false }, ticks: { color: t.text, callback: function (v) { return v + '%'; } } },
            y: { grid: { display: false }, border: { display: false }, ticks: { color: t.text, font: { family: 'ui-monospace, SFMono-Regular, Menlo, monospace', size: 12, weight: '600' } } }
          };
          o.interaction = { mode: 'nearest', axis: 'y', intersect: false };
          o.plugins.tooltip.callbacks.label = function (ctx) { var r = rowsC[ctx.dataIndex]; return ' Trip risk ' + r.o.tripRisk + '% · ' + r.o.issue; };
          o.onClick = function (e, els) { if (els.length) { var r = rowsC[els[0].index]; location.hash = r.o.insightId ? '#/insight/' + r.o.insightId : '#/assets/' + r.p.id; } };
          o.onHover = function (e, els) { e.native.target.style.cursor = els.length ? 'pointer' : 'default'; };
          var col = { high: t.high, medium: t.medium, low: U.cssVar('--low') };
          return { type: 'bar', data: { labels: rowsC.map(function (r) { return r.p.id; }), datasets: [{ label: 'Trip risk', data: rowsC.map(function (r) { return r.o.tripRisk; }), backgroundColor: rowsC.map(function (r) { return col[r.o.priority]; }), borderRadius: 4, barThickness: 18 }] }, options: o };
        });
      }
      var rs = root.querySelector('[data-action="mo-reset"]');
      if (rs) rs.addEventListener('click', function () { S.set({ maintenance: { q: '', priority: '', page: 1 } }); });
    }
  };
})(window.BCH);
