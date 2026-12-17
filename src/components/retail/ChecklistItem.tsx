/** One document on the applicant's list (R2). Figma: "Checklist item" 6670:3718. */
export type ChecklistState = 'todo' | 'added' | 'optional';
const STATE: Record<ChecklistState, string> = { todo: 'Add', added: 'Added', optional: 'Optional' };

export function ChecklistItem({ title, detail, state = 'todo', onAction }: { title: string; detail?: string; state?: ChecklistState; onAction?: () => void }) {
  return (
    <div className={`la-checklist la-checklist--${state}`}>
      <i aria-hidden="true" />
      <div><b>{title}</b>{detail && <span>{detail}</span>}</div>
      {state === 'added' ? <em>{STATE[state]}</em> : <button type="button" onClick={onAction}>{STATE[state]}</button>}
    </div>
  );
}
