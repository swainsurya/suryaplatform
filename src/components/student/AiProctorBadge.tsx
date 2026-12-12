import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  VideoOff,
  ShieldCheck,
  GripHorizontal,
  RotateCcw,
  Mic,
} from 'lucide-react';
import {
  FaceProctorController,
  FaceDetectionStatus,
} from '../../services/faceProctorService';
import { AudioProctorController } from '../../services/audioProctorService';
import { ProctoringViolation } from '../../types/exam';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface AiProctorBadgeProps {
  onViolation: (violation: ProctoringViolation) => void;
  maxViolationsAllowed?: number;
  totalViolations: number;
  isExamTerminated?: boolean;
  enableAudioProctoring?: boolean;
  onGazeShiftChange?: (isLookingAway: boolean) => void;
}

export const AiProctorBadge: React.FC<AiProctorBadgeProps> = React.memo(({
  onViolation,
  maxViolationsAllowed = 3,
  totalViolations,
  isExamTerminated = false,
  enableAudioProctoring = true,
  onGazeShiftChange,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controllerRef = useRef<FaceProctorController | null>(null);
  const audioControllerRef = useRef<AudioProctorController | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [isMicActive, setIsMicActive] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [status, setStatus] = useState<FaceDetectionStatus>({
    isModelLoading: true,
    isModelReady: false,
    facesDetected: 0,
    isLookingAway: false,
    statusMessage: 'Starting AI Camera...',
    statusType: 'normal',
  });

  const badgeRef = useRef<HTMLDivElement>(null);
  const dragOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragCleanupRef = useRef<(() => void) | null>(null);

  const [position, setPosition] = useState<{ x: number; y: number } | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const saved = localStorage.getItem('surya_ai_proctor_pos');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
          const maxX = Math.max(8, window.innerWidth - 240);
          const maxY = Math.max(8, window.innerHeight - 200);
          return {
            x: Math.max(8, Math.min(parsed.x, maxX)),
            y: Math.max(8, Math.min(parsed.y, maxY)),
          };
        }
      }
    } catch {}
    return null;
  });
  const [isDragging, setIsDragging] = useState<boolean>(false);

  useEffect(() => {
    const handleResize = () => {
      setPosition((prev) => {
        if (!prev) return null;
        const width = badgeRef.current?.offsetWidth || 240;
        const height = badgeRef.current?.offsetHeight || 200;
        const maxX = Math.max(8, window.innerWidth - width - 8);
        const maxY = Math.max(8, window.innerHeight - height - 8);
        const clamped = {
          x: Math.max(8, Math.min(prev.x, maxX)),
          y: Math.max(8, Math.min(prev.y, maxY)),
        };
        try {
          localStorage.setItem('surya_ai_proctor_pos', JSON.stringify(clamped));
        } catch {}
        return clamped;
      });
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      if (dragCleanupRef.current) {
        dragCleanupRef.current();
      }
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if ((e.target as HTMLElement).closest('button, a, input, select, textarea')) {
      return;
    }

    if (!badgeRef.current) return;
    const rect = badgeRef.current.getBoundingClientRect();

    dragOffsetRef.current = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };

    if (!position) {
      setPosition({ x: rect.left, y: rect.top });
    }
    setIsDragging(true);

    const handlePointerMove = (moveEvent: PointerEvent) => {
      if (!badgeRef.current) return;
      const badgeWidth = badgeRef.current.offsetWidth || rect.width;
      const badgeHeight = badgeRef.current.offsetHeight || rect.height;

      const minX = 8;
      const maxX = Math.max(8, window.innerWidth - badgeWidth - 8);
      const minY = 8;
      const maxY = Math.max(8, window.innerHeight - badgeHeight - 8);

      const rawX = moveEvent.clientX - dragOffsetRef.current.x;
      const rawY = moveEvent.clientY - dragOffsetRef.current.y;

      setPosition({
        x: Math.max(minX, Math.min(rawX, maxX)),
        y: Math.max(minY, Math.min(rawY, maxY)),
      });
    };

    const handlePointerUp = (upEvent: PointerEvent) => {
      if (dragCleanupRef.current) {
        dragCleanupRef.current();
      }
      if (badgeRef.current) {
        const badgeWidth = badgeRef.current.offsetWidth || rect.width;
        const badgeHeight = badgeRef.current.offsetHeight || rect.height;
        const maxX = Math.max(8, window.innerWidth - badgeWidth - 8);
        const maxY = Math.max(8, window.innerHeight - badgeHeight - 8);
        const finalX = Math.max(8, Math.min(upEvent.clientX - dragOffsetRef.current.x, maxX));
        const finalY = Math.max(8, Math.min(upEvent.clientY - dragOffsetRef.current.y, maxY));
        try {
          localStorage.setItem('surya_ai_proctor_pos', JSON.stringify({ x: finalX, y: finalY }));
        } catch {}
      }
    };

    const cleanup = () => {
      setIsDragging(false);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      dragCleanupRef.current = null;
    };

    dragCleanupRef.current = cleanup;
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
  };

  const handleResetPosition = (e: React.MouseEvent) => {
    e.stopPropagation();
    setPosition(null);
    try {
      localStorage.removeItem('surya_ai_proctor_pos');
    } catch {}
  };

  const handleStatusChange = useCallback(
    (newStatus: FaceDetectionStatus) => {
      setStatus(newStatus);
      onGazeShiftChange?.(newStatus.isLookingAway);
    },
    [onGazeShiftChange]
  );

  const initCamera = useCallback(async () => {
    try {
      let stream: MediaStream;
      if (enableAudioProctoring) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              width: { ideal: 320 },
              height: { ideal: 240 },
              facingMode: 'user',
            },
            audio: true,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              width: { ideal: 320 },
              height: { ideal: 240 },
              facingMode: 'user',
            },
            audio: false,
          });
        }
      } else {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 320 },
            height: { ideal: 240 },
            facingMode: 'user',
          },
          audio: false,
        });
      }

      streamRef.current = stream;
      setHasPermission(true);
      setErrorMessage('');

      if (enableAudioProctoring && stream.getAudioTracks().length > 0 && !audioControllerRef.current) {
        setIsMicActive(true);
        audioControllerRef.current = new AudioProctorController({
          stream,
          onViolation,
          onAudioLevel: (_level, speaking) => setIsSpeaking(speaking),
        });
      } else {
        setIsMicActive(false);
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }

      if (videoRef.current && !controllerRef.current) {
        const isLowCoreDevice =
          typeof navigator !== 'undefined' &&
          typeof navigator.hardwareConcurrency === 'number' &&
          navigator.hardwareConcurrency <= 4;
        const controller = new FaceProctorController({
          videoElement: videoRef.current,
          onViolation,
          onStatusChange: handleStatusChange,
          intervalMs: isLowCoreDevice ? 2500 : 1500,
        });
        controllerRef.current = controller;
        controller.start();
      }
    } catch (err: any) {
      console.error('Camera access error:', err);
      setHasPermission(false);
      setErrorMessage(
        err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError'
          ? 'Camera permission was denied. Please enable it in your address bar.'
          : err.message || 'Camera permission denied or camera unavailable'
      );
    }
  }, [onViolation, handleStatusChange, enableAudioProctoring]);

  useEffect(() => {
    initCamera();

    return () => {
      if (controllerRef.current) {
        controllerRef.current.destroy();
        controllerRef.current = null;
      }
      if (audioControllerRef.current) {
        audioControllerRef.current.destroy();
        audioControllerRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, [initCamera]);

  return (
    <>
      {/* Hidden offscreen video element keeps AI face detection & snapshots working without rendering camera UI */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        aria-hidden="true"
        className="fixed -left-[9999px] -top-[9999px] w-[320px] h-[240px] opacity-0 pointer-events-none"
      />

      <div
        ref={badgeRef}
        onPointerDown={handlePointerDown}
        onDoubleClick={handleResetPosition}
        style={
          position
            ? {
                left: `${position.x}px`,
                top: `${position.y}px`,
                touchAction: 'none',
              }
            : undefined
        }
        title="Drag to move • Double-click to reset position"
        className={`fixed ${
          position ? '' : 'bottom-[4.5rem] sm:bottom-5 right-2.5 sm:right-5'
        } z-40 select-none touch-none animate-in fade-in-0 zoom-in-95 duration-200 ${
          isDragging ? 'cursor-grabbing scale-[1.02]' : 'cursor-grab'
        }`}
      >
        <div
          className={`flex items-center gap-2 px-3 py-1.5 rounded-full shadow-lg border text-xs transition-colors ${
            hasPermission === false
              ? 'border-red-500/70 bg-zinc-950 text-red-200'
              : status.statusType === 'violation' || totalViolations >= maxViolationsAllowed
              ? 'border-red-500/70 bg-zinc-950 text-zinc-100'
              : status.statusType === 'warning'
              ? 'border-amber-500/70 bg-zinc-950 text-zinc-100'
              : 'border-zinc-800 bg-zinc-950 text-zinc-100'
          }`}
        >
          <GripHorizontal className="size-3.5 text-zinc-500 shrink-0" />

          {hasPermission === false ? (
            <>
              <VideoOff className="size-3.5 text-red-400 shrink-0" />
              <span className="font-medium text-[11px] whitespace-nowrap">Camera Required</span>
              <Button
                type="button"
                size="xs"
                variant="destructive"
                onClick={(e) => {
                  e.stopPropagation();
                  initCamera();
                }}
                className="h-5 px-2 text-[10px] rounded-full"
              >
                Allow
              </Button>
            </>
          ) : (
            <>
              <span
                className={`size-2 shrink-0 rounded-full animate-pulse ${
                  status.statusType === 'violation'
                    ? 'bg-red-500'
                    : status.statusType === 'warning'
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
                }`}
              />
              <ShieldCheck className="size-3.5 text-emerald-400 shrink-0" />
              <span className="font-medium text-[11px] tracking-tight whitespace-nowrap">
                Proctoring by AI
              </span>

              {isMicActive && (
                <Mic
                  className={`size-3 shrink-0 ${
                    isSpeaking ? 'text-amber-400 animate-pulse' : 'text-emerald-400'
                  }`}
                  aria-label="Microphone voice monitoring active"
                />
              )}

              <Badge
                variant={totalViolations > 0 ? 'destructive' : 'secondary'}
                className="rounded-full px-2 py-0 text-[10px] font-mono border-transparent bg-zinc-800 text-zinc-100"
              >
                {totalViolations > 0
                  ? `${totalViolations}/${maxViolationsAllowed} Strikes`
                  : `0/${maxViolationsAllowed} Strikes`}
              </Badge>
            </>
          )}

          {position && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleResetPosition(e);
              }}
              title="Reset badge position"
              className="p-0.5 rounded-full hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="size-2.5" />
            </button>
          )}
        </div>
      </div>
    </>
  );
});
