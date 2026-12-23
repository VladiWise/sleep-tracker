import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createSerwistRoute } from "@serwist/turbopack";

function getRevision(): string {
  const commit = spawnSync("git", ["rev-parse", "HEAD"], {
    encoding: "utf-8",
  }).stdout?.trim();

  // A fresh repository has no commit yet; a random revision still safely
  // busts the precache on every production build.
  return commit || randomUUID();
}

const revision = getRevision();

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } =
  createSerwistRoute({
    swSrc: "src/app/sw.ts",
    useNativeEsbuild: true,
    additionalPrecacheEntries: [
      // Precache the app shells so every screen opens offline, even before it
      // has been visited in this install.
      { url: "/", revision },
      { url: "/log", revision },
      { url: "/history", revision },
      { url: "/~offline", revision },
    ],
  });
