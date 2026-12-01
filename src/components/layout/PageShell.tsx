import type { ReactNode } from 'react';
import { BrandLink, Footer, PrototypeBadge } from './Brand';

export function PageShell({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-ink-900/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <BrandLink />
            <span className="hidden sm:inline-flex">
              <PrototypeBadge />
            </span>
          </div>
          <nav className="flex items-center gap-1">{actions}</nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
