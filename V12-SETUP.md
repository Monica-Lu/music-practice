# Practivace V12 — local-first Firebase PWA

## What's new
- Existing V11 rhythm, notation, hold timing, sound and seasonal themes are retained.
- Guest mode needs no account. Structured data is saved in IndexedDB (V11's local data is copied non-destructively on first use); the previous browser record remains. Other devices use their own storage.
- Signing into Firebase opens a separate account-specific local namespace. Firebase Authentication and Firestore sync journal, teacher notes, completed exercise results, practice counters, recording metadata, routines and appearance/audio preferences. The old Mac server is optional guest-only. No server runs on the Mac for Firebase mode.
- Firebase uses its web SDK and a durable IndexedDB-first store, not the Firestore persistent cache. The local record set is the persistent outbox across restarts; an initial authorized remote read merges data, then the current local differences are uploaded. It listens for changes in the account's records, throttles cumulative time updates, and retries while the app is open. No background sync guarantee. Authentication restores via Firebase's browser persistence.
- Individual attempts have unique IDs and contain up to 2,000 timing details (or 1,000 when the serialized result would exceed the cloud limit). Rhythm calculation stays on-device. Daily counters are per source device and merged by max; cloud counter writes use transactions, not naive overwrite. Journal edits are immutable revisions, with latest timestamp/deterministic ties for current display. Previous and concurrent revisions can be recovered as a new note in Journal. Tombstones hide deleted notes/routines/recordings; revision history is retained remotely, not immediately physically erased. This version has no account-wide permanent deletion UI.
- New practice note optional actual minutes and category: edits/deletions change totals. Do not log time already automatically tracked. Standard day, sick day, and custom routines can be added, reordered, duplicated, edited or removed; checklists are temporary and planned minutes do not count as practice.
- Month and year heatmaps use selected accent color and scroll horizontally.
- Two custom themes: four emojis + color, and a photo + color (Giyuu-inspired blue preset). In Customization select the photo theme and upload your own reference image; the attached picture is deliberately not bundled in the public repo. Pictures remain private/local and are resized in-browser. Theme colors, emoji settings, and sounds sync to the account; artwork itself, device calibration, and current routine checklist do not. In-app piano and browser/favicon colors change; installed iOS icon remains fixed.
- Large files: Google Drive recording uploads and manual additive score merge. Score copies can be transferred via Progress → Database → Google Drive → Sync sheet music (merge additions). Reopen the sheet library after merge. This is not automatic file deletion sync. Portable backups include routines/preferences and score XML, not video/audio binaries or private theme picture.

## A. Upgrade the existing GitHub Pages app
1. Before updating, in V11 open Progress → Database → Export backup file on each device; keep the JSON outside the repository. Export local-only recordings separately.
2. Replace V11 source in the existing Git repo (preserve .git, private settings, and personal files outside Git). V12 uses the same Pages URL and existing service worker scope.
3. Use Node 24 LTS: npm ci; npm run typecheck; npm test; npm run test:sync; npm run build:web; npm start.
4. Commit source only; check git status. Keep .env*, personal scores, recordings, backups, service account keys, credentials, and theme images out of Git. .env.example is safe. Push to main. Existing Actions deploys the frontend.
5. V12 works in guest mode immediately; Firebase is optional until configured. The included dist is a root-path local preview. Pages workflow builds its own subpath-aware dist.

## B. Create and secure Firebase (Spark/free tier)
1. Open https://console.firebase.google.com/ and create a project. Google Analytics is optional; leave it off if you do not need it. Keep Spark (do not enable paid billing if you want no automatic usage charges).
2. Build → Authentication → Get started → Sign-in method → Google → Enable. Select support email and save. In Authentication → Settings → Authorized domains, add your actual Pages hostname (e.g. username.github.io, not /music-practice). Add localhost for local testing if needed; also 127.0.0.1 if accepted. Use the same HTTPS Pages address on phone and Mac.
3. Build → Firestore Database → Create database, select the Standard/Native mode default database and region appropriate to your users. Start in production/locked mode, never open test rules.
4. Open Firestore → Rules. Paste the entire firestore.rules file and Publish. It denies cross-account or unauthenticated access, limits record kinds and payload size, and allows only immutable revision updates or day-counter updates. Deploy the indexes too (payload indexing disabled to avoid unnecessary large-string index entries). If using CLI:
   npx firebase-tools login
   npx firebase-tools deploy --only firestore:rules,firestore:indexes --project YOUR_PROJECT_ID
   Review the selected project. CLI may require downloading packages. Do not use a service-account key in the frontend.
5. Project settings → General → Your apps → Add app → Web (</>) → Register app, no Firebase Hosting required. Copy the configuration values (apiKey, authDomain, projectId, appId). Use the default <project>.firebaseapp.com authDomain. This public web config identifies the project; it is not an admin credential. Do not paste a client secret or private key.
6. For a personal setup, open Practivace → Progress → Database → Cloud account · Firebase. Paste a valid JSON object with double-quoted keys, for example:
   {
     "apiKey": "COPY_FROM_FIREBASE",
     "authDomain": "your-project.firebaseapp.com",
     "projectId": "your-project",
     "appId": "COPY_FROM_FIREBASE"
   }
   Press Save Firebase configuration. Repeat on each device, unless you use the global configuration below.
7. For everybody visiting your public Pages app, configure GitHub repository → Settings → Secrets and variables → Actions → Variables → New repository variable. Name FIREBASE_WEB_CONFIG, value the same JSON object. The Actions workflow supplies this public config to Expo. Re-run Pages workflow (or push a change). For local development you can set EXPO_PUBLIC_FIREBASE_CONFIG in a local .env file, or use the app setting. A build-time config takes precedence over local config. Firebase API keys are public identifiers; do not store admin secrets in this variable.
8. Choose Sign in with Google. The browser reloads into the account-specific profile. If the iPhone standalone popup is blocked, open the same HTTPS site in Safari and test there; standalone PWA storage may be separate and the popup may still need additional setup. We have not verified live OAuth or iOS limitations.

## C. Migrate V11 data deliberately
- On each device, guest mode contains the prior data. Export a backup before signing in. When signed into your own new profile choose Progress → Database → Import backup file. Import the Mac and iPhone backups if each has separate entries. Attempt IDs and source counters deduplicate; notes use revisions, time is derived from current entries. Legacy V11 guest data remains separate.
- The app can export V11 theme/audio preferences from the old guest profile with the backup, except the private picture; account settings may take precedence. Imported MusicXML is local; use Drive score merge to transfer it. Local recording binaries are not in backups: export or upload from the guest account before migration, or re-import the original files into your account.
- Test with a disposable journal entry first, then sync from Mac and iPhone. Do not remove the old local data until you confirm the actual entries and files.
- Account sign-out hides that account's namespace, but does not erase it from the device; browser/device access and same-origin scripts can still potentially inspect local data. Do not use on an untrusted shared computer. A production launch needs a complete account-data deletion flow and clear privacy policy.

## D. Google Drive (separate from Firebase auth)
Follow README section 5. Configure Google Drive API, Google Auth Platform Branding/Audience/Data Access, scope drive.file only, Web OAuth client, exact HTTPS JavaScript origin (no repository path). No client secret entered in app. In Progress → Database → Google Drive save the client ID and Connect. In Firebase mode the connected Drive Google email must match the Firebase Google account. Use direct uploads for recordings, and manual score merge for MusicXML. Confirm a file opens before freeing local space. Each user pays/uses their own Drive quota; Firestore quota is shared by the project.
Google access tokens are kept in memory and expire; reconnect when prompted. The app has no background upload guarantee or unrestricted Drive access.

## E. Security / verification
- Require HTTPS, keep private account secrets out of Git, enable 2FA and Dependabot. A Content Security Policy blocks unapproved scripts in the production HTML; its network allowlist accommodates optional Mac sync and Google services. Firebase rules are the actual access boundary. GitHub Pages is public; don't place user content in the repository.
- In Firebase Rules Playground, test unauthenticated reads/writes denied; authenticated UID A reading /users/B/records/... denied; UID A creating a valid own record (kind/payload with appropriate ID) permitted; changing an existing immutable note revision denied. Test with two disposable Google accounts/browser profiles and copied URLs. Use Firebase Emulator Suite for a thorough rules test before public launch.
- Firebase rules provided here are an initial owner-only boundary, not a complete anti-abuse or public production review. Enable and test App Check, monitor quota, audit dependencies and establish data deletion/privacy workflow before public release. No live Firebase project was created or configured; Firebase and Drive OAuth, server-side rules behavior, real synchronization across devices, and physical iPhone PWA must be tested with your own project. Initial Firestore listener loads account history; very large histories require paging/archival in a future version. Free quota is shared between accounts and service terms can change.
- Build tests: npm run typecheck; npm test; npm run test:sync; npm run build:web; npm run check:web.
- If you use a personal profile only, you can leave the optional PostgreSQL/Audiveris server entirely unconfigured. For PDF→MusicXML the existing Audiveris converter remains Mac-local (README section 6); importing MusicXML directly needs no server.
