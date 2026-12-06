(() => {
  'use strict';
  const host = location.hostname;
  if (host !== 'minabocks.com' && host !== 'www.minabocks.com') return;

  // Fail closed on alternate routes. Private proposals, dashboards, and the
  // encrypted viewer never initialize the Google script.
  const route = location.pathname.replace(/\/index\.html$/, '/').replace(/\/$/, '') || '/';
  const pages = new Map([
    ['/', '/'], ['/about', '/about/'], ['/sample-dashboard', '/sample-dashboard/'],
    ['/sample-proposal', '/sample-proposal/'], ['/success.html', '/success.html'],
    ['/404.html', '/404.html'],
  ]);
  if (!pages.has(route)) return;
  const optOutKey = 'minabocks.analytics.optout';
  function isOptedOut() {
    try { return localStorage.getItem(optOutKey) === '1'; } catch { return false; }
  }
  // The settings link never loads Analytics, even before a choice is made.
  if (route === '/' && location.search === '?analytics=preferences') {
    const panel = document.createElement('section');
    panel.setAttribute('aria-label', 'Analytics preferences');
    panel.style.cssText = 'position:fixed;z-index:10000;left:12px;right:12px;bottom:12px;margin:auto;max-width:420px;padding:20px;background:#211333;color:#f5f1ff;border:1px solid #9463ca;border-radius:12px;box-shadow:0 6px 30px #0009';
    const title = document.createElement('strong');
    title.textContent = 'Minabocks analytics';
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    const button = document.createElement('button');
    button.className = 'btn';
    button.type = 'button';
    const home = document.createElement('a');
    home.href = '/';
    home.style.marginLeft = '12px';
    home.textContent = 'Back to site';
    function render() {
      const off = isOptedOut();
      status.textContent = off ? 'Analytics is off in this browser.' : 'Visits in this browser are not opted out.';
      button.textContent = off ? 'Allow analytics' : 'Exclude this browser';
    }
    button.addEventListener('click', () => {
      try {
        if (isOptedOut()) localStorage.removeItem(optOutKey);
        else localStorage.setItem(optOutKey, '1');
        render();
      } catch {
        status.textContent = 'This browser blocked the setting. Try a regular browser tab.';
      }
    });
    panel.append(title, status, button, home);
    document.body.appendChild(panel);
    render();
    return;
  }
  if (isOptedOut()) return;
  if (navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || window.doNotTrack === '1') return;
  // Do not give a third-party tag access to unexpected URL parameters.
  const campaigns = new Set(['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'utm_id']);
  for (const [key, value] of new URLSearchParams(location.search)) {
    if (!campaigns.has(key) || !/^[a-z0-9_-]{1,64}$/i.test(value)) return;
  }
  if (location.hash && !document.getElementById(location.hash.slice(1))) return;

  // URLs and referrers can carry proposal names, invite parameters, or keys.
  // Send the known public page path and at most the referring site origin.
  let referrer = '';
  try {
    const from = new URL(document.referrer);
    if (from.protocol === 'https:' || from.protocol === 'http:') referrer = from.origin + '/';
  } catch {}
  const id = 'G-176RXLGY3V';
  const layer = window.dataLayer = window.dataLayer || [];
  function gtag() { layer.push(arguments); }
  window.gtag = gtag;
  gtag('js', new Date());
  const page = {
    page_location: 'https://minabocks.com' + pages.get(route),
    page_referrer: referrer,
  };
  gtag('set', page);
  gtag('config', id, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  gtag('event', 'page_view', {...page, send_to: id});
  const script = document.createElement('script');
  script.async = true;
  script.referrerPolicy = 'origin';
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
  document.head.appendChild(script);
})();
