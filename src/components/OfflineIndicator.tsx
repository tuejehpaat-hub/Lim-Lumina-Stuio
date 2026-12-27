import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-auto md:ml-auto inline-flex items-center gap-2 rounded-2xl bg-amber-600 text-white px-3.5 py-2 text-xs font-semibold shadow-xl border border-amber-400/50"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Mode Offline — Data lokal tetap aktif</span>
    </div>
  );
}
