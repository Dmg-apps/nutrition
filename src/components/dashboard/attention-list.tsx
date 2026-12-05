"use client";

import { ArrowUpRight, Check } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { markAttentionReviewed } from "@/app/actions/attention";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/utils";

export interface AttentionItem {
  key: string;
  kind: "measurement" | "consent" | "preferences" | "appointment" | "plan_safety";
  id: string;
  href: string;
  who: string;
  what: string;
  when: string;
  tone: "warning" | "danger" | "info";
}

export function AttentionList({ items }: { items: AttentionItem[] }) {
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [pending, start] = useTransition();
  const visible = items.filter((i) => !hidden.has(i.key));
  if (visible.length === 0) return null;
  const reviewOnly = (i: AttentionItem) => i.kind === "preferences" || i.kind === "plan_safety";
  const checkable = visible.filter((i) => !reviewOnly(i));

  function review(list: AttentionItem[]) {
    const keys = list.map((i) => i.key);
    setHidden((h) => new Set([...h, ...keys]));
    start(async () => {
      const r = await markAttentionReviewed(list.map((i) => ({ kind: i.kind, id: i.id })));
      if (!r.ok) {
        toast.error(r.message);
        setHidden((h) => new Set([...h].filter((k) => !keys.includes(k))));
      } else if (list.length > 1) toast.success(r.message);
    });
  }

  return (
    <Card className="mb-6 border-warning-700/25">
      <CardHeader className="flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            Requiere tu atención <Badge tone="warning">{visible.length}</Badge>
          </CardTitle>
          <CardDescription>Acciones de tus pacientes desde su portal. Márcalas como revisadas para que desaparezcan.</CardDescription>
        </div>
        {checkable.length > 1 && (
          <Button size="sm" variant="outline" disabled={pending} onClick={() => review(checkable)}>
            <Check /> Marcar todo como revisado
          </Button>
        )}
      </CardHeader>
      <ul className="divide-y divide-sand-200">
        {visible.slice(0, 12).map((a) => (
          <li key={a.key} className="flex items-center gap-3 px-4 py-2 text-[13px]">
            <span className={`mt-1.5 size-2 shrink-0 self-start rounded-full sm:mt-0 sm:self-center ${a.tone === "danger" ? "bg-danger-600" : a.tone === "warning" ? "bg-warning-700" : "bg-info-700"}`} aria-hidden />
            <Link href={a.href} className="flex min-w-0 flex-1 flex-col gap-0.5 hover:underline sm:flex-row sm:items-center sm:gap-3">
              <span className="font-medium sm:shrink-0">{a.who}</span>
              <span className="text-ink-soft sm:truncate">
                {a.what} <ArrowUpRight className="inline size-3.5 text-ink-faint" aria-hidden />
              </span>
            </Link>
            <span className="tabular hidden text-xs text-ink-muted sm:inline">{formatDate(a.when)}</span>
            {reviewOnly(a) ? (
              <Button size="sm" variant="outline" asChild>
                <Link href={a.href}>Revisar</Link>
              </Button>
            ) : (
              <Button size="sm" variant="outline" disabled={pending} onClick={() => review([a])} aria-label={`Marcar como revisado: ${a.who}, ${a.what}`}>
                <Check /> <span className="hidden sm:inline">Revisado</span>
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
