# Practivace 12 — GitHub Pages + private Mac sync + Google Drive

**Start with [V12-SETUP.md](V12-SETUP.md)** for Firebase Authentication, Firestore rules, account migration, GitHub Pages settings, custom themes, routine editor and heatmaps. The optional private Mac sync instructions below apply to guest mode only.

The V7 sage-green piano studio and all exercise features remain unchanged.
Practivace V12 is still an offline-capable installable PWA. No Expo Go, App Store,
Supabase or paid backend needed. All integrations are optional.

**Architecture:** GitHub Pages serves public compiled app code. Cloudflare
can manage the DNS for a domain you already own. The private Mac server stores
a merged practice dataset in PostgreSQL. Google Drive stores media that you
choose to upload directly from the app and optional portable database backups.
The app keeps its local journal and practice history so exercises work offline.


## Upgrading from Version 11 (recommended before configuring sync)

**Keep the existing GitHub repository, Pages address, and browser origin.** The new
name is Practivace; the internal package/slug, backup format, browser storage keys,
Mac API paths and existing Google Drive folder remain compatible. Do not rename
your GitHub repository or change its Pages URL just to rename the app.

1. Export a practice-data backup from **Progress → Database** on each device
   before changing versions. Keep recordings and score originals separately.
2. Unzip this release and copy its contents into your existing local Git repository
   (including the hidden `.github` folder), retaining your existing `.git` folder,
   any local `.env.sync` file and private media/database files. Never commit those.
3. In the existing repository, run `npm ci`, `npm run typecheck`,
   `npm test`, and `npm run build:web`. Try `npm start` on the Mac.
4. Commit and push the source changes to your existing main branch. The existing
   GitHub Pages workflow rebuilds the web app. No new cloud setup is needed.
5. After deployment, reopen/refresh the same HTTPS app URL; fully close and reopen
   the Home Screen app if the previous offline worker is still active. iOS may
   retain the old installed label/icon. Do not remove the installed app without
   exporting data first, because local storage can be lost.

### V11 changes
- Rhythm Studio and imported rhythm practice have independent **Vertical follow**
  and **Horizontal follow** controls. During demos and attempts, long measures
  follow a playback-clock cursor horizontally, reset to the beginning when a
  new measure starts, and leave room to read ahead. Swipe or use the arrow
  buttons to inspect a measure; disable horizontal follow to browse during
  playback without it moving back to the cursor.
- Open the Home gear or desktop sidebar → **Customization**. Choose Classic,
  New Year, Christmas, Easter, Thanksgiving, Valentine’s Day, Birthday, Spring,
  Summer, Autumn, or Winter. All support light, dark and system mode. Birthday
  has a separate custom color; Classic remembers its own accent. Decorations
  can be disabled without removing the palette. Themes are selected manually,
  not automatically on calendar dates. The installed PWA icon is unchanged.
- **Customization → Sounds & volume** now contains the shared metronome/rhythm
  controls (they have moved out of the individual practice screens). There are
  29 sound options in total, including the 13 originals and 16 new synthetic
  one-shots: sleigh bells, gong, party pop, party horn, music box, bell,
  wind chime, egg shaker, bird chirp, turkey gobble, acorn knock, heartbeat,
  ocean shaker, conga, leaf rustle and ice chime. Preview each role.
  Choose Manual sounds or Match theme sounds; the latter uses the selected
  theme’s four-role mix without overwriting manual preferences or volumes.
  Existing users stay on their existing manual mix by default.
- The new sound assets are bundled and precached. No new setup, paid service,
  or storage migration is required. Recalibrate if changing sound or audio
  output affects timing. All sounds are original synthesized percussion-like
  effects rather than professional instrument samples.

### V10 changes (retained)
- Rhythm Studio and My sheet music rhythm practice: select **Hold → Custom** for
  fixed early-release (−ms) and late-release (+ms) allowances, each 0–1000 ms.
  Type an exact value, step by 10 ms, or choose a symmetric preset.
  Default custom allowances are −100/+150 ms. Onset grading stays independent;
  a missed release or cancelled touch remains incorrect. The chosen values are
  saved using the existing timing preference key. Highly lenient early values
  can accept a short press on a short written note.
- **Sounds & volume**, now available in Customization:
  independently choose beat/subdivision, accented beat, left and right rhythm
  sounds. The 13 existing choices work in rhythm practice, score demos and the shared
  metronome. Preview a sound, adjust metronome/rhythm volume independently
  (original mix: 25% and 100%), or reset. Open Customization after stopping practice. The sound settings are shared on this
  device and are stored locally. Calibrate again if you change sound or output.
- Original synthetic clicks and sustained tone demos remain the default. The
  added percussion sounds are original synthesized hits, not live instrument
  recordings, and work offline. Percussion rings/decays naturally rather than
  sustaining for the whole held note. The PWA uses scheduled Web Audio;
  pre-generated fallback WAVs are also included.

### V9 changes (retained)

- Appearance (Home gear / Customization): light, dark, system or custom hex accent
  color. Original pine is the default. The web app recolors its interface,
  header piano logo and theme metadata; the installed iOS launcher icon remains
  the original default asset. Preferences are local to each browser.
- Rhythm Studio: tap and hold still grade separately. Hold mode offers strict,
  normal and lenient release tolerance, separate from onset tolerance. Normal
  uses 28% of duration with a 65 ms floor and 300 ms ceiling (also capped at 60%
  of very short notes); strict and lenient adjust these bounds. Review the
  duration feedback, including missed releases, in Timing analysis. Web pads
  capture pointer down/up independently; keyboard supports S / D / J / K.
- My sheet music → Rhythm only → Voice handling: one voice per hand (original
  exact projection), Independent voices (preserve up to two simultaneous note
  lengths per staff), or Simplify overlaps (explicitly modifies note lengths).
  Matched-duration chord notes within each voice become one attack, and a second
  lane appears when needed. More than two simultaneously sounding independent
  groups, corrupt scan durations, or invalid measure positions are explicitly
  reported. No missing score content is invented.
- Imported rhythm: Listen to the section or individual lanes, optionally with
  sustained demo sounds in Hold mode. New beat-aligned spacing, compact labeled
  lanes, horizontal scrolling for dense bars, and an automatic playback
  indicator. Actual MusicXML duration, not a contradictory scanned glyph, drives
  timing and notation.


## 1. Preview immediately on Mac

Unzip into a new folder, open practivace-v12 in VS Code, terminal:

```sh
npm start
```

Open http://127.0.0.1:8080. The included dist is a root-path build. No npm
install is needed to preview it. For editing/building, use Node 24 LTS:

```sh
npm ci
npm run build:web
npm run check:web
npm start
```

## 2. Deploy with GitHub Pages (not Cloudflare Pages)

GitHub Pages is available for public repositories with GitHub Free.
An existing Cloudflare-managed domain can use free DNS; **domain registration
itself is not generally free**. You can use the free default github.io URL
instead. A pages.dev URL belongs to Cloudflare Pages, not GitHub Pages.

1. Create a public GitHub repository (e.g. music-practice) or reuse your old
   repository. Back up old files first. Do not add personal scores, backups,
   recordings, .env.sync, API keys, or database files. The app code is public;
   the Mac database and Drive account are not.
2. Push the source files, including the hidden .github/workflows/pages.yml
   and .gitignore. The workflow builds and deploys only dist.
   For a NEW repository, from the unzipped project root:

   ```sh
   git init -b main
   git add App.tsx README.md PRACTICE-GUIDE.md app.json app.config.js package.json package-lock.json tsconfig.json compose.yaml .gitignore .github assets examples scripts server shared src tests web-public
   git status
   git commit -m "Practivace v12"
   git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPO.git
   git push -u origin main
   ```

   Replace placeholders. Review git status before committing. If you use a
   different default branch, change the workflow trigger. Existing repos:
   copy the new files into your existing local repo and commit normally.
3. GitHub repo → Settings → Pages → Build and deployment → Source:
   **GitHub Actions**. Run the "Deploy Practivace to GitHub Pages" workflow
   from the Actions tab if necessary. The workflow runs tests before deploy.
4. Without a custom domain, visit https://YOUR-USERNAME.github.io/YOUR-REPO/.
   The workflow reads GitHub Pages' base path, so the bundle, icon, audio, and
   service worker use the correct repository subpath.
5. Optional existing Cloudflare domain: GitHub Settings → Pages → Custom
   domain → enter a subdomain you own, e.g. music.example.com. Verify ownership
   following GitHub's instructions. At Cloudflare DNS, add one CNAME:
   Name music, Target YOUR-USERNAME.github.io, Proxy status DNS only (gray cloud).
   Do not include a repository path, do not use a wildcard, or point it at
   your Mac. Wait for DNS and GitHub's HTTPS certificate; enable Enforce HTTPS.
   Run the workflow again after the custom domain is configured so it builds
   for the root URL. No CNAME file is required for this Actions workflow.
6. Open the final stable HTTPS URL in iPhone Safari → Share → Add to Home
   Screen → Open as Web App (if shown) → Add. Launch the icon online, wait for
   offline-ready status, and test airplane mode.

For manual builds, root/custom domain: npm run build:web.
Project URL: PAGES_BASE_PATH=/YOUR-REPO npm run build:web.
Do not use a subpath build with npm start at root.

Official references:
- https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-a-github-pages-site
- https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site
- https://docs.expo.dev/guides/publishing-websites/

## 3. Keep and upgrade your V7 data

Before switching, V7 Progress → Database → Export backup file. Export any
local recordings separately. Keep your old project and Docker volume.
On the new app, Progress → Database → Import backup file accepts V5–V8.
Same stable origin and installed app generally retain existing storage.
A new domain, browser, Expo Go, or separate installed PWA can have a different
storage container. On the same github.io origin, multiple apps that reuse
this project's storage keys can share local data; use a dedicated origin if
you host independent copies. Use one canonical URL on both devices.
Keep copies of important data outside the browser; it may be evicted.

## 4. Set up the Mac sync service

**Do not expose PostgreSQL or the old converter (8787) to the network.**
V8 sync is a separate authenticated API on 127.0.0.1:8788.
A single owner shares a private sync key across devices. This is NOT a
multi-user/account system. The new server never serves the old API routes.

1. Start your existing PostgreSQL instance on port 54329. If you previously
   used Docker Compose, reuse the existing project name so its named volume
   is retained. Check with docker compose ls; for the existing project use:

   ```sh
   docker compose -p YOUR-OLD-PROJECT up -d
   ```

   Only for a new empty installation: docker compose up -d.
   Never run down -v. The default database connection is
   postgres://music:localmusic@127.0.0.1:54329/music. Keep it loopback-only.
2. In the project root, run:

   ```sh
   cd server
   npm install
   node setup-sync.mjs
   ```

   This makes server/.env.sync with a cryptographically random 64-character
   key and default local origins. Open .env.sync in VS Code. Preserve its
   key and add your **exact** public app origin (scheme + host, no slash or
   repo path) to the comma-separated MUSIC_SYNC_ORIGINS.
   Example, after substituting YOUR actual domains:

   MUSIC_SYNC_ORIGINS=http://127.0.0.1:8080,http://localhost:8080,https://YOUR-USERNAME.github.io,https://music.example.com

   Never commit .env.sync, put the key in the frontend build or send it in a URL.
3. From server/:

   ```sh
   npm run sync
   ```

   It creates the new music_sync_v8 table non-destructively, leaving existing
   V4–V7 backup/conversion tables alone. The API requires a bearer key and exact
   origin allowlist, validates incoming records and uses serialized PostgreSQL
   transactions for merging. It binds only to loopback.

### Private HTTPS access without buying a domain

Install Tailscale on your Mac and iPhone and sign into the same personal
tailnet. The Personal plan is free within limits. While the Mac sync server
is running, open a separate terminal:

```sh
tailscale serve 8788
```

If you installed the Mac GUI and the CLI is unavailable, use the official
Tailscale CLI installation path for your Mac variant. Follow its HTTPS
certificate prompt. The command prints a private https://...ts.net URL.
It only works for permitted devices in your tailnet; **never use Funnel**
or open router ports. Keep the Mac awake, Tailscale connected, PostgreSQL
and sync server running. Foreground Serve stops when you Ctrl+C; optional
background mode is described in the official CLI docs.

Add the printed HTTPS origin to MUSIC_SYNC_ORIGINS (also needed if using the
same-origin fallback below), then restart npm run sync. On the Mac/browser
and iPhone installed PWA:

- Progress → Database → Private Mac synchronization.
- Enter the printed HTTPS URL and private key from .env.sync.
- Enable Sync automatically, then Save connection. Check status and last sync.
- Make a test journal note on one device; use Sync now on both devices.
- For Mac local-only testing, use http://127.0.0.1:8788 with the local preview
  at http://127.0.0.1:8080. Do not use an HTTP LAN IP from a public HTTPS PWA.

Browser local/private-network permissions and VPN/DNS rules may block
cross-origin requests from a public GitHub Pages app. If prompted, allow
access only to your own intended private service. If cross-origin access
still fails, open the Tailscale HTTPS origin directly: the sync service also
serves the root-path dist app over that same private origin. Save a backup
and import on the new origin if needed. This fallback is not a public site.
Alternatively, if you already own a Cloudflare-managed domain, a named
Cloudflare Tunnel can route a separate HTTPS hostname to 8788; configure
access policies and the app key, never tunnel 8787 or PostgreSQL. Quick
Tunnels have changing URLs and are not recommended for ongoing sync.

References: https://tailscale.com/docs/features/tailscale-serve
and https://tailscale.com/docs/reference/tailscale-cli/serve.

### How sync behaves

Every ~30 seconds while the app is visible, and on reconnect/focus, the
client merges its latest local data with the Mac. Sync now also works.
When the Mac is sleeping/offline, edits remain locally stored. New attempts,
journal entries and recordings' metadata sync after the next successful
connection; there is no guaranteed background iOS synchronization.
Daily durations are cumulative per source device (merged by maximum,
then summed across independent devices). Attempts deduplicate by ID.
Journal and recording edits resolve by latest timestamp; equal timestamp
ties are deterministic. Deletions have tombstones and stale devices cannot
resurrect deleted entries. Concurrent edits of the same entry are not
preserved as separate revisions, so avoid editing one entry on two devices
at once and keep automatic device clocks enabled.

The shared table holds practice time, attempts, journal/teacher notes, and
recording metadata/Drive IDs, not recording media nor MusicXML bytes.
MusicXML stays local and is included in portable JSON/Drive backups.
Calibration and exercise settings remain per device. V7 legacy Mac backups
are still readable via the old local converter API, not automatically
imported into the new shared table. Import a V7 portable backup or restore a
legacy backup on Mac and then sync. Avoid using the legacy backup endpoint
as your primary V8 backup (it does not store V8 tombstones/recording refs).

## 5. Set up Google Drive (optional, separate from the Mac)

No secret or service account is needed in the browser. Google Identity
Services uses a public OAuth Web application client ID and requests only
drive.file scope, not unrestricted Drive access. The short-lived access token
stays in memory, is never sent to the Mac and is not in backups.
Google Drive free storage is shared with Gmail/Photos; uploads use your quota.

1. Visit https://console.cloud.google.com/ and create or select your own
   project. Enable the **Google Drive API** (APIs & Services → Library).
2. In Google Auth Platform, configure Branding (app name, email),
   Audience (External for a personal Gmail account), and Data Access.
   Add the non-sensitive scope https://www.googleapis.com/auth/drive.file.
   If the app is in Testing, add your own Google email as a test user.
3. Create an OAuth Client → Web application. Under Authorized JavaScript
   origins, add the exact stable site origins, e.g.
   https://YOUR-USERNAME.github.io or https://music.example.com
   and http://127.0.0.1:8080 if testing on Mac. No path or trailing slash.
   Add the .ts.net origin only if using the same-origin fallback and Google
   accepts it. For this popup token model you don't configure a redirect
   callback server or paste a client secret into the app.
4. Copy only the Client ID (ends .apps.googleusercontent.com).
   App → Progress → Database → Google Drive → paste ID → Save Drive settings
   → Connect Google Drive. Select your own Google account and grant access.
   Repeat ID setup on your other device using the **same Google Cloud client
   and account**. The first-use OAuth/testing warnings are Google's; do not
   approve a different project or broad unrelated scopes.
5. If sign-in is blocked in the installed iPhone app, try opening the same
   URL directly in Safari, or use the Mac browser. The Home Screen app may
   have separate browser storage/token state; direct OAuth and cross-device
   behavior should be verified on your phone. Tokens expire; reconnect when
   prompted. The app works without Drive if you prefer.

Official references:
- https://developers.google.com/identity/oauth2/web/guides/use-token-model
- https://developers.google.com/workspace/drive/api/guides/api-specific-auth
- https://developers.google.com/workspace/drive/api/guides/manage-uploads

### Upload or view practice recordings

Library → Recordings:
- Local import: stores the original in IndexedDB, up to 100 MB per file.
- Upload directly to Google Drive: select a video/audio up to 2 GB (app limit);
  it uploads in resumable chunks, with progress, to an app-created Music
  Practice folder. Keep the app open and connected. It checks the file ID and
  size after completion before writing Drive metadata. No permanent app media
  copy is intentionally stored for direct Drive uploads. The original file in
  Photos/Files is not deleted. Browser and OS may use temporary storage.
- Existing local recording: Upload to Drive → verify → Free local space.
  Free local space requires re-verification and confirmation, and keeps the
  Drive reference. If verification fails, it does not remove the local blob.
- Open in Drive: opens Google's private viewer/player in a new browser/app
  window, not an embedded video stream. It may take time for Drive to process
  videos. Use the same Google account. No public sharing permissions are
  created. Drive-only media needs internet.
- Find my uploaded Drive recordings: recover references to files created
  by this Google app without needing your Mac online. Details edited in the
  app come from Mac sync or backups, not from this discovery operation.
- Remove from library deletes the record and local app copy (if any),
  but keeps the Drive file. Trash Drive file separately requires explicit
  confirmation and active Drive permission. Trash may eventually be emptied;
  export important recordings before deleting. Local copies left on other
  devices after a library deletion can be cleared explicitly.
- A local-only recording's metadata can sync to another device, but the
  media cannot play there unless uploaded. There is no separate Mac media
  storage server or background transfer in this release.

Upload failure keeps the selected original intact. If an upload is
interrupted, the active request can retry/resume; the app doesn't persist
unfinished session URLs across restarts. Use Find my uploaded Drive recordings
if Drive committed the file but the browser lost the confirmation.

### Back up to Google Drive

Progress → Database → Google Drive → Back up to Drive now.
Optionally enable daily rolling backup and Save Drive settings. A rolling
backup per device is updated at most once per day while the app is open,
online and Google authorization is valid. No unattended background token or
Mac-off backup job. It contains journal, exercise history, practice duration,
deletions, recording metadata and local MusicXML — not actual video/audio.
Backups are private Drive files; download the JSON and use Import backup file
to restore. On the Mac and phone, sync first if you want the backup to include
the latest merged data. Keep independent backups for older revisions.

## 6. Existing PDF converter and older Mac database

Use your existing Audiveris installation on Mac. With PostgreSQL running,
open another terminal in server/:

```sh
npm install
AUDIVERIS_BIN="/absolute/path/to/audiveris" npm start
```

If Audiveris is already on PATH simply npm start. It remains at
http://127.0.0.1:8787. On Mac preview at http://127.0.0.1:8080, use My sheet
music to convert PDFs. Review the MusicXML and use Files / AirDrop to import
MusicXML on the iPhone. Do not expose, tunnel or forward the converter port.
The original V7 score parser handles malformed measures without rejecting
the entire piece where possible; see PRACTICE-GUIDE.md.

## 7. Verification and limitations

```sh
npm run typecheck
npm test
npm run test:sync
npm run build:web
npm run check:web
```

The sync tests exercise deterministic merge, deletion, validation and an HTTP
server with a test storage adapter. They don't require actual PostgreSQL.
The GitHub Pages workflow runs all these before deploying. Real Google OAuth,
Drive uploads, live PostgreSQL and physical iPhone VPN/audio are not tested
in the build environment. Try a small video and a disposable test note on both
devices before clearing local copies. Keep free storage quota in mind.
