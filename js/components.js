/* ==========================================================================
   components.js — small HTML-string components shared by every screen.
   Severity is never shown by colour alone: each badge has an icon + label.
   ========================================================================== */
(function (B) {
  'use strict';
  var U = B.util, sel = B.sel, esc = U.esc;
  var C = (B.ui = {});

  /* --- Icons (inline SVG, stroke-based) --- */
  var P = {
    overview: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8V21h3.2l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.5-.6-.6-2.5z"/>',
    heart: '<path d="M3 12h4l2-5 4 10 2-5h6"/>',
    high: '<path d="M7.9 2h8.2L22 7.9v8.2L16.1 22H7.9L2 16.1V7.9z"/><path d="M12 8v5M12 16.5v.01"/>',
    medium: '<path d="M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4M12 17v.01"/>',
    low: '<circle cx="12" cy="12" r="9.5"/><path d="M12 11v5.5M12 7.5v.01"/>',
    good: '<circle cx="12" cy="12" r="9.5"/><path d="m8 12.5 2.8 2.8L16.5 9.5"/>',
    up: '<path d="M7 17 17 7M9 7h8v8"/>',
    down: '<path d="M7 7l10 10M17 9v8H9"/>',
    flat: '<path d="M5 12h14"/>',
    arrowLeft: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    sort: '<path d="m8 9 4-4 4 4M16 15l-4 4-4-4"/>',
    sortAsc: '<path d="m8 13 4-4 4 4"/>',
    sortDesc: '<path d="m8 11 4 4 4-4"/>',
    flask: '<path d="M9 3h6M10 3v6L4.5 18.5A2 2 0 0 0 6.2 21.5h11.6a2 2 0 0 0 1.7-3L14 9V3"/><path d="M7 15h10"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    spark: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
    info: '<circle cx="12" cy="12" r="9.5"/><path d="M12 11v5.5M12 7.5v.01"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z"/>',
    cloudOff: '<path d="m2 2 20 20"/><path d="M5.8 5.8A7 7 0 0 0 7 19h10.5M21.3 15.6A4.5 4.5 0 0 0 17.5 9h-1.3A7 7 0 0 0 9.7 4.2"/>',
    clock: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7v5l3 2"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    pump: '<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><circle cx="12" cy="12" r="8"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    gauge: '<path d="M12 14l4-4"/><path d="M3.3 19a10 10 0 1 1 17.4 0"/>',
    building: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 21v-4h6v4M8 7h2M14 7h2M8 11h2M14 11h2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>',
    filterX: '<path d="M3 4h18l-7 8.5V19l-4 2v-8.5z"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    chevLeft: '<path d="m15 6-6 6 6 6"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/>',
    send: '<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>',
    close: '<path d="M18 6 6 18M6 6l12 12"/>',
    pause: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
    play: '<path d="M7 5v14l12-7z"/>',
    cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
    wifi: '<path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M2 9a15 15 0 0 1 20 0"/><circle cx="12" cy="19.5" r="1"/>'
  };
  C.icon = function (name, cls) {
    return '<svg class="i ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (P[name] || '') + '</svg>';
  };

  var SEV_LABEL = { high: 'High', medium: 'Medium', low: 'Low' };
  C.sevLabel = function (s) { return SEV_LABEL[s] || s; };
  C.sevBadge = function (sev, suffix) {
    return '<span class="badge ' + sev + '">' + C.icon(sev) + SEV_LABEL[sev] + (suffix || '') + '</span>';
  };
  C.priorityBadge = function (sev) { return C.sevBadge(sev, ''); };
  C.bandBadge = function (score) {
    var b = sel.band(score);
    var ico = b.key === 'good' ? 'good' : b.key === 'watch' ? 'medium' : b.key === 'critical' ? 'high' : 'clock';
    return '<span class="badge ' + b.key + '">' + C.icon(ico) + b.label + '</span>';
  };
  C.bandTag = function (key, label) {
    var ico = key === 'good' ? 'good' : key === 'watch' ? 'medium' : key === 'critical' ? 'high' : 'clock';
    return '<span class="badge ' + key + '">' + C.icon(ico) + esc(label) + '</span>';
  };
  C.typeLabel = function (t) { return { anomaly: 'Anomaly', prediction: 'Prediction', correlation: 'Probable cause' }[t] || t; };
  C.catLabel = function (c) { return { consumption: 'Consumption', maintenance: 'Maintenance', lifespan: 'Lifespan' }[c] || c; };
  C.stateTag = function (s) {
    var label = { new: 'New', acknowledged: 'Acknowledged', resolved: 'Resolved' }[s];
    return '<span class="state ' + s + '">' + label + '</span>';
  };
  C.statusTag = function (status) {
    return '<span class="status ' + status.toLowerCase() + '">' + esc(status) + '</span>';
  };

  /* Trend arrow. `goodWhen` = 'up' | 'down' | 'neutral' decides colour; the
     arrow direction + signed number always carry the meaning too. */
  C.trend = function (val, goodWhen, suffix) {
    if (val === null || val === undefined || isNaN(val)) return '<span class="trend">' + U.DASH + '</span>';
    var r = Math.round(val);
    var dir = r > 0 ? 'up' : r < 0 ? 'down' : 'flat';
    var cls = '';
    if (goodWhen && goodWhen !== 'neutral' && dir !== 'flat') cls = dir + '-' + (dir === goodWhen ? 'good' : 'bad');
    var words = dir === 'up' ? 'up' : dir === 'down' ? 'down' : 'no change';
    return '<span class="trend ' + cls + '" title="Change vs last month">' + C.icon(dir) + U.fmtSigned(r) +
      (suffix ? suffix : '<span class="sr-only"> (' + words + ' vs last month)</span>') + '</span>';
  };

  /* Which way is “good” for each insight’s trend number. */
  C.trendGood = function (ins) {
    if (/Service due/.test(ins.title)) return 'neutral';
    if (ins.category === 'lifespan' && !/Frequent starts/.test(ins.title)) return 'up'; // health-type trends
    if (/voltage|Power factor|bore/i.test(ins.title)) return 'up';
    return 'down';
  };

  C.pumpMeta = function (p, withVendor) {
    return '<span>' + esc(p.district) + ', ' + esc(p.zone) + '</span>' +
      (withVendor ? '<span class="sep"></span><span>' + esc(p.vendorName) + '</span>' : '');
  };

  /* --- Insight card (row in a list) — kept deliberately light: severity,
         title, pump and trend. Detail lives on the insight page. --- */
  C.insightCard = function (ins) {
    var p = B.data.byId[ins.pumpId];
    var bch = B.store.get().role === 'bch';
    return '<a class="insight" href="#/insight/' + ins.id + '" data-insight="' + ins.id + '">' +
      '<span class="sev-icon ' + ins.severity + '">' + C.icon(ins.severity) + '<span class="sr-only">' + SEV_LABEL[ins.severity] + ' severity</span></span>' +
      '<div class="insight-main">' +
        '<div class="insight-title">' + esc(ins.title) + (ins.state !== 'new' ? ' ' + C.stateTag(ins.state) : '') + '</div>' +
        '<div class="insight-meta"><span class="insight-pid">' + ins.pumpId + '</span><span class="sep"></span>' +
          '<span>' + esc(p.district) + '</span>' + (bch ? '<span class="sep"></span><span>' + esc(p.vendorName) + '</span>' : '') +
          '<span class="sep"></span><span>' + C.catLabel(ins.category) + '</span></div>' +
      '</div>' +
      '<div class="insight-side">' + C.sevBadge(ins.severity) + C.trend(ins.trend, C.trendGood(ins), '<span class="trend-note">vs last month</span>') + '</div>' +
      '<span class="insight-go" aria-hidden="true">' + C.icon('chevron') + '</span>' +
    '</a>';
  };

  /* --- Pagination --- */
  C.paginate = function (list, page, per) {
    var pages = Math.max(1, Math.ceil(list.length / per));
    var pg = Math.min(Math.max(1, page || 1), pages);
    return { items: list.slice((pg - 1) * per, pg * per), page: pg, pages: pages, from: list.length ? (pg - 1) * per + 1 : 0, to: Math.min(pg * per, list.length), total: list.length };
  };
  /* key = store slice that owns the page (overview, consumption …) */
  C.pager = function (key, pg, noun) {
    if (pg.pages <= 1) return '';
    var btns = '';
    for (var i = 1; i <= pg.pages; i++) {
      btns += '<button class="pg-num" data-pager="' + key + '" data-page="' + i + '"' + (i === pg.page ? ' aria-current="page"' : '') + ' aria-label="Page ' + i + '">' + i + '</button>';
    }
    return '<nav class="pager" aria-label="Pagination">' +
      '<span class="pager-info">' + pg.from + '–' + pg.to + ' of ' + pg.total + ' ' + (noun || 'items') + '</span>' +
      '<div class="pager-btns">' +
        '<button class="pg-step" data-pager="' + key + '" data-page="' + (pg.page - 1) + '"' + (pg.page === 1 ? ' disabled' : '') + ' aria-label="Previous page">' + C.icon('chevLeft') + '</button>' +
        btns +
        '<button class="pg-step" data-pager="' + key + '" data-page="' + (pg.page + 1) + '"' + (pg.page === pg.pages ? ' disabled' : '') + ' aria-label="Next page">' + C.icon('chevron') + '</button>' +
      '</div></nav>';
  };

  /* --- KPI card --- */
  C.kpi = function (o) {
    var tag = o.href ? 'a' : 'div';
    return '<' + tag + ' class="card kpi"' + (o.href ? ' href="' + o.href + '"' : '') + ' data-kpi="' + (o.key || '') + '">' +
      '<div class="kpi-label"><span class="kpi-icon ' + (o.tone || '') + '">' + C.icon(o.icon) + '</span>' + esc(o.label) + '</div>' +
      '<div class="kpi-value">' + o.value + '</div>' +
      '<div class="kpi-sub">' + o.sub + '</div>' +
      (o.spark ? o.spark : '') +
    '</' + tag + '>';
  };

  /* Tiny SVG sparkline (no Chart.js needed). */
  C.spark = function (values, splitAt, color) {
    var v = values.filter(function (x) { return x !== null; });
    if (v.length < 2) return '';
    var min = Math.min.apply(null, v), max = Math.max.apply(null, v), w = 96, h = 32, n = values.length;
    var pts = values.map(function (x, i) { return [i / (n - 1) * w, h - 3 - ((x - min) / (max - min || 1)) * (h - 6)]; });
    var path = function (arr) { return arr.map(function (pt, i) { return (i ? 'L' : 'M') + pt[0].toFixed(1) + ' ' + pt[1].toFixed(1); }).join(''); };
    var a = splitAt ? pts.slice(0, splitAt) : pts, b = splitAt ? pts.slice(splitAt - 1) : [];
    return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true" preserveAspectRatio="none">' +
      '<path d="' + path(a) + '" fill="none" stroke="' + (color || 'var(--chart-1)') + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
      (b.length ? '<path d="' + path(b) + '" fill="none" stroke="' + (color || 'var(--chart-1)') + '" stroke-width="1.8" stroke-dasharray="3 3" stroke-linecap="round"/>' : '') +
    '</svg>';
  };

  /* --- Health gauge (semi-circle, 0–100, with bands) --- */
  C.gauge = function (score) {
    var b = sel.band(score);
    var cx = 120, cy = 120, r = 96;
    function pt(v) { var a = Math.PI * (1 - v / 100); return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; }
    function arc(v1, v2) { var p1 = pt(v1), p2 = pt(v2); return 'M' + p1[0].toFixed(2) + ' ' + p1[1].toFixed(2) + ' A' + r + ' ' + r + ' 0 0 1 ' + p2[0].toFixed(2) + ' ' + p2[1].toFixed(2); }
    var marker = pt(score);
    return '<svg class="gauge" viewBox="0 0 240 150" role="img" aria-label="Health score ' + score + ' out of 100, ' + b.label + '">' +
      '<path class="g-track" d="' + arc(0, 100) + '" stroke-width="18" fill="none" stroke-linecap="round"/>' +
      '<path class="g-band-critical" d="' + arc(0.5, 39.5) + '" stroke-width="18" fill="none"/>' +
      '<path class="g-band-watch" d="' + arc(40.5, 69.5) + '" stroke-width="18" fill="none"/>' +
      '<path class="g-band-good" d="' + arc(70.5, 99.5) + '" stroke-width="18" fill="none"/>' +
      (score > 0 ? '<path class="g-value ' + b.key + '" d="' + arc(0, score) + '" stroke-width="18" fill="none" stroke-linecap="round"/>' : '') +
      '<circle cx="' + marker[0].toFixed(1) + '" cy="' + marker[1].toFixed(1) + '" r="7" fill="var(--surface)" stroke="var(--text)" stroke-width="2.5"/>' +
      '<text class="g-num" x="120" y="112" text-anchor="middle">' + score + '</text>' +
      '<text class="g-of" x="120" y="134" text-anchor="middle">out of 100</text>' +
      '<text class="g-tick" x="20" y="146" text-anchor="middle">0</text>' +
      '<text class="g-tick" x="220" y="146" text-anchor="middle">100</text>' +
    '</svg>';
  };

  /* --- States --- */
  C.skeleton = function (kind) {
    if (kind === 'kpis') {
      return '<div class="grid grid-kpi">' + [1, 2, 3, 4].map(function () { return '<div class="skeleton sk-kpi"></div>'; }).join('') + '</div>';
    }
    if (kind === 'lines') {
      return '<div class="card-b">' + [90, 70, 80, 60, 75].map(function (w) { return '<div class="skeleton sk-line" style="width:' + w + '%"></div>'; }).join('') + '</div>';
    }
    return '<div class="skeleton sk-block"></div>';
  };
  C.pageSkeleton = function () {
    return '<div aria-busy="true" aria-live="polite"><span class="sr-only">Loading…</span>' +
      '<div class="skeleton sk-line" style="width:220px;height:24px;margin-bottom:12px"></div>' +
      '<div class="skeleton sk-line" style="width:360px;margin-bottom:24px"></div>' +
      C.skeleton('kpis') + '<div class="grid grid-2-1 mt3"><div class="skeleton sk-block"></div><div class="skeleton sk-block"></div></div></div>';
  };
  C.empty = function (o) {
    return '<div class="empty" role="status"><div class="ico">' + C.icon(o.icon || 'inbox') + '</div><h3>' + esc(o.title) + '</h3>' +
      (o.body ? '<p>' + esc(o.body) + '</p>' : '') + (o.action || '') + '</div>';
  };
  C.error = function (o) {
    o = o || {};
    return '<div class="error-state" role="alert"><div class="ico">' + C.icon('cloudOff') + '</div><h3>' + esc(o.title || 'We couldn’t load predictions') + '</h3>' +
      '<p>' + esc(o.body || 'Something went wrong while fetching the latest insights. Your data is safe; please try again in a moment.') + '</p>' +
      '<button class="btn btn-sm" data-action="retry">' + C.icon('refresh') + 'Try again</button></div>';
  };
  C.NOT_ENOUGH = 'Not enough data to generate predictions yet. Insights appear after about 7 days of readings.';
  C.notEnoughData = function (p, inline) {
    var days = p ? ' ' + p.id + ' has ' + p.dataDays + ' ' + U.plural(p.dataDays, 'day') + ' of readings so far.' : '';
    return '<div class="notice' + (inline ? ' inline' : '') + '" role="status"><div class="ico">' + C.icon('clock') + '</div><div><h3>Collecting data</h3><p>' + C.NOT_ENOUGH + days + '</p></div></div>';
  };
  C.noMatches = function () {
    return C.empty({ icon: 'filterX', title: 'No pumps match these filters', body: 'Try a different zone, district or status, or clear the filters to see every pump in your view.', action: '<button class="btn btn-sm" data-action="clear-filters">Clear filters</button>' });
  };

  /* --- Filter bar (Zone, District, Status + Vendor for BCH) --- */
  C.filterBar = function (count) {
    var st = B.store.get(), f = st.filters, D = B.data;
    var districts = D.DISTRICTS.filter(function (d) { return !f.zone || d.zone === f.zone; });
    function opts(list, val, all) {
      return '<option value="">' + all + '</option>' + list.map(function (x) {
        var v = typeof x === 'string' ? x : x.value, l = typeof x === 'string' ? x : x.label;
        return '<option value="' + esc(v) + '"' + (v === val ? ' selected' : '') + '>' + esc(l) + '</option>';
      }).join('');
    }
    var anyFilter = f.zone || f.district || f.status || f.vendor;
    return '<div class="filterbar" role="group" aria-label="Filters">' +
      (st.role === 'bch' ? '<label class="field"><span>Vendor</span><select class="select" data-filter="vendor">' + opts(D.VENDORS.map(function (v) { return { value: v.id, label: v.name }; }), f.vendor, 'All vendors') + '</select></label>' : '') +
      '<label class="field"><span>Zone</span><select class="select" data-filter="zone">' + opts(D.ZONES, f.zone, 'All zones') + '</select></label>' +
      '<label class="field"><span>District</span><select class="select" data-filter="district">' + opts(districts.map(function (d) { return d.name; }), f.district, 'All districts') + '</select></label>' +
      '<label class="field"><span>Status</span><select class="select" data-filter="status">' + opts(['Running', 'Stopped', 'Offline'], f.status, 'All statuses') + '</select></label>' +
      (anyFilter ? '<button class="btn btn-ghost btn-sm" data-action="clear-filters" style="margin-bottom:2px">Clear</button>' : '') +
      '<div class="scope">' + C.icon(st.role === 'bch' ? 'building' : 'user') + '<span><strong>' + count + '</strong> ' + U.plural(count, 'pump') + ' · ' + esc(sel.scopeLabel()) + '</span></div>' +
    '</div>';
  };

  C.toast = function (msg) {
    var t = document.getElementById('toast');
    t.innerHTML = C.icon('check') + esc(msg);
    t.classList.add('show');
    clearTimeout(C._tt);
    C._tt = setTimeout(function () { t.classList.remove('show'); }, 2200);
  };
})(window.BCH);
