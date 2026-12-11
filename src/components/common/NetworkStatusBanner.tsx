import React from 'react';
import { Wifi, WifiOff } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';

export const NetworkStatusBanner: React.FC = () => {
  const { isOnline, justReconnected } = useOnlineStatus();

  if (isOnline && !justReconnected) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`no-print sticky top-0 z-50 w-full border-b backdrop-blur-md transition-colors duration-200 animate-in fade-in-0 slide-in-from-top-1 ${
        isOnline
          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
          : 'border-destructive/30 bg-destructive/10 text-destructive'
      }`}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2 flex items-center justify-center gap-2 text-xs sm:text-sm font-medium text-center">
        {isOnline ? (
          <>
            <Wifi className="size-4 shrink-0" />
            <span>Back online — Internet connection restored.</span>
          </>
        ) : (
          <>
            <WifiOff className="size-4 shrink-0" />
            <Badge variant="destructive" className="text-[10px] px-1.5 py-0 uppercase tracking-wider">
              Offline
            </Badge>
            <span>No internet connection. Changes may not sync until you reconnect.</span>
          </>
        )}
      </div>
    </div>
  );
};
