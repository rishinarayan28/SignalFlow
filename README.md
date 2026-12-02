# SignalFlow

SignalFlow is an internal AI product-intelligence workspace that turns feedback from multiple channels into evidence-backed themes, opportunities, RICE scores, and approval-ready PRDs.

## Implemented features

- Protected internal workspace with Sign in with ChatGPT identity
- Executive dashboard with signal, theme, review, PRD, and evaluation metrics
- CSV/JSON upload for Productboard, Zendesk, Salesforce, Slack, interviews, and surveys
- Resumable chunked imports with duplicate detection, validation, quarantine counts, and run history
- Live-connector configuration for REST-pull and webhook sources, with secret references kept out of the database
- Deterministic semantic-style classification across 12 product themes
- Ranked evidence viewer with source traceability and review controls
- Opportunity register with versioned RICE scoring
- Evidence-gated PRD generation from reviewed themes
- Immutable PRD versions, section-level change history, Markdown export, and role-aware approval states
- Labelled evaluation upload with overall/locked agreement and per-theme precision, recall, and F1
- Durable Cloudflare D1 records and R2 import artifacts
- WebMCP tools for reading the workspace, reviewing themes, and generating PRDs
- Responsive desktop/tablet/mobile interface with collapsible navigation

## Included synthetic fixtures

- `data/synthetic/signalflow_10000_signals.csv` — 10,000 realistic signals across six source types
- `data/synthetic/signalflow_600_labelled_evaluation.csv` — 600 labelled evaluation examples, including a 120-record locked split
- `data/synthetic/manifest.json` — seed, distribution, labels, and fixture metadata

The fixtures are deterministic and intended for workflow testing. Their evaluation score is a baseline against synthetic labels, not evidence of real-world model quality.

## Local setup

Prerequisites: Node.js 22.13 or later.

```sh
npm run install:ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_neat_mystique.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_burly_blacklash.sql
npm run dev
```

Open `http://localhost:5173/signin-with-chatgpt?return_to=/`. Local preview uses a mock user; hosted Sites uses dispatch-owned ChatGPT identity.

## Test data workflow

Regenerate deterministic fixtures:

```sh
npm run data:generate
```

With the preview running and signed in, load all 10,000 signals through the same resumable import API used by the interface:

```sh
npm run data:load
```

You can also upload either fixture from the Sources or Evaluation pages.

## Quality checks

```sh
npm run lint
npm run build
```

## Production deployment notes

- Configure the deployment D1 and R2 resources declared in `.openai/hosting.json`.
- Apply both Drizzle migrations to the production D1 database.
- Restrict the Site to the intended workspace or enforce a server-side membership allowlist.
- Supply connector credentials as deployment secrets matching each connector's saved secret-reference name.
- Connector definitions are implemented; source-specific outbound sync execution should be enabled only after endpoint contracts and credentials are approved.
- Replace the deterministic classification adapter with the approved model provider before measuring production accuracy.
- Add retention, deletion, and PII-redaction policies before ingesting customer data.

## Approval path

This repository contains the application source and synthetic test data. Production deployment requires the Cloudflare resources and configuration described above.
