import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

/**
 * Subtle offline notice shown only when network connectivity drops.
 * Reassures players that Pass & Play continues working offline smoothly.
 */
export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="offline-indicator"
      className="fixed bottom-3 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#FDE68A]/45 bg-[#0A1734]/95 px-3.5 py-1.5 text-xs font-semibold text-[#FDE68A] shadow-[0_10px_28px_rgba(2,6,23,0.75)] backdrop-blur-sm"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="whitespace-nowrap">Offline — Pass &amp; Play ready</span>
    </div>
  );
}
