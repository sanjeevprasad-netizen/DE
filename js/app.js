/* ==========================================================================
   app.js — sign-in gate, shell (sidebar + top bar), hash router and
   global event handling. The signed-in account decides the role.
   ========================================================================== */
(function (B) {
  'use strict';
  var U = B.util, C = B.ui, S = B.store, sel = B.sel, D = B.data, esc = U.esc;

  var NAV = [
    { route: 'overview', label: 'Overview', icon: 'overview' },
    { route: 'consumption', label: 'Consumption', icon: 'bolt' },
    { route: 'maintenance', label: 'Maintenance outlook', icon: 'wrench' },
    { route: 'assets', label: 'Assets', icon: 'pump' }
  ];
  var shellBuilt = false;

  function parse() {
    var h = (location.hash || '#/overview').replace(/^#\/?/, '').split('/');
    var name = h[0] || 'overview';
    if (name === 'health') name = 'assets'; // old links keep working
    if (!B.screens[name]) name = 'overview';
    return { name: name, params: { id: h[1] ? decodeURIComponent(h[1]) : '', sub: h[2] ? decodeURIComponent(h[2]) : '' } };
  }

  /* ---------- Sign-in ---------- */
  function showLogin() {
    B.charts.destroyAll();
    shellBuilt = false;
    document.title = 'Sign in · AI Predictive Insights';
    var root = document.getElementById('root');
    root.innerHTML = B.login.render();
    B.chat.reset();
    B.login.mount(root, function (user) {
      B.auth.save(user);
      if (!/^#\/(overview|consumption|maintenance|assets|health|insight)/.test(location.hash)) history.replaceState(null, '', '#/overview');
      S.signIn(user); // emits → render() builds the shell
    });
  }

  function signOut() {
    B.auth.save(null);
    history.replaceState(null, '', '#/overview');
    S.signOut();
  }

  /* ---------- Shell ---------- */
  function shell() {
    document.getElementById('root').innerHTML =
      '<div class="app">' +
        '<header class="topbar" id="topbar"></header>' +
        '<main class="content" id="view" tabindex="-1"></main>' +
      '</div>' +
      '<div class="toast" id="toast" role="status" aria-live="polite"></div>';
    shellBuilt = true;
    B.chat.mount(document.getElementById('root'));
  }

  function navLinks(route) {
    return NAV.map(function (n) {
      var active = route === n.route || (route === 'insight' && n.route === 'overview');
      return '<a href="#/' + n.route + '"' + (active ? ' aria-current="page"' : '') + ' title="' + n.label + '">' + C.icon(n.icon) + '<span class="label">' + n.label + '</span></a>';
    }).join('');
  }

  function renderTopbar(route) {
    var u = S.get().user;
    var initials = u.role === 'bch' ? 'BO' : 'V' + u.name.slice(-1);
    document.getElementById('topbar').innerHTML =
      '<a class="brand" href="#/overview" aria-label="AI Predictive Insights home"><span class="brand-mark">' + C.icon('spark') + '</span><span class="brand-text"><span class="brand-name">AI Predictive Insights</span><span class="brand-sub">BCH IoT Platform</span></span></a>' +
      '<nav class="topnav" aria-label="Main navigation">' + navLinks(route) + '</nav>' +
      '<div class="spacer"></div>' +
      '<div class="user-chip">' +
        '<span class="avatar ' + u.role + '" aria-hidden="true">' + initials + '</span>' +
        '<span class="user-text"><strong>' + esc(u.name) + '</strong><span>' + esc(u.role === 'bch' ? 'Officer · all vendors' : 'Vendor account') + '</span></span>' +
        '<button class="btn btn-ghost btn-sm" id="sign-out">' + C.icon('logout') + '<span class="so-label">Sign out</span></button>' +
      '</div>';
    document.getElementById('sign-out').addEventListener('click', signOut);
  }

  /* ---------- Render ---------- */
  var loadingTimer = null;
  function render(opts) {
    opts = opts || {};
    clearTimeout(loadingTimer);
    if (B.live) B.live.stop(); // stop any per-second chart before re-rendering
    if (!S.get().user) { showLogin(); return; }
    if (!shellBuilt) { shell(); opts.skeleton = true; }
    var r = parse();
    var view = document.getElementById('view');
    var screen = B.screens[r.name];
    B.charts.destroyAll();
    renderTopbar(r.name);
    document.title = screen.title + ' · AI Predictive Insights';

    if (opts.skeleton) {
      view.innerHTML = C.pageSkeleton();
      loadingTimer = setTimeout(function () { render(); }, 320);
      return;
    }
    try {
      view.innerHTML = screen.render(r.params);
      screen.mount(view, r.params);
    } catch (e) {
      view.innerHTML = '<div class="page-head"><div><h1>' + esc(screen.title) + '</h1></div></div>' + C.error();
      if (window.console && console.warn) console.warn(e);
    }
  }

  /* ---------- Global delegation ---------- */
  function bindGlobal() {
    document.addEventListener('change', function (e) {
      var f = e.target.getAttribute && e.target.getAttribute('data-filter');
      if (!f) return;
      var patch = {};
      patch[f] = e.target.value;
      if (f === 'zone') {
        var cur = S.get().filters.district;
        var ok = D.DISTRICTS.some(function (d) { return d.name === cur && (!e.target.value || d.zone === e.target.value); });
        if (!ok) patch.district = '';
      }
      S.setFilters(patch);
    });
    document.addEventListener('click', function (e) {
      var a = e.target.closest('[data-action]');
      if (a) {
        var act = a.getAttribute('data-action');
        if (act === 'clear-filters') { S.resetFilters(); return; }
        if (act === 'retry') { render({ skeleton: true }); return; }
        if (act === 'back' && B.navDepth > 0) { e.preventDefault(); history.back(); return; }
      }
      var pg = e.target.closest('[data-page]');
      if (pg && !pg.disabled) {
        var patch = {};
        patch[pg.getAttribute('data-pager')] = { page: +pg.getAttribute('data-page') };
        S.set(patch);
        var anchor = document.getElementById(pg.closest('[data-pager-anchor]') ? pg.closest('[data-pager-anchor]').getAttribute('data-pager-anchor') : '');
        if (anchor && anchor.getBoundingClientRect().top < 64) anchor.scrollIntoView({ block: 'start' });
        return;
      }
      var tr = e.target.closest('tr[data-href]');
      if (tr && tr.getAttribute('data-href').length > 3) location.hash = tr.getAttribute('data-href');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var tr = e.target.closest && e.target.closest('tr[data-href]');
      if (tr) location.hash = tr.getAttribute('data-href');
    });
    var lastScreen = parse().name;
    window.addEventListener('hashchange', function () {
      B.navDepth = (B.navDepth || 0) + 1;
      var now = parse().name;
      render({ skeleton: now !== lastScreen || now === 'insight' });
      lastScreen = now;
      window.scrollTo(0, 0);
      var v = document.getElementById('view');
      if (v) v.focus({ preventScroll: true });
    });
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      var re = function () { if (S.get().user) render(); };
      if (mq.addEventListener) mq.addEventListener('change', re); else if (mq.addListener) mq.addListener(re);
    }
    S.on(function () { render(); });
  }

  function start() {
    bindGlobal();
    var user = B.auth.restore();
    if (user) S.signIn(user); else render();
  }

  /* Chart.js comes from the CDN; if that fails (offline), fall back to the
     bundled copy in /vendor. If both fail, charts show a friendly note. */
  B.boot = function () {
    if (window.Chart) return start();
    var s = document.createElement('script');
    s.src = 'vendor/chart.umd.js?v=11';
    s.onload = start;
    s.onerror = start;
    document.head.appendChild(s);
  };
})(window.BCH);
