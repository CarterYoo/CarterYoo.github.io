import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';

const snapshot = new URL('../_data/token_activity.json', import.meta.url);
const previous = existsSync(snapshot) ? JSON.parse(readFileSync(snapshot, 'utf8')) : {};
const timezone = 'America/Indiana/Indianapolis';
const asOf = new Intl.DateTimeFormat('en-CA', {
  timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());
const start = new Date(asOf + 'T00:00:00Z');
start.setUTCDate(start.getUTCDate() - start.getUTCDay() - 35 * 7);
const since = start.toISOString().slice(0, 10);
const result = { asOf, earlier: {} };

for (const provider of ['codex', 'claude']) {
  const args = [
    '--yes', 'ccusage@20.1.3', provider, 'daily', '--json', '--offline', '--no-cost',
    '--timezone', timezone, '--since', '19700101', '--until', asOf.replaceAll('-', ''),
  ];
  const windows = process.platform === 'win32';
  const output = execFileSync(
    windows ? 'cmd.exe' : 'npx',
    windows ? ['/d', '/c', 'npx', ...args] : args,
    { encoding: 'utf8', env: { ...process.env, CCUSAGE_TELEMETRY_DISABLED: '1' } },
  );
  const { daily } = JSON.parse(output);
  if (!Array.isArray(daily)) throw new Error('Unexpected ccusage report for ' + provider);

  const days = new Map();
  let savedEarlier = previous.earlier?.[provider] || 0;
  let reportedEarlier = 0;
  for (const [date, count] of Object.entries(previous[provider] || {})) {
    if (date < since) savedEarlier += count;
    else if (date <= asOf) days.set(date, count);
  }
  for (const { date, totalTokens } of daily) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isSafeInteger(totalTokens) || totalTokens < 0) {
      throw new Error('Invalid daily token count for ' + provider);
    }
    if (date < since) reportedEarlier += totalTokens;
    else if (date <= asOf && totalTokens > (days.get(date) || 0)) days.set(date, totalTokens);
  }
  result.earlier[provider] = Math.max(savedEarlier, reportedEarlier);
  result[provider] = Object.fromEntries([...days].sort(([left], [right]) => left.localeCompare(right)));
  console.log(provider + ' · ' + days.size + ' days with recorded usage');
}

const temporary = new URL('./.token_activity.' + process.pid + '.tmp', snapshot);
writeFileSync(temporary, JSON.stringify(result, null, 2) + '\n');
renameSync(temporary, snapshot);
