# Data on Cloudflare D1

- **D1** holds all app data that used to be in Firestore (branches, subjects, papers,
  events, profiles, analytics, admin users…). Each Firestore document is one row in the
  `documents` table (`cloudflare/schema.sql`), so nothing about the data's shape changes.
- **Firebase Storage** keeps the uploaded files (paper PDFs, event posters), as before.
  No R2 bucket is needed, so Cloudflare needs no payment card.
- **Firebase** sign-in stays for Google sign-in. The API checks the sign-in token itself.
- A small Cloudflare Worker, **rgpv-data** (`cloudflare/`), connects Vercel to D1: the Vercel
  API sends it SQL and it runs it on the database. D1 and Workers both have free plans.
  Going through a Worker avoids the Cloudflare REST API's account-wide rate limit
  (about 1,200 requests per 5 minutes), which a busy site would hit.

Until `DATA_API_URL` is set, the API keeps using Firestore, so you can set everything up
and copy the data before switching.

## 1. Create the database and Worker (once)

Run from the repo, logged in to Cloudflare (`npx wrangler login`):

```bash
cd cloudflare
npx wrangler d1 create rgpv              # copy the database_id it prints into wrangler.toml
npx wrangler d1 execute rgpv --remote --file=schema.sql
npx wrangler secret put DATA_API_SECRET  # paste a long random string, keep it for Vercel
npx wrangler deploy                      # prints the Worker URL, e.g. https://rgpv-data.<you>.workers.dev
```

(Everything can also be done in the dashboard: Storage & Databases → D1 → Create, run
`schema.sql` in its Console, then Workers & Pages → Create → paste `cloudflare/src/index.ts`,
add D1 binding `DB` and secret `DATA_API_SECRET`.)

## 2. Copy the data from Firebase (once)

On your computer, in the repo, with a `.env` that has the Firebase admin credentials
and the Worker settings. Files stay in Firebase Storage; their links are copied as they are.

```bash
# .env
FIREBASE_ADMIN_CREDENTIALS_JSON={...service account JSON...}
DATA_API_URL=https://rgpv-data.<you>.workers.dev
DATA_API_SECRET=<same secret>
```

```bash
npm run migrate:cloudflare -- --dry   # shows how many documents will be copied
npm run migrate:cloudflare            # copies every collection to D1
```

It is safe to run again: documents are overwritten by id.

## 3. Switch the API over

In Vercel (and Render, while it still runs) add:

| Name | Value |
| --- | --- |
| `DATA_API_URL` | the Worker URL |
| `DATA_API_SECRET` | the same secret |

Redeploy. The function log shows `Data backend: worker`. Run the migration once more right
before switching if people kept using the app in between, so the newest records come across.

Keep `FIREBASE_ADMIN_CREDENTIALS_JSON`, `FIREBASE_STORAGE_BUCKET` and the
`EXPO_PUBLIC_FIREBASE_*` values: uploads and Google sign-in still use Firebase.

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
- Files stay in Firebase Storage. Moving them to R2 later would only need an R2 bucket and an
  upload path in the Worker.
- Firestore is left untouched by the migration, so you can switch back by removing
  `DATA_API_URL`. Delete its data only once you're happy with Cloudflare.
