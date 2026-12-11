import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { readCodexProfile } from './read-codex-profile.mjs';

const snapshot = new URL('../_data/token_activity.json', import.meta.url);
const previous = existsSync(snapshot) ? JSON.parse(readFileSync(snapshot, 'utf8')) : {};
const timezone = 'America/Indiana/Indianapolis';
const asOf = new Intl.DateTimeFormat('en-CA', {
  timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());
const start = new Date(asOf + 'T00:00:00Z');
start.setUTCDate(start.getUTCDate() - start.getUTCDay() - 35 * 7);
const since = start.toISOString().slice(0, 10);
const validCount = count => Number.isSafeInteger(count) && count >= 0;
const validDate = date => /^\d{4}-\d{2}-\d{2}$/.test(date);
const { summary, dailyUsageBuckets } = await readCodexProfile();
const { lifetimeTokens, peakDailyTokens } = summary || {};
if (!validCount(lifetimeTokens) || !validCount(peakDailyTokens) || !Array.isArray(dailyUsageBuckets)) {
  throw new Error('The signed-in Codex profile did not provide cumulative, peak, and daily token usage.');
}
const codexDays = new Map();
for (const { startDate, tokens } of dailyUsageBuckets) {
  if (!validDate(startDate) || !validCount(tokens)) throw new Error('Invalid daily token count in the Codex profile');
  if (startDate >= since && startDate <= asOf && tokens > 0) codexDays.set(startDate, tokens);
}

const args = [
  '--yes', 'ccusage@20.1.3', 'claude', 'daily', '--json', '--offline', '--no-cost',
  '--timezone', timezone, '--since', '19700101', '--until', asOf.replaceAll('-', ''),
];
const windows = process.platform === 'win32';
const output = execFileSync(
  windows ? 'cmd.exe' : 'npx',
  windows ? ['/d', '/c', 'npx', ...args] : args,
  { encoding: 'utf8', env: { ...process.env, CCUSAGE_TELEMETRY_DISABLED: '1' } },
);
const { daily } = JSON.parse(output);
if (!Array.isArray(daily)) throw new Error('Unexpected ccusage report for Claude Code');

const claudeDays = new Map();
let savedEarlier = previous.earlier?.claude || 0;
let reportedEarlier = 0;
for (const [date, count] of Object.entries(previous.claude || {})) {
  if (date < since) savedEarlier += count;
  else if (date <= asOf) claudeDays.set(date, count);
}
for (const { date, totalTokens } of daily) {
  if (!validDate(date) || !validCount(totalTokens)) throw new Error('Invalid daily token count for Claude Code');
  if (date < since) reportedEarlier += totalTokens;
  else if (date <= asOf && totalTokens > (claudeDays.get(date) || 0)) claudeDays.set(date, totalTokens);
}

const sortedDays = days => Object.fromEntries([...days].sort(([left], [right]) => left.localeCompare(right)));
const result = {
  asOf,
  codexProfile: { lifetimeTokens, peakDailyTokens },
  earlier: { claude: Math.max(savedEarlier, reportedEarlier) },
  codex: sortedDays(codexDays),
  claude: sortedDays(claudeDays),
};
const temporary = new URL('./.token_activity.' + process.pid + '.tmp', snapshot);
writeFileSync(temporary, JSON.stringify(result, null, 2) + '\n');
renameSync(temporary, snapshot);
console.log('Codex profile · ' + codexDays.size + ' days with recorded usage');
console.log('Claude Code · ' + claudeDays.size + ' days with recorded usage');
