import { Activity, Moon, ShieldCheck, WifiOff } from "lucide-react";
import { StoreStatus } from "@/components/store-status";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const foundations = [
  {
    icon: ShieldCheck,
    title: "Private by design",
    description:
      "Logs stay in local storage on this device. No account, no backend, no sync.",
  },
  {
    icon: Activity,
    title: "CBT-I math built in",
    description:
      "Time in bed, total sleep time, and sleep efficiency calculate automatically.",
  },
  {
    icon: WifiOff,
    title: "Works offline",
    description:
      "Install it to your home screen and keep logging without a connection.",
  },
] as const;

export default function Home() {
  return (
    <main className="relative isolate flex min-h-dvh flex-col overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(120% 62% at 50% -8%, color-mix(in oklch, var(--primary) 17%, transparent) 0%, transparent 64%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-36 left-1/2 -z-10 h-64 w-[36rem] -translate-x-1/2 rounded-full bg-chart-1/10 blur-3xl"
      />

      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:max-w-lg sm:px-6">
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-[0_0_32px_-8px_var(--primary)]">
              <Moon className="size-5" strokeWidth={2.25} aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <p className="text-sm font-semibold tracking-tight text-foreground">
                Sleep Tracker
              </p>
              <p className="text-xs text-muted-foreground">CBT-I sleep diary</p>
            </div>
          </div>
          <Badge
            variant="outline"
            className="h-6 border-primary/30 bg-primary/5 px-2.5 text-[11px] font-semibold tracking-[0.14em] text-primary uppercase"
          >
            Phase 1
          </Badge>
        </header>

        <section className="pt-12 pb-8 sm:pt-16">
          <p className="mb-4 flex items-center gap-2 text-xs font-medium tracking-[0.18em] text-primary uppercase">
            <span aria-hidden="true" className="h-px w-5 bg-primary/70" />
            Foundation ready
          </p>
          <h1 className="max-w-[12ch] text-4xl leading-[1.05] font-semibold tracking-[-0.035em] text-balance text-foreground sm:text-5xl">
            A clearer view of your nights.
          </h1>
          <p className="mt-5 max-w-[34ch] text-[0.975rem] leading-relaxed text-muted-foreground">
            A private, offline-first sleep diary built around CBT-I. Your data
            stays on this device — ready for trends and therapist-ready export.
          </p>
        </section>

        <Card className="bg-card/85 shadow-2xl shadow-black/30 ring-border/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="text-lg">Built for the dark</CardTitle>
            <CardDescription>
              The data layer, CBT-I math, and installable offline shell are in
              place.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-5">
              {foundations.map((item) => {
                const Icon = item.icon;

                return (
                  <li key={item.title} className="flex items-start gap-3.5">
                    <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-background/60 text-primary">
                      <Icon
                        className="size-[18px]"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    </span>
                    <div className="space-y-0.5">
                      <h2 className="text-sm font-medium text-foreground">
                        {item.title}
                      </h2>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {item.description}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardContent>
          <CardFooter className="border-t border-border">
            <StoreStatus />
          </CardFooter>
        </Card>

        <footer className="mt-auto pt-10 text-center text-xs leading-relaxed text-muted-foreground">
          Next up: dashboard, nightly log, and 14-day trends.
        </footer>
      </div>
    </main>
  );
}
