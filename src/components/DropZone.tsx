import { useRef, useState, type DragEvent } from 'react';

/** A drop or keyboard selection passes files to the host without reading or uploading them. */
export function DropZone({ onFiles, title = 'Drop the loan file here, or anywhere in LoanAssay' }: { onFiles?: (files: File[]) => void; title?: string }) {
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const stop = (e: DragEvent) => { e.preventDefault(); e.stopPropagation(); };
  return (
    <>
      <input hidden multiple type="file" ref={picker} accept=".pdf,.jpg,.jpeg,.png,.heic,.zip"
        onChange={(event) => {
          onFiles?.(Array.from(event.target.files ?? []));
          event.target.value = '';
        }} />
      <button
        type="button"
        onClick={() => picker.current?.click()}
        className="la-drop"
        data-over={over}
        onDragOver={(e) => { stop(e); setOver(true); }}
        onDragLeave={(e) => { stop(e); setOver(false); }}
        onDrop={(e) => { stop(e); setOver(false); onFiles?.(Array.from(e.dataTransfer.files)); }}
      >
        <span className="la-drop__icon" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M8 11V3M4.5 6.5 8 3l3.5 3.5M3 13h10" /></svg>
        </span>
        <span className="la-drop__title">{title}</span>
        <span className="la-drop__hint">Statements, licences, NID, audited accounts, CIB reports, land papers · PDF, JPG, PNG, HEIC or ZIP · up to 200 MB each</span>
      </button>
    </>
  );
}
