import { contextBridge } from "electron";

/** Lets the console know it runs inside the desktop app (for install banners and sync badges). */
contextBridge.exposeInMainWorld("nnactDesktop", {
  isDesktop: true,
  platform: process.platform,
});
