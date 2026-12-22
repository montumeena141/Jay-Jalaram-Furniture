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

The browser test uses installed Microsoft Edge in headless mode. If Edge is unavailable, use npx playwright install chromium, remove BROWSER_CHANNEL from the shell environment, and run the browser test. The browser test uses synthetic credentials and an in-memory database. The HTTP integration test uses an isolated temporary database and requires local loopback access. There is no frontend compilation step.

## Deploy

1. Provision a single Node.js 24 LTS host with persistent local storage. Install production packages with npm ci --omit=dev.
2. Run the app as an unprivileged service. Set NODE_ENV=production, HOST=127.0.0.1, PORT=3000, PUBLIC_ORIGIN to the exact external HTTPS origin, and DATABASE_FILE to an absolute path on the persistent volume.
3. Route HTTPS to the service using a reverse proxy on the same host. Configure a valid TLS certificate and apply rate limits at the proxy for public submissions and login. Run one application instance per database. The application uses SQLite and in-process rate limits.
4. Initialize the owner once with service-managed environment variables and remove them after startup. Verify login, issue a test estimate and open its share link from a second device before handling customer data.

The service worker caches only a generic offline page. Browser data and private documents are served with no-store. To install on a phone, open the deployed HTTPS address and select **Install app** in the language and appearance menu. You can also use the browser’s **Add to Home Screen** option. This is a progressive web app. Offline draft sync and an Android APK are outside this build.

## Backup and restore

Stop the application and allow all connections to close. Copy the SQLite database and any matching -wal file to encrypted, access-controlled backup storage. A clean shutdown normally checkpoints the write-ahead log. Keep each backup in a separate folder with its date. To restore, stop the application, move the current database and matching sidecar files into a dated recovery folder, and copy the backup into the configured location. Restart and verify sign-in and a known estimate. Test a restore on a separate machine before relying on the process.

## Scope

This implementation uses Node.js, browser JavaScript and SQLite. It uses a single server and the same decimal calculation engine for previews and writes. The npm registry was initially unavailable in the restricted environment, so the core was built with the available runtime. Excel support and test tools were installed later with approved network access. PostgreSQL, Prisma, Next.js and TypeScript are outside this build.

The owner can manage business settings, staff, enquiries, public services, before-and-after portfolio entries, customers, project records, rates, materials, expenses, formula presets and basic billing reports. Portfolio entries start hidden. Publish only work photos and location details approved for public use. Receipt photos stay in the private workspace. Private project photo galleries, complete customer histories, email recovery, offline editing, Android packaging and advanced reporting remain incomplete. Review the workflow with synthetic data before a production rollout.
