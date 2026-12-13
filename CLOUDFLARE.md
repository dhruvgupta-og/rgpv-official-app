# Data on Cloudflare (D1 + R2)

- **D1** holds all app data that used to be in Firestore (branches, subjects, papers,
  events, profiles, analytics, admin users…). Each Firestore document is one row in the
  `documents` table (`cloudflare/schema.sql`), so nothing about the data's shape changes.
- **R2** holds uploaded files (paper PDFs, event posters).
- **Firebase** stays only for Google sign-in. The API checks the sign-in token itself.
- A small Cloudflare Worker, **rgpv-data** (`cloudflare/`), connects the two: the Vercel API
  sends it SQL and uploads, and it serves the files publicly at `/files/<key>`.
  Going through a Worker avoids the Cloudflare REST API's account-wide rate limit
  (about 1,200 requests per 5 minutes), which a busy site would hit.

Until `DATA_API_URL` is set, the API keeps using Firestore, so you can set everything up
and copy the data before switching.

## 1. Create the database, bucket and Worker (once)

Run from the repo, logged in to Cloudflare (`npx wrangler login`):

```bash
cd cloudflare
npx wrangler d1 create rgpv              # copy the database_id it prints into wrangler.toml
npx wrangler d1 execute rgpv --remote --file=schema.sql
npx wrangler r2 bucket create rgpv-files
npx wrangler secret put DATA_API_SECRET  # paste a long random string, keep it for Vercel
npx wrangler deploy                      # prints the Worker URL, e.g. https://rgpv-data.<you>.workers.dev
```

(Everything can also be done in the dashboard: Storage & Databases → D1 / R2, and
Workers & Pages → Create → upload `cloudflare/src/index.ts` with D1 binding `DB`,
R2 binding `FILES` and secret `DATA_API_SECRET`.)

Optional: give the Worker your own domain (Worker → Settings → Domains & Routes, e.g.
`files.yourdomain.com`) so PDF links don't show workers.dev.

## 2. Copy the data from Firebase (once)

On your computer, in the repo, with a `.env` that has the Firebase admin credentials
and the Worker settings:

```bash
# .env
FIREBASE_ADMIN_CREDENTIALS_JSON={...service account JSON...}
FIREBASE_STORAGE_BUCKET=rgpv-01.appspot.com
DATA_API_URL=https://rgpv-data.<you>.workers.dev
DATA_API_SECRET=<same secret>
```

```bash
npm run migrate:cloudflare -- --dry   # shows how many documents and files will be copied
npm run migrate:cloudflare            # copies files to R2, then every collection to D1
```

It is safe to run again: documents are overwritten by id. PDF and poster links inside the
data are rewritten to their new R2 address.

## 3. Switch the API over

In Vercel (and Render, while it still runs) add:

| Name | Value |
| --- | --- |
| `DATA_API_URL` | the Worker URL |
| `DATA_API_SECRET` | the same secret |
| `FILES_PUBLIC_URL` | optional: `https://files.yourdomain.com/files` if you added a domain |

Redeploy. The function log shows `Data backend: worker`. Run the migration once more right
before switching if people kept using the app in between, so the newest records come across.

Keep `FIREBASE_ADMIN_CREDENTIALS_JSON` and the `EXPO_PUBLIC_FIREBASE_*` values: Google
sign-in still uses Firebase.

## What changed in the app

- The profile screen, home greeting and access check now load the signed-in user's profile
  from `GET /api/profile/me` (with the Firebase ID token) instead of reading Firestore.
- Saving and deleting a profile goes only through the API (it already did; the extra
  Firestore copy is gone).
- Installed apps get this through the next OTA update. Older app versions still read and
  write their own profile in Firestore until they update; that copy is no longer used.

## Not moved

- `scripts/reset-*-subjects.ts` and `scripts/add-branches.ts` still write to Firestore. Use
  the admin panel (or update the scripts) after the switch.
- Firestore and Firebase Storage are left untouched by the migration, so you can switch back
  by removing `DATA_API_URL`. Delete them only once you're happy with Cloudflare.
