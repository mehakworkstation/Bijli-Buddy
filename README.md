# Bijli Buddy

A home energy assistant for Karachi. It covers [CodeStorm track 5, Bijli Buddy — Power at Home](https://codestorm-karachi-hack-day.devpost.com/). Families can see where their units go, estimate a monthly residential bill and follow their feeder's load-shedding schedule.

![Example household](evidence/1366-sample.jpg)

## [Open the live app](https://bijli-buddy-alpha.vercel.app/)

Launch Bijli Buddy to keep a home on the server. Explore example is separate and resets on refresh. The live app uses a secure, HTTP-only cookie to find your private home on this browser. Export a backup under History before clearing cookies or moving to another device. Use Restore backup to bring over a home from the offline file or Windows server. On your first visit after the upgrade, use **Import saved home** to copy a previous browser-only home from this same site before making new edits. This leaves your original browser copy intact.

## Run on Windows

1. Extract the full ZIP. Keep the files together.
2. With Node.js 24 installed, double-click **Start Bijli Buddy.cmd**. Leave that window open. If the browser does not open, visit [127.0.0.1:4177](http://127.0.0.1:4177).
3. Choose **Launch Bijli Buddy** for your own home or **Explore example** to try a separate household. Click the Bijli Buddy logo in the dashboard to return to the landing page. Choose an appliance, enter meter readings or look up a feeder. To stop the server, press Ctrl+C in the terminal.

There is no dependency installation, camera, account number, API key or payment. The same server starts with `node server.js` in the project folder. A Node SQLite experimental warning can appear on some releases.

**Quick offline option**. Opening index.html directly uses the same calculation module with browser storage. Static hosting of the HTML file also runs in browser mode. See the storage label below the active screen. If storage is blocked, download a backup before closing. Opening the file, running the local server and using the hosted app create separate homes.

## Plan a bill

Choose **Explore example** and open **Budget planner** on Home or Bill. The original four tabs and landing page are unchanged.

![Planner preview](evidence/1366-planner.jpg)

1. Enter **6500** as the monthly budget and select **200 units**. You can set either goal alone. The smaller allowance wins.
2. Check the 30-day sample. At 235.5 kWh the forecast is Rs 8,511.60. The planner suggests cutting the 1,200 W AC by 60 minutes per day to reach 199.5 kWh. The estimate becomes Rs 6,382.00, a saving of Rs 2,129.60. The 0.5 kWh margin is small. The comparison uses the standard 2 kW sample tariff and zero tax and adjustments.
3. Expand **Which appliances can change?** and untick the AC to recalculate without it. Untick any device that must keep running. Refrigeration and recognized critical equipment are locked. Unknown names default to excluded. The device names are hints and cannot determine your household's needs.
4. Select **Save plan** to save targets and preferences alone. **Apply suggested hours** also changes the appliance model. Reopen the planner before another edit or reload for **Undo last change**, which restores the previous hours. No hardware is controlled. To clear both targets, leave the amount blank and select **No slab limit**, then save.
5. For the partial-cycle demo, use the original example with the AC at three hours a day. Enter meter readings of **1000** and **1170** over **24 days** of a **30-day cycle**. Under the same 200-unit target, 30 kWh remain for six days. At the current pace the forecast is 212.5 kWh. Reducing daily AC use by 105 minutes could bring it to 199.9 kWh. Meter plans are advice only. Saving never rewrites the readings. Update readings and elapsed days as the cycle advances.

### How it works

The local Node API, hosted Worker and offline HTML use the same engine. The planner estimates the maximum whole billed units affordable under the selected rate, fixed charges, tax estimate, adjustments and credits by searching the invoice function. Daily allowances round down to hundredths. Targets persist across cycles until cleared. Billing category eligibility is not inferred. A slab limit is inactive for time-of-use tariffs. Warnings appear inside the app when you use it, with no background tracking or push notifications.

The planner ranks permitted appliances by total units saved per minute of daily reduction, considering quantity, wattage and eligible days. It keeps at least one third of current hours for each recommendation, rounds cuts to whole minutes and recalculates the entire bill once after the combined changes. Reapplying can lower hours further. This is a deterministic heuristic, not a guarantee of the lowest possible bill. For meter plans, it counts at most the scheduled active days minus elapsed days. That conservative assumption avoids promising savings for use that might already have occurred. Closed cycles, previously exceeded limits, unaffordable fixed charges and insufficient adjustable use are identified instead of promising impossible results.

## Try a 60-second demo

1. Click **Explore example** on the landing page. Five appliance entries add up to 235.5 kWh over 30 days. The air conditioner alone uses 108 kWh.
2. Under **What if you used less?**, choose **Air conditioner** and type **2** in place of **3**. The monthly estimate falls by Rs 2,129.60. Apply the change.
3. In **Bill**, check the calculation. The standard example moves from 236 billed units at Rs 33.10 plus Rs 700 fixed to 200 at Rs 28.91 plus Rs 600 fixed. Before tax and adjustments that is Rs 8,511.60 down to Rs 6,382.00. The rate changes on all units, which explains the size of the difference.
4. From **Home**, select **Enter readings**. Enter a previous reading of 1,200 and a current reading of 1,260 across ten days. The 30-day projection is 180 kWh. Bill calculations can switch between meter and appliances without double counting.
5. In **Power cuts**, search for Malir City on Airport 2. Compare its four scheduled windows with the Karachi-time marker. Use **Power went out** and **Power is back** to record actual interruptions separately.
6. In **Bill**, save a month. **History** exports CSV and saves or restores a JSON backup. Click **My home** to leave the example. Refreshing resets the sample.

## What the numbers mean

- Each device contributes quantity × average watts × hours per active day × active days ÷ 1,000. Presets are editable illustrations. Refrigerators and inverter ACs can draw much less than their rated wattage. Use actual running hours or average draw. The model makes no automatic deduction for outages.
- The meter forecast extends the difference between two cumulative readings at the observed daily rate. Use an import meter with a multiplier of one, with no replacement or rollover. Solar exports and net metering are outside this model.
- The default example uses standard non-time-of-use rates and 2 kW sanctioned load. Choose the category and load shown on your bill. The app cannot verify eligibility. Protected rates use two blocks through 200 units. The estimate falls back to standard above 200. Lifeline assumes qualifying single-phase service up to 1 kW. Time of use requires a peak share and maximum demand. Its demand charge uses the higher of half the sanctioned load and MDI.
- Energy totals are rounded to two decimals and bills to whole units before applying the rate. The entered tax percentage applies to a nonnegative energy, fixed and per-unit subtotal. Add other charges or credits after tax. Taxes, monthly fuel and quarterly adjustments default to zero. This is a planning estimate, and does not automatically reproduce subsidies, arrears or official levies.
- The directory contains 651 feeder and grid pairs across 55 grids from the published snapshot effective 23 October 2026. The schedule repeats in PKT, including windows crossing midnight. The marker updates every 15 seconds using the device clock. A missing entry does not guarantee uninterrupted power. Check KE Live for revised timings, faults and your actual feeder.

## Storage and tests

Vercel runs the functions in api/ with Node.js 24. Connect a private Blob store to the project (BLOB_STORE_ID with Vercel OIDC or a server-only BLOB_READ_WRITE_TOKEN). Use the repository root and the build settings from vercel.json. Run `npm ci` and `npm run build:vercel` to build the deployed HTML into dist/. On Vercel the build also exercises a fresh synthetic home against real storage and removes its test record.

GET /api/health reports configuration and feeder count. GET /api/home issues a browser cookie and loads that household. PUT /api/home validates and recalculates the data before saving. Revision numbers and conditional writes prevent stale changes from overwriting a newer home. POST /api/analyze evaluates the example without saving. Household requests require X-Bijli set to 1. The HTML file at the repository root stays usable offline.

The Node API binds to loopback by default and stores homes under the user's home directory in `.bijli-buddy/homes.sqlite`. Use BIJLI_DATA to choose a directory and PORT to change the port. A random HttpOnly cookie selects the home. Keep it private. Clearing cookies loses access, so use History to export a backup first. Use the same host on each visit. This local setup is for personal use. Example calculations never write to the household database.

The optional hosted implementation uses a Worker and a D1 SQLite binding named DB. Its HTTP handler and migration are in hosted/. Run `npm run build:worker` at the project root to generate hosted/index.mjs, and apply the supplied SQL once to an empty database before deployment. Keep access private. The hosted app also uses a browser cookie to select a household and does not sync with the local server.

- `node build.js` rebuilds index.html from ui/, data/, energy.js and the bundled licenses. Restart the server after rebuilding.
- `npm test` runs calculation, schedule, HTTP and Vercel adapter tests after `npm ci`.
- `npm run test:worker` builds the hosted version and tests its API against an in-memory SQLite adapter.
- For optional browser tests only, install Playwright with `npm install --no-save playwright`, then `npx playwright install chromium` and `npm run test:browser`. To use an existing Chromium binary, set CHROME_PATH. By default the tests use an in-memory database and the offline file. To exercise your deployed app, set BIJLI_TEST_URL to its HTTPS URL. This creates isolated synthetic browser sessions and writes test data to the configured store. The evidence folder includes captured results and screenshots. A mobile viewport was tested in Chromium, with no physical phone or Windows desktop involved.

## Sources and authorship

- [K-Electric residential tariff, Annex C, page 20, 12 February 2026](https://ke.com.pk/wp-content/uploads/2026/02/SRO-279I-dated-Feb-12-2026-2.pdf#page=20), [tariff updates](https://ke.com.pk/tariff-structure/) and [fixed charge guidance](https://ke.com.pk/faqs/).
- [K-Electric schedule PDF](https://ke.com.pk/wp-content/uploads/2026/10/LSM-Oct-2028.pdf) and [schedule lookup](https://ke.com.pk/load-shed-schedule/). Times in data/feeders.json are minutes after midnight. Both tariff and schedules are dated snapshots.
- The original Bijli Buddy landing page opens the updated household dashboard with its Karachi skyline. The visual styling draws on StillUp and includes adapted glass styles from Hireling. The fonts are DM Sans and DM Mono. See NOTICES.txt for attribution and licenses.
- OpenAI Codex assisted with the UI adaptation, energy model, schedule extraction, backend, tests and documentation. The demo household is synthetic. The budget planner, slab warnings and recommendations were also built with Codex. This project was assembled on 26 December 2026, after the listed in-person development window. No event participation or eligibility is claimed.
