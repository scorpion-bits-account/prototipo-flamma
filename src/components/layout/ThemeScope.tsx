import type { CSSProperties, ReactNode } from 'react';
import type { ThemeConfig } from '../../types';
import { accentVariables } from '../../utils/color';

/** Aplica a identidade visual do cliente (cor de destaque) a uma subárvore. */
export function ThemeScope({ theme, children, className }: { theme?: ThemeConfig; children: ReactNode; className?: string }) {
  const vars = theme ? (accentVariables(theme.accentColor) as CSSProperties) : undefined;
  return (
    <div style={vars} className={className}>
      {children}
    </div>
  );
}
