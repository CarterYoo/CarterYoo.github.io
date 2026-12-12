// This module and its artwork are only requested after the secret sequence.
const sheet = document.createElement('link');
sheet.rel = 'stylesheet';
sheet.href = new URL('jackpot.css' + new URL(import.meta.url).search, import.meta.url);
const styled = new Promise(resolve => { sheet.onload = resolve; });
document.head.append(sheet);

const artwork = name => new URL('../../assets/jackpot/' + name + '.webp', import.meta.url).href;
const portrait = document.querySelector('.profile-picture');
const original = portrait.getAttribute('src');
const pictures = ['card', 'crest', 'guardians'].map(name => {
  const image = new Image();
  image.src = artwork(name);
  image.alt = '';
  return image;
});
const ready = Promise.all([styled, ...pictures.map(image => image.decode())]);

function leaderboard() {
  const { codex, claude } = JSON.parse(document.getElementById('token-activity-data').textContent);
  const dates = new Set([...Object.keys(codex), ...Object.keys(claude)]);
  const total = day => (codex[day] || 0) + (claude[day] || 0);
  const number = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });
  const date = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  return [...dates].sort((a, b) => total(b) - total(a)).slice(0, 3).map((day, index) =>
    `<span><i>#${index + 1}</i> ${date.format(new Date(day))} <b>${number.format(total(day))}</b></span>`
  ).join('');
}

const count = id => document.querySelectorAll('#' + id + ' article').length;
const marquee = document.createElement('div');
marquee.className = 'jp-marquee';
marquee.innerHTML = `
  <strong>VIP</strong>
  <span class="jp-reels"><b>6</b><b>7</b><b>6</b><b>7</b></span>
  <em>Research Jackpot!</em>
  <span class="jp-pop">Secret<br>mode!</span>`;
const panels = document.createElement('div');
panels.className = 'jp-panels';
panels.innerHTML = `
  <div class="jp-side">
    <div class="jp-art"><em>Gold rush!</em></div>
    <a href="#token-activity"><strong>Top token days</strong>${leaderboard()}<small>ChatGPT + Claude</small></a>
  </div>
  <div class="jp-side">
    <div class="jp-art"><em>Power up!</em></div>
    <div class="jp-checklist"><strong>VIP Checklist</strong>
      <a href="#publications">${count('publications')} Papers</a>
      <a href="#projects">${count('projects')} Projects</a>
      <a href="#honors">${count('honors')} Honors</a>
      <small>Explore them all!</small>
    </div>
  </div>`;
const counter = document.createElement('a');
counter.className = 'jp-counter';
counter.href = '#token-activity';
counter.innerHTML = '<em>Wow!</em><strong></strong><span>Lifetime tokens</span><i>View stats</i>';
counter.querySelector('strong').textContent = document.getElementById('token-lifetime-total').textContent;
const features = document.createElement('div');
features.className = 'jp-features';
features.innerHTML = `
  <a href="https://openai.com/codex/"><b>Codex</b> Fix bugs &amp; build features &#8599;</a>
  <a href="https://code.claude.com/docs/en/overview"><b>Claude Code</b> Edit files &amp; run commands &#8599;</a>`;
const reveal = document.createElement('div');
reveal.className = 'jp-reveal';
reveal.setAttribute('aria-hidden', 'true');
reveal.innerHTML = '<strong>6767</strong><em>Jackpot!</em>';
reveal.addEventListener('animationend', event => {
  if (event.target === reveal) reveal.remove();
});

let enabled = false;
export async function toggle() {
  enabled = !enabled;
  await ready;
  const root = document.documentElement;
  if (root.classList.contains('jackpot') === enabled) return;

  // Keep the same item in view if the theme changes halfway down the page.
  const anchor = window.scrollY > document.querySelector('.header').offsetHeight &&
    [...document.querySelectorAll('.docs-section h2, article, .timeline li, .token-card, .footer')]
      .find(item => item.getBoundingClientRect().bottom > 100);
  const before = anchor && anchor.getBoundingClientRect().top;
  root.classList.toggle('jackpot', enabled);
  if (enabled) {
    const header = document.querySelector('.header');
    header.prepend(marquee);
    header.querySelector('h1').append(pictures[1]);
    portrait.src = pictures[0].src;
    header.append(panels, counter);
    document.querySelector('.token-cards').after(features);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) document.body.append(reveal);
  } else {
    portrait.setAttribute('src', original);
    for (const item of [marquee, pictures[1], panels, counter, features, reveal]) item.remove();
  }
  if (anchor) window.scrollBy({ top: anchor.getBoundingClientRect().top - before, behavior: 'instant' });
}
