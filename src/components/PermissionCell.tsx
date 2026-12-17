export type Access = 'full' | 'scoped' | 'none';

/** Cell of the roles × permissions matrix. Scoped = own branch, own cases, or up to an approval limit. */
export function PermissionCell({ access, color = 'var(--la-teal)' }: { access: Access; color?: string }) {
  return (
    <span className="la-perm" aria-label={access}>
      <span className="la-perm__box">
        {access !== 'none' && <span style={{ width: access === 'full' ? '100%' : '50%', background: color }} />}
      </span>
      {access === 'scoped' && 'scoped'}
    </span>
  );
}
