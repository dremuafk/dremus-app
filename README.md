# Dremu's App

Public site for **Dremu's App** — Windows desktop downloads and Google Play links.

**Live site:** https://dremuafk.github.io/dremus-app/

Contact: murtessaafework@gmail.com

## Local development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Build for GitHub Pages

```bash
set GITHUB_PAGES=true
npm run build
```

Output is written to `out/`. Deployed automatically on push to `main` via GitHub Actions.

## Security notes

- The Windows installer is **not** stored in `public/downloads`. Keep a copy in `private/` (gitignored) and upload it from Admin to Firebase Storage `site_installers/…`.
- Phrase checks run in Cloud Functions and return a download link that expires in a few minutes.
- Gemini picture reading runs in the `readPictureText` Cloud Function. Do not put Gemini or Maps keys in `NEXT_PUBLIC_` variables.
- After rotating Google keys, delete the old keys in Google Cloud.
- Firestore and Storage rules live in `mapper - for pc/firebase/` and must be deployed with `firebase deploy`.
