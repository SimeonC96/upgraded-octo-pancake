# Claude issue bot: works on GitHub issues that mention @claude. See README.md here.
FROM node:22-bookworm-slim

ARG GH_WEBHOOK_VERSION=v0.2.0
ARG CLAUDE_CODE_VERSION=latest

# git, jq, sudo and the GitHub CLI; flock and timeout come with the base image.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl git jq sudo \
 && install -d -m 0755 /etc/apt/keyrings \
 && curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg \
      -o /etc/apt/keyrings/githubcli-archive-keyring.gpg \
 && echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" \
      > /etc/apt/sources.list.d/github-cli.list \
 && apt-get update \
 && apt-get install -y --no-install-recommends gh \
 && rm -rf /var/lib/apt/lists/*

RUN npm install -g "@anthropic-ai/claude-code@${CLAUDE_CODE_VERSION}" && npm cache clean --force

# Two users. The bot runs as node and holds the GitHub token. Claude runs as claude, which can't
# read node's processes or files, so nothing Claude runs can reach the token. The only thing node
# may run as claude is run-claude, which passes on the Claude token and the git identity.
# Both are in the bot group, which shares the working copy in /data/repo.
RUN groupadd bot \
 && usermod -a -G bot node \
 && useradd -m -s /bin/bash -G bot claude \
 && chmod 750 /home/node \
 && install -d -o node -g bot -m 2775 /data \
 && git config --system safe.directory /data/repo \
 && printf '%s\n' \
      'Defaults:node env_keep += "CLAUDE_CODE_OAUTH_TOKEN ANTHROPIC_API_KEY GIT_AUTHOR_NAME GIT_AUTHOR_EMAIL GIT_COMMITTER_NAME GIT_COMMITTER_EMAIL"' \
      'node ALL=(claude) NOPASSWD: /usr/local/bin/run-claude' \
      > /etc/sudoers.d/run-claude \
 && chmod 440 /etc/sudoers.d/run-claude
COPY --chmod=755 run-claude /usr/local/bin/run-claude
USER node
ENV HOME=/home/node BOT_DIR=/data CLAUDE_USER=claude

# The gh webhook extension (cli/gh-webhook), laid out the way `gh extension install` does it.
RUN dir="$HOME/.local/share/gh/extensions/gh-webhook" \
 && mkdir -p "$dir" \
 && curl -fsSL -o "$dir/gh-webhook" \
      "https://github.com/cli/gh-webhook/releases/download/${GH_WEBHOOK_VERSION}/linux-$(dpkg --print-architecture)" \
 && chmod +x "$dir/gh-webhook" \
 && printf 'owner: cli\nname: gh-webhook\nhost: github.com\ntag: %s\nispinned: true\npath: %s\n' \
      "$GH_WEBHOOK_VERSION" "$dir/gh-webhook" > "$dir/manifest.yml"

WORKDIR /app
COPY --chown=node:node entrypoint.sh issue-bot.sh issue-webhook.mjs ./
VOLUME /data
ENTRYPOINT ["/app/entrypoint.sh"]
