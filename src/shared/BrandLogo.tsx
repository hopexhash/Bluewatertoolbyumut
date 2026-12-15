import { useId } from 'react';
import { BRAND } from './brand';

/**
 * Default company mark: a blue circle with two waves + the company name (from brand.ts), as a crisp SVG.
 * The same mark is drawn on the hardware form PDF. Replace with the official logo when available.
 */
export function BrandLogo({ height = 24, className, title = BRAND.name, showName = true }: { height?: number; className?: string; title?: string; showName?: boolean }) {
  const id = useId().replace(/:/g, '');
  const w = showName ? 26 + 10 + BRAND.name.length * 8.6 : 26;
  return (
    <svg viewBox={`0 0 ${w} 26`} height={height} width={(height * w) / 26} className={className} role="img" aria-label={title}>
      <title>{title}</title>
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5cc6f2" />
          <stop offset="1" stopColor="#2a5fd8" />
        </linearGradient>
      </defs>
      <circle cx="13" cy="13" r="12" fill={`url(#${id}-g)`} />
      <path d="M6.5 11.2c2.2-2.6 4.3 2.6 6.5 0s4.3 2.6 6.5 0M6.5 16.2c2.2-2.6 4.3 2.6 6.5 0s4.3 2.6 6.5 0" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      {showName && (
        <text x="35" y="18.2" fontSize="15" fontWeight="600" fill="currentColor" style={{ fontFamily: '"ITSMTK Inter", Inter, Arial, sans-serif' }}>
          {BRAND.name}
        </text>
      )}
    </svg>
  );
}
