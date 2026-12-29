Music Practice V8 is an offline-first PWA with Expo React Native Web build,
GitHub Pages deployment and optional Cloudflare-managed custom domain.
Retain V7 visual design, notation, original exercise generators, keyboard
controls and calibration. Don't add Theory or Ear training.
Private Mac sync server: port 8788 loopback-only, bearer key and exact
origin allowlist, no user secrets in client build or GitHub. The older
Audiveris converter is port 8787, localhost only; never expose it.
Drive uses browser OAuth drive.file and temporary memory-only token. Don't
delete original files or local copies until remote file ID and size are
verified, and the user confirms removal. Metadata is separate from media.
Run typecheck, npm test, npm run test:sync, build:web, check:web.
