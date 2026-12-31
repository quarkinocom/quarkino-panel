# syntax=docker/dockerfile:1

# The panel, built once and served from a runtime that carries only what it runs.
#
# Three stages rather than two: dependencies are installed on their own so a
# change to source code does not re-run `npm ci`, which is the slowest step and
# the one that changes least.

# ---- deps -------------------------------------------------------------------
# Pinned to `.nvmrc`. Node 24+ is required, and the failure under an older one
# is a misleading Turbopack panic rather than a version error — see CLAUDE.md.
FROM node:24.19-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# `ci`, not `install`: the lockfile is the input, and a build that quietly
# resolves a different tree is a build nobody can reproduce.
#
# The retry flags are the ones the CI install step uses, and
# they are here because that lesson was learned in one file and never carried
# to this one. That file says the pipeline "was red for a week because `npm ci`
# met `ECONNRESET` on a cold cache, with npm's defaults of two retries and a
# short timeout" — and this build runs inside a container build with **no npm cache at all**,
# so it is the coldest install in the pipeline and it had npm's defaults. It is
# how the `docker` job failed on the Node 24 merge, and the log said
# `npm error code ECONNRESET` rather than anything about the image.
#
# **And the cache mount is what makes a retry worth attempting.** The retries
# alone were not enough — the `docker` job failed again at 127 s with the same
# `ECONNRESET`, having exhausted them on one package. BuildKit keeps this mount
# for the life of the daemon, so a second `docker build` in the same job starts
# with everything the first one managed to download instead of starting over.
# Retrying without it is asking the same unreliable path for the same bytes.
RUN --mount=type=cache,target=/root/.npm \
    npm ci --no-audit --no-fund \
      --fetch-retries 5 --fetch-retry-mintimeout 5000 --fetch-retry-maxtimeout 60000 \
      --fetch-timeout 300000

# ---- build ------------------------------------------------------------------
FROM node:24.19-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# What an error report calls this build: the release, or the commit. Empty is the
# package's own version.
ARG BUILD_VERSION=""
RUN BUILD_VERSION="$BUILD_VERSION" npm run build

# ---- runtime ----------------------------------------------------------------
FROM node:24.19-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Not root. A panel that is compromised should not also be a container that can
# rewrite its own image.
RUN groupadd --system --gid 1001 panel \
 && useradd --system --uid 1001 --gid panel panel

# `output: "standalone"` traces the modules each route actually reaches, so the
# runtime needs no `node_modules` of its own. Copying the whole tree instead is
# what turns a 200 MB image into a 1.2 GB one.
COPY --from=build --chown=panel:panel /app/.next/standalone ./
COPY --from=build --chown=panel:panel /app/.next/static ./.next/static
COPY --from=build --chown=panel:panel /app/public ./public

USER panel
EXPOSE 3000

# No `npm` in the runtime: `server.js` is the whole server, and a shell between
# the process manager and the process is a signal that does not get forwarded.
CMD ["node", "server.js"]
