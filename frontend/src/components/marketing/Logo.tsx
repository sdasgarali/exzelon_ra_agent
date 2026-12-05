/**
 * NeuraLeads marketing logo.
 *
 * Uses the all-white lockup: marketing chrome sits on the navy ground on the
 * inner pages and on the brand-indigo hero drench on the homepage. The two-tone
 * artwork's indigo "Leads" vanishes against indigo, so mono-white is the only
 * variant safe across both.
 *
 * The lockup is inline SVG (paths traced from the brand PNG, see
 * brand-lockup-path.ts) rather than an <img>: no extra request, no 22 KB PNG on
 * the critical path. Width and height are set explicitly from the artwork's ratio,
 * exactly as the <img> did, so layout (and CLS) is unchanged. The icon variant
 * still uses the shared <BrandLogo> mark.
 */
import BrandLogo from '@/components/brand-logo'
import { LOCKUP_PATH, LOCKUP_RATIO, LOCKUP_VIEWBOX } from './brand-lockup-path'

interface LogoProps {
  /** Rendered height in px. */
  size?: number
  className?: string
  variant?: 'icon' | 'full'
}

export default function Logo({ size = 32, className = '', variant = 'full' }: LogoProps) {
  if (variant === 'icon') {
    return <BrandLogo variant="mark" on="brand" height={size} className={className} />
  }
  return (
    <svg
      role="img"
      aria-label="NeuraLeads"
      viewBox={LOCKUP_VIEWBOX}
      width={Math.round(size * LOCKUP_RATIO)}
      height={size}
      fill="#fff"
      className={className}
    >
      <path d={LOCKUP_PATH} />
    </svg>
  )
}
