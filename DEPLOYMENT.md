# Deploying and running CAIRN

CAIRN has two parts: a React site built by Vite (`client/`) and an Express API with MongoDB (`server/`).
On Vercel, the site is served as static files and the whole API runs as one serverless function (`api/index.js`) under `/api` on the same domain, so the session cookie is first-party.
The API can also run as an ordinary long-lived Node process (`npm start` in `server/`).

## 1. What works and what needs outside setup

| Area | Status |
| --- | --- |
| Accounts, sessions, roles (learner, moderator, admin), admin dashboard, content management, moderation, audit log, platform settings, account deletion | Implemented and covered by `server/tests` and a browser end-to-end run |
| Career paths, roadmaps, resources, courses, quizzes, projects, portfolio, community, notifications | Implemented and tested (earlier phases) |
| Password-reset and reminder **email** | Needs an SMTP provider (`SMTP_*`). Without it no email is sent; the admin overview shows 0 emailed. |
| **AI** learning assistant and AI explanations in career discovery | Needs a Google Gemini API key in `GEMINI_API_KEY` (or another provider through `AI_*`). Without it the assistant says it is unavailable, and career discovery uses its rule-based results. Check the setup with `npm run ai:check`. |
| **AI practice** (generated exercise sets, AI review of written and code answers) | Uses the same AI setup as the assistant. Without it, saved sets, objective marking, hints, review sets and history still work; new sets cannot be generated. Daily allowances: `AI_DAILY_PRACTICE_SETS_PER_USER` (8), `AI_DAILY_PRACTICE_REVIEWS_PER_USER` (60). |
| **Running learners' code** in Practice | **Not operational by default.** Needs a Judge0 sandbox (`JUDGE0_URL`, optionally `JUDGE0_AUTH_TOKEN` / `JUDGE0_AUTH_HEADER`): self-hosted, or a hosted plan (may be paid). Without it, code answers are reviewed by the AI and labelled "your code was not run"; no test results are ever shown. |
| **Images in Community** posts and replies | Needs a Cloudinary account (free plan, no card) in `CLOUDINARY_URL`. Without it the image button is hidden and uploads return 503; text posts and replies are unaffected. |
| Reminders for learners who are offline | Needs either `REMINDER_SWEEP_MINUTES` on a long-running server, or a scheduler calling `GET /api/jobs/reminders` with `CRON_SECRET` on serverless hosting |
| AI cost estimates | Needs `AI_PRICE_*` and a provider that reports token counts. Estimates only, not an invoice. |
| Database backups | Not done by CAIRN. Set them up in your database host (section 7). |
| Rate limits shared across serverless instances | Not implemented. Limits are kept in memory per instance (section 9). |

## 2. Environment variables

The server reads `server/.env` locally and the host's environment in production. `server/.env.example` lists every variable with comments. Never commit `.env`.

Required in production:

- `NODE_ENV=production`
- `MONGODB_URI`: the connection string, including the database name (e.g. `.../cairn`).
- `JWT_SECRET`: at least 32 random characters. Generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`. Changing it signs everyone out.
- `CLIENT_URL`: the site's public URL, e.g. `https://your-app.vercel.app`. Used for CORS, the trusted-origin check and links in emails.
- `TRUST_PROXY`: `1` behind one proxy (Vercel, Render, Railway, Nginx), so rate limits see the real client IP.

Optional: `GEMINI_API_KEY` and `GEMINI_MODEL` (AI, see below), `SMTP_*` and `EMAIL_FROM`, `AI_*`, `JUDGE0_*` (code sandbox for Practice), `CLOUDINARY_URL` (Community images, see below), `CRON_SECRET`, `REMINDER_SWEEP_MINUTES`, `SESSION_TTL_DAYS`, `COOKIE_*`.

The client needs no variables when the API is on the same origin (`client/.env.example`). Nothing secret may ever go in a `VITE_*` variable: those are built into public JavaScript.

**Turning on AI (Google Gemini):**

1. Create a key at https://aistudio.google.com/apikey.
2. Locally, add `GEMINI_API_KEY=...` to `server/.env`, then run `npm run ai:check` in `server/`. It sends one tiny request and prints the reply without the key.
3. For the live site, add `GEMINI_API_KEY` to the Vercel project (Settings → Environment Variables → Production; mark it Sensitive), then redeploy. A local `.env` never reaches Vercel.
4. Optional: `GEMINI_MODEL` (default `gemini-3.5-flash-lite`, fast and free-tier; `gemini-3.8-flash` is free-tier too but much slower).

Free-tier quotas are per Google project. If billing is enabled on that project, usage beyond the free tier is charged by Google.

**Turning on Community images (Cloudinary):**

1. Create a free account at https://cloudinary.com/users/register_free (no card). The free plan gives 25 monthly credits; one credit is about 1 GB of storage, 1 GB of bandwidth or 1,000 transformations.
2. In the Cloudinary console open Settings → API Keys and copy the **API environment variable** (`cloudinary://<key>:<secret>@<cloud_name>`).
3. Locally, add `CLOUDINARY_URL=...` to `server/.env` and restart the server. For the live site add it to Vercel (Production, Sensitive) and redeploy.
4. Check: signed in, `GET /api/community/images/status` returns `"available": true`, and the image button appears beside the post editor.

How it works: the browser sends each image to `POST /api/community/images` (signed-in members, 30 uploads per 15 minutes). The server reads the file's first bytes and accepts only JPEG, PNG, WebP and GIF up to 4 MB and 12,000 px, whatever the file name says, then uploads it to Cloudinary with a random name under `cairn/community/` using a signed request (the secret never leaves the server). Cloudinary stores a re-encoded copy at most 4096 px on its longest side, so stored files carry no EXIF data such as camera details or GPS location. MongoDB keeps only the URL, the Cloudinary id, size, type, original name and upload time. Pages show resized copies (`f_auto,q_auto`, longest side 720 or 1600 px). Limits: 6 images per post, 4 per reply, 20 uploaded but unpublished per member.

Orphaned files: images removed from a post or reply, or on deleted posts, replies and accounts, are deleted from Cloudinary straight away. Uploads never published are deleted after 24 hours, swept whenever someone uploads. On serverless hosting you can also call `GET /api/jobs/community-images` with `CRON_SECRET` (e.g. daily) to sweep without waiting for an upload. If Cloudinary is unreachable during a deletion, the record is kept and the deletion is retried later.

AI keys and SMTP passwords live only in environment variables. The admin dashboard shows whether AI is configured, but never shows or stores keys.

## 3. Database setup

1. Create a MongoDB database (MongoDB Atlas or your own server).
2. In Atlas, create a database user with read/write access to that database only, and allow the network your API runs from. Vercel functions use changing IPs, so Atlas needs `0.0.0.0/0` there; rely on a strong password.
3. Put the connection string in `MONGODB_URI`.

## 4. Seeding content

The careers, roadmaps, resources, courses, quizzes and projects are written as code in `server/src/content`. Seeding copies them into the database and creates the indexes:

```bash
cd server
npm ci
MONGODB_URI="<your connection string>" npm run seed
```

Run it after the first deployment and after every release that changes content or models. It is safe to run again:

- It updates content from the files and never deletes learners' progress.
- It skips anything an admin has edited in the dashboard ("Edited in admin").
- On a long-running server, the content sync also runs at startup.

## 5. Creating the first admin

No sign-up form or API can make anyone staff. The first admin is created by someone with server and database access:

1. Sign up normally on the site with the account that should become admin.
2. From `server/`, with `MONGODB_URI` pointing at the production database:

```bash
npm run --silent make-admin -- person@example.com                  # admin
npm run --silent make-admin -- person@example.com --role moderator
npm run --silent make-admin -- person@example.com --revoke         # back to learner
```

The role change takes effect on that person's next request. It is written to the audit log with the actor "Server script". After that, admins can change roles under **Staff → Users**.

The script refuses to demote the last active admin. `--silent` stops npm from echoing the command line, which includes the email address.

## 6. Deploying to Vercel

1. Import the repository in Vercel. `vercel.json` already sets the install and build commands, the output folder and the API function. The region is `bom1`; change it to one near your database.
2. Add the environment variables from section 2 for the Production environment.
3. Deploy, then seed (section 4) and create the first admin (section 5).
4. Run the checks in section 8.

To run the API as a long-lived Node process instead:

```bash
cd server && npm ci && npm run build && NODE_ENV=production npm start
cd client && npm ci && npm run build   # serve client/dist; send /api to the server
```

The client's routes are client-side: send every non-`/api` path to `index.html`.

## 7. Backups and recovery

CAIRN does not back itself up.

- **Atlas:** check whether your cluster tier includes Cloud Backup, and turn it on if it does. The free tier does not include it, so use `mongodump` on a schedule instead.
- **Any MongoDB:**

  ```bash
  mongodump --uri="$MONGODB_URI" --archive=cairn-$(date +%F).gz --gzip
  mongorestore --uri="$MONGODB_URI" --archive=cairn-2026-01-01.gz --gzip --drop
  ```

  Keep archives off the database host, encrypted, and test a restore regularly. Restore into a fresh database first, point a copy of the API at it, and check the site before switching production.
- **Content** is also in git (`server/src/content`), so seeding restores the catalogue, but not learners' data or admin edits.
- **Profile photos and project images** are stored in the database, so they are included in database backups.

## 8. Health check and deployment checklist

`GET /api/health` returns `200 {"status":"ok","database":"up"}`, or `503` when the database can't be reached. Point uptime monitoring at it.

Before and after each production deployment:

- [ ] `cd server && npm run typecheck && npm test` pass (needs a local MongoDB on 27017).
- [ ] `cd client && npm run lint && npm run build` pass.
- [ ] Production variables are set (section 2); `JWT_SECRET` is unique to production.
- [ ] `npm run seed` has run against production if content or models changed.
- [ ] `GET /api/health` returns 200.
- [ ] Sign up, sign in and sign out work on the live site.
- [ ] An admin can open **Staff → Overview**, and a learner gets "This area is for CAIRN staff" at `/admin`.
- [ ] **Staff → AI usage** shows the state you expect: configured, or not configured.
- [ ] A database backup exists from before the deployment.

## 9. Security notes and known limits

- Sessions are httpOnly cookies backed by a `sessions` collection, so signing out, password changes, suspensions and account deletion end sessions immediately. No tokens are kept in `localStorage`.
- Every staff endpoint checks the role's permissions on the server; hiding links in the UI is only for convenience. Moderators can review reports and suspend learners; only admins can see email addresses, change roles, edit content and settings, or view AI usage and the audit log.
- The audit log rejects updates and deletes at the model level and never stores passwords, tokens, keys or email addresses. Anyone with direct database access can still change it, so restrict database users.
- Rate limits (sign-in, sign-up, password reset, AI, admin, account deletion) are kept in memory. On serverless hosting each instance counts separately, so the limits are weaker than on a single server. A shared store such as Redis would fix this; it is not implemented.

## 10. Data retention

From what the code does today:

| Data | Kept |
| --- | --- |
| Sessions | Until sign-out, or `SESSION_TTL_DAYS` (default 7); MongoDB then removes them |
| Password-reset links | Until used or expired; MongoDB then removes them |
| Notifications | 180 days, then removed automatically |
| AI usage records (no message text) | Kept; on account deletion the user is removed from them |
| Assistant conversations, progress, portfolio, community posts | Until the member deletes them or deletes their account |
| Community images (on Cloudinary) | Until removed from the post or reply, or the post, reply or account is deleted; unpublished uploads 24 hours |
| Audit log | Kept indefinitely. It holds actor names, roles, record ids and short reasons, never emails. |
| Suspended accounts | Kept, with nothing deleted, until reactivated or deleted |

Members delete their own account under **Settings → Delete account**. This needs their password and removes their data. Replies they left on other people's posts stay as empty "deleted" placeholders so threads still read correctly.
