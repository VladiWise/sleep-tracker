import type { Metadata } from "next";
import { Suspense } from "react";
import { LogForm, LogFormSkeleton } from "@/components/log/log-form";

export const metadata: Metadata = {
  title: "Log sleep",
  description:
    "Record last night's sleep, or save before-bed details and finish later.",
};

export default function LogPage() {
  return (
    <Suspense fallback={<LogFormSkeleton />}>
      <LogForm />
    </Suspense>
  );
}
