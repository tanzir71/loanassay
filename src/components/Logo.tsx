type LogoProps = { tone?: 'light' | 'dark'; size?: number; wordmark?: boolean };

/** LoanAssay mark: an "A" whose crossbar is an assay line (teal), set in IBM Plex Sans SemiBold. */
export function Logo({ tone = 'light', size = 24, wordmark = true }: LogoProps) {
  const ink = tone === 'dark' ? '#ffffff' : '#01295f';
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: size * 0.4 }}>
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2 L22 22 H17.2 L12 11.2 L6.8 22 H2 Z" fill={ink} />
        <rect x="7.6" y="15.4" width="8.8" height="2.4" rx="0.6" fill="#0b7a87" />
      </svg>
      {wordmark && (
        <span style={{ font: `600 ${size * 0.62}px/1 var(--la-font)`, color: ink, letterSpacing: '-0.01em' }}>LoanAssay</span>
      )}
    </span>
  );
}
