(() => {
  const section = document.getElementById('token-activity');
  if (!section) return;

  const { asOf, codex, claude, earlier, codexProfile } = JSON.parse(document.getElementById('token-activity-data').textContent);
  const reports = { codex, claude };
  const weeks = 36;
  const dayMs = 86400000;
  const lastDay = new Date(asOf + 'T00:00:00Z');
  const start = lastDay.getTime() - ((weeks - 1) * 7 + lastDay.getUTCDay()) * dayMs;
  const days = Array.from({ length: weeks * 7 }, (_, index) => new Date(start + index * dayMs));
  const whole = new Intl.NumberFormat('en-US');
  const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
  const profileNumber = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });
  const dateLabel = new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  });
  const monthLabel = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
  const arrowOffsets = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 };
  const localCodexTotal = () => Object.values(codex).reduce((sum, count) => sum + count, earlier.codex || 0);
  const codexLifetime = codexProfile?.lifetimeTokens ?? localCodexTotal();
  const claudeLifetime = Object.values(claude).reduce((sum, count) => sum + count, earlier.claude);
  const lifetime = codexLifetime + claudeLifetime;
  document.getElementById('token-lifetime-total').textContent = whole.format(lifetime);

  for (const card of section.querySelectorAll('.token-card')) {
    const totals = reports[card.dataset.provider];
    const isCodex = card.dataset.provider === 'codex';
    const profile = isCodex ? codexProfile : null;
    const displayTotal = isCodex ? codexLifetime : claudeLifetime;
    const counts = days.map(day => totals[day.toISOString().slice(0, 10)]);
    const peak = Math.max(0, ...counts.map(count => count || 0));

    const summary = document.createElement('p');
    summary.className = 'token-summary';
    if (profile) card.querySelector('h3 span').textContent = 'Codex profile · 36-week activity';
    if (!isCodex) card.querySelector('h3 span').textContent = 'Claude Code logs · 36-week activity';
    if (!displayTotal && !profile) {
      summary.textContent = 'No usage recorded in this period.';
      card.append(summary);
      continue;
    }

    const amount = document.createElement('strong');
    const numberFormat = profile ? profileNumber : compact;
    const displayPeak = profile?.peakDailyTokens ?? peak;
    amount.textContent = numberFormat.format(displayTotal);
    amount.title = whole.format(displayTotal) + ' tokens';
    summary.append(amount, ' lifetime tokens');
    if (displayPeak) {
      const peakDay = days[counts.indexOf(displayPeak)];
      const peakLabel = document.createElement('span');
      peakLabel.className = 'token-peak';
      peakLabel.title = whole.format(displayPeak) + ' tokens' + (peakDay ? ' on ' + dateLabel.format(peakDay) : '');
      peakLabel.textContent = 'Peak day · ' + numberFormat.format(displayPeak)
        + (peakDay ? ' on ' + monthLabel.format(peakDay) + ' ' + peakDay.getUTCDate() : '');
      summary.append(peakLabel);
    }

    const scroll = document.createElement('div');
    scroll.className = 'token-scroll';
    const months = document.createElement('div');
    months.className = 'token-months';
    months.setAttribute('aria-hidden', 'true');
    const grid = document.createElement('div');
    grid.className = 'token-grid';
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', 'Daily token usage. Darker cells indicate higher usage. Use the arrow keys to move between dates.');
    scroll.append(months, grid);

    const detail = document.createElement('p');
    detail.className = 'token-detail';
    const latestRecorded = counts.findLastIndex(count => count > 0);

    let previousMonth = days[14].getUTCMonth() === days[0].getUTCMonth() ? -1 : days[0].getUTCMonth();
    for (const [index, day] of days.entries()) {
      const month = day.getUTCMonth();
      if (day <= lastDay && month !== previousMonth) {
        const label = document.createElement('span');
        const column = Math.floor(index / 7) + 1;
        label.textContent = monthLabel.format(day);
        if (column >= weeks - 1) {
          label.style.gridColumn = (weeks - 1) + ' / -1';
          label.style.justifySelf = 'end';
        } else {
          label.style.gridColumnStart = column;
        }
        months.append(label);
        previousMonth = month;
      }
      const cell = document.createElement('button');
      const count = counts[index];
      const isLatest = latestRecorded === -1 ? day.getTime() === lastDay.getTime() : index === latestRecorded;
      cell.type = 'button';
      cell.tabIndex = isLatest ? 0 : -1;
      cell.disabled = day > lastDay;
      cell.dataset.level = count ? Math.ceil(4 * Math.sqrt(count / peak)) : 0;
      const label = dateLabel.format(day) + ' · ' + (count ? whole.format(count) + ' tokens' : 'No recorded usage');
      cell.setAttribute('aria-label', label);
      const showDay = () => { detail.textContent = label; };
      if (isLatest) showDay();
      cell.addEventListener('pointerenter', showDay);
      cell.addEventListener('click', showDay);
      cell.addEventListener('focus', () => {
        const previousCell = grid.querySelector('[tabindex="0"]');
        if (previousCell) previousCell.tabIndex = -1;
        cell.tabIndex = 0;
        showDay();
      });
      cell.addEventListener('keydown', event => {
        const offset = arrowOffsets[event.key];
        if (!offset) return;
        event.preventDefault();
        if (Math.abs(offset) === 1 && Math.floor(index / 7) !== Math.floor((index + offset) / 7)) return;
        grid.children[index + offset]?.focus();
      });
      grid.append(cell);
    }

    card.append(summary, scroll, detail);
  }
  section.hidden = false;
  for (const scroll of section.querySelectorAll('.token-scroll')) {
    scroll.scrollLeft = scroll.scrollWidth;
  }

  const effect = new URL('activity_field.js', document.currentScript.src);
  effect.search = new URL(document.currentScript.src).search;
  import(effect.href).then(({ startField }) => {
    startField({ section, days, reports, lastDay });
  }).catch(() => {
    // The calendars and totals work independently of the optional 3D view.
  });
})();
