import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Clock, 
  Bookmark, 
  ChevronLeft, 
  ChevronRight, 
  Send, 
  X, 
  HelpCircle,
  ShieldAlert,
  Layers,
  AlertTriangle,
  Database,
  Sparkles,
  RefreshCw,
  ShieldCheck,
  Sun,
  Moon,
  Maximize,
  Minimize,
  Type,
  StickyNote,
  EyeOff,
  RotateCcw,
  Check,
  SlidersHorizontal,
  Lock,
  BookOpen
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Kbd } from '@/components/ui/kbd';
import { Separator } from '@/components/ui/separator';
import { Exam, SanitizedQuestion, ProctoringViolation } from '../../types/exam';
import { QuestionPalette } from './QuestionPalette';
import { useExamStore } from '../../store/useExamStore';
import { AiProctorBadge } from './AiProctorBadge';
import { AntiLeakWatermark } from './AntiLeakWatermark';
import { playGazeWarningChime, playViolationBeep } from '../../services/proctorAudioAlert';
import { isMobileDevice } from '../../services/deviceUtils';
import { shuffleArray, cleanQuestionStatement } from '../../services/examUtils';

interface ExamScreenProps {
  exam: Exam;
  studentName: string;
  studentRollNumber?: string;
  studentEmail?: string;
  onFinishExam: (
    userAnswers: Record<string, number | null>, 
    timeSpentSeconds: number, 
    isEndedByTeacher?: boolean,
    proctoringData?: {
      isTerminatedByProctor?: boolean;
      terminationReason?: string;
      violations?: ProctoringViolation[];
    }
  ) => void;
  onCancel?: () => void;
}

type TextSize = 'normal' | 'large' | 'xlarge';

export const ExamScreen: React.FC<ExamScreenProps> = ({
  exam,
  studentName,
  studentRollNumber,
  onFinishExam,
}) => {
  const { 
    exams, 
    activeTestSession, 
    updateExamProgress, 
    theme, 
    toggleTheme,
    sendLiveHeartbeat,
    liveSessions
  } = useExamStore();

  // Active question list restored from session so questions & order NEVER change on refresh
  const [orderedQuestions] = useState<SanitizedQuestion[]>(() => {
    if (activeTestSession?.orderedQuestions && activeTestSession.orderedQuestions.length > 0 && activeTestSession.exam?.id === exam.id) {
      return activeTestSession.orderedQuestions;
    }

    const sanitized = (exam.questions || []).map((q, idx) => ({
      id: q.id || `q-${idx}`,
      questionText: cleanQuestionStatement(q.questionText || ''),
      options: q.options || [],
      marks: q.marks || 1
    }));

    // Randomize questions using unbiased Fisher-Yates shuffle.
    // Default to true (always shuffle) unless teacher explicitly set shuffleQuestions to false.
    const shouldShuffle = exam.shuffleQuestions !== false;
    return shouldShuffle ? shuffleArray(sanitized) : sanitized;
  });

  // Total duration in seconds decided by teacher
  const totalDurationSeconds = Math.max(60, exam.durationMinutes * 60);

  // Remaining time computed accurately from absolute timestamp across refreshes
  const calculateInitialRemaining = (): number => {
    if (activeTestSession?.examEndTime) {
      const msLeft = activeTestSession.examEndTime - Date.now();
      return Math.max(0, Math.round(msLeft / 1000));
    }
    return totalDurationSeconds;
  };

  const [secondsRemaining, setSecondsRemaining] = useState<number>(calculateInitialRemaining);

  // Restore current question index, user answers, and review marks across refreshes
  const [currentIndex, setCurrentIndex] = useState<number>(() => {
    const savedIdx = activeTestSession?.currentIndex || 0;
    return (savedIdx >= 0 && savedIdx < orderedQuestions.length) ? savedIdx : 0;
  });

  const [userAnswers, setUserAnswers] = useState<Record<string, number | null>>(() => {
    return activeTestSession?.userAnswers || {};
  });

  const [markedForReview, setMarkedForReview] = useState<Set<string>>(() => {
    return new Set(activeTestSession?.markedForReview || []);
  });

  // Elimination / Strikethrough state: questionId -> array of option indices eliminated by student
  const [eliminatedOptions, setEliminatedOptions] = useState<Record<string, number[]>>({});

  // Mobile accessibility & tool states
  const [isMobile] = useState<boolean>(() => isMobileDevice());
  const [textSize, setTextSize] = useState<TextSize>('normal');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => isMobileDevice() ? true : !!document.fullscreenElement);
  const [showScratchpad, setShowScratchpad] = useState<boolean>(false);
  const [scratchNotes, setScratchNotes] = useState<string>(() => {
    return localStorage.getItem(`surya_scratch_${exam.id}`) || '';
  });
  const [savedPulse, setSavedPulse] = useState<boolean>(false);

  // Modals & Notices
  const [showSubmitModal, setShowSubmitModal] = useState<boolean>(false);
  const [showMobilePalette, setShowMobilePalette] = useState<boolean>(false);
  const [showMobileTools, setShowMobileTools] = useState<boolean>(false);
  const [tabSwitchCount, setTabSwitchCount] = useState<number>(0);
  const [showTabWarning, setShowTabWarning] = useState<boolean>(false);
  const [endedByTeacherNotice, setEndedByTeacherNotice] = useState<boolean>(false);
  const [showInstructionsModal, setShowInstructionsModal] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);
  const [showFullscreenExitConfirm, setShowFullscreenExitConfirm] = useState<boolean>(false);
  const [submitStage, setSubmitStage] = useState<number>(1);
  const [submitStatusText, setSubmitStatusText] = useState<string>('Syncing responses with Cloud Database...');

  // AI Proctoring & Anti-Cheat State
  const isProctored = exam.enableAiProctoring === true;
  const maxViolationsAllowed = exam.maxViolationsAllowed || 3;
  const [violations, setViolations] = useState<ProctoringViolation[]>([]);
  const violationsRef = useRef<ProctoringViolation[]>([]);
  const [activeViolationAlert, setActiveViolationAlert] = useState<ProctoringViolation | null>(null);
  const [isTerminatedByProctor, setIsTerminatedByProctor] = useState<boolean>(false);
  const [terminationReason, setTerminationReason] = useState<string>('');
  const [terminationCountdown, setTerminationCountdown] = useState<number>(4);
  const isTerminatedRef = useRef<boolean>(false);

  // Anti-Screenshot & Screen-Recording Privacy Shield State
  const [isPrivacyShieldActive, setIsPrivacyShieldActive] = useState<boolean>(false);
  const [privacyShieldReason, setPrivacyShieldReason] = useState<string>('');

  // Looking Away / Gaze Shift State for Question Obfuscation ("Blind Mode")
  const [isLookingAway, setIsLookingAway] = useState<boolean>(false);

  const [sessionStartTime] = useState<number>(() => activeTestSession?.examStartTime || Date.now());
  const startTimeRef = useRef<number>(sessionStartTime);
  const submittedRef = useRef<boolean>(false);
  const userAnswersRef = useRef(userAnswers);

  // Touch swipe refs
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  // Horizontal strip refs for auto-centering active pill
  const stripScrollRef = useRef<HTMLDivElement>(null);
  const activePillRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    userAnswersRef.current = userAnswers;
  }, [userAnswers]);

  const secondsRemainingRef = useRef(secondsRemaining);
  const currentIndexRef = useRef(currentIndex);
  const markedForReviewRef = useRef(markedForReview);

  useEffect(() => {
    secondsRemainingRef.current = secondsRemaining;
  }, [secondsRemaining]);

  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    markedForReviewRef.current = markedForReview;
  }, [markedForReview]);

  // Auto-scroll horizontal pill bar to center active question
  useEffect(() => {
    if (activePillRef.current && stripScrollRef.current) {
      activePillRef.current.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest'
      });
    }
  }, [currentIndex]);

  // Final submission evaluation securely passed to handler with DB loading animation
  const handleFinalSubmit = useCallback(async (
    endedByTeacher: boolean = false,
    terminatedByProctor: boolean = false,
    proctorReason?: string
  ) => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setIsSubmitted(true);
    setIsSubmitting(true);
    setShowSubmitModal(false);

    const startTime = activeTestSession?.examStartTime || startTimeRef.current;
    const timeSpentSeconds = Math.max(1, Math.round((Date.now() - startTime) / 1000));

    // Staged animation feedback while database fetches & synchronizes
    setSubmitStage(1);
    setSubmitStatusText(
      terminatedByProctor
        ? 'Recording proctoring violations & locking assessment...'
        : 'Encrypting & packaging candidate responses...'
    );

    const timer1 = setTimeout(() => {
      setSubmitStage(2);
      setSubmitStatusText('Syncing with Cloud Firestore Database & recording answers...');
    }, 750);

    const timer2 = setTimeout(() => {
      setSubmitStage(3);
      setSubmitStatusText('Evaluating marks and fetching official scorecard...');
    }, 1600);

    const finishPromise = Promise.resolve(
      onFinishExam(
        userAnswersRef.current, 
        Math.min(timeSpentSeconds, totalDurationSeconds), 
        endedByTeacher,
        {
          isTerminatedByProctor: terminatedByProctor,
          terminationReason: proctorReason,
          violations: violationsRef.current
        }
      )
    );
    const minDelay = new Promise((resolve) => setTimeout(resolve, 2400));

    try {
      await Promise.all([finishPromise, minDelay]);
    } finally {
      clearTimeout(timer1);
      clearTimeout(timer2);
      if (typeof document !== 'undefined' && document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    }
  }, [activeTestSession?.examStartTime, onFinishExam, totalDurationSeconds]);

  // Handle violations detected by AI computer vision or browser sensors
  const handleProctorViolation = useCallback((violation: ProctoringViolation) => {
    if (!isProctored || submittedRef.current || isTerminatedRef.current) return;

    // Throttle duplicates of same type within 2.5s
    const prev = violationsRef.current;
    if (prev.length > 0) {
      const last = prev[prev.length - 1];
      if (last.type === violation.type) {
        const lastTimestamp = parseInt(last.id.split('-')[1] || '0');
        if (Date.now() - lastTimestamp < 2500) {
          return;
        }
      }
    }

    const updated = [...prev, violation];
    violationsRef.current = updated;
    setViolations(updated);
    setActiveViolationAlert(violation);

    // Play audible violation alert beep
    playViolationBeep();

    // Auto-dismiss alert toast after 4.5 seconds
    setTimeout(() => {
      setActiveViolationAlert((cur) => (cur?.id === violation.id ? null : cur));
    }, 4500);

    // AUTO-TERMINATE IF MAX VIOLATIONS REACHED
    if (updated.length >= maxViolationsAllowed && !isTerminatedRef.current) {
      isTerminatedRef.current = true;
      setIsTerminatedByProctor(true);
      setTerminationReason(violation.message);

      let timeLeft = 4;
      setTerminationCountdown(timeLeft);
      const countdownInterval = setInterval(() => {
        timeLeft -= 1;
        setTerminationCountdown(timeLeft);
        if (timeLeft <= 0) {
          clearInterval(countdownInterval);
          handleFinalSubmit(false, true, `Terminated by AI Proctor: ${violation.message}`);
        }
      }, 1000);
    }
  }, [isProctored, maxViolationsAllowed, handleFinalSubmit]);

  // Handle live candidate gaze shift (looking away from screen)
  const handleGazeShift = useCallback((lookingAway: boolean) => {
    if (!isProctored) return;
    setIsLookingAway(lookingAway);
    if (lookingAway) {
      // Play audible warning chime to snap candidate's attention back
      playGazeWarningChime();
    }
  }, [isProctored]);

  // Fullscreen change listener & auto-fullscreen attempt on mount (Desktop/Laptop only)
  useEffect(() => {
    if (isMobile) return;

    // Attempt fullscreen on mount if not yet active
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {
        // User interaction required by strict browser security; fullscreen recovery prompt handles it
      });
    }

    const handleFsChange = () => {
      const isNowFs = !!document.fullscreenElement;
      setIsFullscreen(isNowFs);

      if (!isNowFs && !submittedRef.current && !isTerminatedRef.current) {
        if (isProctored) {
          handleProctorViolation({
            id: `viol-${Date.now()}`,
            type: 'FULLSCREEN_EXIT',
            message: 'Candidate exited full screen exam window.',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          });
        }
      }
    };

    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, [isMobile, isProctored, handleProctorViolation]);

  const currentQuestion = orderedQuestions[currentIndex];
  const questionIds = orderedQuestions.map(q => q.id);

  // Monitor in real-time whether the teacher ends this exam from the teacher panel
  useEffect(() => {
    if (submittedRef.current) return;

    const checkTeacherEnd = () => {
      if (submittedRef.current) return;
      const currentList = useExamStore.getState().exams;
      const matched = currentList.find(e => e.id === exam.id || e.code === exam.code);
      if (matched && (!matched.isActive || matched.isEnded)) {
        if (!submittedRef.current && !endedByTeacherNotice) {
          setEndedByTeacherNotice(true);
          setTimeout(() => {
            handleFinalSubmit(true);
          }, 1800);
        }
      }
    };

    checkTeacherEnd();
    const checkInterval = setInterval(checkTeacherEnd, 1500);

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'surya_exams_data') {
        checkTeacherEnd();
      }
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      clearInterval(checkInterval);
      window.removeEventListener('storage', handleStorage);
    };
  }, [exams, exam.id, exam.code, endedByTeacherNotice, handleFinalSubmit]);

  // Warn student if they accidentally attempt to reload or close the tab
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!submittedRef.current) {
        e.preventDefault();
        e.returnValue = 'You have an active exam in progress. Are you sure you want to refresh?';
        return e.returnValue;
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  // Periodic heartbeat emitted to Teacher Live Attendance Dashboard (every 5 seconds)
  useEffect(() => {
    if (submittedRef.current || isTerminatedRef.current) return;

    const emitHeartbeat = () => {
      if (submittedRef.current || isTerminatedRef.current) return;
      const currentAnswers = userAnswersRef.current;
      const answeredCount = Object.values(currentAnswers).filter((v) => v !== null && v !== undefined).length;
      const latestViolation = violationsRef.current[violationsRef.current.length - 1];

      sendLiveHeartbeat({
        timeRemainingSeconds: secondsRemainingRef.current,
        totalQuestions: orderedQuestions.length,
        answeredCount,
        markedForReviewCount: markedForReviewRef.current.size,
        currentIndex: currentIndexRef.current,
        violationsCount: violationsRef.current.length,
        lastViolationMessage: latestViolation?.message,
        status: (typeof document !== 'undefined' && document.hidden) ? 'IDLE' : 'ONLINE'
      });
    };

    // Emit initial ping immediately
    emitHeartbeat();

    // Pulse heartbeat every 5 seconds
    const heartbeatInterval = setInterval(emitHeartbeat, 5000);

    // Also emit immediately when tab visibility changes (online vs idle)
    const onVisibilityChange = () => {
      emitHeartbeat();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      clearInterval(heartbeatInterval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [sendLiveHeartbeat, orderedQuestions.length]);

  // Check if candidate was terminated/disqualified by teacher in real time
  useEffect(() => {
    if (submittedRef.current || isTerminatedRef.current) return;
    const currentSessionId = activeTestSession?.sessionId;
    if (!currentSessionId) return;

    const matched = liveSessions.find((s) => s.sessionId === currentSessionId);
    if (matched?.isTerminatedByTeacher) {
      isTerminatedRef.current = true;
      setIsTerminatedByProctor(true);
      setTerminationReason('Exam instructor has disqualified and terminated your live session in real time.');
      setTimeout(() => {
        handleFinalSubmit(false, true, 'Disqualified and terminated by exam instructor in real time.');
      }, 1500);
    }
  }, [liveSessions, activeTestSession?.sessionId, handleFinalSubmit]);

  // Countdown Timer tied to absolute examEndTime
  useEffect(() => {
    const timerInterval = setInterval(() => {
      if (activeTestSession?.examEndTime) {
        const msLeft = activeTestSession.examEndTime - Date.now();
        const secsLeft = Math.round(msLeft / 1000);
        if (secsLeft <= 0) {
          clearInterval(timerInterval);
          setSecondsRemaining(0);
          if (!submittedRef.current) {
            handleFinalSubmit();
          }
          return;
        }
        setSecondsRemaining(secsLeft);
      } else {
        setSecondsRemaining((prev) => {
          if (prev <= 1) {
            clearInterval(timerInterval);
            if (!submittedRef.current) {
              handleFinalSubmit();
            }
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);

    return () => clearInterval(timerInterval);
  }, [activeTestSession?.examEndTime, handleFinalSubmit]);

  const wipeClipboard = useCallback(() => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText('⚠️ Screenshots, screen recording, and text copying are strictly disabled in SuryaPlatform.');
      }
    } catch {}
  }, []);

  const activatePrivacyShield = useCallback((reason: string) => {
    setIsPrivacyShieldActive(true);
    setPrivacyShieldReason(reason);
    wipeClipboard();
  }, [wipeClipboard]);

  // Anti-cheat tab switch & window focus detection
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && !submittedRef.current && !isTerminatedRef.current) {
        setTabSwitchCount((prev) => prev + 1);
        setShowTabWarning(true);
        if (isProctored) {
          activatePrivacyShield('Window minimized or tab switched.');
          handleProctorViolation({
            id: `viol-${Date.now()}`,
            type: 'TAB_SWITCH',
            message: 'Tab switch / browser window minimized.',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          });
        }
      }
    };

    const handleWindowBlur = () => {
      if (!submittedRef.current && !document.hidden && !isTerminatedRef.current) {
        if (isProctored) {
          activatePrivacyShield('Exam window lost focus (Snipping tool, screen capture, or external app detected).');
          handleProctorViolation({
            id: `viol-${Date.now()}`,
            type: 'SCREEN_RECORDING_DETECTED',
            message: 'Exam window lost focus (screenshot tool or screen recorder detected).',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          });
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [isProctored, activatePrivacyShield, handleProctorViolation]);

  // Mobile Screen Wake Lock: prevent screen from auto-locking mid-exam
  useEffect(() => {
    if (!isProctored || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;

    let wakeLockSentinel: WakeLockSentinel | null = null;
    let isCancelled = false;

    const acquireWakeLock = async () => {
      if (isCancelled || submittedRef.current || isTerminatedRef.current) return;
      try {
        wakeLockSentinel = await navigator.wakeLock.request('screen');
      } catch {
        // Wake Lock may be rejected on low battery or unsupported browsers
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        acquireWakeLock();
      }
    };

    acquireWakeLock();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      isCancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      wakeLockSentinel?.release().catch(() => {});
    };
  }, [isProctored]);

  // Mobile Split-Screen & Floating Window Detection
  useEffect(() => {
    if (!isProctored || !isMobile || typeof window === 'undefined') return;

    let baselineWidth = window.innerWidth;
    let baselineHeight = window.innerHeight;
    let lastViolationAt = 0;

    const checkSplitScreen = () => {
      if (submittedRef.current || isTerminatedRef.current) return;

      // Update baseline if device was rotated (larger dimension swapped)
      const currentW = window.innerWidth;
      const currentH = window.innerHeight;
      if (currentW > baselineWidth && currentH > baselineHeight) {
        baselineWidth = currentW;
        baselineHeight = currentH;
        return;
      }

      const widthShrank = currentW < baselineWidth * 0.78;
      const heightShrank = currentH < baselineHeight * 0.65;

      if (widthShrank || heightShrank) {
        const now = Date.now();
        if (now - lastViolationAt > 5000) {
          lastViolationAt = now;
          activatePrivacyShield('Split-screen or floating window mode is not permitted during a proctored exam.');
          handleProctorViolation({
            id: `viol-${now}`,
            type: 'SPLIT_SCREEN_DETECTED',
            message: 'Split-screen or resized floating browser window detected on mobile device.',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          });
        }
      }
    };

    window.addEventListener('resize', checkSplitScreen);
    return () => window.removeEventListener('resize', checkSplitScreen);
  }, [isProctored, isMobile, activatePrivacyShield, handleProctorViolation]);

  // Anti-Screenshot (PrtScn, Win+Shift+S, Cmd+Shift+3/4, Ctrl+P) Interception
  useEffect(() => {
    const handleScreenshotKeys = (e: KeyboardEvent) => {
      const isPrtScn = e.key === 'PrintScreen' || e.keyCode === 44 || e.code === 'PrintScreen';
      const isWinShiftS = e.shiftKey && (e.metaKey || e.key === 'Meta') && (e.key === 's' || e.key === 'S');
      const isMacScreenshot = (e.metaKey || e.ctrlKey) && e.shiftKey && (e.key === '3' || e.key === '4' || e.key === '5');
      const isPrintShortcut = (e.ctrlKey || e.metaKey) && (e.key === 'p' || e.key === 'P');
      const isDevTools = e.key === 'F12' || ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'I' || e.key === 'i' || e.key === 'J' || e.key === 'j'));

      if (isPrtScn || isWinShiftS || isMacScreenshot || isPrintShortcut || isDevTools) {
        e.preventDefault();
        e.stopPropagation();

        if (isProctored) {
          activatePrivacyShield(
            isPrtScn
              ? 'PrintScreen (PrtScn) key intercepted. Screen captures are disabled.'
              : isPrintShortcut
              ? 'Page printing / PDF exporting is disabled during exams.'
              : 'Screen capture shortcut intercepted.'
          );

          handleProctorViolation({
            id: `viol-${Date.now()}`,
            type: 'SCREENSHOT_ATTEMPT',
            message: isPrtScn
              ? 'PrintScreen (PrtScn) key press intercepted.'
              : isPrintShortcut
              ? 'Attempted to print or export page.'
              : 'Screen capture / recording shortcut intercepted.',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          });
        }
        return false;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (isProctored && (e.key === 'PrintScreen' || e.keyCode === 44 || e.code === 'PrintScreen')) {
        wipeClipboard();
      }
    };

    window.addEventListener('keydown', handleScreenshotKeys, true);
    window.addEventListener('keyup', handleKeyUp, true);
    return () => {
      window.removeEventListener('keydown', handleScreenshotKeys, true);
      window.removeEventListener('keyup', handleKeyUp, true);
    };
  }, [isProctored, activatePrivacyShield, handleProctorViolation, wipeClipboard]);

  // Block any in-browser screen sharing or extension recording requests (proctored mode only)
  useEffect(() => {
    if (!isProctored) return;
    if (typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) {
      const origGetDisplayMedia = navigator.mediaDevices.getDisplayMedia;
      navigator.mediaDevices.getDisplayMedia = async () => {
        handleProctorViolation({
          id: `viol-${Date.now()}`,
          type: 'SCREEN_RECORDING_DETECTED',
          message: 'Unauthorized screen sharing or screen recording request blocked.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        });
        throw new Error('Screen recording is strictly disabled during this proctored exam.');
      };
      return () => {
        navigator.mediaDevices.getDisplayMedia = origGetDisplayMedia;
      };
    }
  }, [isProctored, handleProctorViolation]);

  // Prevent Copy, Cut, Paste, Drag, and Context Menu Right-Click
  useEffect(() => {
    const preventAction = (e: Event) => {
      e.preventDefault();
      return false;
    };
    document.addEventListener('copy', preventAction);
    document.addEventListener('cut', preventAction);
    document.addEventListener('paste', preventAction);
    document.addEventListener('contextmenu', preventAction);
    document.addEventListener('dragstart', preventAction);
    document.addEventListener('selectstart', preventAction);
    return () => {
      document.removeEventListener('copy', preventAction);
      document.removeEventListener('cut', preventAction);
      document.removeEventListener('paste', preventAction);
      document.removeEventListener('contextmenu', preventAction);
      document.removeEventListener('dragstart', preventAction);
      document.removeEventListener('selectstart', preventAction);
    };
  }, []);

  // Format timer
  const formatTimer = (totalSecs: number) => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);

    if (hrs > 0) {
      return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
    }
    return `${pad(mins)}:${pad(secs)}`;
  };

  const triggerSavePulse = () => {
    setSavedPulse(true);
    setTimeout(() => setSavedPulse(false), 900);
  };

  const handleSelectOption = (optionIndex: number) => {
    if (!currentQuestion) return;
    
    // If option was eliminated, un-eliminate it first
    const qEliminated = eliminatedOptions[currentQuestion.id] || [];
    if (qEliminated.includes(optionIndex)) {
      setEliminatedOptions(prev => ({
        ...prev,
        [currentQuestion.id]: qEliminated.filter(i => i !== optionIndex)
      }));
    }

    const updated = {
      ...userAnswers,
      [currentQuestion.id]: optionIndex
    };
    setUserAnswers(updated);
    updateExamProgress({ userAnswers: updated });
    triggerSavePulse();
  };

  const handleClearResponse = () => {
    if (!currentQuestion) return;
    const updated = { ...userAnswers };
    delete updated[currentQuestion.id];
    setUserAnswers(updated);
    updateExamProgress({ userAnswers: updated });
    triggerSavePulse();
  };

  const handleToggleMarkForReview = () => {
    if (!currentQuestion) return;
    const copy = new Set(markedForReview);
    if (copy.has(currentQuestion.id)) {
      copy.delete(currentQuestion.id);
    } else {
      copy.add(currentQuestion.id);
    }
    setMarkedForReview(copy);
    updateExamProgress({ markedForReview: Array.from(copy) });
    triggerSavePulse();
  };

  const handleNavigateQuestion = (idx: number) => {
    const validIdx = Math.max(0, Math.min(orderedQuestions.length - 1, idx));
    setCurrentIndex(validIdx);
    setShowMobilePalette(false);
    updateExamProgress({ currentIndex: validIdx });
  };

  // Keyboard navigation & option selection
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (showSubmitModal || showInstructionsModal || showScratchpad || showMobilePalette) return;
      const activeEl = document.activeElement;
      if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA')) return;

      if (e.key === 'ArrowRight') {
        if (currentIndex < orderedQuestions.length - 1) {
          handleNavigateQuestion(currentIndex + 1);
        }
      } else if (e.key === 'ArrowLeft') {
        if (currentIndex > 0) {
          handleNavigateQuestion(currentIndex - 1);
        }
      } else if (['1', '2', '3', '4'].includes(e.key)) {
        const optIdx = parseInt(e.key, 10) - 1;
        if (currentQuestion && currentQuestion.options[optIdx] !== undefined) {
          handleSelectOption(optIdx);
        }
      } else if (e.key.toLowerCase() === 'm') {
        handleToggleMarkForReview();
      } else if (e.key.toLowerCase() === 'c') {
        handleClearResponse();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentIndex, orderedQuestions.length, currentQuestion, showSubmitModal, showInstructionsModal, showScratchpad, showMobilePalette]);

  // Toggle strikethrough / eliminate option
  const handleToggleEliminate = (e: React.MouseEvent, optIdx: number) => {
    e.stopPropagation();
    if (!currentQuestion) return;
    const qId = currentQuestion.id;
    const currentList = eliminatedOptions[qId] || [];

    if (currentList.includes(optIdx)) {
      setEliminatedOptions(prev => ({
        ...prev,
        [qId]: currentList.filter(i => i !== optIdx)
      }));
    } else {
      // If student was selecting this option and eliminated it, remove answer
      if (userAnswers[qId] === optIdx) {
        handleClearResponse();
      }
      setEliminatedOptions(prev => ({
        ...prev,
        [qId]: [...currentList, optIdx]
      }));
    }
  };

  // Cycle text size for readability
  const handleCycleTextSize = () => {
    setTextSize(prev => {
      if (prev === 'normal') return 'large';
      if (prev === 'large') return 'xlarge';
      return 'normal';
    });
  };

  // Fullscreen request handler
  const handleRequestFullscreen = async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      }
    } catch (err) {
      console.warn('Fullscreen request rejected by browser:', err);
    }
  };

  // Fullscreen toggle
  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      handleRequestFullscreen();
    } else {
      if (isProctored) {
        setShowFullscreenExitConfirm(true);
        return;
      }
      document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const confirmExitFullscreen = () => {
    setShowFullscreenExitConfirm(false);
    document.exitFullscreen?.().catch(() => {});
    setIsFullscreen(false);
  };

  // Scratchpad storage
  const handleScratchNotesChange = (text: string) => {
    setScratchNotes(text);
    localStorage.setItem(`surya_scratch_${exam.id}`, text);
  };

  // Touch swipe navigation for mobile
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const diffX = touchStartX.current - e.changedTouches[0].clientX;
    const diffY = touchStartY.current - e.changedTouches[0].clientY;

    // Minimum swipe threshold and horizontal dominance
    if (Math.abs(diffX) > 60 && Math.abs(diffX) > Math.abs(diffY) * 1.4) {
      if (diffX > 0) {
        // Swiped left -> Next Question
        if (currentIndex < orderedQuestions.length - 1) {
          handleNavigateQuestion(currentIndex + 1);
        }
      } else {
        // Swiped right -> Previous Question
        if (currentIndex > 0) {
          handleNavigateQuestion(currentIndex - 1);
        }
      }
    }
    touchStartX.current = null;
    touchStartY.current = null;
  };

  // Dynamic typography classes
  const getQuestionFontSizeClass = () => {
    if (textSize === 'large') return 'text-base sm:text-xl';
    if (textSize === 'xlarge') return 'text-lg sm:text-2xl';
    return 'text-sm sm:text-lg';
  };

  const getOptionFontSizeClass = () => {
    if (textSize === 'large') return 'text-sm sm:text-base';
    if (textSize === 'xlarge') return 'text-base sm:text-lg';
    return 'text-xs sm:text-sm';
  };

  // Timer alert colors
  const isTimeUrgent = secondsRemaining < 120; // under 2 mins
  const isTimeWarning = secondsRemaining < 300 && !isTimeUrgent; // under 5 mins
  const answeredCount = Object.keys(userAnswers).length;
  const completionPercent = orderedQuestions.length > 0 ? Math.round((answeredCount / orderedQuestions.length) * 100) : 0;
  const currentEliminated = currentQuestion ? (eliminatedOptions[currentQuestion.id] || []) : [];

  return (
    <div
      style={
        isProctored
          ? {
              WebkitTouchCallout: 'none',
              WebkitUserSelect: 'none',
              overscrollBehaviorY: 'contain',
            }
          : undefined
      }
      className="min-h-screen bg-background text-foreground flex flex-col transition-colors duration-200 exam-security-protected select-none relative"
    >
      {/* Background Anti-Leak Identification Watermark */}
      {isProctored && (
        <AntiLeakWatermark
          studentName={studentName}
          studentRollNumber={studentRollNumber}
          examCode={exam.code}
        />
      )}

      {/* Vercel-style Sticky Exam Header */}
      <header className="sticky top-0 z-30 bg-background/85 backdrop-blur-md border-b border-border transition-colors">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2 sm:py-2.5 flex items-center justify-between gap-2.5">
          {/* Left: Exam Identity */}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Badge variant="outline" className="font-mono text-[10px] sm:text-xs rounded-md shrink-0">
              {exam.code}
            </Badge>
            <Badge
              variant={isProctored ? 'destructive' : 'success'}
              className="hidden sm:inline-flex text-[10px] rounded-md shrink-0"
            >
              {isProctored ? (
                <>
                  <Lock className="size-2.5" />
                  <span>AI Proctored</span>
                </>
              ) : (
                <>
                  <BookOpen className="size-2.5" />
                  <span>Standard Mode</span>
                </>
              )}
            </Badge>
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold text-foreground text-xs sm:text-sm md:text-base leading-tight truncate tracking-tight">
                {exam.title}
              </h2>
              <p className="text-[10px] text-muted-foreground truncate hidden xs:block">
                Candidate: <span className="font-medium text-foreground">{studentName}</span>
              </p>
            </div>
          </div>

          {/* Right Action Cluster */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-auto">
            {/* Countdown Timer */}
            <div
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md border font-mono font-semibold text-xs sm:text-sm tabular-nums transition-colors ${
                isTimeUrgent
                  ? 'bg-red-500/10 border-red-500/40 text-red-600 dark:text-red-400 animate-pulse'
                  : isTimeWarning
                  ? 'bg-amber-500/10 border-amber-500/40 text-amber-700 dark:text-amber-300'
                  : 'bg-primary text-primary-foreground border-transparent'
              }`}
            >
              <Clock className="size-3.5 sm:size-4" />
              <span>{formatTimer(secondsRemaining)}</span>
            </div>

            {/* Mobile Controls */}
            <div className="flex sm:hidden items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={toggleTheme}
                aria-label="Toggle Theme"
              >
                {theme === 'dark' ? (
                  <Sun className="size-3.5 text-amber-400" />
                ) : (
                  <Moon className="size-3.5 text-muted-foreground" />
                )}
              </Button>

              <Button
                type="button"
                variant={showMobileTools ? 'default' : 'outline'}
                size="icon-sm"
                onClick={() => setShowMobileTools(!showMobileTools)}
                aria-label="Exam Tools"
              >
                <SlidersHorizontal className="size-3.5" />
              </Button>
            </div>

            {/* Desktop Tools Cluster */}
            <div className="hidden sm:flex items-center gap-1.5">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCycleTextSize}
                    className="h-8 px-2 font-mono text-[11px]"
                  >
                    <Type className="size-3.5" />
                    <span>{textSize === 'normal' ? '1x' : textSize === 'large' ? '1.2x' : '1.4x'}</span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Cycle text size ({textSize})</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    onClick={() => setShowScratchpad(true)}
                  >
                    <StickyNote className="size-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Open Rough Scratchpad</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    onClick={handleToggleFullscreen}
                  >
                    {isFullscreen ? <Minimize className="size-3.5" /> : <Maximize className="size-3.5" />}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    onClick={toggleTheme}
                    aria-label="Toggle Theme"
                  >
                    {theme === 'dark' ? (
                      <Sun className="size-3.5 text-amber-400" />
                    ) : (
                      <Moon className="size-3.5 text-muted-foreground" />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</TooltipContent>
              </Tooltip>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowInstructionsModal(true)}
                className="h-8 text-xs"
              >
                <HelpCircle className="size-3.5" />
                <span>Rules</span>
              </Button>
            </div>

            <Button
              type="button"
              variant="success"
              size="sm"
              onClick={() => setShowSubmitModal(true)}
              className="h-8 font-semibold text-xs"
              title="Submit Exam & View Final Scorecard"
            >
              <Send className="size-3.5" />
              <span>Submit</span>
            </Button>
          </div>
        </div>

        {/* Mobile Tools Dropdown */}
        {showMobileTools && (
          <div className="sm:hidden border-t border-border bg-background/95 backdrop-blur-md px-3 py-3 space-y-2.5 animate-in fade-in-0 slide-in-from-top-1 duration-150">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                Exam Preferences &amp; Tools
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => setShowMobileTools(false)}
              >
                <X className="size-3.5" />
              </Button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={handleCycleTextSize}
                className="h-auto py-2.5 flex-col gap-1 text-xs"
              >
                <Type className="size-4" />
                <span className="text-[10px] text-muted-foreground">Text Size</span>
                <span className="font-semibold text-[11px]">
                  {textSize === 'normal' ? '1x' : textSize === 'large' ? '1.2x' : '1.4x'}
                </span>
              </Button>

              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setShowMobileTools(false);
                  setShowScratchpad(true);
                }}
                className="h-auto py-2.5 flex-col gap-1 text-xs"
              >
                <StickyNote className="size-4 text-amber-500" />
                <span className="text-[10px] text-muted-foreground">Rough Work</span>
                <span className="font-semibold text-[11px]">Scratchpad</span>
              </Button>

              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setShowMobileTools(false);
                  setShowInstructionsModal(true);
                }}
                className="h-auto py-2.5 flex-col gap-1 text-xs"
              >
                <HelpCircle className="size-4 text-emerald-500" />
                <span className="text-[10px] text-muted-foreground">Guidelines</span>
                <span className="font-semibold text-[11px]">Rules</span>
              </Button>
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-border text-xs">
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={handleToggleFullscreen}
              >
                {isFullscreen ? <Minimize className="size-3.5" /> : <Maximize className="size-3.5" />}
                <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
              </Button>

              <span className="text-[10px] text-muted-foreground">
                Auto-saving in real time
              </span>
            </div>
          </div>
        )}

        {/* Global Test Progress Line */}
        <Progress value={completionPercent} className="h-1 rounded-none border-0" indicatorClassName="bg-emerald-500" />

        {/* Question Carousel Strip */}
        <div className="bg-secondary/50 border-t border-border py-1.5 px-2.5 sm:px-6">
          <div className="max-w-7xl mx-auto flex items-center gap-2">
            <div
              ref={stripScrollRef}
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 px-0.5 flex-1 scroll-smooth"
            >
              {orderedQuestions.map((q, idx) => {
                const isCurrent = currentIndex === idx;
                const isAnswered = userAnswers[q.id] !== undefined && userAnswers[q.id] !== null;
                const isMarked = markedForReview.has(q.id);

                let pillStyles =
                  'bg-background text-muted-foreground hover:text-foreground hover:bg-accent border-border';

                if (isCurrent) {
                  pillStyles =
                    'bg-primary text-primary-foreground border-primary ring-2 ring-ring/40 font-semibold';
                } else if (isMarked) {
                  pillStyles =
                    'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40 font-semibold';
                } else if (isAnswered) {
                  pillStyles =
                    'bg-emerald-600 text-white border-emerald-700 font-semibold';
                }

                return (
                  <button
                    key={q.id}
                    ref={isCurrent ? activePillRef : null}
                    type="button"
                    onClick={() => handleNavigateQuestion(idx)}
                    className={`min-w-[32px] sm:min-w-[36px] h-7 sm:h-8 px-2 rounded-md text-[11px] sm:text-xs font-mono flex items-center justify-center gap-1 cursor-pointer transition-all shrink-0 select-none border active:scale-95 ${pillStyles}`}
                    title={`Question ${idx + 1}${isAnswered ? ' (Answered)' : ''}${isMarked ? ' (Marked for review)' : ''}`}
                  >
                    <span>{idx + 1}</span>
                    {isMarked && !isCurrent && (
                      <span className="size-1.5 rounded-full bg-amber-500 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setShowMobilePalette(true)}
              className="h-7 sm:h-8 font-mono shrink-0"
              title="Open Full Question Palette"
            >
              <Layers className="size-3.5" />
              <span>
                {currentIndex + 1}/{orderedQuestions.length}
              </span>
            </Button>
          </div>
        </div>
      </header>

      {/* AI Proctor Warning Banner */}
      {isProctored && activeViolationAlert && !isTerminatedByProctor && (
        <Alert
          variant="destructive"
          className="rounded-none border-x-0 border-t-0 bg-red-600 text-white border-red-700 py-2 px-4 flex items-center justify-between animate-in fade-in-0 slide-in-from-top-1 duration-200 [&>svg]:text-white"
        >
          <div className="flex items-center gap-2 max-w-5xl mx-auto">
            <ShieldAlert className="size-4 shrink-0 animate-pulse" />
            <AlertDescription className="text-white text-[11px] sm:text-xs font-medium">
              <strong className="uppercase tracking-wider">AI Proctor Warning:</strong>{' '}
              {activeViolationAlert.message} ({violations.length}/{maxViolationsAllowed} strikes)
            </AlertDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => setActiveViolationAlert(null)}
            className="text-white/80 hover:text-white hover:bg-white/15 shrink-0"
          >
            <X className="size-3.5" />
          </Button>
        </Alert>
      )}

      {/* Tab Switch Warning Banner */}
      {isProctored && showTabWarning && (
        <Alert
          variant="warning"
          className="rounded-none border-x-0 border-t-0 py-2 px-4 flex items-center justify-between"
        >
          <div className="flex items-center gap-2 max-w-5xl mx-auto">
            <ShieldAlert className="size-4 shrink-0" />
            <AlertDescription className="text-[11px] sm:text-xs">
              <strong>Warning:</strong> Tab change detected ({tabSwitchCount} time{tabSwitchCount > 1 ? 's' : ''}). Remain on this window.
            </AlertDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => setShowTabWarning(false)}
          >
            <X className="size-3.5" />
          </Button>
        </Alert>
      )}

      {/* Main Exam Workspace */}
      <main
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 pb-28 lg:pb-8"
      >
        {/* Left 2 Cols: Question Card */}
        <div className="lg:col-span-2 space-y-4">
          {currentQuestion && (
            <Card className="min-h-[440px] sm:min-h-[500px] justify-between relative overflow-hidden p-4 sm:p-7">
              {/* Looking Away Obfuscation Overlay */}
              {isProctored && isLookingAway && !isTerminatedByProctor && !isPrivacyShieldActive && (
                <div className="absolute inset-0 z-20 backdrop-blur-md bg-black/85 flex flex-col items-center justify-center p-6 text-center select-none animate-in fade-in-0 duration-200">
                  <div className="size-14 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-400 flex items-center justify-center mb-3 animate-pulse">
                    <EyeOff className="size-7" />
                  </div>
                  <Badge variant="warning" className="mb-2 uppercase tracking-wider">
                    Gaze Shift Detected
                  </Badge>
                  <h4 className="font-bold text-base sm:text-lg text-white">Question Obscured</h4>
                  <p className="text-xs text-zinc-300 mt-1 max-w-sm leading-relaxed">
                    Please face forward and keep your eyes on the exam screen to restore question visibility.
                  </p>
                  <div className="mt-3 flex items-center gap-1.5 text-[11px] text-zinc-400 font-mono">
                    <span className="size-2 rounded-full bg-amber-400 animate-ping" />
                    <span>Continuous side glances log violation strikes</span>
                  </div>
                </div>
              )}

              {/* Question Content */}
              <div
                className="flex-1 flex flex-col justify-between transition-all duration-200"
                style={{ filter: isProctored && isLookingAway ? 'blur(12px)' : 'none' }}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-border mb-4 sm:mb-5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="secondary" className="font-mono rounded-md text-xs">
                        Question {currentIndex + 1} / {orderedQuestions.length}
                      </Badge>
                      <Badge variant="success" className="font-mono rounded-md text-[11px]">
                        +{currentQuestion.marks || 1} mark{currentQuestion.marks > 1 ? 's' : ''}
                      </Badge>
                      {exam.negativeMarking > 0 && (
                        <Badge variant="destructive" className="font-mono rounded-md text-[11px]">
                          -{exam.negativeMarking} neg
                        </Badge>
                      )}

                      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                        <span
                          className={`size-1.5 rounded-full transition-all ${
                            savedPulse ? 'bg-emerald-500 scale-125' : 'bg-muted-foreground/40'
                          }`}
                        />
                        <span className="hidden sm:inline">Auto-saved</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant={markedForReview.has(currentQuestion.id) ? 'outline' : 'secondary'}
                        size="xs"
                        onClick={handleToggleMarkForReview}
                        className={
                          markedForReview.has(currentQuestion.id)
                            ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                            : ''
                        }
                      >
                        <Bookmark
                          className={`size-3.5 ${
                            markedForReview.has(currentQuestion.id) ? 'fill-amber-500 text-amber-500' : ''
                          }`}
                        />
                        <span>{markedForReview.has(currentQuestion.id) ? 'Flagged' : 'Flag'}</span>
                      </Button>

                      {userAnswers[currentQuestion.id] !== undefined && userAnswers[currentQuestion.id] !== null && (
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={handleClearResponse}
                          className="text-red-600 dark:text-red-400 border-red-500/25 hover:bg-red-500/10"
                          title="Clear chosen answer"
                        >
                          <RotateCcw className="size-3" />
                          <span>Clear</span>
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Question Statement */}
                  <h3 className={`font-semibold text-foreground leading-relaxed mb-4 sm:mb-6 select-text ${getQuestionFontSizeClass()}`}>
                    {currentQuestion.questionText}
                  </h3>

                  {/* Micro-hint for Mobile Swipe */}
                  <div className="lg:hidden flex items-center justify-between text-[10px] text-muted-foreground mb-2">
                    <span>Tap option to select • Tap slash icon to cross out</span>
                    <span>Swipe to switch</span>
                  </div>

                  {/* Options List */}
                  <div className="space-y-2.5">
                    {currentQuestion.options.map((opt, optIdx) => {
                      const isSelected = userAnswers[currentQuestion.id] === optIdx;
                      const isEliminated = currentEliminated.includes(optIdx);
                      const letter = String.fromCharCode(65 + optIdx);

                      return (
                        <div
                          key={optIdx}
                          onClick={() => handleSelectOption(optIdx)}
                          className={`group p-3 sm:p-4 rounded-lg border transition-all cursor-pointer flex items-center gap-3 select-none active:scale-[0.99] relative ${
                            isEliminated
                              ? 'opacity-40 border-dashed border-border bg-secondary/40 line-through'
                              : isSelected
                              ? 'border-foreground bg-secondary ring-1 ring-foreground/20'
                              : 'border-border bg-card hover:bg-secondary/60 hover:border-foreground/25'
                          }`}
                        >
                          <div
                            className={`size-7 sm:size-8 rounded-md flex items-center justify-center font-mono font-semibold text-xs shrink-0 transition-colors ${
                              isSelected
                                ? 'bg-primary text-primary-foreground'
                                : isEliminated
                                ? 'bg-secondary text-muted-foreground'
                                : 'bg-secondary border border-border text-muted-foreground group-hover:text-foreground'
                            }`}
                          >
                            {isSelected ? <Check className="size-4 stroke-[2.5]" /> : letter}
                          </div>

                          <span
                            className={`leading-snug flex-1 ${getOptionFontSizeClass()} ${
                              isSelected
                                ? 'font-semibold text-foreground'
                                : isEliminated
                                ? 'text-muted-foreground line-through'
                                : 'text-foreground/90'
                            }`}
                          >
                            {opt}
                          </span>

                          <button
                            type="button"
                            onClick={(e) => handleToggleEliminate(e, optIdx)}
                            title={isEliminated ? 'Restore this option' : 'Eliminate this option'}
                            className={`p-1.5 rounded-md transition-colors cursor-pointer shrink-0 ${
                              isEliminated
                                ? 'text-foreground bg-secondary'
                                : 'text-muted-foreground/50 hover:text-foreground hover:bg-secondary'
                            }`}
                          >
                            <EyeOff className="size-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Desktop Navigation */}
                <div className="hidden lg:flex pt-5 border-t border-border items-center justify-between gap-2 mt-6">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={currentIndex === 0}
                    onClick={() => handleNavigateQuestion(currentIndex - 1)}
                  >
                    <ChevronLeft className="size-4" />
                    <span>Previous</span>
                  </Button>

                  {currentIndex < orderedQuestions.length - 1 ? (
                    <Button
                      type="button"
                      onClick={() => handleNavigateQuestion(currentIndex + 1)}
                    >
                      <span>Next Question</span>
                      <ChevronRight className="size-4" />
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="success"
                      onClick={() => setShowSubmitModal(true)}
                    >
                      <Send className="size-4" />
                      <span>Review &amp; Submit Exam</span>
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          )}
        </div>

        {/* Desktop Sidebar */}
        <div className="hidden lg:block space-y-4">
          <QuestionPalette
            totalQuestions={orderedQuestions.length}
            currentIndex={currentIndex}
            userAnswers={userAnswers}
            markedForReview={markedForReview}
            questionIds={questionIds}
            onSelectQuestion={handleNavigateQuestion}
          />

          <Card className="p-4 space-y-2.5 bg-secondary/40">
            <h5 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <HelpCircle className="size-3.5 text-muted-foreground" />
              <span>Keyboard Shortcuts</span>
            </h5>
            <div className="grid grid-cols-2 gap-2 text-[11px] text-muted-foreground">
              <div className="flex items-center gap-1">
                <Kbd>←</Kbd>
                <Kbd>→</Kbd>
                <span>Navigate</span>
              </div>
              <div className="flex items-center gap-1">
                <Kbd>1-4</Kbd>
                <span>Choose A-D</span>
              </div>
              <div className="flex items-center gap-1">
                <Kbd>M</Kbd>
                <span>Flag review</span>
              </div>
              <div className="flex items-center gap-1">
                <Kbd>C</Kbd>
                <span>Clear choice</span>
              </div>
            </div>
          </Card>
        </div>
      </main>

      {/* Mobile Sticky Bottom Action Bar */}
      <footer className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-background/90 backdrop-blur-md border-t border-border p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
        <div className="max-w-md mx-auto flex items-center justify-between gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={currentIndex === 0}
            onClick={() => handleNavigateQuestion(currentIndex - 1)}
            className="flex-1"
          >
            <ChevronLeft className="size-4" />
            <span>Prev</span>
          </Button>

          <Button
            type="button"
            variant={currentQuestion && markedForReview.has(currentQuestion.id) ? 'outline' : 'secondary'}
            size="sm"
            onClick={handleToggleMarkForReview}
            className={
              currentQuestion && markedForReview.has(currentQuestion.id)
                ? 'border-amber-500/40 bg-amber-500/15 text-amber-600 dark:text-amber-300'
                : ''
            }
          >
            <Bookmark
              className={`size-3.5 ${
                currentQuestion && markedForReview.has(currentQuestion.id) ? 'fill-amber-500 text-amber-500' : ''
              }`}
            />
            <span className="hidden xs:inline">Flag</span>
          </Button>

          {currentQuestion && userAnswers[currentQuestion.id] !== undefined && userAnswers[currentQuestion.id] !== null && (
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onClick={handleClearResponse}
              className="text-red-500 border-red-500/25"
              title="Clear choice"
            >
              <RotateCcw className="size-3.5" />
            </Button>
          )}

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setShowMobilePalette(true)}
            className="font-mono"
          >
            <Layers className="size-3.5" />
            <span>
              {currentIndex + 1}/{orderedQuestions.length}
            </span>
          </Button>

          {currentIndex < orderedQuestions.length - 1 ? (
            <Button
              type="button"
              size="sm"
              onClick={() => handleNavigateQuestion(currentIndex + 1)}
              className="flex-1"
            >
              <span>Next</span>
              <ChevronRight className="size-4" />
            </Button>
          ) : (
            <Button
              type="button"
              variant="success"
              size="sm"
              onClick={() => setShowSubmitModal(true)}
              className="flex-1"
            >
              <Send className="size-3.5" />
              <span>Submit</span>
            </Button>
          )}
        </div>
      </footer>

      {/* Mobile Bottom Sheet Palette */}
      <Sheet open={showMobilePalette} onOpenChange={setShowMobilePalette}>
        <SheetContent side="bottom" className="lg:hidden">
          <SheetHeader className="pb-2 border-b border-border">
            <SheetTitle className="text-sm flex items-center gap-2">
              <Layers className="size-4" />
              <span>
                Question Navigator ({answeredCount}/{orderedQuestions.length})
              </span>
            </SheetTitle>
            <SheetDescription>Jump directly to any question or submit your assessment.</SheetDescription>
          </SheetHeader>

          <QuestionPalette
            totalQuestions={orderedQuestions.length}
            currentIndex={currentIndex}
            userAnswers={userAnswers}
            markedForReview={markedForReview}
            questionIds={questionIds}
            onSelectQuestion={handleNavigateQuestion}
          />

          <div className="flex items-center gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowMobilePalette(false)}
              className="flex-1"
            >
              Close
            </Button>
            <Button
              type="button"
              variant="success"
              onClick={() => {
                setShowMobilePalette(false);
                setShowSubmitModal(true);
              }}
              className="flex-1"
            >
              <Send className="size-3.5" />
              <span>Submit Exam</span>
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Rough Work / Scratchpad Dialog */}
      <Dialog open={showScratchpad} onOpenChange={setShowScratchpad}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader className="pb-2 border-b border-border">
            <div className="flex items-center gap-2.5">
              <div className="size-8 rounded-lg bg-secondary border border-border flex items-center justify-center">
                <StickyNote className="size-4" />
              </div>
              <div>
                <DialogTitle className="text-base">Scratchpad / Rough Work</DialogTitle>
                <DialogDescription className="text-[11px]">
                  Notes save automatically in this browser for this assessment.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <Textarea
            rows={8}
            value={scratchNotes}
            onChange={(e) => handleScratchNotesChange(e.target.value)}
            placeholder="Use this area for quick formulas, rough calculation steps, or mental notes..."
            className="font-mono text-xs sm:text-sm resize-none bg-secondary/50"
          />

          <DialogFooter className="flex-row items-center justify-between sm:justify-between">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => handleScratchNotesChange('')}
              className="text-red-600 dark:text-red-400 hover:bg-red-500/10"
            >
              Clear Notes
            </Button>
            <Button type="button" size="sm" onClick={() => setShowScratchpad(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* In-Exam Instructions Dialog */}
      <Dialog open={showInstructionsModal} onOpenChange={setShowInstructionsModal}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader className="pb-2 border-b border-border">
            <Badge variant="outline" className="font-mono w-fit rounded-md mb-1">
              {exam.code}
            </Badge>
            <DialogTitle>Exam Instructions &amp; Rules</DialogTitle>
            <DialogDescription>Review guidelines and mobile shortcuts.</DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-3 gap-2 text-center text-xs p-3 rounded-lg bg-secondary/70 border border-border">
            <div>
              <span className="text-[10px] text-muted-foreground uppercase font-mono block">Duration</span>
              <span className="font-bold text-sm">{exam.durationMinutes}m</span>
            </div>
            <div>
              <span className="text-[10px] text-muted-foreground uppercase font-mono block">Questions</span>
              <span className="font-bold text-sm">{orderedQuestions.length} MCQs</span>
            </div>
            <div>
              <span className="text-[10px] text-muted-foreground uppercase font-mono block">Negative</span>
              <span className="font-bold text-sm text-red-600 dark:text-red-400">
                {exam.negativeMarking > 0 ? `-${exam.negativeMarking}` : 'None'}
              </span>
            </div>
          </div>

          <div className="space-y-2 text-xs text-muted-foreground">
            <h4 className="font-semibold text-foreground">Assessment Features:</h4>
            <ul className="list-disc pl-4 space-y-1 text-[11px]">
              <li><strong className="text-foreground">Swipe Gestures:</strong> Swipe left or right on the question card to switch questions.</li>
              <li><strong className="text-foreground">Eliminate Options:</strong> Tap the eye-off icon on any option to cross it out.</li>
              <li><strong className="text-foreground">Horizontal Strip:</strong> Tap any number pill above to jump immediately.</li>
              <li><strong className="text-foreground">Font Zoom:</strong> Tap the 1x button in the header to resize text.</li>
              <li><strong className="text-foreground">Rough Notes:</strong> Open the scratchpad anytime from the header.</li>
            </ul>
          </div>

          <DialogFooter>
            <Button type="button" onClick={() => setShowInstructionsModal(false)} className="w-full">
              Return to Exam Questions
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Submit Confirmation Dialog */}
      <Dialog open={showSubmitModal} onOpenChange={setShowSubmitModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="text-center sm:text-center items-center">
            <div className="size-12 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-1">
              <Send className="size-5" />
            </div>
            <DialogTitle>Confirm Exam Submission</DialogTitle>
            <DialogDescription>
              Are you ready to submit? You will receive your evaluated scorecard immediately.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-3 gap-2 text-center p-3 rounded-lg bg-secondary/70 border border-border text-xs">
            <div>
              <span className="text-[10px] text-muted-foreground font-mono block uppercase">Answered</span>
              <span className="text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {answeredCount}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-muted-foreground font-mono block uppercase">Left</span>
              <span className="text-base font-bold text-muted-foreground tabular-nums">
                {orderedQuestions.length - answeredCount}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-muted-foreground font-mono block uppercase">Flagged</span>
              <span className="text-base font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {markedForReview.size}
              </span>
            </div>
          </div>

          <DialogFooter className="flex-row gap-2 sm:justify-stretch">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowSubmitModal(false)}
              className="flex-1"
            >
              Continue Test
            </Button>
            <Button
              type="button"
              variant="success"
              onClick={() => {
                setShowSubmitModal(false);
                handleFinalSubmit();
              }}
              className="flex-1"
            >
              Yes, Submit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Exit Fullscreen Confirmation AlertDialog */}
      <AlertDialog open={showFullscreenExitConfirm} onOpenChange={setShowFullscreenExitConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Exit Fullscreen Mode?</AlertDialogTitle>
            <AlertDialogDescription>
              Fullscreen is required for this proctored exam. Exiting fullscreen will be logged as a security violation strike.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Stay in Fullscreen</AlertDialogCancel>
            <AlertDialogAction onClick={confirmExitFullscreen} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Exit Fullscreen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Teacher Ended Exam Notice */}
      {endedByTeacherNotice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in-0 duration-200">
          <Card className="max-w-md w-full p-6 text-center space-y-4 border-red-500/40">
            <div className="size-14 rounded-xl bg-red-500/10 border border-red-500/25 text-red-500 mx-auto flex items-center justify-center">
              <AlertTriangle className="size-7 animate-pulse" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-bold tracking-tight">Exam Ended by Instructor</h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Your instructor concluded this exam session from the teacher panel. Recorded responses are being submitted automatically.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 text-xs font-medium text-muted-foreground py-1">
              <RefreshCw className="size-3.5 animate-spin" />
              <span>Finalizing scorecard...</span>
            </div>
          </Card>
        </div>
      )}

      {/* Submission & Cloud Sync Progress Overlay */}
      {isSubmitting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in-0 duration-200">
          <Card className="max-w-md w-full p-6 sm:p-8 text-center space-y-5 relative overflow-hidden">
            <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-[#0070f3] via-emerald-500 to-foreground animate-pulse" />

            <div className="relative size-20 mx-auto flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-2 border-border border-t-foreground animate-spin" />
              <div className="size-14 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shadow-lg">
                {submitStage === 1 ? (
                  <Database className="size-6 animate-pulse" />
                ) : submitStage === 2 ? (
                  <RefreshCw className="size-6 animate-spin" />
                ) : (
                  <Sparkles className="size-6 animate-bounce text-emerald-400" />
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Badge variant="secondary" className="font-mono gap-1.5">
                <Database className="size-3" />
                <span>Cloud Database Sync</span>
              </Badge>
              <h3 className="text-xl font-bold tracking-tight">Submitting Assessment</h3>
              <p className="text-xs sm:text-sm text-muted-foreground min-h-[36px] flex items-center justify-center px-2">
                {submitStatusText}
              </p>
            </div>

            <div className="space-y-2.5">
              <Progress
                value={submitStage === 1 ? 38 : submitStage === 2 ? 74 : 100}
                className="h-2"
                indicatorClassName="bg-emerald-500"
              />
              <div className="grid grid-cols-3 gap-1 text-[10px] font-mono text-muted-foreground">
                <span className={submitStage >= 1 ? 'text-foreground font-semibold' : ''}>1. Packaging</span>
                <span className={submitStage >= 2 ? 'text-foreground font-semibold' : ''}>2. DB Sync</span>
                <span className={submitStage >= 3 ? 'text-emerald-500 font-semibold' : ''}>3. Scorecard</span>
              </div>
            </div>

            <Separator />

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
              <ShieldCheck className="size-3.5 text-emerald-500" />
              <span>Verified and synced with Firebase Firestore</span>
            </div>
          </Card>
        </div>
      )}

      {/* AI Computer Vision Live Proctoring Floating Feed */}
      {isProctored && (
        <AiProctorBadge
          onViolation={handleProctorViolation}
          maxViolationsAllowed={maxViolationsAllowed}
          totalViolations={violations.length}
          isExamTerminated={isTerminatedByProctor}
          onGazeShiftChange={handleGazeShift}
        />
      )}

      {/* AI Proctoring Auto-Termination Overlay */}
      {isProctored && isTerminatedByProctor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in-0 zoom-in-95 duration-200">
          <Card className="max-w-md w-full p-6 sm:p-7 text-center space-y-4 border-red-500/60 relative overflow-hidden">
            <div className="absolute top-0 inset-x-0 h-1 bg-red-600 animate-pulse" />
            <div className="size-14 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 mx-auto flex items-center justify-center">
              <ShieldAlert className="size-8 animate-bounce" />
            </div>
            <div className="space-y-2">
              <Badge variant="destructive" className="uppercase tracking-wider">
                Disqualified by AI Proctor
              </Badge>
              <h3 className="text-xl font-bold tracking-tight">Exam Terminated</h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Maximum allowed proctoring violations reached ({violations.length}/{maxViolationsAllowed}).
              </p>
              <div className="p-3 rounded-lg bg-red-500/5 border border-red-500/20 text-left text-xs text-red-600 dark:text-red-300">
                <span className="font-semibold block mb-0.5">Final Violation Trigger:</span>
                <span className="italic">{terminationReason || 'Proctoring Anomaly'}</span>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-secondary border border-border text-xs flex items-center justify-center gap-2 font-mono font-semibold">
              <RefreshCw className="size-3.5 animate-spin text-red-500" />
              <span>Submitting test session in {terminationCountdown}s...</span>
            </div>
          </Card>
        </div>
      )}

      {/* Anti-Capture Security Privacy Shield Overlay */}
      {isProctored && isPrivacyShieldActive && !isTerminatedByProctor && !isSubmitting && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center p-6 text-center select-none animate-in fade-in-0 duration-200">
          <div className="size-16 rounded-xl bg-red-500/10 border border-red-500/40 text-red-500 flex items-center justify-center mb-4">
            <ShieldAlert className="size-8 animate-bounce" />
          </div>
          <Badge variant="destructive" className="mb-3 uppercase tracking-wider">
            Anti-Capture Privacy Shield
          </Badge>
          <h2 className="text-xl sm:text-2xl font-bold text-white max-w-lg mb-2 tracking-tight">
            Security Privacy Shield Active
          </h2>
          <p className="text-xs sm:text-sm text-zinc-300 max-w-md mb-2 leading-relaxed">
            {privacyShieldReason || 'Screenshots, screen recording tools, split-screen, and window defocusing are strictly blocked.'}
          </p>
          <p className="text-[11px] text-zinc-500 max-w-sm mb-6">
            This event has been recorded in your proctoring audit log.
          </p>
          <Button
            type="button"
            variant="destructive"
            onClick={() => setIsPrivacyShieldActive(false)}
          >
            Resume Exam Session
          </Button>
        </div>
      )}

      {/* Fullscreen Required Recovery Modal (Desktop/Laptop only) */}
      {!isMobile && !isFullscreen && !isSubmitted && !isTerminatedByProctor && !isSubmitting && !isPrivacyShieldActive && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in-0 zoom-in-95 duration-200 select-none">
          <Card className="max-w-md w-full p-6 sm:p-8 text-center space-y-4">
            <div className="size-14 rounded-xl bg-secondary border border-border text-foreground mx-auto flex items-center justify-center">
              <Maximize className="size-7 animate-pulse" />
            </div>

            <div className="space-y-2">
              <Badge variant="secondary" className="uppercase tracking-wider font-mono">
                Fullscreen Mode
              </Badge>
              <h3 className="text-xl font-bold tracking-tight">Fullscreen Mode Required</h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {isProctored
                  ? 'This proctored assessment requires fullscreen mode at all times. Exiting fullscreen has been recorded.'
                  : 'This assessment runs in distraction-free fullscreen mode. Click below to restore fullscreen.'}
              </p>
            </div>

            <Button type="button" size="lg" onClick={handleRequestFullscreen} className="w-full">
              <Maximize className="size-4" />
              <span>Enter Fullscreen Mode</span>
            </Button>
          </Card>
        </div>
      )}
    </div>
  );
};
