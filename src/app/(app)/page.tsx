import type { Metadata } from "next";
import { DashboardView } from "@/components/dashboard/dashboard-view";

export const metadata: Metadata = {
  title: "Dashboard",
  description:
    "Last night's sleep efficiency, total sleep time, and quality at a glance.",
};

export default function DashboardPage() {
  return <DashboardView />;
}
