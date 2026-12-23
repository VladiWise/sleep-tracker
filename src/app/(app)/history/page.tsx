import type { Metadata } from "next";
import { HistoryView } from "@/components/history/history-view";

export const metadata: Metadata = {
  title: "History",
  description:
    "Browse every night you've logged, edit past entries, and export your sleep diary as CSV.",
};

export default function HistoryPage() {
  return <HistoryView />;
}
