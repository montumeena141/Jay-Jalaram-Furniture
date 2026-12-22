# Jay Jalaram Furniture

A public furniture business website and private workspace for estimates, customer approval, invoicing and payment records.

## Run on Windows

Install Node.js 24 LTS, then open PowerShell in this folder.

    npm ci
    Copy-Item .env.example .env
    notepad .env

Set OWNER_USERNAME and OWNER_PASSWORD in .env to initialize the first account. Use a unique password with at least 12 characters.

    npm run dev

Open http://localhost:3000 and select **Workspace**. After the first successful startup, remove the owner credentials from .env. Restarting preserves the account and database. The server initializes the schema in lib/schema.sql automatically. Private records live in data/business.sqlite by default.

For a container-based local setup, configure the same .env and run docker compose up --build. Compose uses a named SQLite volume and binds the site to this computer. After initial setup, remove the owner credentials from .env and recreate the container with docker compose up -d --force-recreate.

Choose **Create estimate** for a blank estimate. Enter your customer, work item, dimensions and rate. To add a per-item charge, add a Currency column named **Transport Charges**. Choose **Add formula**, select Total labour and Transport Charges with the Add operation, then select **Use this column for the estimate total**. The separate transport field under Summary is for an estimate-wide charge.

Choose **With material** under Work items to enter a material, quantity and rate per item. **Without material** hides those fields and excludes their cost. Switching back restores the entries. The language and appearance menu remembers English, Hindi or Gujarati and your light, dark or system theme on the current browser. The core estimate interface is translated. Some administration screens and printed documents use English.

## Documents and customer approval

- **Print / PDF** opens a print layout. Use **Print / Save PDF** in the browser, select **Save as PDF**, and disable browser headers and footers. The print layout uses the estimate's visible print columns and has three styles and both A4 orientations.
- **Issue estimate** locks a version. Use **Create sharing link** to generate a revocable link valid for 14 days. The recipient can open the issued version and record acceptance. WhatsApp opens a message for the owner to review and send.
- Links using localhost only work on the same computer. Customer sharing across devices requires the deployed HTTPS address.
- **Create / open invoice** appears after approval. Record payments separately from the estimate advance. An invoice retains its issued estimate version.
- **Import XLSX** previews the first sheet. Put headers in the first row, map them to the current estimate columns, and confirm. Embedded formula cells are skipped. **Export XLSX** writes text and calculated values without executable formulas.

## Testing

    npm run check
    npm run lint
    npm test
    $env:BROWSER_CHANNEL = 'msedge'
    npm run test:browser

The browser test uses installed Microsoft Edge in headless mode. If Edge is unavailable, install a supported Playwright browser outside this workflow, remove BROWSER_CHANNEL from the shell environment, and run the browser test. The browser test and HTTP integration tests use synthetic credentials and in-memory databases; the HTTP test requires local loopback access. There is no frontend compilation step.

## Render Node web service

Use the repository root and a native Node web service with Node 24. Select the free instance if available. Use `npm ci --omit=dev` for the build and `npm start` for startup. No frontend build or disk is required. The server binds all IPv4 interfaces on Render's injected `PORT`. Use `/login` as a basic HTTP health check. It verifies startup but does not continuously check Turso.

Configure `PUBLIC_ORIGIN` as the exact external HTTPS origin without a path, plus `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` for a writable database with schema permissions. The complete `LIBSQL_DATABASE_URL` and `LIBSQL_AUTH_TOKEN` pair also works and takes precedence. Avoid mixing pairs. The service ignores `DATABASE_FILE` and `HOST` on Render. No manual `NODE_ENV` setting is needed for secure cookies.

For an empty database supply `OWNER_USERNAME` and `OWNER_PASSWORD` together. Startup requires an enabled owner. Verify sign-in, remove both bootstrap variables, restart and verify sign-in again. Existing users are preserved. Local data is not migrated. Use `npm run dev` for local development.

Before public release review the staged file list and include the manifests, server, lib (including hosting.mjs and schema.sql), and public assets. Keep environment files, databases, tests and fixtures private. Run `node --test test/render.test.mjs test/deployment.test.mjs` locally before release. These tests are excluded from the public repository.

Allow for cold starts after idle periods, ephemeral local storage and provider usage limits. Verify current business-use terms, quotas, backup coverage and proxy behavior. The service trusts the last forwarded address only on Render. Check that the edge sets or appends the real client IP. Test login, static modules, drafts, sharing and billing with synthetic records before customer use.

## Optional Vercel deployment

Use the repository root, Other framework preset and no frontend build step. Keep the output directory from `vercel.json`. Static assets come from `public` at the site root. The Node function handles pages and API routes. Verify plan eligibility for commercial use and database quotas before launch.

1. Set `PUBLIC_ORIGIN` to the exact canonical HTTPS origin. Use the Marketplace pair `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`, or `LIBSQL_DATABASE_URL` and `LIBSQL_AUTH_TOKEN`. Either LIBSQL variable selects that pair, so remove stale partial overrides. Use a secure libSQL or HTTPS endpoint and grant schema and data write access. Isolate preview databases and secrets.
2. For an empty database set both `OWNER_USERNAME` and `OWNER_PASSWORD`. The first dynamic request initializes the schema and creates an owner only if the users table is empty. Without this pair an empty database has no sign-in. After confirming sign-in, remove both bootstrap variables and redeploy. Existing users are preserved. Local records are not transferred automatically.
3. Deploy through the Vercel dashboard or your normal review workflow. Do not set `DATABASE_FILE` for Vercel.
4. Verify sign-in, a synthetic estimate, customer approval, and a shared link before entering customer data.

Check the root page, CSS, JavaScript module MIME types, service worker, nested API requests and shared links on the canonical domain. Verify Vercel supplies the trusted client IP header for login and enquiry limits. Missing addresses share one fallback bucket. The database stores bucket keys, counters and expiration times. Subsequent limited requests clear expired entries.

Run `node --test test/deployment.test.mjs` for isolated offline checks. XLSX preview uses yauzl validation followed by the ExcelJS document reader and JSZip. The installed streaming dependency unzipper remains in the dependency tree. Keep streaming imports out of this path and retest the internal document import on upgrades. Preview ignores merge formatting and hyperlinks. Archive limits reduce resource use but do not isolate XML parsing. Restrict uploads to trusted staff and review dependency advisories before production.

The service worker caches only a generic offline page. Browser data and private documents are served with no-store. To install on a phone, open the deployed HTTPS address and select **Install app** in the language and appearance menu. You can also use the browser’s **Add to Home Screen** option. This is a progressive web app. Offline draft sync and an Android APK are outside this build.

## Backup and restore

Use the remote libSQL provider's documented backup and restore process. Test a restore against a non-production database before relying on it. For local development, the SQLite file and matching write-ahead-log files can be copied only while the local process is stopped.

## Scope

This implementation uses Node.js, browser JavaScript and libSQL. Local development uses a `file:` libSQL URL derived from `DATABASE_FILE`; Vercel uses `LIBSQL_DATABASE_URL`. Both use the same decimal calculation engine and async transaction adapter.

The owner can manage business settings, staff, enquiries, public services, before-and-after portfolio entries, customers, project records, rates, materials, expenses, formula presets and basic billing reports. Portfolio entries start hidden. Publish only work photos and location details approved for public use. Receipt photos stay in the private workspace. Private project photo galleries, complete customer histories, email recovery, offline editing, Android packaging and advanced reporting remain incomplete. Review the workflow with synthetic data before a production rollout.
