# Issue bot

A Docker container that has Claude Code work on GitHub issues. Claude picks up an issue only when a user listed in `ALLOWED_USERS` (`SimeonC96`) mentions @claude in the issue or in a comment. Mentions from anyone else are ignored. The bot then:

1. posts a "working on it" comment,
2. runs Claude in its own clone of the repo,
3. rebases Claude's commits on `main` and pushes them,
4. edits its comment into Claude's reply and the list of pushed commits.

If the request is unclear, Claude asks questions instead of committing. Answer with another @claude comment, which also works for follow-up changes. Issues stay open until you close them, unless you set `CLOSE_ISSUES=1`.

Commits are made as `GIT_USER_NAME` and `GIT_USER_EMAIL`. The bot won't push a commit authored or committed under any other identity.

## Running it

```sh
cd issue-bot
cp .env.example .env    # then fill it in: git identity, GH_TOKEN, CLAUDE_CODE_OAUTH_TOKEN
docker compose up -d --build
docker compose logs -f
```

- `GH_TOKEN` needs the `repo` and `admin:repo_hook` scopes. `gh auth refresh -s admin:repo_hook`, then `gh auth token`, gives you one.
- `CLAUDE_CODE_OAUTH_TOKEN` comes from `claude setup-token`. An `ANTHROPIC_API_KEY` works too.

The container restarts with Docker. `docker compose down` stops it. Its clone and the logs of each run (prompt and Claude's output) are kept in the `data` volume.

`docker compose run --rm issue-bot ./issue-bot.sh --dry-run` lists the issues it would work on now.

## How it works

- `issue-webhook.mjs` is the service. It runs `gh webhook forward`, which adds a temporary webhook to the repo and relays issue and comment events into the container. Nothing has to be reachable from the internet. The webhook is removed when the container stops.
- Each event is checked against a secret made at start. For an @claude mention, the service runs `issue-bot.sh --issue N`, one issue at a time.
- The bot re-reads the issue from GitHub and only acts on a request from a user in `ALLOWED_USERS` who still has write access. Text from anyone else, collaborators included, reaches Claude marked as untrusted.
- At start, and then every hour, the service checks all open issues, to catch mentions made while it was down.
- GitHub allows one `gh webhook forward` per repo at a time, so run one container per repo.
- Claude runs in the clone, so it has this repo's skills (`.claude/skills`, such as `mini-game`). It's told to invoke every skill that fits the issue before it starts, and the bot's reply lists the skills it used.
- Claude runs in `auto` permission mode. Change it with `PERMISSION_MODE` in `.env`.
- The full log of each run, every step and skill included, is kept as `logs/issue-N-<time>.jsonl` in the `data` volume.
