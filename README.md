<p align="center">
  <img src="docs/assets/banner.png" alt="SayehHub — Identified Messaging & Multi-Tenant Telegram SaaS Platform" width="100%">
</p>

# SayehHub — Identified Messaging & Multi-Tenant Telegram SaaS Platform

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-5.7%2B-3178C6.svg?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript 5.7+" />
  <img src="https://img.shields.io/badge/Framework-grammY%20%2B%20Fastify-2CA5E0.svg?style=for-the-badge&logo=telegram&logoColor=white" alt="grammY + Fastify" />
  <img src="https://img.shields.io/badge/Frontend-React%2019%20%2B%20Vite%20%2B%20Glisse-6366F1.svg?style=for-the-badge&logo=react&logoColor=white" alt="React 19 + Vite + Glisse" />
  <img src="https://img.shields.io/badge/Database-PostgreSQL%20%7C%20Prisma%206-336791.svg?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL & Prisma 6" />
  <img src="https://img.shields.io/badge/Cache-Redis%20%2F%20In--Memory-DC382D.svg?style=for-the-badge&logo=redis&logoColor=white" alt="Redis optional" />
  <img src="https://img.shields.io/badge/Channel-@Nzrmohammad-26A5E4.svg?style=for-the-badge&logo=telegram&logoColor=white" alt="Telegram" />
</p>

<p align="center">
  <b>Production-Grade, Low-RAM Identified Contact &amp; Messaging Bot (built for restricted/reported Telegram accounts), Multi-Tenant White-Label Bot Cloud, Payment &amp; Wallet Suite, and Dual Liquid Glass Telegram Mini Apps.</b>
</p>

---

## Table of Contents

- [Key Highlights](#-key-highlights)
- [Core Capabilities](#-core-capabilities)
- [Low-RAM Optimization Profile](#-low-ram-optimization-profile)
- [Transparency, Safety & Legal Compliance](#-transparency-safety--legal-compliance)
- [System Architecture](#-system-architecture)
- [Monorepo Layout](#-monorepo-layout)
- [Quick Start (Local Development)](#-quick-start-local-development)
- [Production Deployment (Nginx + systemd / Docker Compose)](#-production-deployment-nginx--systemd--docker-compose)
- [Configuration Guide (`.env`)](#-configuration-guide-env)
- [API & Webhook Endpoints](#-api--webhook-endpoints)
- [Database & Migrations](#-database--migrations)
- [Background Workers & Schedulers](#-background-workers--schedulers)
- [Operations, Backup, Restore & Logs](#-operations-backup-restore--logs)
- [Testing, Linting & Quality Assurance](#-testing-linting--quality-assurance)
- [Community & License](#-community--license)

---

## Key Highlights

- **Standalone Multi-Page Liquid Glass Mini Apps (`React 19 + Vite 6 + Glisse 1.0.2`)**:
  - **User Mini App (`index.html`)** and **Admin Command Center (`admin.html`)** compile into completely separate bundles — zero admin code ships to regular users, and non-default Admin tabs are lazy-loaded on demand.
  - Built on **Glisse Liquid Glass** surfaces with self-hosted, preloaded **Dastkhat** variable typography, consistent monochrome **`lucide-react`** vector icons, 6 accent themes (including Pro-exclusive `emerald` and `midnightGold`), strict RTL layout with **right-side scrollbars** on both main pages and all `Sheet` modals, and isolated `.handle-ltr` formatting for `@username` handles.
  - Focused modal workflows (`Sheet` bottom sheets and `ConfirmDialog`) for creating links, editing link rules, creating polls, applying promo codes, registering tenant bots, funding wallets, reviewing reports, and assigning admin roles.
- **Consent-First Identified Messaging**:
  - Built for Telegram users who need a reliable way to receive messages from contacts (e.g., restricted/reported accounts). Every link landing shows a transparent disclosure notice and requires tapping **confirm before sending** (`consent_send`), recording sender name, clickable `@username`, and copyable numeric Telegram ID at send time.
  - Existing/legacy `ANONYMOUS` messages remain strictly masked and are never retroactively unmasked; **Polls** remain anonymous by design.
- **Music-Friendly Inbox Experience**:
  - Preserves `performer — title` metadata on `AUDIO` files, exempts trusted music-only links from `blockLinks` filtering, renders dedicated Music Link Cards in message details, offers 1-click playlist copy, and restricts voice pitch-shift strictly to `VOICE` messages (never `AUDIO` tracks).
- **Multi-Tenant Bot Cloud (`Sayeh Cloud`)**:
  - Users can connect their own `@BotFather` bot tokens under monthly plans (`FREE`, `PRO`, `ENTERPRISE`), validated live via Telegram `getMe`, encrypted at rest with **`AES-256-GCM`**, and routed through per-tenant secret-verified webhooks (`/telegram/webhook/:tenantId`) with a bounded LRU/TTL dispatcher cache and instant Kill-Switch eviction.
  - Every tenant bot enters **`PENDING_APPROVAL`** and requires explicit **Master Admin approval** (with instant Reject or Suspend controls) before going live.
- **Monetization, Wallet & Automated Payment Gateways**:
  - Full support for **Telegram Stars (`XTR`)**, **Card-to-Card with unique-amount matching + hardened Iranian bank SMS webhook parsing** (Rial-to-Toman conversion, strict withdrawal rejection including `برداشت ... انتقال به`), and **On-Chain `TON` via Toncenter with transactional `txHash` replay protection & unique Memo verification** + live `TON/IRT` rate fetching (5-minute TTL cache with fallback).
  - Admin-managed **`StorePackage`** catalog, gateway on/off toggles, live SMS parser tester, and a dedicated **Wallet tab** (shown strictly to tenant bot owners) with modal top-up flows and localized Persian invoice ledgers.
- **Layered Anti-Spam, Moderation & Operations**:
  - Fuzzy duplicate spam fingerprinting, automated **raid protection** pauses, first-message gating with consistent unread counters, per-user blocked words and alias blocking, enforced **global Auto-Mod** rules (banned words, phishing pattern detection, daily sender caps), and non-identifying 24-hour outbound activity badges.
  - **Supergroup Forum Topics** logger (`reports`, `spam`, `payments`, `users`, `system`, `audit`) streaming operational events without exposing private message content.
- **Strict TypeScript Engineering & DRY Single Source of Truth**:
  - Shared tokens, pricing constants, limits, reserved alias prefixes (`poll_`, `ref_`), music/phishing helpers, Persian/RTL helpers, HTML escaping, and UTF-8-safe `callback_data` codecs (`<= 64` bytes) live in `packages/shared`.
  - Cursor-based pagination across message history and broadcasts, structured `pino` logging, zero `any`, ESLint **`max-lines: 500`** modularity rule, and fail-safe HMAC validation on Telegram Mini App `initData` and signed media tokens.

---

## Core Capabilities

| Area                     | Features                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| :----------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Identified Messaging** | Consent-gated sender profile display (name, `@username`, numeric ID), text/photo/voice/audio/video/document/sticker messages, inline replies, threaded conversations with consistent inbox counters, reactions (`❤️ 😂 🔥 👀`), pin/star/tag organization (`#آهنگ` included), 7 smart inbox folders, search, Time Capsule delivery (`deliverAt`), clue tags, private notes, tone-aware smart replies, elevated two-card channel publish/queue actions, symmetric 3×2 message action grid, and HTML/JSON export.                                                                                                                                 |
| **Links & Polls**        | Multiple custom share links with custom aliases (blocking reserved `poll_`/`ref_` prefixes), header prompts, 1-click Icebreaker Challenge presets, expiring links & max-message caps (validated at `consent_send`), public RTL bio-link page (`/u/:code`), dynamic inline sharing, and anonymous multi-option polls with live percentage bars.                                                                                                                                                                                                                                                                                                  |
| **User Hub & Settings**  | Tabbed Liquid Glass profile hero (`حساب`, `ظاهر`, `هشدارها`, `امنیت`) with real Telegram photo/name/username, completion tracker, PIN/Biometric lock screen, away auto-reply, quiet hours, channel connect & scheduled posting queue, referrals (independent from purchased link slots), quick replies, blocked words/aliases, support tickets, localized status badges, and full account deletion (with instant tenant bot cache eviction).                                                                                                                                                                                                    |
| **Store & Cloud Bots**   | Atomic promo code redemption, Stars/Pro packages, Pro perks (sponsor-join bypass, extra link slots, Pro themes), and **Sayeh Cloud** tenant bot submission, status tracking, monthly renewals, and confirmation-guarded deletion.                                                                                                                                                                                                                                                                                                                                                                                                               |
| **Wallet (Bot Owners)**  | Dual balance (`Stars` + `Toman`), modal Card-to-Card & `TON` top-ups, copyable unique amounts & Memos, live on-chain deposit verification with loading/error states, localized invoice statuses, and transaction ledger.                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **Admin Command Center** | 5 lazy-split tabs (`Overview`, `Users`, `Reports`, `Ops`, `Settings`): KPIs, 30-day sparkline chart, revenue strip, conversion funnel, user filters/sorts + streaming Telegram avatars + executive detail sheet, self-ban-guarded bulk user/report moderation, deduplicated segmented broadcasts (test send, pause/resume/cancel), promo codes, support tickets, sponsor channels, **OS RAM/CPU/Node telemetry & DB latency**, searchable `AuditLog` + CSV export, dynamic packages, payment gateways, tenant bot approval console, **RBAC roles**, live **Feature Flags**, Auto-Mod, dynamic **CMS copy**, Maintenance mode, and Forum Topics. |

---

## Low-RAM Optimization Profile

Engineered specifically to run comfortably on **512 MB – 1 GB RAM VPS** instances:

- **Hot-Path TTL Caching (`TtlCache`)**: Bounded in-memory caches with instant write-through invalidation eliminate 90%+ of repeated PostgreSQL reads (`AppConfig`, `feature_flags`, `maintenance_mode`, `automod_rules`, `dynamic_copy`, `topic_logging`, `payment_gateways`, active `SponsorChannel` lists, `UserSettings`, `BlockedWord`, and Telegram `file_path` lookups).
- **Zero-Buffer Media & Avatar Streaming**: `/api/media/:id` and `/api/admin/users/:id/avatar` pipe `Readable.fromWeb(upstream.body)` straight to Fastify with `Cache-Control` headers and Nginx `proxy_buffering off` — no multi-megabyte buffers sitting in Node RAM.
- **Reduced DB Write Churn**: `upsertTelegramUser` skips `UPDATE` queries whenever `username`, `firstName`, and `isActive` are unchanged; `getOrCreateUserSettings` reads from cache/`findUnique` instead of write-locking `upsert`; independent message filter checks run concurrently via `Promise.all`; redundant `Message_shareLinkId_idx` index removed.
- **Lean Production Bundles**:
  - Dev-only `preview-client` mock data is dynamically imported only when `import.meta.env.DEV` is true and **completely tree-shaken out of production** (`1640` modules).
  - Non-default Admin tabs are lazy-loaded: initial `admin-*.js` entry dropped **`55.25 kB → 10.00 kB`** (`-82%` raw, `3.97 kB` gzip).
  - Primary font (`DastkhatFaNum-Variable.woff2`) is preloaded in both `index.html` and `admin.html`.
- **Tuned Infrastructure Limits**:
  - Fastify configured with `trustProxy: true` and `bodyLimit: 1_048_576` (1 MB).
  - Nginx enables `gzip` (`level 5`, ~65–70% smaller assets) and `1y immutable` caching for versioned `/Webfonts/`.
  - `deploy/sayehhub.service` caps Node heap (`NODE_OPTIONS=--max-old-space-size=256`, `MemoryHigh=256M`, `MemoryMax=320M`).
  - `deploy/postgresql-low-ram.conf` tunes PostgreSQL (`shared_buffers=128MB`, `work_mem=4MB`, `maintenance_work_mem=32MB`, `max_connections=30`).
  - `docker-compose.prod.yml` enforces strict container ceilings (`postgres: 256m`, `redis: 96m` ephemeral `64mb`, `bot: 320m`, `nginx: 64m` — **`736 MB` combined max**).

---

## Transparency, Safety & Legal Compliance

- **Explicit Sender Consent**: New link interactions display a clear non-anonymous disclosure notice before accepting any message (`consent_send`). Sender name, `@username`, and numeric ID are stored only when sent under explicit consent (`identityMode: 'REVEALED'`).
- **Protection of Legacy Messages & Polls**: Older `ANONYMOUS` messages remain masked (`formatAnonymousAlias`), and polls remain anonymous by default.
- **Strictly Audited Legal Evidence Record**: For severe threats, abuse, or lawful complaints on a formally reported message, **Master Admin only** may open a Legal Evidence Case Record (`POST /api/admin/reports/:id/legal-record`) after supplying a written justification. Every access writes an immutable `LEGAL_EVIDENCE_ACCESSED` `AuditLog` entry and alerts the admin audit topic.
- **Encrypted Tenant Credentials**: Connected `@BotFather` tokens are encrypted using **`AES-256-GCM`** before storage and are only displayed in masked form.

---

## System Architecture

```mermaid
flowchart LR
    TG["Telegram API & Mini Apps"] --> NGINX["Nginx (TLS / Reverse Proxy)"]
    NGINX --> WEB["User & Admin WebApps<br/>(React 19 + Glisse)"]
    NGINX --> API["Fastify API & Bot<br/>(grammY + Webhooks)"]
    SMS["Bank SMS Webhook"] --> API
    TON["Toncenter & Nobitex API"] --> API
    API --> PG["PostgreSQL + Prisma 6"]
    API -. optional .-> REDIS["Redis (Cache & Rate Limits)"]
    API --> TOPICS["Admin Supergroup<br/>Forum Topics"]
```

---

## Monorepo Layout

```text
SayehHub/
├── apps/
│   ├── bot/                          # grammY bot + Fastify REST/webhook server
│   │   └── src/
│   │       ├── api/routes/           # Modular REST & webhook routes (public, user, links, messages, admin)
│   │       ├── bot/composers/        # start, links, message, history, moderation, settings, features, inline, admin
│   │       ├── lib/                  # AES-256-GCM crypto, TtlCache, logger, Redis/in-memory helpers
│   │       └── services/             # Domain services (users, messages, tenants, dispatcher, gateways, SMS parser, RBAC, etc.)
│   └── webapp/                       # Standalone multi-page React 19 + Vite 6 + Glisse Mini Apps
│       ├── index.html                # User Mini App entry (preloads DastkhatFaNum font)
│       ├── admin.html                # Admin Command Center entry (isolated, lazy-split bundle)
│       ├── public/Webfonts/          # Self-hosted Dastkhat variable fonts
│       └── src/
│           ├── api/                  # API client + dev-only dynamic preview mock client
│           ├── components/           # MessageDetailSheet, Settings tabs, StoryCardModal, LockScreen, Admin tabs
│           ├── pages/user/           # InboxPage, LinksPage, PollsPage, StorePage, WalletPage, SettingsPage
│           ├── App.tsx               # User app shell (5 bottom tabs)
│           └── AdminApp.tsx          # Admin app shell (5 bottom tabs, lazy-loaded)
├── packages/
│   ├── db/                           # PostgreSQL Prisma 6 schema & unified init migration
│   └── shared/                       # Design tokens, pricing, limits, music/phishing helpers, callbacks & tests
├── docs/
│   └── assets/banner.png             # README hero banner
├── deploy/
│   ├── nginx.conf                    # Host Nginx + Certbot config (gzip, streaming, 1y font cache)
│   ├── nginx.docker.conf             # Docker Compose Nginx config (upstream bot:3000)
│   ├── sayehhub.service              # Hardened low-RAM systemd unit (256 MB Node heap)
│   └── postgresql-low-ram.conf       # Low-RAM PostgreSQL drop-in config
├── scripts/                          # backup-db.sh, load-test.mjs
├── docker-compose.yml                # Local Postgres + Redis helpers
├── docker-compose.prod.yml           # Tuned production stack (736 MB total container cap)
└── Dockerfile                        # Multi-stage bot container (NODE_OPTIONS heap cap)
```

---

## Quick Start (Local Development)

### Prerequisites

- **Node.js** `>= 22`
- **pnpm** `>= 9` _(on Windows with restricted PowerShell execution policy, use `npm.cmd` and `pnpm.cmd`)_
- **PostgreSQL** `16+` _(local service or Docker)_
- **Redis** _(optional in local development — leaving `REDIS_URL` empty enables the built-in in-memory fallback)_

### Setup Steps

```bash
# 1. Install pnpm globally (if not installed)
npm install -g pnpm

# 2. Copy the environment template and fill in BOT_TOKEN, DATABASE_URL, ADMIN_TELEGRAM_IDS
cp .env.example .env

# 3. Install workspace dependencies
pnpm install

# 4. (Optional) Start local PostgreSQL & Redis via Docker
pnpm infra:up

# 5. Generate Prisma Client and apply migrations
pnpm db:generate
pnpm db:migrate:dev

# 6. Run the bot & Fastify API (polling mode by default)
pnpm dev:bot

# 7. In a second terminal, run the User & Admin Mini Apps (Vite dev server)
pnpm dev:webapp
```

In development (`NODE_ENV=development`), both Mini Apps automatically support an isolated **browser preview mode** when opened outside Telegram:

- **User Mini App**: `http://localhost:5173/`
- **Admin Command Center**: `http://localhost:5173/admin.html`
- **API Health Check**: `http://localhost:3000/health`

---

## Production Deployment (Nginx + systemd / Docker Compose)

The repository ships with [`deploy/nginx.conf`](deploy/nginx.conf) (host **Nginx + Certbot** with gzip, streaming proxy, and immutable font caching), [`deploy/sayehhub.service`](deploy/sayehhub.service) (low-RAM hardened `systemd` unit), [`deploy/postgresql-low-ram.conf`](deploy/postgresql-low-ram.conf), [`deploy/nginx.docker.conf`](deploy/nginx.docker.conf), [`docker-compose.prod.yml`](docker-compose.prod.yml), [`Dockerfile`](Dockerfile), and [`scripts/backup-db.sh`](scripts/backup-db.sh).

### Option A — Bare-Metal Ubuntu VPS (Nginx + systemd + PostgreSQL)

```bash
# 1. Build all workspaces (including standalone User & Admin Mini Apps)
pnpm install --frozen-lockfile && pnpm build

# 2. Apply the unified production migration
pnpm db:migrate:deploy

# 3. Enable low-RAM PostgreSQL drop-in
sudo cp deploy/postgresql-low-ram.conf /etc/postgresql/*/main/conf.d/99-sayehhub-low-ram.conf
sudo systemctl restart postgresql

# 4. Install and start the hardened systemd service
sudo cp deploy/sayehhub.service /etc/systemd/system/sayehhub.service
sudo systemctl daemon-reload && sudo systemctl enable --now sayehhub

# 5. Configure Nginx + SSL
sudo cp deploy/nginx.conf /etc/nginx/sites-available/sayehhub.conf
sudo ln -s /etc/nginx/sites-available/sayehhub.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d sayeh.yourdomain.com
```

### Option B — Docker Compose (Memory-Capped Stack)

```bash
# 1. Prepare production .env (set BOT_MODE=webhook, WEBHOOK_URL, WEBHOOK_SECRET,
#    WEBAPP_URL, TENANT_ENCRYPTION_KEY, strong POSTGRES_PASSWORD, etc.)
cp .env.example .env

# 2. Build the standalone User & Admin Mini Apps (served by Nginx from apps/webapp/dist)
pnpm --filter @sayeh/webapp build

# 3. Build and launch the full stack with Nginx (736 MB max combined limit)
docker compose -f docker-compose.prod.yml up -d --build

# 4. Apply production database migrations
docker compose -f docker-compose.prod.yml exec bot pnpm db:migrate:deploy

# 5. Inspect health and live logs
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f --tail=100 bot
```

> **Security Tip:** Always configure a strong 32-byte random `TENANT_ENCRYPTION_KEY` in production before allowing users to connect `@BotFather` tokens, and back up your PostgreSQL database regularly with [`scripts/backup-db.sh`](scripts/backup-db.sh).

---

## Configuration Guide (`.env`)

| Variable                | Required | Description                                                                                |
| :---------------------- | :------: | :----------------------------------------------------------------------------------------- |
| `NODE_ENV`              |   Yes    | `development` or `production`                                                              |
| `LOG_LEVEL`             |    No    | `pino` log level (`info`, `debug`, `warn`, `error`)                                        |
| `BOT_TOKEN`             |   Yes    | Primary Telegram bot token from `@BotFather`                                               |
| `BOT_USERNAME`          |   Yes    | Bot username without `@` (e.g. `SayehHubBot`)                                              |
| `BOT_MODE`              |   Yes    | `polling` (local dev) or `webhook` (production)                                            |
| `WEBHOOK_URL`           |   Prod   | Public HTTPS URL for Telegram updates                                                      |
| `WEBHOOK_SECRET`        |   Prod   | Secret header token validated on incoming webhooks                                         |
| `WEBAPP_URL`            |    No    | Public HTTPS URL of the Telegram Mini App                                                  |
| `ADMIN_TELEGRAM_IDS`    |   Yes    | Comma-separated numeric Telegram IDs of Master Admins                                      |
| `HOST` / `PORT`         |    No    | Fastify bind address and port (default `0.0.0.0:3000`)                                     |
| `DATABASE_URL`          |   Yes    | PostgreSQL URI (append `?schema=public&connection_limit=5&pool_timeout=10` on low-RAM VPS) |
| `REDIS_URL`             |    No    | Optional Redis URI (empty = in-memory fallback)                                            |
| `TENANT_ENCRYPTION_KEY` |   Prod   | Secret key used for `AES-256-GCM` encryption of tenant bot tokens                          |

> **Live Runtime Settings:** Feature Flags, Maintenance Mode, Store Packages, Payment Gateways (`Stars` / `Card-to-Card` / `TON`), Bank SMS webhook secret, Auto-Mod rules, dynamic CMS copy, Sponsor Channels, RBAC roles, and Supergroup Forum Topic IDs are all managed live inside **Admin Command Center → Settings** with zero restarts.

---

## API & Webhook Endpoints

| Method                  | Path                                  | Purpose                                                                                       |
| :---------------------- | :------------------------------------ | :-------------------------------------------------------------------------------------------- |
| `GET`                   | `/health`                             | Service status, bot mode, and Redis state                                                     |
| `GET`                   | `/u/:code`                            | Minimal RTL public bio-link landing page                                                      |
| `POST`                  | `/telegram/webhook`                   | Primary bot webhook endpoint                                                                  |
| `POST`                  | `/telegram/webhook/:tenantId`         | Secret-verified webhook endpoint for connected tenant bots                                    |
| `POST`                  | `/api/webhooks/card-sms`              | Bank SMS auto-approval webhook (`X-Sms-Secret` header)                                        |
| `GET/POST/PATCH/DELETE` | `/api/*`                              | Authenticated User, Store, Wallet, Tenant Bot, and Admin REST APIs (Telegram `initData` HMAC) |
| `POST`                  | `/api/admin/reports/:id/legal-record` | Strictly audited Master-Admin-only legal evidence record                                      |

---

## Database & Migrations

Managed with **Prisma 6** and **PostgreSQL** (`packages/db/prisma/schema.prisma`) in a **single unified baseline migration** (`20261225100000_init`):

- **Core & Messaging**: `User`, `ShareLink`, `AnonymousAlias`, `Message`, `UserSettings`, `RevealRequest`, `QuickReply`, `ScheduledPost`
- **Moderation & Governance**: `Block`, `BlockedWord`, `Report`, `AuditLog`, `AppConfig`, `SponsorChannel`, `SupportTicket`
- **Growth & Engagement**: `Referral`, `Broadcast`, `DailyStats`, `Poll`, `PollOption`, `PollVote`, `PromoCode`, `PromoRedemption`
- **SaaS & Billing**: `TenantBot`, `StorePackage`, `Payment`, `PaymentOrder`, `CreditTransaction`

---

## Background Workers & Schedulers

| Worker / Job             | Responsibility                                                                                                       |
| :----------------------- | :------------------------------------------------------------------------------------------------------------------- |
| `broadcast-worker`       | Cursor-based segmented broadcast delivery with pause/resume/cancel, delivery telemetry, and automatic resume on boot |
| `scheduled-post.service` | 60-second worker dispatching queued anonymous replies & scheduled channel posts                                      |
| `ton-rate.service`       | Fetches live `TON/IRT` exchange rate from Nobitex with 5-minute TTL cache and graceful fallback                      |
| `topic-logger.service`   | Streams non-private reports, spam alerts, payments, and system health events to Supergroup Forum Topics              |
| `bank-sms-parser.ts`     | Parses incoming Iranian bank deposit SMS alerts, converts Rials to Tomans, and matches unique-amount `PaymentOrder`s |

---

## Operations, Backup, Restore & Logs

### Automated PostgreSQL Backups (`scripts/backup-db.sh`)

SayehHub includes [`scripts/backup-db.sh`](scripts/backup-db.sh), which creates compressed `gzip -9` PostgreSQL dumps (`sayeh_hub_YYYYMMDD_HHMMSS.sql.gz`), automatically strips Prisma-only query parameters (`schema`, `connection_limit`, `pool_timeout`) for `pg_dump`, prunes backups older than `RETENTION_DAYS` (default `14` days), and optionally uploads each backup to a private Telegram admin topic:

```bash
chmod +x /opt/SayehHub/scripts/backup-db.sh

# Manual backup (local only)
set -a; source /opt/SayehHub/.env; set +a
BACKUP_DIR=/opt/SayehHub/backups /opt/SayehHub/scripts/backup-db.sh

# Optional: also upload to a private Telegram supergroup backup topic
BACKUP_CHAT_ID=-1001234567890 BACKUP_TOPIC_ID=12 /opt/SayehHub/scripts/backup-db.sh
```

Schedule a daily cron job at **03:00 UTC** (`crontab -e`):

```cron
0 3 * * * bash -c 'set -a; source /opt/SayehHub/.env; set +a; BACKUP_DIR=/opt/SayehHub/backups /opt/SayehHub/scripts/backup-db.sh >> /var/log/sayehhub-backup.log 2>&1'
```

> **Restore a Backup:**
>
> ```bash
> set -a; source /opt/SayehHub/.env; set +a
> CLEAN_DB_URL="${DATABASE_URL%%\?*}"
> gunzip -c /opt/SayehHub/backups/sayeh_hub_YYYYMMDD_HHMMSS.sql.gz | psql "$CLEAN_DB_URL"
> ```

### Viewing Logs & Troubleshooting

**Bare-Metal VPS (systemd + Nginx):**

```bash
# Live bot & API logs (structured pino JSON)
sudo journalctl -u sayehhub -f

# Last 100 lines / logs from the past hour
sudo journalctl -u sayehhub -n 100 --no-pager
sudo journalctl -u sayehhub --since "1 hour ago"

# Service status & restart
sudo systemctl status sayehhub
sudo systemctl restart sayehhub

# Nginx access & error logs
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log

# PostgreSQL logs
sudo journalctl -u postgresql -n 50 --no-pager
```

**Docker Compose:**

```bash
# Live logs for bot / postgres / nginx
docker compose -f docker-compose.prod.yml logs -f --tail=100 bot
docker compose -f docker-compose.prod.yml logs -f --tail=50 postgres nginx

# Container status & real-time RAM/CPU usage
docker compose -f docker-compose.prod.yml ps
docker stats --no-stream
```

### Health Check & Resource Monitoring

```bash
# API, database, and optional Redis health check
curl -s https://sayeh.yourdomain.com/health

# Host RAM and disk snapshot
free -h && df -h
```

You can also inspect live **OS RAM, CPU load, Node RSS, DB latency, and Telegram delivery error counters (403/429)** directly inside **Admin Command Center → Ops → System Health**.

---

## Testing, Linting & Quality Assurance

```bash
# Type-check all workspaces
pnpm typecheck

# Lint with ESLint
pnpm lint

# Format check / auto-format with Prettier
pnpm format:check
pnpm format

# Run unit tests (Vitest — 6 suites / 26 tests: SMS parser, TTL cache, tenant dispatcher, media tokens, Telegram auth, shared utils)
pnpm test

# Production build of all packages and standalone Mini Apps
pnpm build

# Optional HTTP load test against /health
node scripts/load-test.mjs
```

---

## Community & License

- **Author**: Mohammad
- **Telegram Channel**: [@Nzrmohammad](https://t.me/Nzrmohammad)
- **License**: Distributed under the MIT License.
