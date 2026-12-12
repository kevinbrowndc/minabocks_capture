(() => {
  const header = document.querySelector('[data-mb-header]');
  if (!header) return;
  const toggle = header.querySelector('.mb-menu-toggle');
  const nav = header.querySelector('.mb-site-nav');
  const groups = [...nav.querySelectorAll('.mb-nav-group')];
  const mobile = matchMedia('(max-width: 900px)');
  const closeGroups = () => groups.forEach(group => { group.open = false; });
  function setDrawer(open, returnFocus = false) {
    header.toggleAttribute('data-mb-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    if (!open) closeGroups();
    if (returnFocus && mobile.matches) toggle.focus();
  }
  toggle.hidden = false;
  header.dataset.mbReady = '';
  toggle.addEventListener('click', () => setDrawer(!header.hasAttribute('data-mb-open')));
  mobile.addEventListener('change', () => setDrawer(false));
  groups.forEach(group => group.addEventListener('toggle', () => {
    if (group.open) groups.filter(other => other !== group).forEach(other => { other.open = false; });
  }));
  nav.addEventListener('click', event => {
    if (mobile.matches && event.target.closest('a')) setDrawer(false);
  });
  header.addEventListener('focusout', event => {
    if (!mobile.matches && !header.contains(event.relatedTarget)) closeGroups();
  });
  document.addEventListener('click', event => {
    if (!header.contains(event.target)) {
      const returnFocus = mobile.matches && header.hasAttribute('data-mb-open') && nav.contains(document.activeElement);
      setDrawer(false, returnFocus);
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const inGroup = document.activeElement?.closest('.mb-nav-group[open]');
    if (inGroup) {
      inGroup.open = false;
      inGroup.querySelector('summary').focus();
    } else if (mobile.matches && header.hasAttribute('data-mb-open')) {
      setDrawer(false, true);
    } else {
      closeGroups();
    }
  });
})();
