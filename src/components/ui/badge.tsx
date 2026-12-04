import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex h-5 shrink-0 items-center gap-1 whitespace-nowrap rounded px-1.5 text-[11px] font-medium ring-1 ring-inset", {
  variants: {
    tone: {
      neutral: "bg-sand-50 text-ink-soft ring-sand-200",
      sage: "bg-sage-50 text-sage-700 ring-sage-200",
      warning: "bg-warning-50 text-warning-700 ring-warning-700/20",
      danger: "bg-danger-50 text-danger-600 ring-danger-600/20",
      info: "bg-info-50 text-info-700 ring-info-700/20",
    },
  },
  defaultVariants: { tone: "neutral" },
});

export function Badge({
  className,
  tone,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
