/* ==========================================================================
   Login — static sign-in page (formality for the demo).
   The account decides the role and which pumps are visible.
   ========================================================================== */
(function (B) {
  'use strict';
  var C = B.ui;

  B.login = {
    render: function () {
      return '<div class="login">' +
        '<section class="login-hero" aria-hidden="true">' +
          '<div class="brand"><span class="brand-mark">' + C.icon('spark') + '</span><div><div class="brand-name">AI Predictive Insights</div><div class="brand-sub">BCH IoT Platform</div></div></div>' +
          '<div class="login-hero-copy">' +
            '<h2>Spot pump problems before they stop the water.</h2>' +
            '<p>Forecasts, early warnings and health scores for every monitored pump, in plain language.</p>' +
            '<ul class="login-points">' +
              '<li><span>' + C.icon('bolt') + '</span><div><strong>Electricity forecasts</strong><p>See next month’s use and spot pumps using more than usual.</p></div></li>' +
              '<li><span>' + C.icon('wrench') + '</span><div><strong>Maintenance outlook</strong><p>Know which pumps are likely to trip or need a service soon.</p></div></li>' +
              '<li><span>' + C.icon('heart') + '</span><div><strong>Asset health</strong><p>Track each pump’s health and how long it is likely to last.</p></div></li>' +
            '</ul>' +
          '</div>' +
          '<p class="login-foot">BCH IoT · Phase 2</p>' +
        '</section>' +
        '<section class="login-panel">' +
          '<form class="login-card" id="login-form" novalidate>' +
            '<div class="login-mobile-brand"><span class="brand-mark">' + C.icon('spark') + '</span><span class="brand-name">AI Predictive Insights</span></div>' +
            '<h1>Sign in</h1>' +
            '<p class="muted">Use your BCH IoT account to continue.</p>' +
            '<label class="field"><span>Email</span><input class="input plain" id="login-email" type="email" autocomplete="username" placeholder="name@company.com" required></label>' +
            '<label class="field"><span>Password</span><div class="pw-wrap"><input class="input plain" id="login-pw" type="password" autocomplete="current-password" placeholder="Enter your password" required>' +
              '<button type="button" class="pw-toggle" id="pw-toggle" aria-label="Show password" aria-pressed="false">' + C.icon('eye') + '</button></div></label>' +
            '<div class="login-error" id="login-error" role="alert"></div>' +
            '<button class="btn btn-primary btn-block" type="submit" id="login-btn">Sign in</button>' +
            '<p class="login-help">Forgot your password? Contact your BCH administrator.</p>' +
          '</form>' +
        '</section>' +
      '</div>';
    },
    mount: function (root, onSuccess) {
      var form = root.querySelector('#login-form');
      var email = root.querySelector('#login-email');
      var pw = root.querySelector('#login-pw');
      var err = root.querySelector('#login-error');
      var btn = root.querySelector('#login-btn');
      var tog = root.querySelector('#pw-toggle');
      email.focus();
      tog.addEventListener('click', function () {
        var show = pw.type === 'password';
        pw.type = show ? 'text' : 'password';
        tog.setAttribute('aria-pressed', String(show));
        tog.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      });
      [email, pw].forEach(function (i) { i.addEventListener('input', function () { err.textContent = ''; i.removeAttribute('aria-invalid'); }); });
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!email.value.trim() || !pw.value) {
          err.textContent = 'Enter your email and password.';
          (email.value.trim() ? pw : email).setAttribute('aria-invalid', 'true');
          return;
        }
        var user = B.auth.check(email.value, pw.value);
        if (!user) {
          err.textContent = 'That email and password don’t match an account.';
          pw.setAttribute('aria-invalid', 'true');
          pw.select();
          return;
        }
        btn.disabled = true;
        btn.textContent = 'Signing in…';
        setTimeout(function () { onSuccess(user); }, 450);
      });
    }
  };
})(window.BCH);
