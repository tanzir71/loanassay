import type { ReactNode } from 'react';

export type FieldRow = { label: string; value: ReactNode; source: ReactNode; state: 'valid' | 'review' };
export function ExtractField({ label, value, source, state }: FieldRow) {
  return (
    <div className="la-extract" data-state={state}>
      <div>
        <small>{label}</small>
        <strong>{value}</strong>
      </div>
      <span>{source}</span>
      <em>{state === 'valid' ? 'Checked' : 'Review'}</em>
    </div>
  );
}
export function AuditEvent({ time, event }: { time: string; event: ReactNode }) {
  return (
    <div className="la-event">
      <small>{time}</small>
      {event}
    </div>
  );
}

export function QuizOption({
  letter,
  answer,
  state = 'default',
  selected = false,
  choose,
  focusable = false,
  disabled = false,
}: {
  letter: string;
  answer: string;
  state?: 'default' | 'correct';
  selected?: boolean;
  choose?: () => void;
  focusable?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="radio"
      className="la-option"
      aria-checked={selected}
      tabIndex={selected || focusable ? 0 : -1}
      data-state={state}
      onClick={choose}
      disabled={disabled}
      onKeyDown={(event) => {
        const delta = ({ ArrowRight: 1, ArrowDown: 1, ArrowUp: -1, ArrowLeft: -1 } as Record<string, number>)[
          event.key
        ];
        if (!delta) return;
        event.preventDefault();
        const options = Array.from(
          event.currentTarget
            .closest('[role=radiogroup]')!
            .querySelectorAll<HTMLButtonElement>('[role=radio]:enabled'),
        );
        const next =
          options[(options.indexOf(event.currentTarget) + delta + options.length) % options.length];
        next.focus();
        next.click();
      }}
    >
      <span>{letter}</span>
      {answer}
    </button>
  );
}

export function CaptureItem({
  title,
  meta,
  state,
}: {
  title: string;
  meta: string;
  state: 'done' | 'missing' | 'todo';
}) {
  return (
    <div className="la-capture-item" data-state={state}>
      <span>{state === 'done' ? '✓' : state === 'missing' ? '!' : ''}</span>
      <div>
        {title}
        <small>{meta}</small>
      </div>
    </div>
  );
}
export function PackFile({ ext, name, meta }: { ext: string; name: string; meta: string }) {
  return (
    <div className="la-pack-file">
      <span>{ext}</span>
      <div>
        {name}
        <small>{meta}</small>
      </div>
    </div>
  );
}
export function BranchBar({
  branch,
  percent,
  warnBelow = 60,
}: {
  branch: string;
  percent: number;
  warnBelow?: number;
}) {
  return (
    <div className="la-branch">
      <div>
        {branch}
        <b>{percent}%</b>
      </div>
      <div aria-hidden>
        <i
          style={{
            width: Math.min(100, Math.max(0, percent)) + '%',
            background: percent < warnBelow ? 'var(--la-amber)' : 'var(--la-teal)',
          }}
        />
      </div>
    </div>
  );
}
export function FlaggedText({ children }: { children: ReactNode }) {
  return <span className="la-flagged">{children}</span>;
}
