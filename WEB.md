# RGPV Resources website

The website is the same Expo app built for the web target (react-native-web), so every
screen, the API and the content are shared with the Android/iOS app. There is no
second codebase to keep in sync.

## Run it locally

1. Create a `.env` with the same values the app already uses (`EXPO_PUBLIC_FIREBASE_*`,
   and `EXPO_PUBLIC_WEB_API_URL=http://localhost:5000/` so the dev website reaches the local
   backend). Optional: `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`.
2. Start the backend: `npm run server:dev`
3. Start the website with hot reload: `npm run web` (opens http://localhost:8081)

## Build and serve it from the Express server (production)

```bash
npm run web:build      # writes the static site to dist/
npm run server:build
npm run server:prod    # serves the website at /, the API at /api, admin at /admin
```

When `dist/` exists, the Express server:

- serves the website at `/` and on every page URL (`/branch/cse`, `/subject/123`, …),
  so links and refreshes work;
- keeps `/api/*`, `/uploads/*` and the HTML admin panel at `/admin` unchanged;
- moves the old "open in Expo Go" landing page to `/get-app`;
- still answers native clients that send the `expo-platform` header with their manifest.

The website always calls the API on its own domain; `EXPO_PUBLIC_API_URL` and
`EXPO_PUBLIC_DOMAIN` only affect the phone app. Use `EXPO_PUBLIC_WEB_API_URL` only for local
web development against a separate backend.
`EXPO_PUBLIC_*` values are baked in at build time: rebuild after changing them
(`npx expo export --platform web --output-dir dist --clear`).

## Deploy

- **Render**: `npm run server:build` now builds the website first (npm's
  `preserver:build` hook), so any Render build command that ends in
  `npm run server:build` produces the website too. Recommended build command:
  `npm install && npm run expo:static:build && npm run server:build`.
  Add the `EXPO_PUBLIC_FIREBASE_*` variables to the service's environment so they are
  available during the build.
- **Replit**: the deployment build in `.replit` also runs `npm run web:build`.
- **Static hosting only** (Vercel, Netlify, Firebase Hosting): deploy `dist/` with a
  rewrite of all paths to `/index.html`, and set `EXPO_PUBLIC_API_URL` to the backend URL
  at build time. The backend then needs that site's origin added to its CORS list in
  `server/index.ts`.

## What differs on the web

- Push notifications, over-the-air updates, screenshot blocking and haptics are
  native-only and are skipped in the browser.
- "Download" on a paper saves it to My Downloads as a link and opens it in the browser's
  PDF viewer, instead of storing the file on the device.
- Analytics ids are kept in `localStorage`, because `expo-secure-store` has no web version.

## Website look (Jan 2027, "Dial")

- Silver page, near-black text, and one dark band at the bottom. Blue marks the chosen semester, main buttons and
  links that open a paper (`rr-pdf`). Colours are `WebColors` in `constants/colors.ts`.
- Headings are Michroma (`Michroma_400Regular`), everything else is Instrument Sans (`lib/app-fonts.web.ts`).
  The phone app keeps its own colours, font and light/dark modes.
- `components/web/Dial.tsx` is the dial on the home page: the outer ring picks the branch, the inner ring the semester,
  and both turn to the arrow. Tap a stop or drag a ring round;
  on a touch screen a swipe straight in or out from the middle, or from the middle disc, still scrolls the page. `DialMark` is the small one on branch and subject pages.
- Pages made only for the website use plain HTML tags with the `rr-` classes in `components/web/site-css.ts`.
- `components/web/SubjectTable.tsx` is the main piece: one row per subject, and its papers open from the row.
  The home page (also its search) and branch pages use it.
- Text and icons on a `colors.primary` button use `colors.onPrimary`.

## Website pages (Dec 2026)

Clean links, built from `shared/web-links.ts`:

| Link | Page |
| --- | --- |
| `/rgpv/cse`, `/rgpv/cse/sem-4` | branch, one semester |
| `/rgpv/cse/sem-4/cs-402` | subject: exam prep, papers, syllabus, videos, other subjects |
| `.../important-questions` | ranked important questions, marks by unit, every past question by unit |
| `.../predicted-paper` | one question per unit from the most repeated topics |
| `.../unit-1` | short notes for one unit |
| `/rgpv/subjects`, `/rgpv/semesters` | all subjects directory, semesters page |

- Important questions and the predicted paper use the PYQ analysis (`/api/subjects/:id/analytics`), so they need `GEMINI_API_KEY` (or `OPENAI_API_KEY`) the first time.
- Unit notes are written once per unit by the same AI key from the unit's syllabus topics and cached in the `unitNotes` collection (`/api/subjects/:id/units/:n/notes`). Delete a document there to have it rewritten.
- `/sitemap.xml` and `/robots.txt` are served by the API. Submit `https://<your domain>/sitemap.xml` in Google Search Console.
