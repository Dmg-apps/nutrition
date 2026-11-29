"use client";

import { CornerDownLeft, Plus, Search, User } from "lucide-react";
import { useRouter } from "next/navigation";
import { Dialog } from "radix-ui";
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { searchPatients, type PatientHit } from "@/app/actions/search";
import { cn } from "@/lib/utils";
import { ALL_NAV } from "./nav-items";

const PaletteContext = createContext<{ open: () => void } | null>(null);

export function usePalette() {
  const ctx = use(PaletteContext);
  if (!ctx) throw new Error("usePalette fuera de CommandPaletteProvider");
  return ctx;
}

type Entry = { id: string; label: string; hint?: string; icon: typeof User; href: string; group: string };

/**
 * Paleta de comandos (⌘K / Ctrl+K): salta a pacientes, secciones o acciones.
 */
export function CommandPaletteProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [isOpen, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<PatientHit[]>([]);
  const [active, setActive] = useState(0);
  const [loading, startLoading] = useTransition();
  const listRef = useRef<HTMLDivElement>(null);

  const open = useCallback(() => setOpen(true), []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const t = setTimeout(() => {
      startLoading(async () => {
        setHits(await searchPatients(query));
        setActive(0);
      });
    }, 120);
    return () => clearTimeout(t);
  }, [query, isOpen]);

  const entries = useMemo<Entry[]>(() => {
    const q = query.trim().toLowerCase();
    const nav: Entry[] = [
      { id: "new", label: "Nuevo paciente", icon: Plus, href: "/pacientes/nuevo", group: "Acciones" },
      ...ALL_NAV.map((n) => ({ id: n.href, label: n.label, icon: n.icon, href: n.href, group: "Ir a", hint: n.soon ? "Próximamente" : undefined })),
    ].filter((e) => !q || e.label.toLowerCase().includes(q));
    const patients: Entry[] = hits.map((h) => ({
      id: h.id,
      label: h.name,
      hint: h.archived ? "Archivado" : undefined,
      icon: User,
      href: `/pacientes/${h.id}`,
      group: "Pacientes",
    }));
    return [...patients, ...nav];
  }, [hits, query]);

  function go(entry: Entry | undefined) {
    if (!entry) return;
    setOpen(false);
    setQuery("");
    router.push(entry.href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(entries.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(entries[active]);
    }
  }

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  let lastGroup = "";
  return (
    <PaletteContext value={{ open }}>
      {children}
      <Dialog.Root open={isOpen} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/15" />
          <Dialog.Content
            className="fixed left-1/2 top-[14vh] z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl border border-sand-200 bg-white shadow-[var(--shadow-pop)]"
            onKeyDown={onKeyDown}
          >
            <Dialog.Title className="sr-only">Buscar</Dialog.Title>
            <Dialog.Description className="sr-only">Busca pacientes, secciones o acciones</Dialog.Description>
            <div className="flex items-center gap-2 border-b border-sand-200 px-3.5">
              <Search className="size-4 text-ink-faint" aria-hidden />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar pacientes, secciones o acciones…"
                className="h-12 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-faint"
                role="combobox"
                aria-expanded="true"
                aria-controls="palette-list"
                aria-activedescendant={entries[active] ? `palette-${entries[active].id}` : undefined}
              />
              {loading && <span className="size-3 animate-spin rounded-full border-2 border-sand-300 border-t-ink-muted" aria-hidden />}
            </div>
            <div ref={listRef} id="palette-list" role="listbox" className="max-h-[50vh] overflow-y-auto p-1.5">
              {entries.length === 0 ? (
                <p className="px-3 py-8 text-center text-[13px] text-ink-muted">Sin resultados</p>
              ) : (
                entries.map((e, i) => {
                  const header = e.group !== lastGroup ? e.group : null;
                  lastGroup = e.group;
                  const Icon = e.icon;
                  return (
                    <div key={`${e.group}-${e.id}`}>
                      {header && <p className="px-2.5 pb-1 pt-2.5 text-[11px] font-medium text-ink-faint">{header}</p>}
                      <button
                        type="button"
                        id={`palette-${e.id}`}
                        role="option"
                        aria-selected={i === active}
                        data-index={i}
                        onMouseMove={() => setActive(i)}
                        onClick={() => go(e)}
                        className={cn(
                          "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px]",
                          i === active ? "bg-sand-100 text-ink" : "text-ink-soft",
                        )}
                      >
                        <Icon className="size-4 text-ink-muted" aria-hidden />
                        <span className="flex-1 truncate">{e.label}</span>
                        {e.hint && <span className="text-[11px] text-ink-faint">{e.hint}</span>}
                        {i === active && <CornerDownLeft className="size-3.5 text-ink-faint" aria-hidden />}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
            <div className="flex items-center gap-3 border-t border-sand-200 bg-sand-50 px-3.5 py-2 text-[11px] text-ink-faint">
              <span className="flex items-center gap-1">
                <kbd className="kbd">↑</kbd>
                <kbd className="kbd">↓</kbd> navegar
              </span>
              <span className="flex items-center gap-1">
                <kbd className="kbd">↵</kbd> abrir
              </span>
              <span className="flex items-center gap-1">
                <kbd className="kbd">esc</kbd> cerrar
              </span>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </PaletteContext>
  );
}
