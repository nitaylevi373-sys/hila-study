import type { ExamDef } from './data';

/** the school's badge in its own colour */
export function Badge({ ex, big }: { ex: ExamDef; big?: boolean }) {
  return (
    <span className={'xm-badge' + (big ? ' big' : '')} style={{ background: ex.color }} aria-hidden="true">
      {ex.badge}
    </span>
  );
}
