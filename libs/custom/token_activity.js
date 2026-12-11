(() => {
  const section = document.getElementById('token-activity');
  if (!section) return;

  const { asOf, codex, claude, earlier } = JSON.parse(document.getElementById('token-activity-data').textContent);
  const reports = { codex, claude };
  const weeks = 36;
  const dayMs = 86400000;
  const lastDay = new Date(asOf + 'T00:00:00Z');
  const start = lastDay.getTime() - ((weeks - 1) * 7 + lastDay.getUTCDay()) * dayMs;
  const days = Array.from({ length: weeks * 7 }, (_, index) => new Date(start + index * dayMs));
  const whole = new Intl.NumberFormat('en-US');
  const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
  const dateLabel = new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  });
  const monthLabel = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
  const arrowOffsets = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 };
  const lifetime = [...Object.values(codex), ...Object.values(claude), earlier.codex, earlier.claude]
    .reduce((sum, count) => sum + count, 0);
  document.getElementById('token-lifetime-total').textContent = whole.format(lifetime);

  for (const card of section.querySelectorAll('.token-card')) {
    const totals = reports[card.dataset.provider];
    const counts = days.map(day => totals[day.toISOString().slice(0, 10)]);
    const total = counts.reduce((sum, count) => sum + (count || 0), 0);
    const peak = Math.max(0, ...counts.map(count => count || 0));

    const summary = document.createElement('p');
    summary.className = 'token-summary';
    if (!peak) {
      summary.textContent = 'No usage recorded in this period.';
      card.append(summary);
      continue;
    }

    const amount = document.createElement('strong');
    amount.textContent = compact.format(total);
    amount.title = whole.format(total) + ' tokens';
    summary.append(amount, ' tokens · 36 weeks');
    const peakDay = days[counts.indexOf(peak)];
    const peakLabel = document.createElement('span');
    peakLabel.className = 'token-peak';
    peakLabel.title = whole.format(peak) + ' tokens on ' + dateLabel.format(peakDay);
    peakLabel.textContent = 'Peak · ' + compact.format(peak) + ' on ' + monthLabel.format(peakDay) + ' ' + peakDay.getUTCDate();
    summary.append(peakLabel);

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
      const isLatest = day.getTime() === lastDay.getTime();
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
})();
