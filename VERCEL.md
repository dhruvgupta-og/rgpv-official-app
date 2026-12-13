# Hosting on Vercel

One Vercel project serves both parts:

- **Website**: the Expo web export in `dist/`, served as static files from Vercel's CDN.
- **API + admin panel**: the same Express app as `server/index.ts`, running as a single
  Vercel function (`api/index.js`). `vercel.json` sends `/api/*`, `/admin`, `/uploads/*`
  and `/get-app` to it; every other path loads the website.

Because the website and API share one domain, no CORS setup is needed for the website.
The Android app calls the API without an Origin header, so it isn't affected by CORS.

Data stays in Firestore and files in Firebase Storage for now (see "Database" below).

## One-time setup in Vercel

1. vercel.com → **Add New… → Project** → import `dhruvgupta-og/rgpv-official-app`.
2. **Framework Preset**: Other. Leave Build/Output/Install commands empty;
   `vercel.json` sets them (`npm run vercel-build`, output `dist`).
3. **Environment Variables** (Production and Preview):

   | Name | Value |
   | --- | --- |
   | `EXPO_PUBLIC_FIREBASE_API_KEY` … `EXPO_PUBLIC_FIREBASE_APP_ID` | same as on Render |
   | `EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID` | optional |
   | `FIREBASE_ADMIN_CREDENTIALS_JSON` | the service-account JSON, pasted as one line |
   | `FIREBASE_STORAGE_BUCKET` | `rgpv-01.appspot.com` |
   | `ADMIN_BOOTSTRAP_USERNAME` / `ADMIN_BOOTSTRAP_PASSWORD` | same as on Render |
   | `OPENAI_API_KEY` | if PYQ analysis is used |
   | `NODE_ENV` | `production` |

   Do **not** set `EXPO_PUBLIC_API_URL` on Vercel: the website then calls the API on its
   own domain.
4. **Deploy**. Open `https://<project>.vercel.app` and check that branches load,
   and that `/admin` shows the admin login.

## Custom domain through Cloudflare

1. Vercel project → **Settings → Domains** → add your domain (e.g. `rgpv.example.com`).
2. Cloudflare dashboard → your domain → **DNS → Records** → add the record Vercel shows:
   - subdomain: `CNAME` `rgpv` → `cname.vercel-dns.com`
   - root domain: `A` `@` → `76.76.21.21`
3. Set the record's proxy status to **DNS only** (grey cloud). Vercel issues the HTTPS
   certificate and runs its own CDN; Cloudflare's orange-cloud proxy in front of it
   causes certificate and caching problems.

## Switching the Android app over

The installed app has the Render URL built in (`EXPO_PUBLIC_API_URL` in `eas.json`).
Keep Render running until the app points at the new URL:

1. Change `EXPO_PUBLIC_API_URL` in `eas.json` (all three profiles) to the Vercel/custom URL.
2. Set the same value in the EAS environment used by `eas update`, then publish the
   OTA update (the GitHub workflow does this on push to `main`) and build a new APK.
3. Once Render's logs show no more app traffic, shut the Render service down.

## Limits to know about

- **Uploads over 4.5 MB fail on Vercel** (its request body limit). Admin PDF uploads
  larger than that need to go straight from the browser to storage (signed upload URL);
  the server-side 20 MB multer limit doesn't help here.
- Functions stop after 60 s (`maxDuration` in `vercel.json`). The PYQ analysis call to
  OpenAI must finish within that.
- `/uploads/*` serves files from the server's disk. Vercel functions have no persistent
  disk, so any paper still stored there must be moved to Firebase Storage first.

## Database

Moving the data from Firestore to Cloudflare is a separate step, planned on its own:
the app's sign-in (Firebase Auth) and the profile screen read Firestore directly
from the phone, so it touches the app as well as the server.
