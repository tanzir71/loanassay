# LoanAssay

LoanAssay supports document review for SME lending teams in Bangladesh. The [English](https://tanzir71.github.io/loanassay/) and [Bangla](https://tanzir71.github.io/loanassay/?lang=bn) landing pages show how a credit officer could review a file and trace a risk grade to its evidence.

The public site shows fictional cases. The self-hosted credit workspace runs separately with a private database. Use synthetic data for evaluation.

## [Live demo](https://tanzir71.github.io/loanassay/demo/)

Choose **Try live demo** on the landing page to open 14 fictional cases without signing in. Open **LN-26-0381** to investigate the statement mismatch, or choose **Decide as checker** to review a recommendation. You can change roles, load sample documents or a spreadsheet and inspect the audit log.

The landing page and demo entry controls follow the visitor’s language. The case screens use English and the sample portfolio uses Bangladeshi taka. Use fictional details only. The demo runs entirely in the current tab with simulated imports and decisions. **Reset demo** or reload to discard changes. The private workspace requires its own sign-in.

## Features

- SME case review, [manual bulk import and reconciliation](https://tanzir71.github.io/loanassay/demo/?sample=manual), optional inbound connectors and review exports
- [Retail queue](https://tanzir71.github.io/loanassay/demo/?sample=retail) and [applicant demo](https://tanzir71.github.io/loanassay/demo/?sample=applicant) for four products, with optional Bengal Ledger CSV review, manual evidence checks and separate offer acceptance
- [Document intake](https://tanzir71.github.io/loanassay/demo/?sample=document-intake) with page-linked checks, independent sign-off and batch exports
- [Policy training](https://tanzir71.github.io/loanassay/demo/?sample=policy-training) with clause-linked quizzes, named review, assignments and verifiable certificates
- [Brand voice](https://tanzir71.github.io/loanassay/demo/?sample=brand-voice) with guide checks, revision history and approved copy downloads
- Rosid intake pack import for signed-in staff, including manifest and page checks

## Private workspace

### Try the Docker installation

Docker Compose serves the workspace on the loopback interface. Build the image and create a new training installation once.

```sh
cp .env.example .env
docker compose up -d --build
docker compose exec workspace python -m server.doctor
docker compose exec workspace python -m server.init --sample
```

On Windows PowerShell, use `Copy-Item .env.example .env` for the first line. Preserve an existing `.env`.

Open [LoanAssay](http://127.0.0.1:8090/) and sign in with the random invitation printed for Maker `EMP-20417`. Scan the QR code in an authenticator, choose a new password and enter the current code. Click **Load sample cases**, then open **LN-26-0381**. The queue, CIB history, flags and score breakdown contain fictional training data. Use a separate browser profile to sign in as Checker `EMP-30114` or one of the administrators. Each local account has a separate authenticator. Invitations expire in 24 hours.

**Start without connectors.** The doctor command creates and removes a separate temporary database, tests the CSV and JSON workflows with three fictional cases, rejects duplicates and stale revisions, then verifies document sign-off, quiz completion, copy approval and a restored backup. It leaves your workspace untouched. Sign in as Maker and open **Manual sync** to download the template, import cases and reconcile the returned queue file. Neither a model service nor an upstream system is required.

[The operator guide](OPERATIONS.md) covers new bank installations, recovery, import formats, connector configuration, policy settings, limitations and tests. This build is for evaluation with synthetic data. Outbound decisions are held in shadow mode.

### Run from source

Use Python 3.13 in an isolated virtual environment and Node 22.12 or later. Install Tesseract with English and Bengali language data for image and scan reading. The Docker build includes both.

```sh
npm ci
npm run build:app
python -m pip install -r requirements.txt
python -m server.init --sample
python -m uvicorn server.main:app --port 8090 --no-access-log
```

Open [the workspace](http://127.0.0.1:8090/). The initializer prints single-use credentials. Enroll a separate authenticator and set a new password for each staff member. Two admins are required for access changes. Keep the data directory and its key private. The application bundle is excluded from Pages.

## Regional landing pages

The public landing page uses a browser request to [Country](https://country.is/) to pick a market. That service sees the visitor's IP address. The page uses only the country code and sends neither cookies nor a referrer. A URL or saved selection skips the lookup. The private workspace never calls this service.

Choose a market in the header, or share a link such as [India in Hindi](https://tanzir71.github.io/loanassay/?market=IN&lang=hi) or [Pakistan in English](https://tanzir71.github.io/loanassay/?market=PK&lang=en). Choose Auto to clear the saved preference. The fallback uses the browser region if detection fails, then Bangladesh in English.

The profiles in `src/landing/markets.ts` are editorial choices for lenders comparing SME records, credit reports and bank statements. Local identifiers and currencies are illustrative. Screens show the original Bangladesh example. Check translations and terminology locally before a market launch.

## Landing page development

Use Node.js 22.12 or later and npm.

```sh
npm ci
npm run dev
```

Open [the landing page](http://localhost:5173/loanassay/). Use the language button or add `?lang=bn` to the URL.

```sh
npm run typecheck
npm run build
npm run preview
```

Vite builds the site in `dist/` and previews it at [localhost:4173/loanassay/](http://localhost:4173/loanassay/).

## Source

- `src/landing/` contains the market profiles, translations and setup prompt.
- `src/demo/` adapts the case screens to in-memory data. Regenerate the fictional seed with `python -m scripts.demo_data` from the repository root.
- `src/app/` contains the authenticated React workspace. `server/` implements its API and the local processing pipeline. `tests/` contains API and browser checks.
- `src/tokens.css` and `src/components/` define the shared styles and React components.
- `public/screens/` contains the sample case, queue, dashboard, access and field mapping screens.

## [Component library](https://tanzir71.github.io/loanassay/storybook/)

Run `npm run storybook` to browse the stories on port 6006, or `npm run build-storybook` to build a standalone copy in `storybook-static/`.

The examples in `src/stories/` cover brand and type, buttons, tags, CIB classes, case tabs, charts, ratings, field mapping, permissions and both landing pages. Use the arrow keys, Home and End to move between case tabs. The file picker example only displays a local count.

## Publish from main

GitHub Pages serves the committed `docs/` directory on `main` at `/loanassay/`. Repository Actions are disabled. There is no custom workflow.

1. Run `npm ci` and `npm run stage:pages`. This type-checks both projects, builds into `dist/`, verifies the site assets and replaces the generated `docs/` directory.
2. Run `npm run preview -- --outDir docs`. Run `python tests/demo_check.py` with Playwright Chromium installed. Check the language selector, setup prompt and footer link to Storybook. The two Landing stories should show the sample screens.
3. Commit the source changes and regenerated `docs/` together and push to `main`. Pages serves the prebuilt files directly with `.nojekyll`.

Use `npm run build:pages` to build both sites locally without changing the published files. Keep `node_modules/`, `dist/` and `storybook-static/` out of Git.

## Licence

[Apache 2.0](LICENSE). IBM Plex Sans, IBM Plex Mono and Hind Siliguri are bundled locally under their [font licences](public/fonts/).
