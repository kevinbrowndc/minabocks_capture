(() => {
  'use strict';
  const host = location.hostname;
  if (host !== 'minabocks.com' && host !== 'www.minabocks.com') return;
  if (navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || window.doNotTrack === '1') return;

  // Fail closed on alternate routes. Private proposals, dashboards, and the
  // encrypted viewer never initialize the Google script.
  const route = location.pathname.replace(/\/index\.html$/, '/').replace(/\/$/, '') || '/';
  const pages = new Map([
    ['/', '/'], ['/about', '/about/'], ['/sample-dashboard', '/sample-dashboard/'],
    ['/sample-proposal', '/sample-proposal/'], ['/success.html', '/success.html'],
    ['/404.html', '/404.html'],
  ]);
  if (!pages.has(route)) return;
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
