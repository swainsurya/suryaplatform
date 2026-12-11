import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

interface ExamTimerProps {
  examEndTime?: number;
  totalDurationSeconds: number;
  secondsRemainingRef: React.MutableRefObject<number>;
  isSubmittedRef: React.MutableRefObject<boolean>;
  onExpire: () => void;
}

function formatTimer(totalSecs: number): string {
  const hrs = Math.floor(totalSecs / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = totalSecs % 60;
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export const ExamTimer: React.FC<ExamTimerProps> = React.memo(
  ({ examEndTime, totalDurationSeconds, secondsRemainingRef, isSubmittedRef, onExpire }) => {
    const [secondsRemaining, setSecondsRemaining] = useState<number>(() => {
      if (examEndTime) {
        return Math.max(0, Math.round((examEndTime - Date.now()) / 1000));
      }
      return totalDurationSeconds;
    });

    useEffect(() => {
      secondsRemainingRef.current = secondsRemaining;
    }, [secondsRemaining, secondsRemainingRef]);

    useEffect(() => {
      const timerInterval = window.setInterval(() => {
        if (examEndTime) {
          const secsLeft = Math.round((examEndTime - Date.now()) / 1000);
          if (secsLeft <= 0) {
            clearInterval(timerInterval);
            setSecondsRemaining(0);
            secondsRemainingRef.current = 0;
            if (!isSubmittedRef.current) {
              onExpire();
            }
            return;
          }
          setSecondsRemaining(secsLeft);
        } else {
          setSecondsRemaining((prev) => {
            if (prev <= 1) {
              clearInterval(timerInterval);
              secondsRemainingRef.current = 0;
              if (!isSubmittedRef.current) {
                onExpire();
              }
              return 0;
            }
            return prev - 1;
          });
        }
      }, 1000);

      return () => clearInterval(timerInterval);
    }, [examEndTime, onExpire, secondsRemainingRef, isSubmittedRef]);

    const isTimeUrgent = secondsRemaining < 120;
    const isTimeWarning = secondsRemaining < 300 && !isTimeUrgent;

    return (
      <div
        className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 rounded-md border font-mono font-semibold text-[11px] sm:text-sm tabular-nums transition-colors ${
          isTimeUrgent
            ? 'bg-red-500/10 border-red-500/40 text-red-600 dark:text-red-400 animate-pulse'
            : isTimeWarning
            ? 'bg-amber-500/10 border-amber-500/40 text-amber-700 dark:text-amber-300'
            : 'bg-primary text-primary-foreground border-transparent'
        }`}
      >
        <Clock className="size-3 sm:size-4 shrink-0" />
        <span>{formatTimer(secondsRemaining)}</span>
      </div>
    );
  }
);
