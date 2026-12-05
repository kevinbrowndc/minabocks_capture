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
  gtag('config', id, {
    page_location: 'https://minabocks.com' + pages.get(route),
    page_referrer: referrer,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  const script = document.createElement('script');
  script.async = true;
  script.referrerPolicy = 'origin';
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
  document.head.appendChild(script);
})();
