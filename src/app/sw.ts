/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { defaultCache } from "@serwist/turbopack/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    // Replaced by Serwist's route handler with the precache manifest.
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: defaultCache,
  fallbacks: {
    entries: [
      // Offline document navigations get the matching precached app shell.
      // Matching on pathname (not the full URL) means query-string deep links
      // such as /log?date=2026-12-22 still open the form from the precache.
      {
        url: "/log",
        matcher({ request }) {
          return (
            request.destination === "document" &&
            new URL(request.url).pathname === "/log"
          );
        },
      },
      {
        url: "/history",
        matcher({ request }) {
          return (
            request.destination === "document" &&
            new URL(request.url).pathname === "/history"
          );
        },
      },
      {
        url: "/",
        matcher({ request }) {
          return (
            request.destination === "document" &&
            new URL(request.url).pathname === "/"
          );
        },
      },
      // Any other uncached page falls back to the friendly offline screen.
      {
        url: "/~offline",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

serwist.addEventListeners();
