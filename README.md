# LedgerLens
A local document review workbench for exploring deterministic financial-document extraction, evidence and reconciliation. Original demonstration; all samples are fictional. No customer data, external service, API key, or model involved.

## Run
Requires Node.js 20 or newer. No package installation or network connection is needed.

```sh
npm start
npm test
npm run build
```
Open http://127.0.0.1:4179. The optional PORT environment variable selects a different local port.

## Demo
1. Select Atlas Paper Co. or Juniper Demo Credit Union to inspect successful extraction.
2. Select Beacon Fixtures Ltd. to find the $10 arithmetic mismatch. Correct Total to 488.75, and confirm the review.
3. Use Page view for a document-like rendering or Raw text for unchanged source. Click an extracted field or transaction cell to highlight its source line; on mobile, use the evidence line badge to switch directly to the source. Edit extracted values; validation recalculates immediately. Source remains unchanged.
4. Export structured JSON including evidence, corrections, checks, confirmation timestamp and a net before/after change set; CSV exports corrected table rows with spreadsheet formula escaping.
5. Search or filter the review inbox by pending and confirmed documents, or import any supplied sample in fixtures/ or a compatible formatted text file. No files leave the browser.

## Architecture
- Node HTTP server serves four static assets on loopback only with a restrictive Content Security Policy; no data API.
- Browser parser supports explicitly labelled invoice and statement records followed by a CSV table. Quoted CSV fields, header checks, duplicate label warnings, per-line validation and integer-cent reconciliation.
- UI handles editable record and line values, validation, human confirmation and exports. Extraction coverage means fraction of required fields found with nonempty source evidence, not model confidence.
- Tests cover valid invoice and statement, discrepancy correction, malformed inputs, invalid dates, duplicate fields, quoted CSV, and formula injection.

## Limits
This is a synthetic-data portfolio demo, not production accounting software or a trained AI model. Parser accepts the documented .txt/.csv envelope (first line INVOICE or STATEMENT, labels matched exactly, then the exact CSV header in fixtures); not arbitrary PDFs, images, OCR, multilingual invoices or generic CSV. No document storage, currency conversion, tax rule interpretation, authentication, or bank connections. All amounts use up to two decimals; quantity must be a positive integer. Data stays in browser memory, and refreshing resets it. Review changes compare current values to immutable source; reverted edits are omitted. Approval timestamps use the local browser clock and are not independently authenticated. Export is allowed even if unconfirmed so reviewers can inspect incomplete records; JSON explicitly records review status.

## Screenshots & browser smoke
![Desktop review workspace](docs/desktop.png)

![Exception investigation and original source evidence](docs/exception.png)

![Confirmed correction with before-and-after evidence](docs/review-changes.png)

[Mobile source](docs/mobile.png) · [Mobile review](docs/mobile-review.png)

With the server running and Chrome/Chromium installed:
```sh
CHROME_BIN="/path/to/chrome" node scripts/browser-smoke.js
```
The browser test checks source-line evidence, correction and approval, sample switching, import, export, page/raw rendering, mobile tab selection and horizontal overflow, inbox filtering, and exported review timestamps and changes. The test uses a temporary isolated browser profile and writes synthetic screenshots to docs/.

## Development note

This original portfolio prototype was built with AI-assisted development and verified using local tests and synthetic fixtures. It is not a production or client system.
