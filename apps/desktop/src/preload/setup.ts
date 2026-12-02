import { contextBridge, ipcRenderer } from "electron";
import { IPC } from "../main/ipc.js";
import type { SyncProgress } from "../main/desktop-sync.types.js";
import type { SetupBridge } from "../main/ipc.types.js";

/**
 * The setup screen's only way to reach the app: a fixed set of actions, no
 * Node, no general IPC (Electron security checklist: limit preload exposure).
 */
const bridge: SetupBridge = {
  state: () => ipcRenderer.invoke(IPC.state),
  setServer: (webUrl, apiUrl) => ipcRenderer.invoke(IPC.setServer, webUrl, apiUrl),
  signIn: () => ipcRenderer.invoke(IPC.signIn),
  cancelSignIn: () => ipcRenderer.invoke(IPC.cancelSignIn),
  branches: () => ipcRenderer.invoke(IPC.branches),
  chooseBranch: (publicId) => ipcRenderer.invoke(IPC.chooseBranch, publicId),
  download: () => ipcRenderer.invoke(IPC.download),
  onProgress: (listener) => {
    const handler = (_event: Electron.IpcRendererEvent, progress: SyncProgress) => listener(progress);
    ipcRenderer.on(IPC.progress, handler);
    return () => ipcRenderer.removeListener(IPC.progress, handler);
  },
  finish: () => ipcRenderer.invoke(IPC.finish),
};

contextBridge.exposeInMainWorld("nnactSetup", bridge);
