# ADR 0065: NNACT Pro Desktop (Windows and Linux)

- Status: Accepted
- Date: 2026-12-02
- Related: docs/architecture/offline-first-architecture.md (Option A: desktop shell), ADR 0060 (sync protocol v2), ADR 0064 (identity and membership)

## Context

Branch offices lose power and internet often. The front desk must keep working
and sync later. The architecture paper chose a desktop shell for this.
The technician app already syncs through the shared `SyncEngine`.

## Decision

1. **Electron 45 app (`apps/desktop`)** for Windows (NSIS assisted wizard) and Linux (AppImage, .deb).
   It is bundled with esbuild, so the installer ships no `node_modules`.
   Every window is sandboxed, context-isolated and has no Node. Navigation leaves only for the company's own console,
   and anything else opens in the system browser.
2. **Browser sign-in (RFC 8252 + PKCE, RFC 7636)**, like Claude Code, Postman and the GitHub CLI:
   1. The app listens on `http://127.0.0.1:<random port>/callback`.
   2. It opens the browser at `/desktop/authorize` with an S256 challenge and a state value.
   3. The signed-in person sees which computer is asking, then approves.
   4. `POST /api/desktop/authorizations` stores a one-time code in `desktop_authorizations` (migration 0071).
      The code is hashed, valid for five minutes, single use, and bound to both the challenge and the callback.
   5. The browser returns the code to the loopback listener.
   6. The app exchanges the code and its verifier at `POST /api/desktop/tokens`, which is rate-limited.
      It receives its own access and refresh tokens, issued through the same `staffAuthResponse` as other clients.
   7. The password never passes through the app. The browser tab answers only after the exchange, so it never claims a success that didn't happen.
3. **Session storage**: OS-encrypted through Electron `safeStorage` (DPAPI on Windows, Secret Service on Linux).
   Without OS encryption the session stays in memory only.
4. **Local data**: Node's built-in `node:sqlite`, adapted to the shared `SqlClient`.
   It uses WAL and `synchronous=FULL`, and keeps one database per organization and environment.
   The shared `SyncEngine`/`SqlSyncStore` runs on it with the branch bucket (or the technician bucket).
   First-run setup pulls until current and shows progress. After that, sync runs every minute.
5. **First-launch setup**: Welcome → Sign in with browser → Choose branch → Download data → Ready.
   Its scenery matches the sign-in page.
6. **Distribution**: GitHub Releases, through `.github/workflows/desktop-release.yml` (tag `v<version>`).
   File names are unversioned, so `/download` can link to `releases/latest/download/<file>`.
   `electron-updater` installs updates when the app next quits.
   The console's avatar menu has a "Desktop app" item that opens `/download`.

## Consequences

- The console window loads the hosted console and shares the app's session with it as the API's host-only `NNPsession` cookie.
  The local mirror and outbox already work. Serving console screens from the local mirror when the connection is down is the next step:
  a local API gateway in front of the mirror, as Option A describes.
- Installers are unsigned for now. Windows SmartScreen will warn until a code-signing certificate is added (`CSC_LINK`/`CSC_KEY_PASSWORD` secrets).
- Uninstalling keeps the app data folder, so unsynced work is never lost.
