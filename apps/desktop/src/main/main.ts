import { hostname } from "node:os";
import { join } from "node:path";
import { BrowserWindow, app, ipcMain, safeStorage, session as electronSession, shell } from "electron";
import { autoUpdater } from "electron-updater";
import { signInWithBrowser } from "../auth/browser-sign-in.js";
import { ApiClient } from "./api-client.js";
import { DEFAULT_SERVER, loadConfig, normalizeServerUrl, saveConfig } from "./config.js";
import type { DesktopConfig } from "./config.types.js";
import { DesktopSync } from "./desktop-sync.js";
import type { SyncProgress } from "./desktop-sync.types.js";
import { IPC } from "./ipc.js";
import type { BranchList, ServerChangeResult, SetupState, SignInOutcome } from "./ipc.types.js";
import { SessionStore } from "./session-store.js";

const PLATFORM = process.platform === "win32" ? "windows" : process.platform === "darwin" ? "macos" : "linux";
const USER_AGENT = `NNACT Pro Desktop/${app.getVersion()} (${PLATFORM})`;
const BACKGROUND_SYNC_MS = 60_000;

let config: DesktopConfig;
let sessions: SessionStore;
let api: ApiClient;
let sync: DesktopSync | null = null;
let setupWindow: BrowserWindow | null = null;
let consoleWindow: BrowserWindow | null = null;
let signInAbort: AbortController | null = null;
let backgroundTimer: NodeJS.Timeout | null = null;

function rendererPath(...parts: string[]): string {
  return join(__dirname, "..", ...parts);
}

function deviceName(): string {
  return hostname().slice(0, 80) || "This computer";
}

function persist(): void {
  saveConfig(app.getPath("userData"), config);
}

/** Every window: no Node, sandboxed, isolated, and links open in the real browser. */
function hardenedWindow(options: Electron.BrowserWindowConstructorOptions, preload: string): BrowserWindow {
  const window = new BrowserWindow({
    ...options,
    show: false,
    backgroundColor: "#fbf6ea",
    title: "NNACT Pro",
    webPreferences: {
      preload,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: true,
    },
  });
  window.once("ready-to-show", () => window.show());
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) void shell.openExternal(url);
    return { action: "deny" };
  });
  return window;
}

function openSetup(): void {
  if (setupWindow) {
    setupWindow.focus();
    return;
  }
  setupWindow = hardenedWindow({ width: 1120, height: 740, minWidth: 900, minHeight: 640 }, rendererPath("preload", "setup.js"));
  // SECURITY: the setup screen is a local page; it never navigates anywhere else.
  setupWindow.webContents.on("will-navigate", (event) => event.preventDefault());
  void setupWindow.loadFile(rendererPath("setup", "index.html"));
  setupWindow.on("closed", () => {
    setupWindow = null;
    signInAbort?.abort();
  });
}

/** Lets the console use the app's session: the API reads it from its session cookie. */
async function shareSessionWithConsole(): Promise<void> {
  const current = sessions.load();
  if (!current) return;
  await electronSession.defaultSession.cookies.set({
    url: config.server.apiUrl,
    name: "NNPsession",
    value: current.accessToken,
    httpOnly: true,
    secure: config.server.apiUrl.startsWith("https:"),
    sameSite: "lax",
    expirationDate: Math.floor(current.accessExpiresAt / 1000),
  });
}

async function openConsole(): Promise<void> {
  await shareSessionWithConsole();
  if (consoleWindow) {
    consoleWindow.focus();
    return;
  }
  consoleWindow = hardenedWindow({ width: 1400, height: 900, minWidth: 1024, minHeight: 680 }, rendererPath("preload", "console.js"));
  const allowed = new URL(config.server.webUrl).origin;
  // SECURITY: the console stays on the company's console; everything else opens in the browser.
  consoleWindow.webContents.on("will-navigate", (event, url) => {
    if (new URL(url).origin !== allowed) {
      event.preventDefault();
      void shell.openExternal(url);
    }
  });
  void consoleWindow.loadURL(config.server.webUrl);
  consoleWindow.on("closed", () => {
    consoleWindow = null;
  });
}

async function startSync(): Promise<DesktopSync | null> {
  const current = sessions.load();
  if (!current || !config.branch) return null;
  sync ??= await DesktopSync.open({ userData: app.getPath("userData"), api, session: current, branch: config.branch, deviceId: config.deviceId });
  return sync;
}

/** Keeps the local copy current while the app runs, and the console's session fresh. */
function startBackgroundSync(): void {
  if (backgroundTimer) return;
  backgroundTimer = setInterval(() => {
    void (async () => {
      await api.refresh();
      await shareSessionWithConsole();
      await (await startSync())?.syncOnce();
    })();
  }, BACKGROUND_SYNC_MS);
}

function registerSetupBridge(): void {
  ipcMain.handle(IPC.state, (): SetupState => {
    const current = sessions.load();
    return {
      serverHost: new URL(config.server.webUrl).host,
      webUrl: config.server.webUrl,
      deviceName: deviceName(),
      signedIn: Boolean(current),
      personName: current?.name ?? null,
      branchName: config.branch?.branchName ?? null,
    };
  });

  ipcMain.handle(IPC.setServer, (_event, webUrl: string, apiUrl: string): ServerChangeResult => {
    const web = normalizeServerUrl(webUrl);
    const apiOrigin = normalizeServerUrl(apiUrl);
    if (!web || !apiOrigin) return { ok: false, error: "Use the https address your administrator gave you." };
    sync?.dispose();
    sync = null;
    sessions.clear();
    config = { ...config, server: { webUrl: web, apiUrl: apiOrigin }, branch: null, setupCompletedAt: null };
    persist();
    api = new ApiClient(config.server.apiUrl, sessions, USER_AGENT);
    return { ok: true, serverHost: new URL(web).host };
  });

  ipcMain.handle(IPC.signIn, async (): Promise<SignInOutcome> => {
    signInAbort?.abort();
    signInAbort = new AbortController();
    const result = await signInWithBrowser({
      webUrl: config.server.webUrl,
      apiUrl: config.server.apiUrl,
      deviceName: deviceName(),
      platform: PLATFORM,
      openExternal: (url) => shell.openExternal(url),
      signal: signInAbort.signal,
    });
    signInAbort = null;
    if (!result.ok) return result;
    sessions.save(result.session);
    // Bring the app back to the front once the browser hands over.
    setupWindow?.show();
    setupWindow?.focus();
    return { ok: true, personName: result.session.name };
  });

  ipcMain.handle(IPC.cancelSignIn, () => {
    signInAbort?.abort();
  });

  ipcMain.handle(IPC.branches, async (): Promise<BranchList> => {
    const body = await api.json<{ org: { id: string; name: string }; branches: Array<{ id: string; name: string; isDefault: boolean }> }>("/api/branches/me");
    return {
      orgId: body.org.id,
      orgName: body.org.name,
      branches: body.branches.map((branch) => ({ publicId: branch.id, name: branch.name, isDefault: branch.isDefault })),
    };
  });

  ipcMain.handle(IPC.chooseBranch, async (_event, publicId: string) => {
    const list = await api.json<{ org: { id: string; name: string }; branches: Array<{ id: string; name: string }> }>("/api/branches/me");
    const branch = list.branches.find((item) => item.id === publicId);
    if (!branch) throw new Error("That branch is not available to you.");
    sync?.dispose();
    sync = null;
    config = { ...config, branch: { orgId: list.org.id, orgName: list.org.name, branchPublicId: branch.id, branchName: branch.name } };
    persist();
  });

  ipcMain.handle(IPC.download, async (event): Promise<SyncProgress> => {
    const engine = await startSync();
    if (!engine) return { phase: "error", pulled: 0, pending: 0, message: "Sign in and choose a branch first." };
    let last: SyncProgress = { phase: "starting", pulled: 0, pending: 0 };
    await engine.syncUntilCurrent((progress) => {
      last = progress;
      if (!event.sender.isDestroyed()) event.sender.send(IPC.progress, progress);
    });
    if (last.phase === "done") {
      config = { ...config, setupCompletedAt: new Date().toISOString() };
      persist();
    }
    return last;
  });

  ipcMain.handle(IPC.finish, async () => {
    await openConsole();
    startBackgroundSync();
    setupWindow?.close();
  });
}

function startAutoUpdates(): void {
  if (!app.isPackaged) return;
  autoUpdater.autoDownload = true;
  // Installs on the next quit, so nobody loses work mid-task.
  void autoUpdater.checkForUpdatesAndNotify().catch(() => undefined);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    const window = consoleWindow ?? setupWindow;
    if (window) {
      if (window.isMinimized()) window.restore();
      window.focus();
    }
  });

  app.setAppUserModelId("com.nnact.pro.desktop");

  void app.whenReady().then(async () => {
    const userData = app.getPath("userData");
    config = loadConfig(userData);
    if (!config.server.webUrl) config.server = DEFAULT_SERVER;
    persist();
    sessions = new SessionStore(userData, safeStorage);
    api = new ApiClient(config.server.apiUrl, sessions, USER_AGENT);
    registerSetupBridge();
    startAutoUpdates();

    if (sessions.load() && config.branch && config.setupCompletedAt) {
      await openConsole();
      startBackgroundSync();
      void (await startSync())?.syncOnce();
    } else {
      openSetup();
    }

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) openSetup();
    });
  });

  app.on("window-all-closed", () => {
    if (backgroundTimer) clearInterval(backgroundTimer);
    sync?.dispose();
    if (process.platform !== "darwin") app.quit();
  });
}
