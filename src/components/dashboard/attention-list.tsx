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
  kind: "measurement" | "consent" | "preferences";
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
  const checkable = visible.filter((i) => i.kind !== "preferences");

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
      <CardHeader className="flex-row items-center justify-between">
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
            <span className={`size-2 shrink-0 rounded-full ${a.tone === "danger" ? "bg-danger-600" : a.tone === "warning" ? "bg-warning-700" : "bg-info-700"}`} aria-hidden />
            <Link href={a.href} className="flex min-w-0 flex-1 items-center gap-3 hover:underline">
              <span className="font-medium">{a.who}</span>
              <span className="truncate text-ink-soft">{a.what}</span>
              <ArrowUpRight className="size-3.5 shrink-0 text-ink-faint" aria-hidden />
            </Link>
            <span className="tabular hidden text-xs text-ink-muted sm:inline">{formatDate(a.when)}</span>
            {a.kind === "preferences" ? (
              <Button size="sm" variant="outline" asChild>
                <Link href={a.href}>Revisar</Link>
              </Button>
            ) : (
              <Button size="sm" variant="outline" disabled={pending} onClick={() => review([a])} aria-label={`Marcar como revisado: ${a.who}, ${a.what}`}>
                <Check /> Revisado
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
