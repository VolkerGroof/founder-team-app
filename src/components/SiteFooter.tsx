import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-8 text-sm text-slate-400">
      <span>© {new Date().getFullYear()} groof.io</span>
      <nav className="flex gap-4">
        <Link href="/imprint" className="hover:text-ink dark:hover:text-white">
          Imprint
        </Link>
        <Link href="/privacy" className="hover:text-ink dark:hover:text-white">
          Privacy policy
        </Link>
      </nav>
    </footer>
  );
}
