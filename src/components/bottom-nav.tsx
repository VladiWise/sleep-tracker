"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  LayoutDashboard,
  SquarePen,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface NavTab {
  href: string;
  label: string;
  icon: LucideIcon;
  isActive: (pathname: string) => boolean;
}

const tabs: NavTab[] = [
  {
    href: "/",
    label: "Dashboard",
    icon: LayoutDashboard,
    isActive: (pathname) => pathname === "/",
  },
  {
    href: "/log",
    label: "Log sleep",
    icon: SquarePen,
    isActive: (pathname) => pathname === "/log" || pathname.startsWith("/log/"),
  },
  {
    href: "/history",
    label: "History",
    icon: ClipboardList,
    isActive: (pathname) =>
      pathname === "/history" || pathname.startsWith("/history/"),
  },
];

/**
 * Floating mobile tab bar. Every target is 56px tall and sits above the iOS
 * home indicator via safe-area padding.
 */
export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <div className="pointer-events-auto mx-auto flex max-w-sm items-center gap-1 rounded-[1.75rem] border border-border bg-card/90 p-1.5 shadow-2xl shadow-black/50 backdrop-blur-xl">
        {tabs.map((tab) => {
          const active = tab.isActive(pathname);
          const Icon = tab.icon;

          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-14 flex-1 flex-col items-center justify-center gap-1 rounded-[1.25rem] text-[11px] font-semibold tracking-[0.02em] transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                active
                  ? "bg-primary text-primary-foreground shadow-lg shadow-primary/10"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon
                className="size-5"
                strokeWidth={active ? 2.4 : 2}
                aria-hidden="true"
              />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
