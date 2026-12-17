import type { ReactNode } from 'react';

export type TagTone = 'neutral' | 'red' | 'orange' | 'amber' | 'green' | 'blue' | 'info';

/** Status reads from text plus a 6 px square, never from a big pill. */
export function Tag({ tone = 'neutral', children }: { tone?: TagTone; children: ReactNode }) {
  return <span className={`la-tag la-tag--${tone}`}>{children}</span>;
}
