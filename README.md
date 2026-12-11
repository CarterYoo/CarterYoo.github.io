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

Run `node scripts/update-token-activity.mjs` with Node.js, npm, a recent Codex CLI signed in to ChatGPT, and local Claude Code session logs. The script reads cumulative, peak-day, and daily Codex usage through the [Codex app server](https://learn.chatgpt.com/docs/app-server#7-token-usage-chatgpt) and reads Claude Code usage through [ccusage](https://ccusage.com/). To refresh the public chart, commit the updated `_data/token_activity.json` and deploy through the usual GitHub Pages process.

The snapshot contains only summary token counts and daily totals for the current calendar week and the previous 35 weeks. Codex dates and counts come from the official profile. Claude Code uses Eastern-time dates and includes cached tokens. The combined total adds the official Codex lifetime count to the recorded Claude Code lifetime count. Older Claude Code activity is carried forward as an aggregate.

Based on [Dasol Choi's template](https://github.com/Dasol-Choi/dasol-choi.github.io).
