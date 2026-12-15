import { BRAND } from './brand';
import { BRAND_LOGO } from './brandLogo';

/** The Bluewater logo (image). In dark mode it is shown in white. */
export function BrandLogo({ height = 24, className, title = BRAND.name }: { height?: number; className?: string; title?: string; showName?: boolean }) {
  return (
    <img
      src={BRAND_LOGO.src}
      alt={title}
      height={height}
      width={Math.round((height * BRAND_LOGO.width) / BRAND_LOGO.height)}
      style={{ height, width: 'auto' }}
      className={['dark:brightness-0 dark:invert', className].filter(Boolean).join(' ')}
    />
  );
}
