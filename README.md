# Seunghyun Yoo's Personal Website

Personal academic website built with Jekyll and hosted on GitHub Pages.

🌐 **Live Site**: [https://carteryoo.github.io](https://carteryoo.github.io)

### Local Development
```bash
# Install dependencies
bundle install

# Run local server
bundle exec jekyll serve
```

### Editing
- Profile, links, and CV: `_data/main_info.yaml`
- About, education, and teaching: `_data/content.yaml`
- Publications: `_data/publications.yaml`
- Projects: `_data/projects.yaml`
- Experience timeline: `_data/experience.yaml`

### AI Token Activity

Run `node scripts/update-token-activity.mjs` on a computer with your Codex and Claude Code session logs and Node.js with npm. The script uses [ccusage](https://ccusage.com/) and writes `_data/token_activity.json`. The homepage includes the chart after that file is added. To refresh the public chart, commit the updated file and deploy through the usual GitHub Pages process.

The snapshot contains the update date, daily token totals for each tool over the current Eastern-time calendar week and the previous 35 weeks, and a single total per tool for earlier usage. The homepage adds the earlier totals and the daily totals to show the combined recorded usage. The report covers local coding sessions and includes cached tokens. The script keeps the highest observed daily totals and carries older activity into the earlier totals as the chart window moves forward.

Based on [Dasol Choi's template](https://github.com/Dasol-Choi/dasol-choi.github.io).
