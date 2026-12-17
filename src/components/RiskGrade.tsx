export type Grade = 'A' | 'B' | 'C' | 'D' | 'E';

const COLOR: Record<Grade, string> = {
  A: 'var(--la-green)', B: 'var(--la-teal)', C: 'var(--la-amber)', D: 'var(--la-orange)', E: 'var(--la-red)',
};
const BARS: Record<Grade, number> = { A: 1, B: 2, C: 3, D: 4, E: 5 };

/** Grade from document authenticity minus a CIB class penalty (UC 0, SMA 15, SS 30, DF 45, BL 60). */
export function gradeFrom(authenticity: number, cib: 'UC' | 'SMA' | 'SS' | 'DF' | 'BL'): Grade {
  const penalty = { UC: 0, SMA: 15, SS: 30, DF: 45, BL: 60 }[cib];
  const s = authenticity - penalty;
  return s >= 85 ? 'A' : s >= 70 ? 'B' : s >= 55 ? 'C' : s >= 40 ? 'D' : 'E';
}

/** Five-bar risk meter with a letter grade, used in the Risk column of the cases queue. */
export function RiskGrade({ grade }: { grade: Grade }) {
  const on = BARS[grade];
  return (
    <span className="la-risk" aria-label={`Risk grade ${grade}`}>
      <span className="la-risk__bars">
        {[4, 6, 8, 10, 12].map((h, i) => (
          <span key={i} style={{ height: h, background: i < on ? COLOR[grade] : undefined }} />
        ))}
      </span>
      <span className="la-risk__grade" style={{ color: COLOR[grade] }}>{grade}</span>
    </span>
  );
}
