/* Accessible navigation for the retained academic template. */
(() => {
  const nav = document.querySelector('.navbar');
  if (!nav) return;
  const links = [...nav.querySelectorAll('a[href^="#"]')];
  const sections = links.map(link => document.querySelector(link.hash)).filter(Boolean);
  const main = document.getElementById('main-content');
  const headings = [...main.querySelectorAll('.docs-section h2')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ribbon = document.createElement('canvas');
  ribbon.className = 'section-ribbon';
  ribbon.setAttribute('aria-hidden', 'true');
  const ctx = ribbon.getContext('2d');
  let width, height;

  // Keep the weave in the margin. The canvas only covers one viewport.
  function sizeRibbon() {
    if (!ctx || reduced.matches || headings.length < 2) {
      ribbon.remove();
      return;
    }
    const margin = main.getBoundingClientRect().left;
    width = Math.min(176, margin);
    height = window.innerHeight;
    const scale = Math.min(devicePixelRatio, 2);
    ribbon.width = width * scale;
    ribbon.height = height * scale;
    ribbon.style.width = width + 'px';
    ribbon.style.height = height + 'px';
    ribbon.style.left = (margin - width) + 'px';
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (!ribbon.isConnected) main.prepend(ribbon);
  }

  function drawRibbon() {
    if (!ribbon.isConnected || document.documentElement.classList.contains('jackpot')) return;
    const knots = headings.map(h => h.getBoundingClientRect()).filter(box => box.height)
      .map(box => box.top + box.height / 2);
    const start = knots[0] - 96;
    const end = knots.at(-1);
    ctx.clearRect(0, 0, width, height);
    if (end < 0 || start >= height) return;

    const center = width * 0.53;
    const strands = Math.max(2, Math.round(width / 10));
    const focus = height * 0.37;
    const phase = window.scrollY * 0.002;
    const points = [];
    for (let y = Math.max(0, start); y <= Math.min(height + 5, end); y += 5) {
      // Both colors converge at the actual heading positions, even as images load.
      let gap = 120;
      for (const knot of knots) gap = Math.min(gap, Math.abs(y - knot));
      const spread = Math.sin(gap / 120 * Math.PI / 2);
      points.push({ y, spread, angle: (y - start) * 0.009 + phase });
    }
    for (const [layer, color] of ['#078596', '#df7842'].entries()) {
      const ink = ctx.createLinearGradient(0, 0, 0, height);
      ink.addColorStop(0, color + '20');
      ink.addColorStop(focus / height, color + '99');
      ink.addColorStop(1, color + '30');
      ctx.strokeStyle = ink;
      ctx.fillStyle = ink;
      ctx.lineWidth = 0.75;
      for (let i = 0; i < strands; i++) {
        const s = 2 * i / (strands - 1) - 1;
        const beads = width > 58 && i % 4 === 0;
        const offset = 3 * i + 8 * layer - 0.8 * start;
        ctx.beginPath();
        for (const { y, spread, angle } of points) {
          const a = angle + layer * 2.5;
          const twist = s * Math.sin(1.4 * a + 0.75 * s);
          const x = center + width * spread * (0.24 * Math.sin(a) + 0.14 * twist);
          ctx.lineTo(x, y);
          if (beads) {
            const distance = (y + offset) % 34;
            if (distance < 5) ctx.fillRect(x - 0.8, y - distance - 0.8, 1.6, 1.6);
          }
        }
        if (end <= height) ctx.lineTo(center, end);
        ctx.stroke();
      }
    }
    if (knots[0] > 0) {
      const fade = ctx.createLinearGradient(0, start, 0, knots[0]);
      fade.addColorStop(0, 'white');
      fade.addColorStop(1, 'transparent');
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = fade;
      ctx.fillRect(0, 0, width, knots[0]);
      ctx.globalCompositeOperation = 'source-over';
    }
    for (const y of knots) {
      if (y < 0 || y > height) continue;
      const glow = Math.max(0, 1 - Math.abs(y - focus) / (height * 0.38));
      ctx.beginPath();
      ctx.arc(center, y, Math.min(width / 8, 3.5) + glow, 0, Math.PI * 2);
      ctx.fillStyle = '#078596';
      ctx.strokeStyle = 'white';
      ctx.lineWidth = 2;
      ctx.shadowBlur = glow * 14;
      ctx.shadowColor = '#078596';
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.stroke();
    }
  }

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
    drawRibbon();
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
  function resize() {
    sizeRibbon();
    updateNavigation();
  }
  window.addEventListener('resize', resize);
  reduced.addEventListener('change', resize);
  new ResizeObserver(updateNavigation).observe(main);
  resize();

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
