import { ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";

/** Compact privacy reassurance shown in app headers. */
export function PrivacyBadge() {
  return (
    <Badge
      variant="outline"
      className="h-8 shrink-0 gap-1.5 rounded-full border-border bg-card/60 px-3 text-[10px] font-semibold tracking-[0.12em] text-muted-foreground uppercase"
    >
      <ShieldCheck className="text-primary" aria-hidden="true" />
      On device
    </Badge>
  );
}
