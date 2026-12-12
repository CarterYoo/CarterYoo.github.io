/* Accessible navigation for the retained academic template. */
(() => {
  const nav = document.querySelector('.navbar');
  if (!nav) return;
  const links = [...nav.querySelectorAll('a[href^="#"]')];
  const sections = links.map(link => document.querySelector(link.hash)).filter(Boolean);
  const main = document.getElementById('main-content');
  let queued = false;
  function updateNavigation() {
    queued = false;
    const offset = nav.getBoundingClientRect().height + 35;
    let current = sections[0];
    for (const section of sections) {
      if (!section.hidden && section.getBoundingClientRect().top <= offset) current = section;
    }
    const lastSection = sections[sections.length - 1];
    if (lastSection?.id === 'token-activity' && !lastSection.hidden &&
        window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1) {
      current = lastSection;
    }
    for (const link of links) {
      const active = link.hash === '#' + current.id;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  window.addEventListener('scroll', () => {
    if (!queued) { queued = true; requestAnimationFrame(updateNavigation); }
  }, { passive: true });
  window.addEventListener('resize', updateNavigation);
  new ResizeObserver(updateNavigation).observe(main);
  updateNavigation();

  if (!document.getElementById('token-activity')) return;
  const theme = new URL('jackpot.js', document.currentScript.src);
  theme.search = new URL(document.currentScript.src).search;
  let matched = 0;
  window.addEventListener('blur', () => { matched = 0; });
  window.addEventListener('keydown', event => {
    if (event.repeat) return;
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || event.isComposing ||
        event.target.isContentEditable || event.target.matches?.('input:not([type=range]), textarea, select')) {
      matched = 0;
      return;
    }
    const digit = /^Numpad[67]$/.test(event.code) ? event.code.at(-1) : event.key;
    matched = digit === '6767'[matched] ? matched + 1 : Number(digit === '6');
    if (matched === 4) {
      matched = 0;
      import(theme.href).then(module => module.toggle());
    }
  });
})();
