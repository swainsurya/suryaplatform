import React, { useState, useRef, useEffect } from 'react';
import {
  Clock,
  Award,
  Layers,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  User,
  Hash,
  Mail,
  BookOpen,
  HelpCircle,
  Sparkles,
  Zap,
  Edit2,
  Camera,
  VideoOff,
  RefreshCw,
  Calendar,
  Users,
  Lock,
  Check,
  Circle,
  Bookmark,
  Play,
  Mic,
} from 'lucide-react';
import { Exam } from '../../types/exam';
import { isMobileDevice } from '../../services/deviceUtils';
import { useExamStore } from '../../store/useExamStore';
import { getExamAttemptInfo, getExamScheduleInfo } from '../../services/examUtils';
import { isExamAttemptedOnDevice, getDeviceExamAttempt } from '../../services/storage';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Checkbox } from '@/components/ui/checkbox';
import { Separator } from '@/components/ui/separator';

interface WelcomeInstructionScreenProps {
  exam: Exam;
  candidateDetails: {
    name: string;
    rollNumber?: string;
    email?: string;
  };
  onProceedToExam: (details: { name: string; rollNumber?: string; email?: string }) => void;
  onCancel: () => void;
}

export const WelcomeInstructionScreen: React.FC<WelcomeInstructionScreenProps> = ({
  exam,
  candidateDetails,
  onProceedToExam,
  onCancel,
}) => {
  const { submissions, viewSubmissionScorecard } = useExamStore();
  const schedule = getExamScheduleInfo(exam);
  const attempts = getExamAttemptInfo(exam, submissions);
  const isAlreadyAttempted = exam.singleAttemptOnly !== false && isExamAttemptedOnDevice(exam.id, exam.code);
  const pastAttempt = isAlreadyAttempted ? getDeviceExamAttempt(exam.id, exam.code) : null;

  const [name, setName] = useState<string>(candidateDetails.name || '');
  const [roll, setRoll] = useState<string>(candidateDetails.rollNumber || '');
  const [email, setEmail] = useState<string>(candidateDetails.email || '');
  const [isEditingCandidate, setIsEditingCandidate] = useState<boolean>(!candidateDetails.name.trim());
  const [hasAgreed, setHasAgreed] = useState<boolean>(true);
  const [nameError, setNameError] = useState<string>('');

  // Camera Permission & System Check State
  const isProctored = exam.enableAiProctoring === true;
  const isAudioProctored = isProctored && (exam.enableAudioProctoring ?? true);
  const [cameraStatus, setCameraStatus] = useState<'pending' | 'checking' | 'granted' | 'denied'>('pending');
  const [micGranted, setMicGranted] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string>('');
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const previewStreamRef = useRef<MediaStream | null>(null);

  const passingMarks = Math.ceil((exam.passingPercentage / 100) * exam.totalMarks);

  const requestCameraPermission = async () => {
    setCameraStatus('checking');
    setCameraError('');
    try {
      let stream: MediaStream;
      if (isAudioProctored) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: 'user',
              width: { ideal: 320 },
              height: { ideal: 240 },
            },
            audio: true,
          });
          setMicGranted(stream.getAudioTracks().length > 0);
        } catch {
          // Fallback to video-only if microphone is unavailable or denied
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: 'user',
              width: { ideal: 320 },
              height: { ideal: 240 },
            },
            audio: false,
          });
          setMicGranted(false);
        }
      } else {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 320 },
            height: { ideal: 240 },
          },
          audio: false,
        });
        setMicGranted(false);
      }

      previewStreamRef.current = stream;
      setCameraStatus('granted');

      if (previewVideoRef.current) {
        previewVideoRef.current.srcObject = stream;
        await previewVideoRef.current.play().catch(() => {});
      }
    } catch (err: any) {
      console.error('Camera permission request error:', err);
      setCameraStatus('denied');
      setCameraError(
        err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError'
          ? 'Camera permission was blocked. Please click the lock or camera icon in your browser URL bar, set Camera to "Allow", and click Try Again.'
          : err.message || 'Camera device not accessible or not found.'
      );
    }
  };

  useEffect(() => {
    if (cameraStatus === 'granted' && previewStreamRef.current && previewVideoRef.current) {
      previewVideoRef.current.srcObject = previewStreamRef.current;
      previewVideoRef.current.play().catch(() => {});
    }
  }, [cameraStatus]);

  useEffect(() => {
    return () => {
      if (previewStreamRef.current) {
        previewStreamRef.current.getTracks().forEach((track) => track.stop());
        previewStreamRef.current = null;
      }
    };
  }, []);

  const handleStartExamClick = async () => {
    if (!name.trim()) {
      setNameError('Please enter your full name before starting the exam.');
      setIsEditingCandidate(true);
      return;
    }

    if (schedule.isUpcoming) {
      setNameError(`Exam has not started yet. Scheduled to begin at ${schedule.startTimeFormatted}.`);
      return;
    }

    if (schedule.isExpired) {
      setNameError(`Exam has ended. The scheduled testing window closed at ${schedule.endTimeFormatted}.`);
      return;
    }

    if (attempts.isFull) {
      setNameError('No more sheets are available for this exam.');
      return;
    }

    if (isAlreadyAttempted) {
      setNameError('You have already attempted this exam on this device. Retakes are not allowed.');
      return;
    }

    if (isProctored && cameraStatus !== 'granted') {
      await requestCameraPermission();
      return;
    }

    if (previewStreamRef.current) {
      previewStreamRef.current.getTracks().forEach((track) => track.stop());
      previewStreamRef.current = null;
    }

    if (!isMobileDevice()) {
      try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
      } catch (fsErr) {
        console.warn('Fullscreen request bypassed by browser:', fsErr);
      }
    }

    setNameError('');
    localStorage.setItem('surya_student_name', name.trim());
    onProceedToExam({
      name: name.trim(),
      rollNumber: roll.trim() || undefined,
      email: email.trim() || undefined,
    });
  };

  return (
    <div className="max-w-4xl w-full mx-auto px-3 sm:px-6 py-6 sm:py-8 space-y-5 animate-in fade-in-0 slide-in-from-bottom-2 duration-300">
      {/* Top Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onCancel}
          className="text-muted-foreground hover:text-foreground -ml-2"
        >
          <ArrowLeft className="size-4" />
          <span>Back to Exam Selection</span>
        </Button>

        <div className="flex items-center gap-2">
          <Badge variant={isProctored ? 'info' : 'secondary'} className="rounded-md">
            {isProctored ? (
              <>
                <ShieldCheck className="size-3" />
                <span>AI Proctored Exam</span>
              </>
            ) : (
              <>
                <BookOpen className="size-3" />
                <span>Standard Exam</span>
              </>
            )}
          </Badge>
          <Badge variant="outline" className="font-mono rounded-md">
            {exam.code}
          </Badge>
        </div>
      </div>

      {/* Critical Status Alerts */}
      {isAlreadyAttempted && (
        <Alert variant="warning">
          <Lock className="size-4" />
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full">
            <div>
              <AlertTitle>Exam Already Completed on this Device</AlertTitle>
              <AlertDescription>
                This assessment is restricted to <strong>1 attempt only</strong> per candidate device.
                {pastAttempt?.submittedAt ? ` Submitted on ${new Date(pastAttempt.submittedAt).toLocaleDateString()}.` : ''}
              </AlertDescription>
            </div>
            {pastAttempt?.submissionId && (
              <Button
                type="button"
                size="sm"
                onClick={() => viewSubmissionScorecard(pastAttempt.submissionId)}
                className="shrink-0"
              >
                View My Scorecard
              </Button>
            )}
          </div>
        </Alert>
      )}

      {attempts.isFull && (
        <Alert variant="destructive">
          <AlertTriangle className="size-4" />
          <AlertTitle>No More Sheets Are Available</AlertTitle>
          <AlertDescription>
            The instructor restricted this examination to <strong>{attempts.maxCandidates} candidate sheets</strong>, and all seats have been filled.
          </AlertDescription>
        </Alert>
      )}

      {schedule.isUpcoming && (
        <Alert variant="warning">
          <Clock className="size-4" />
          <AlertTitle>Exam Scheduled to Start at {schedule.startTimeFormatted}</AlertTitle>
          <AlertDescription>
            This timed assessment has not opened yet. You can start once the scheduled window begins.
          </AlertDescription>
        </Alert>
      )}

      {schedule.isExpired && (
        <Alert variant="destructive">
          <AlertTriangle className="size-4" />
          <AlertTitle>Exam Window Has Closed</AlertTitle>
          <AlertDescription>
            The scheduled testing window concluded on {schedule.endTimeFormatted}. New submissions are no longer accepted.
          </AlertDescription>
        </Alert>
      )}

      {/* Vercel-style Monochrome Briefing Header */}
      <Card className="relative overflow-hidden bg-zinc-950 text-zinc-50 dark:bg-zinc-950 border-zinc-800">
        <div className="vercel-grid-bg absolute inset-0 opacity-20 pointer-events-none" />
        <CardContent className="relative z-10 p-5 sm:p-8 space-y-2.5">
          <Badge variant="outline" className="border-zinc-700 bg-zinc-900/90 text-zinc-300 gap-1.5">
            <Sparkles className="size-3" />
            <span>Pre-Exam Briefing &amp; System Check</span>
          </Badge>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {name.trim() ? (
              <>Welcome, <span className="text-zinc-300">{name}</span></>
            ) : (
              <>Candidate Exam Briefing</>
            )}
          </h1>

          <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl leading-relaxed">
            You are about to start <strong className="text-zinc-100">{exam.title}</strong> ({exam.subject}). Review the assessment rules, marking criteria, and hardware check below.
          </p>
        </CardContent>
      </Card>

      {/* Candidate Profile Card */}
      <Card>
        <CardHeader className="py-4 px-5 flex-row items-center justify-between space-y-0">
          <CardTitle className="text-sm flex items-center gap-2">
            <User className="size-4 text-muted-foreground" />
            <span>Candidate Information</span>
          </CardTitle>

          {!isEditingCandidate && name.trim() && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => setIsEditingCandidate(true)}
            >
              <Edit2 className="size-3" />
              <span>Edit Details</span>
            </Button>
          )}
        </CardHeader>

        <CardContent className="px-5 pb-5 space-y-3">
          {isEditingCandidate ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="brief-name">Full Name *</Label>
                  <div className="relative">
                    <User className="size-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <Input
                      id="brief-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (nameError) setNameError('');
                      }}
                      placeholder="Enter candidate name"
                      className="pl-8"
                      autoFocus
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="brief-roll">Student Roll / ID</Label>
                  <div className="relative">
                    <Hash className="size-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <Input
                      id="brief-roll"
                      type="text"
                      value={roll}
                      onChange={(e) => setRoll(e.target.value)}
                      placeholder="e.g. CS-2026-042"
                      className="pl-8"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="brief-email">Email (Optional)</Label>
                  <div className="relative">
                    <Mail className="size-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <Input
                      id="brief-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@college.edu"
                      className="pl-8"
                    />
                  </div>
                </div>
              </div>

              {name.trim() && (
                <Button
                  type="button"
                  variant="link"
                  size="xs"
                  onClick={() => setIsEditingCandidate(false)}
                  className="px-0 h-auto"
                >
                  Save and lock details
                </Button>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Badge variant="secondary" className="py-1.5 px-3 rounded-md gap-1.5 text-xs font-semibold">
                <User className="size-3.5" />
                <span>{name}</span>
              </Badge>
              <Badge variant="outline" className="py-1.5 px-3 rounded-md gap-1.5 text-xs font-mono">
                <Hash className="size-3.5 text-muted-foreground" />
                <span>ID: {roll || 'Unassigned'}</span>
              </Badge>
              {email && (
                <Badge variant="outline" className="py-1.5 px-3 rounded-md gap-1.5 text-xs">
                  <Mail className="size-3.5 text-muted-foreground" />
                  <span>{email}</span>
                </Badge>
              )}
            </div>
          )}

          {nameError && (
            <Alert variant="destructive">
              <AlertTriangle className="size-4" />
              <AlertDescription>{nameError}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Mandatory Camera & Mic System Check Card */}
      {isProctored && (
        <Card>
          <CardHeader className="py-4 px-5 flex-row flex-wrap items-center justify-between gap-3 space-y-0">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div
                className={`size-9 rounded-lg border flex items-center justify-center shrink-0 ${
                  cameraStatus === 'granted'
                    ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400'
                    : cameraStatus === 'denied'
                    ? 'bg-red-500/10 border-red-500/25 text-red-600 dark:text-red-400'
                    : 'bg-secondary border-border text-foreground'
                }`}
              >
                <Camera className="size-4" />
              </div>
              <div className="min-w-0 flex-1">
                <CardTitle className="text-sm flex items-center gap-1.5">
                  <span>Webcam &amp; AI Proctor Verification</span>
                  <span className="text-red-500">*</span>
                </CardTitle>
                <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                  Camera access is required for AI facial tracking, gaze shift detection, and voice monitoring.
                </p>
              </div>
            </div>

            {cameraStatus === 'granted' && (
              <div className="flex items-center gap-1.5">
                <Badge variant="success" className="rounded-md">
                  <CheckCircle2 className="size-3" />
                  <span>Camera Verified</span>
                </Badge>
                {micGranted && (
                  <Badge variant="secondary" className="rounded-md">
                    <Mic className="size-3 text-emerald-500" />
                    <span>Mic Ready</span>
                  </Badge>
                )}
              </div>
            )}
          </CardHeader>

          <CardContent className="px-5 pb-5">
            {cameraStatus === 'granted' ? (
              <div className="flex flex-col sm:flex-row items-center gap-4 p-3.5 rounded-lg bg-secondary/70 border border-border animate-in fade-in-0 duration-200">
                <div className="relative w-full max-w-[200px] sm:w-44 aspect-[4/3] bg-black rounded-md overflow-hidden shrink-0 border border-emerald-500/40">
                  <video
                    ref={previewVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover -scale-x-100"
                  />
                  <Badge variant="success" className="absolute top-1.5 left-1.5 px-1.5 py-0 text-[9px] bg-black/75 text-emerald-400 border-emerald-500/40">
                    <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span>LIVE</span>
                  </Badge>
                </div>
                <div className="space-y-1 text-center sm:text-left">
                  <h4 className="font-semibold text-xs text-foreground">
                    Hardware stream verified
                  </h4>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    Keep your face centered inside the frame. The AI vision system monitors focus and multi-person presence throughout the exam.
                  </p>
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium inline-flex items-center gap-1">
                    <Check className="size-3" />
                    <span>
                      {micGranted
                        ? 'Camera & Microphone verified — ready to proceed'
                        : 'Camera ready — proceed to exam'}
                    </span>
                  </p>
                </div>
              </div>
            ) : cameraStatus === 'denied' ? (
              <Alert variant="destructive" className="space-y-2">
                <VideoOff className="size-4" />
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full">
                  <div>
                    <AlertTitle>Camera Access Required</AlertTitle>
                    <AlertDescription>{cameraError}</AlertDescription>
                  </div>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={requestCameraPermission}
                    className="shrink-0"
                  >
                    <RefreshCw className="size-3.5" />
                    <span>Try Again</span>
                  </Button>
                </div>
              </Alert>
            ) : (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 rounded-lg bg-secondary/70 border border-border">
                <p className="text-xs text-muted-foreground">
                  {isAudioProctored
                    ? 'Prompt your browser for camera & microphone permission to verify your hardware feed before launching.'
                    : 'Prompt your browser for camera permission to verify your video feed before launching.'}
                </p>
                <Button
                  type="button"
                  size="sm"
                  onClick={requestCameraPermission}
                  disabled={cameraStatus === 'checking'}
                  className="shrink-0"
                >
                  <Camera className="size-3.5" />
                  <span>{cameraStatus === 'checking' ? 'Requesting Access...' : 'Allow Camera & Test'}</span>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* 4 Stat Overview Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="p-4 text-center space-y-1">
          <Clock className="size-4 text-muted-foreground mx-auto" />
          <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
            Duration
          </span>
          <p className="text-xl sm:text-2xl font-bold tracking-tight tabular-nums">{exam.durationMinutes}m</p>
          <span className="text-[10px] text-muted-foreground">Continuous clock</span>
        </Card>

        <Card className="p-4 text-center space-y-1">
          <Layers className="size-4 text-muted-foreground mx-auto" />
          <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
            Questions
          </span>
          <p className="text-xl sm:text-2xl font-bold tracking-tight tabular-nums">{exam.questions.length}</p>
          <span className="text-[10px] text-muted-foreground">Multiple choice</span>
        </Card>

        <Card className="p-4 text-center space-y-1">
          <Award className="size-4 text-muted-foreground mx-auto" />
          <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
            Total Marks
          </span>
          <p className="text-xl sm:text-2xl font-bold tracking-tight tabular-nums">{exam.totalMarks}</p>
          <span className="text-[10px] text-muted-foreground">Maximum score</span>
        </Card>

        <Card className="p-4 text-center space-y-1">
          <CheckCircle2 className="size-4 text-emerald-500 mx-auto" />
          <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
            Pass Mark
          </span>
          <p className="text-xl sm:text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 tabular-nums">
            {exam.passingPercentage}%
          </p>
          <span className="text-[10px] text-muted-foreground">{passingMarks} marks needed</span>
        </Card>
      </div>

      {/* Schedule & Sheet Capacity */}
      {(exam.startTime || exam.endTime || exam.maxCandidates) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(exam.startTime || exam.endTime) && (
            <Card className="p-4 flex-row items-center gap-3">
              <div className="size-9 rounded-lg bg-secondary border border-border flex items-center justify-center shrink-0">
                <Calendar className="size-4 text-foreground" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
                  Schedule Window
                </span>
                <p className="text-xs sm:text-sm font-semibold truncate flex items-center gap-1.5">
                  {!schedule.isUpcoming && !schedule.isExpired && (
                    <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  )}
                  <span>
                    {schedule.isUpcoming
                      ? `Starts: ${schedule.startTimeFormatted}`
                      : `Live Now (Ends: ${schedule.endTimeFormatted || 'Open'})`}
                  </span>
                </p>
                <span className="text-[10px] text-muted-foreground block truncate">
                  {exam.startTime && exam.endTime
                    ? `${schedule.startTimeFormatted} → ${schedule.endTimeFormatted}`
                    : 'Scheduled assessment window'}
                </span>
              </div>
            </Card>
          )}

          {attempts.maxCandidates !== null && (
            <Card className="p-4 flex-row items-center gap-3">
              <div className="size-9 rounded-lg bg-secondary border border-border flex items-center justify-center shrink-0">
                <Users className="size-4 text-foreground" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
                  Available Exam Sheets
                </span>
                <p className={`text-xs sm:text-sm font-semibold truncate ${attempts.isFull ? 'text-red-500' : 'text-foreground'}`}>
                  {attempts.isFull
                    ? 'No more sheets are available'
                    : `${attempts.remainingSheets} of ${attempts.maxCandidates} Available`}
                </p>
                <span className="text-[10px] text-muted-foreground block truncate">
                  {attempts.attemptedCount} candidate attempts registered
                </span>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Marking Policy Alert */}
      <Alert variant={exam.negativeMarking > 0 ? 'warning' : 'success'}>
        {exam.negativeMarking > 0 ? (
          <AlertTriangle className="size-4" />
        ) : (
          <ShieldCheck className="size-4" />
        )}
        <AlertTitle>
          Marking Policy: {exam.negativeMarking > 0 ? `Negative Marking (-${exam.negativeMarking} per wrong answer)` : 'No Negative Penalty'}
        </AlertTitle>
        <AlertDescription>
          {exam.negativeMarking > 0
            ? `Correct answers earn full marks. Incorrect answers deduct ${exam.negativeMarking} marks. Skipped questions incur zero deduction.`
            : 'Correct answers earn full marks with zero penalties for incorrect or skipped responses.'}
        </AlertDescription>
      </Alert>

      {/* Question Palette Legend */}
      <Card>
        <CardHeader className="py-4 px-5 space-y-1">
          <CardTitle className="text-sm flex items-center gap-2">
            <HelpCircle className="size-4 text-muted-foreground" />
            <span>Question Palette Legend</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="px-5 pb-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-secondary/70 border border-border">
              <span className="size-6 rounded-md bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Check className="size-3.5" />
              </span>
              <div>
                <span className="font-semibold block text-[11px]">Answered</span>
                <span className="text-[10px] text-muted-foreground">Saved</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-secondary/70 border border-border">
              <span className="size-6 rounded-md bg-background text-muted-foreground border border-border flex items-center justify-center shrink-0">
                <Circle className="size-3" />
              </span>
              <div>
                <span className="font-semibold block text-[11px]">Unanswered</span>
                <span className="text-[10px] text-muted-foreground">Not attempted</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-secondary/70 border border-border">
              <span className="size-6 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
                <Bookmark className="size-3" />
              </span>
              <div>
                <span className="font-semibold block text-[11px]">Review</span>
                <span className="text-[10px] text-muted-foreground">Flagged</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-secondary/70 border border-border">
              <span className="size-6 rounded-md bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                <Play className="size-3 fill-current" />
              </span>
              <div>
                <span className="font-semibold block text-[11px]">Active</span>
                <span className="text-[10px] text-muted-foreground">Current view</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Rules & Guidelines */}
      <Card>
        <CardHeader className="py-4 px-5">
          <CardTitle className="text-sm flex items-center gap-2">
            <ShieldCheck className="size-4 text-emerald-500" />
            <span>Rules &amp; Test Instructions</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="px-5 pb-5">
          <ul className="space-y-2 text-xs text-muted-foreground">
            <li className="flex items-start gap-2.5">
              <span className="size-1.5 rounded-full bg-foreground mt-1.5 shrink-0" />
              <span>
                <strong className="text-foreground">Continuous Countdown Timer:</strong> Once you start, your {exam.durationMinutes}-minute clock begins and cannot be paused.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="size-1.5 rounded-full bg-foreground mt-1.5 shrink-0" />
              <span>
                <strong className="text-foreground">Instant Auto-Save:</strong> Responses are saved continuously and can be updated before final submission.
              </span>
            </li>
            {isProctored && (
              <>
                <li className="flex items-start gap-2.5">
                  <span className="size-1.5 rounded-full bg-foreground mt-1.5 shrink-0" />
                  <span>
                    <strong className="text-foreground">
                      {isAudioProctored
                        ? 'AI Camera, Gaze & Audio Proctoring:'
                        : 'AI Camera & Gaze Proctoring:'}
                    </strong>{' '}
                    {isAudioProctored
                      ? 'Monitors missing faces, multiple people, gaze shifts, and sustained voices.'
                      : 'Monitors missing faces, multiple people, and gaze shifts.'}{' '}
                    Exceeding {exam.maxViolationsAllowed ?? 3} violations automatically terminates your exam.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="size-1.5 rounded-full bg-foreground mt-1.5 shrink-0" />
                  <span>
                    <strong className="text-foreground">Privacy Shield &amp; Lockdown:</strong> Screenshots, tab switching, copy/paste, split-screen windows, and window defocusing are blocked and logged.
                  </span>
                </li>
              </>
            )}
            {!isMobileDevice() && (
              <li className="flex items-start gap-2.5">
                <span className="size-1.5 rounded-full bg-foreground mt-1.5 shrink-0" />
                <span>
                  <strong className="text-foreground">Fullscreen Mode:</strong> Launches in fullscreen on desktop/laptop. {isProctored ? 'Exiting fullscreen logs a violation.' : ''}
                </span>
              </li>
            )}
            <li className="flex items-start gap-2.5">
              <span className="size-1.5 rounded-full bg-foreground mt-1.5 shrink-0" />
              <span>
                <strong className="text-foreground">Cloud Sync &amp; Scorecard:</strong> Answers verify with Firebase Firestore and display your detailed breakdown immediately upon submission.
              </span>
            </li>
          </ul>
        </CardContent>
      </Card>

      {/* Agreement & Launch Bar */}
      <Card className="bg-secondary/50">
        <CardContent className="p-5 space-y-4">
          <label
            htmlFor="agree-rules-checkbox"
            className="flex items-start gap-3 cursor-pointer select-none text-xs sm:text-sm font-medium text-foreground"
          >
            <Checkbox
              id="agree-rules-checkbox"
              checked={hasAgreed}
              onCheckedChange={(checked) => setHasAgreed(Boolean(checked))}
              className="mt-0.5"
            />
            <span>
              I have read, understood, and agree to follow all examination rules, marking policies, and integrity instructions above.
            </span>
          </label>

          <Separator />

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
            >
              Cancel &amp; Return
            </Button>

            {isAlreadyAttempted ? (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <Button type="button" disabled variant="secondary">
                  <Lock className="size-4" />
                  <span>Already Attempted (1 Attempt Limit)</span>
                </Button>
                {pastAttempt?.submissionId && (
                  <Button
                    type="button"
                    onClick={() => viewSubmissionScorecard(pastAttempt.submissionId)}
                  >
                    <span>View Scorecard</span>
                  </Button>
                )}
              </div>
            ) : attempts.isFull ? (
              <Button type="button" disabled variant="destructive">
                <AlertTriangle className="size-4" />
                <span>No more sheets are available</span>
              </Button>
            ) : schedule.isUpcoming ? (
              <Button type="button" disabled variant="secondary">
                <Clock className="size-4" />
                <span>Exam Starts {schedule.startTimeFormatted}</span>
              </Button>
            ) : schedule.isExpired ? (
              <Button type="button" disabled variant="secondary">
                <AlertTriangle className="size-4" />
                <span>Exam Window Ended</span>
              </Button>
            ) : (
              <Button
                type="button"
                size="lg"
                onClick={handleStartExamClick}
                disabled={!hasAgreed}
                className="font-semibold"
              >
                {(!isProctored || cameraStatus === 'granted') ? (
                  <>
                    <Zap className="size-4 fill-current" />
                    <span>Start Exam</span>
                    <ArrowRight className="size-4" />
                  </>
                ) : (
                  <>
                    <Camera className="size-4" />
                    <span>{cameraStatus === 'checking' ? 'Testing Camera...' : 'Verify Camera & Start Exam'}</span>
                    <ArrowRight className="size-4" />
                  </>
                )}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
