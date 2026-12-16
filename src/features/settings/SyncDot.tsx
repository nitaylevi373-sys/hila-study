import { Link } from 'react-router';
import { useT } from '../../lib/i18n';
import { useSync } from '../../lib/sync';
import { Icon } from '../../ui/Art';

/** a small sync status in the top bar (only when sync is on) */
export function SyncDot() {
  const t = useT();
  const { code, status } = useSync();
  if (!code) return null;
  const label =
    status === 'syncing' ? t('מסנכרן…', 'Syncing…') : status === 'error' ? t('הסנכרון לא הצליח, ננסה שוב', 'Sync failed, will retry') : status === 'offline' ? t('אין אינטרנט, יסונכרן אחר כך', 'Offline, will sync later') : t('מסונכרן', 'Synced');
  return (
    <Link to="/settings" className={'sync-dot s-' + status} title={label} aria-label={label}>
      <Icon.sync />
    </Link>
  );
}
