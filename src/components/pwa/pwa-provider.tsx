"use client";

import { SerwistProvider } from "@serwist/turbopack/react";
import type { ReactNode } from "react";

/**
 * Registers the Serwist service worker in production builds only.
 * In development the app runs without a service worker so code changes and
 * cached assets never fight each other.
 */
export function PwaProvider({ children }: { children: ReactNode }) {
  if (process.env.NODE_ENV !== "production") {
    return <>{children}</>;
  }

  return (
    <SerwistProvider swUrl="/serwist/sw.js" options={{ scope: "/" }}>
      {children}
    </SerwistProvider>
  );
}
