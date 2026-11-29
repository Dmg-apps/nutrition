import Link from "next/link";
import { Logo } from "@/components/brand/logo";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-white">
      <header className="border-b border-sand-200">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-6">
          <Link href="/login">
            <Logo />
          </Link>
          <nav className="flex gap-4 text-[13px] text-ink-muted">
            <Link href="/privacidad" className="hover:text-ink">
              Privacidad
            </Link>
            <Link href="/terminos" className="hover:text-ink">
              Condiciones
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-6 py-10 text-[14px] leading-relaxed text-ink-soft [&_h1]:mb-2 [&_h1]:text-2xl [&_h1]:font-semibold [&_h1]:text-ink [&_h2]:mb-2 [&_h2]:mt-8 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-ink [&_li]:mb-1 [&_p]:mb-3 [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </main>
    </div>
  );
}
