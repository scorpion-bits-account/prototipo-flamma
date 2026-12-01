import { Link } from 'react-router-dom';

/** Marca tipográfica provisória "flamma conecta." (não é o logotipo oficial da Flamma). */
export function Wordmark({ size = 'md', subtitle }: { size?: 'sm' | 'md' | 'lg'; subtitle?: string }) {
  const text = { sm: 'text-base', md: 'text-lg', lg: 'text-3xl sm:text-4xl' }[size];
  return (
    <span className="inline-flex flex-col leading-none">
      <span className={`${text} font-extrabold tracking-tight`}>
        <span className="bg-gradient-to-r from-flame-soft to-flame bg-clip-text text-transparent">flamma</span>{' '}
        <span className="text-white">conecta</span>
        <span className="text-flame">.</span>
      </span>
      {subtitle && <span className="mt-1 text-[11px] font-medium text-slate-400">{subtitle}</span>}
    </span>
  );
}

export function BrandLink({ subtitle }: { subtitle?: string }) {
  return (
    <Link to="/" className="rounded-md" aria-label="Flamma Conecta — página inicial">
      <Wordmark size="sm" subtitle={subtitle} />
    </Link>
  );
}

export function PrototypeBadge() {
  return (
    <span className="chip border-flame/30 bg-flame/10 text-flame-soft">
      <span className="h-1.5 w-1.5 rounded-full bg-flame" aria-hidden="true" />
      Protótipo demonstrativo
    </span>
  );
}

export function Footer({ className = '' }: { className?: string }) {
  return (
    <footer className={`border-t border-white/[0.06] py-6 text-center text-xs text-slate-500 ${className}`}>
      Flamma Conecta · protótipo demonstrativo · Desenvolvido por{' '}
      <span className="font-semibold text-slate-400">ScorpionBits</span>
    </footer>
  );
}
