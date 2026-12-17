import { useState, type DragEvent } from 'react';

/** Large drop area for a loan file. The same handler is mounted at app root so files can be dropped on any screen. */
export function DropZone({ onFiles, title = 'Drop the loan file here, or anywhere in LoanAssay' }: { onFiles?: (files: File[]) => void; title?: string }) {
  const [over, setOver] = useState(false);
  const stop = (e: DragEvent) => { e.preventDefault(); e.stopPropagation(); };
  return (
    <div
      className="la-drop"
      data-over={over}
      onDragOver={(e) => { stop(e); setOver(true); }}
      onDragLeave={(e) => { stop(e); setOver(false); }}
      onDrop={(e) => { stop(e); setOver(false); onFiles?.(Array.from(e.dataTransfer.files)); }}
    >
      <span className="la-drop__icon" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M8 11V3M4.5 6.5 8 3l3.5 3.5M3 13h10" /></svg>
      </span>
      <div className="la-drop__title">{title}</div>
      <div className="la-drop__hint">Statements, licences, NID, audited accounts, CIB reports, land papers · PDF, JPG, PNG, HEIC or ZIP · up to 200 MB each</div>
    </div>
  );
}
