# LoanAssay operator guide

## Installation boundaries

The public GitHub Pages site contains the marketing page and Storybook under `docs/`. The private workspace uses `app.html`, `app-dist/` and a same-origin FastAPI server. Each installation owns one SQLite database, an upload directory and a key. The public country lookup never runs in the private workspace.

Use synthetic material for evaluation. This implementation does not include a bank-approved risk model, live government registry access or a regulatory compliance assessment. Before handling real applications, have the bank validate the rules, storage controls, document parsers, authentication and data handling. Keep shadow mode on. No decision is sent to any upstream service.

## Start a workspace

Follow [the training instructions](README.md#try-the-docker-installation) to see the ten fictional staff accounts. Start a separate Compose project and data volume for a bank evaluation. On a fresh installation, set `PUBLIC_URL` to the exact external origin and supply the two real initial administrator identities in the terminal.

```sh
docker compose up -d --build
docker compose exec workspace python -m server.init --admin STAFF01 "First administrator" first@example.test --admin STAFF02 "Second administrator" second@example.test
```

The initializer refuses to replace existing accounts. Supply each temporary password to its owner privately. Treat QR codes, invitation output and authenticator seeds as secrets. Five failed attempts lock local login for 15 minutes. Inactive accounts lock after 60 days. A second administrator reviews invitations, permission changes, resets, locks and unlocks. In an isolated training workspace only, `docker compose exec workspace python -m server.init --reissue-training` replaces the unused invitations and leaves activated accounts intact.

The default address is [127.0.0.1 on port 8090](http://127.0.0.1:8090/). For other devices, put an approved TLS reverse proxy in front of this address. Restrict access at the network edge, limit body size and rate, and suppress request URLs containing search parameters in logs. Serve the workspace at the origin root. Run a single application worker. The local scheduler is designed for one instance. `docker compose down` stops the service while retaining the named volume. Keep the key with the installation and retain a separate protected recovery copy.

## Work without a connector

Run `docker compose exec workspace python -m server.doctor` after building. It opens an isolated test workspace inside the container with synthetic records and runs the real authenticated API in process. Expect PASS for import, duplicates, reconciliation, export and recovery. It does not validate a production volume, external scanner, proxy or identity provider. Never share the printed invitation codes or copy an installation key to a chat.

1. Leave **Connectors** unconfigured or use Manual. If a pull fails, keep the upstream application IDs. Continue through **Manual sync → Get template** as a Maker. Retain leading zeros and choose a unique external ID for every row.
2. Use **Bulk upload** to map and validate CSV or XLSX, or import application folders. Fix flagged rows before committing. Repeated application IDs are rejected. Verify the imported count against your register.
3. Select cases in **Cases** and choose **Export**. Without a selection this downloads the permitted filtered view. Keep the file in approved storage. Choose **Review JSON** for the same selection to download document hashes, flags, decision history and mapped data in one file. Each case is audited separately. Individual reviews are also available in Decision. Manually record decisions in the source system. No outbound write is sent.
4. Update only `amount` and `annual_turnover` in the returned CSV or XLSX and enter a `reason` on each changed row. Keep `application_id`, `reference` and `revision` unchanged. Use **Manual sync → Check returned file** to preview. Fix errors or re-export stale cases. Applying the changes rechecks every row, saves all or none, clears affected recommendations and sends changed files back to review. Final decisions remain locked. Other fields and scores cannot be set through this file.
5. Reconcile counts, IDs, amounts and the audit trail before resuming a pull. Keep the bank register as the source of record. If an incoming ID already exists, investigate the difference through review. Automated pulls skip existing IDs.

## Modules and optional draft generation

Fresh installations enable document intake. Two administrators must agree to activate training or voice through **Setup → Modules**. One requests a change, a different one approves it. Existing saved role definitions retain their permissions. Review access explicitly when upgrading. Training installs include TRAIN-01, COMP-01, WRITE-01 and EDIT-01 as separate synthetic accounts. Staff may have a unit for reporting.

Manual editing works with no model. Optionally set `LLM_URL` to a bank-operated OpenAI-compatible chat completions URL including the path, and `LLM_MODEL` to its model name. The default timeout is 60 seconds and output limit is 1200 tokens. Use a host reachable from the container. Recreate the service and check **Modules → Check model**. Keep `LLM_ALLOW_PUBLIC` off. Turning it on permits external transmission of prompt content. Check your deployment and egress rules before enabling any model. Model job payloads are encrypted. Audit entries use hashes and the model name. Backups omit transient generation jobs.

## Document intake

Enable **Document intake** through Modules. Open **Work → Document intake** as Maker. Upload up to 100 PDF or image files. Choose a kind if detection is ambiguous. Each detected kind creates a batch. **Try the sample** loads three invoices and a contract. The first invoice shows 12,900 against line items totalling 12,400. Check the source, change the total to 12400 and give a reason. Confirm all three sample BINs against the example register shown in the panel. A named checker who neither uploaded nor edited the batch signs it. Select signed batches for CSV or JSON export. Originals, detected values, source boxes, checks, corrections and reasons are retained locally in encrypted payloads. Signed records are locked.

In **Document kinds**, download the settings template. Edit the JSON locally or on screen and request approval. Each field needs an anchor or a regular expression with the desired value in its first capturing group. The default line-item pattern expects Item or Line and a trailing amount. Configure statement-specific patterns, ID formats and the confidence threshold before use. Scans need Tesseract. A field without a reliable source or an external register check needs a human. The application does not query a live register.

### Rosid branch intake

From a Rosid bank bundle, share the intake pack ZIP over an approved channel. Keep the file name in the form `APPLICATION-ID-intake-pack.zip` for bulk matching. As signed-in staff use the normal loan drop zone for a new or existing file, or **Bulk upload** for batches. Provide missing application fields manually or map a sheet by application ID. Attach all pages together. Applicant upload links refuse packs.

LoanAssay checks the v1 manifest and every JPEG before local reading, ignores the convenience PDF and keeps the encrypted page originals. Keep each pack within 100 pages and 200 MB. The Documents tab shows checklist progress and missing items. Identity-authorized staff can see hints labelled **From Rosid**. Hints do not populate reviewed inputs. The audit records the pack hash, capture time, app version, device model and checklist version. Hashes detect unexpected changes. They cannot prove who made the pack or verify the issuer.

## Policy training

Two administrators enable **Policy training** in Modules. Under **My training → Manage quizzes**, a Training author (TRAIN-01 in training) uploads a text PDF or DOCX. Document text, original files, clause snapshots, questions and answers remain on the installation. DOCX page numbers follow embedded page breaks. Use the source page view and clause editor to check splits. Each question has four options, one answer and one clause. Model drafts must quote the clause. **Try the sample** starts a fictional course without a model.

Send the draft to Compliance (COMP-01). A different reviewer can approve it, accept Bangla alongside English, or send it back with a note. Changes to approved questions create a new version. Assign approved versions to an individual, role or unit, set the due date and pass mark, and monitor completion. A role or unit assignment follows current directory membership. Reminders appear inside the app. **Completion** downloads completion or attempt CSVs.

Staff select an assigned course and submit their answers to see clause feedback. Passing issues a printable certificate valid for 365 days. Signed-in staff can enter its code under **My courses** or verify it with `GET /api/training/certificates/{code}`. Retire a course to close its assignments. Previous certificates keep their original issue and expiry dates.

## Brand voice

Enable **Brand voice** in Modules and use **Style guides** to download, edit and submit a JSON guide for independent admin approval. Define banned terms and replacements, the spelling of product names, extra claim expressions, a reading target and character limits. The starter guide is fictional.

A Writer (WRITE-01) enters a brief and writes copy, or requests an optional draft. Save to check it. Cite source lines with [1], [2] and so on in the same sentence. Checks verify marker presence and range. Editors must verify the claims themselves. English reading ease is a syllable-based estimate. Bangla is marked as unchecked. Each saved version includes the brief, guide snapshot, draft and findings in an encrypted payload.

An Editor (EDIT-01) returns the draft or approves a specific version. Approval of outstanding findings requires an explanation. An approved version is locked and hash-checked on download. Choose Markdown, plain text or HTML. The app never posts or sends the copy.

## Retail and the applicant web app

Retail is a shadow-mode evaluation using synthetic applications. Before using real data, validate product rules, eligibility criteria, compliance, legal wording, retention, withdrawal after a decision, and access to an approved Android installer. The evaluation has no live identity check, bureau query, disbursement or contract-signing service. Connectors and language models are unnecessary for these steps.

1. Configure the application origin and HTTPS reverse proxy for applicant access. Never use a public GitHub Pages demo to collect information. Leave `LEDGER_APP_URL` empty unless the bank distributes a trusted Android build at an approved HTTPS location. An iPhone or a phone without Bengal Ledger can use the documents-only path.
2. Two administrators review **Retail rules**. Set limits, terms, annual rates, score threshold, debt limit and salary multiple for each product. Each new invitation captures the current settings. The private server uses one rate per product with or without a Ledger file. The public examples illustrate sample rates only.
3. A Maker opens **Retail loans → Send apply link**. Choose a branch, contact, product and expiry. Create the private link and copy it or open an SMS or email draft. Send it through an approved channel. For up to 500 invitations, download the template, validate the file, then create the invitation CSV. Keep that file confidential. Repeated external IDs are rejected. **Export queue** downloads current case states for reconciliation.
4. The invitation link is a bearer credential. It expires after seven days by default and permits one submission. Resending invalidates the earlier link. The browser uses the fragment so access logs do not contain the token. After submission a separate status link replaces it, valid for 30 days. If lost, reverify identity before issuing a replacement. Backups omit links.
5. Applicants select a product, amount and term, add ID front and back, selfie and salary or bank statement, and optionally a supporting paper. Each document can be a PDF or supported image up to 16 MB. File selection and the optional CSV preview stay in the browser until consent and **Send with my application**. The app records consent version and time. The CSV is optional at all times.
6. The browser and server read the Bengal Ledger export columns `date,time,amount,currency,country,type,source,description,from_account,from_sender,vendor_or_website,notes`. Use UTF-8, BDT, Income or Expense, up to 12 calendar months, 50,000 transactions and 8 MB. The server reads all fields in memory. It retains summaries, indicative keyword-derived spending groups, the file hash and checks in the encrypted case. It discards the original CSV. ID images and other submitted documents remain encrypted in the file store. The applicant may withdraw Ledger data before an offer or decline. This clears the current summary, hash reference and evidence assessment. Earlier backups are governed by the bank’s retention process.
7. As Maker, open the application and review the **Bengal Ledger file** tab. Compare the statement, manually confirm contact and ID against bank records, enter the independently assessed score, existing monthly repayments and CIB outcome in **Decision**. A checker with identity access can download the original documents. Have authorized staff review them before recording evidence. Thin coverage, inconsistent order or duplicate entries prompt investigation. An unsigned export cannot prove authenticity, salary timing or a bill due date.
8. Eligibility compares the recorded score, proposed monthly debt burden and salary multiple against the saved rule. A different officer confirms, holds or declines with a reason. After a refresh the applicant sees the offer and can request a changed amount, read the sample agreement, then accept in a separate step. The offer expires after seven days.

## Walk through the screens

1. In **Overview**, review the six setup steps. A handoff copies a link that requires the appropriate permissions. No email is sent.
2. Optionally, in **Connectors**, choose **Sample**. Continue to mapping and run the test pull. The test validates three applications without creating cases. Save and choose **Pull now** to import them in training. A repeat pull skips matching application IDs. **Sync** records outcomes and held decisions.
3. In **Products & checklists**, review amount limits, document types, conditions, age and issuer checks. Export a template before importing an edited CSV or Excel file. Published changes apply to new cases. Product names starting with `Corporate` select the corporate profile.
4. In **Scorecards & rules**, set group weights totalling 100, point ranges, age limits, classification rules and the authenticity referral threshold. The back-test compares rule outcomes to the last 20 available decided cases in the profile. This comparison measures agreement with human decisions. It cannot predict repayment. Version history links download previous settings.
5. In **Verification & models**, run the health check. Tesseract, PDF text reading, QR detection and deterministic extraction run locally. Record manual issuer results under **Documents**. The template registry checks an expected text marker when an issuer is found in the first 30,000 characters of a bank statement and the bank records at least five genuine examples. QR detection alone cannot authenticate an issuer.
6. In **Team & roles**, invite staff and have another admin review. **Sync from directory** imports an SSO directory export with headers `id,name,email,role,branch` and an optional sixth `unit` column. Preview the changes and request approval. Missing users stay unchanged. Use comma-separated branch codes in a quoted CSV cell, or `*` for all branches where permitted.
7. Open **Cases** as a maker. Drag files onto the queue or a case, check extracted fields and confirm the destination. The applicant link accepts one file or ZIP, expires after 24 hours and requires a reachable workspace address. Share it privately through an approved channel. The application never sends a message.
8. Review signals, financial amounts, each party’s report and any manual ICRRS grade. Reviewers enter the grade from a separate bank assessment. Application edits invalidate prior recommendations. A separate checker can return, escalate, approve or reject within the configured limits. **Export review** produces a manual JSON package with the available policy, evidence hashes, outcomes and mapped fields. The audit tab shows the staff and event trail.

## Input formats and limits

- PDF, JPEG, PNG, HEIC or a ZIP containing these documents. Files are limited to 200 MiB each. ZIP expansion is limited to 256 MiB and 100 documents. Use one folder per applicant for bulk jobs. A repeated hash is skipped within a case. An updated file with the same name is versioned.
- CSV uses UTF-8. Excel uses non-macro XLSX. Use a header row, up to 5,000 data rows and 100 columns per sheet. Use text cells for identifiers with leading zeroes. **Bulk upload → Get template** downloads an example. Map business name, product, amount and branch. Match ZIP folder names to application IDs. Review all row errors before committing. Use the same external IDs for duplicate detection across feeds.
- Labelled lines such as `Business name: Example Foods`, `Loan amount: 4500000`, `Branch code: 0112`, `CIB Class: SMA` and `Report date: 2026-12-01` are recognized. The parser reads explicit statement columns in `Date Debit Credit Balance` order, with ungrouped numeric amounts, and checks adjacent running balances. The first recognized statement prefills the cash-flow table. Review additional accounts manually. For CIB reports the optional row format is `Facility (lakh): Long-term | Example Bank | 50 | 42 | 2 | SMA | UC UC SMA`. History is oldest first. Check every extracted field.
- PDF reading is limited to 250 pages. Local OCR processes scanned pages among the first 20. Active-content checks are heuristic. Password protection, unsupported layouts, handwriting, image quality and scans can prevent extraction. The officer can label and review these files manually. The dashboard risk grade is an illustrative weighted score. Training records may show fixed example scores. No network model service is invoked.

## Connect internal systems

Set these in the operator-controlled `.env` and recreate the service with `docker compose up -d`. Keep endpoints, tokens, client secrets, certificates, keys and host files private. Supply files through operator-controlled read-only container mounts. Do not commit them.

| Setting | Purpose |
| --- | --- |
| `BANK_NAME`, `SITE_NAME`, `PUBLIC_URL` | Bank identity, data centre and exact browser origin |
| `SAML_IDP_URL`, `SAML_IDP_ENTITY`, `SAML_IDP_CERT` | Bank IdP over HTTPS. SP entity is the workspace origin, ACS is `/api/sso/acs`. Require signed responses and assertions with an approved work email as NameID. |
| `SAML_GROUP_ATTRIBUTE`, `SAML_ROLE_GROUPS` | Optional group attribute and a JSON object mapping each role to an exact directory group |
| `LLM_URL`, `LLM_MODEL` | Optional internal chat completions endpoint and model. Leave both unset for manual operation. |
| `LLM_TIMEOUT`, `LLM_MAX_TOKENS` | Seconds per request and maximum output tokens, default 60 and 1200. |
| `LLM_ALLOW_PUBLIC` | Default 0. Setting 1 permits public addresses and displays a warning. |
| `LOS_SYSTEM` | One of `REST`, `Salesforce`, `Dataverse`, `Twenty` or `SFTP`. The wizard must select the same system. Manual and CSV modes need no credentials. |
| `LOS_URL`, `LOS_LIST_PATH` | Fixed HTTPS endpoint returning an application list or bounded JSON envelope. Default collection paths are `applications`, `records`, `value` and `data.opportunities` respectively. Use dot-separated nested paths. Provide a bounded feed of at most 16 MiB and 5,000 records without pagination. |
| `LOS_TOKEN` or `LOS_TOKEN_URL`, `LOS_CLIENT_ID`, `LOS_CLIENT_SECRET`, optional `LOS_SCOPE` | Read-only bearer token or HTTPS OAuth client credentials. `LOS_CA` can point to the approved CA bundle. |
| `LOS_HOST`, `LOS_PORT`, `LOS_USER`, `LOS_KNOWN_HOSTS`, `LOS_PRIVATE_KEY`, `LOS_MANIFEST` | SFTP host, port, user, pinned host keys, identity file and CSV path |
| `LOS_WEBHOOK_SECRET` | At least 32 random characters. For the REST connector, POST a JSON array to `/hooks/loanassay` with `X-Timestamp` in Unix seconds and `X-Signature` as lowercase hex HMAC-SHA256 over the timestamp, a dot, then the exact request body. Five-minute time window and single-use signatures. |

Map the external ID, product, branch, requested BDT amount and business name. Inspect the test result before saving. Scheduled pulls pause after three failures. Correct the source or mapping, then retry with **Pull now**. CRM adapters read the configured collection. No vendor-side application, consent or object permissions are provisioned automatically.

## Storage and recovery

The Compose volume is mounted at `/data`. Native installs default to `var/` or `LOANASSAY_DATA`. Case payloads and uploaded originals use application encryption. Staff metadata, settings, job summaries and the audit log are in SQLite. Protect the volume, its backups and the separate key. Use encrypted storage and restrict system access. A hash chain helps check the log for changes. Store trusted checkpoints separately.

```sh
docker compose exec workspace python -m server.maintenance audit
docker compose exec workspace python -m server.maintenance expire
docker compose exec workspace python -m server.maintenance backup --to /data/snapshot.zip
```

The expiry command removes expired tokens and unattached uploads older than one day. Audit and backup both check the log chain, decrypt case records and verify every attached file against its stored SHA-256 digest. The backup excludes sessions, grants, retail links, transient model jobs and the encryption key. Select a new destination each time. Move the snapshot into protected backup storage. For a restore, stop the service, unpack into a fresh protected volume, restore the matching `key` separately, give UID 10001 access and verify the audit chain before use. Retention for attached files and closed cases is operator managed.

The training configuration leaves ClamAV off. To enforce scanning, set `REQUIRE_SCAN=1` and `CLAMD_HOST=scanner`, then run `docker compose --profile scan up -d`. Provide approved signature updates, wait for a healthy scanner and check its size limits. A required unavailable scanner blocks ingestion. Test the scanner and SSO with the bank before wider deployment.

## Reproduce the checks

With Python 3.13, a virtual environment and Node 22.12 or newer, run the following from the checkout.

```sh
npm ci
npm run build:app
npm run build:pages
python -m pip install -r requirements.txt pytest playwright
python -m pytest -q tests
python -m playwright install chromium
python tests/browser_check.py
```

The browser check uses temporary data and its own loopback port. It exercises invitation activation, the synthetic queue, metric editing, a CIB change, maker and checker handoff, spreadsheet import and a sample sync. No action workflow is required.
