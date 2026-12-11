import React, { Suspense, lazy, useState, useEffect } from 'react';
import {
  ArrowRight,
  AlertCircle,
  GraduationCap,
  ShieldCheck,
  User,
  Clock,
  Users,
  Calendar,
  Lock,
  CheckCircle2,
  FileText,
  BookOpen,
  Loader2,
  Terminal,
} from 'lucide-react';
import { Exam } from '../../types/exam';
import { useExamStore } from '../../store/useExamStore';

const WelcomeInstructionScreen = lazy(() =>
  import('./WelcomeInstructionScreen').then((m) => ({ default: m.WelcomeInstructionScreen }))
);
import { getExamAttemptInfo, getExamScheduleInfo } from '../../services/examUtils';
import { isExamAttemptedOnDevice, getDeviceExamAttempt } from '../../services/storage';
import { normalizeExamCode } from '../../services/firebase';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';

interface StudentHomeProps {
  exams: Exam[];
  initialExamCode?: string;
  onStartExam: (exam: Exam, studentDetails: { name: string; rollNumber?: string; email?: string }) => void;
  onGoToTeacher?: () => void;
}

export const StudentHome: React.FC<StudentHomeProps> = ({
  exams,
  initialExamCode,
  onStartExam,
}) => {
  const { findExamByCode, submissions, viewSubmissionScorecard } = useExamStore();
  const [examCodeInput, setExamCodeInput] = useState<string>(initialExamCode || '');
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [studentName, setStudentName] = useState<string>(
    () => localStorage.getItem('surya_student_name') || ''
  );
  const [studentRoll, setStudentRoll] = useState<string>('');
  const [studentEmail, setStudentEmail] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [isSearchingCode, setIsSearchingCode] = useState<boolean>(false);
  const [instructionExam, setInstructionExam] = useState<Exam | null>(null);
  const [candidateDetails, setCandidateDetails] = useState<{
    name: string;
    rollNumber?: string;
    email?: string;
  } | null>(null);

  useEffect(() => {
    if (initialExamCode) {
      setExamCodeInput(initialExamCode);
      const normCode = normalizeExamCode(initialExamCode);
      const found = exams.find((e) => normalizeExamCode(e.code) === normCode);
      if (found) {
        setSelectedExam(found);
      } else {
        findExamByCode(initialExamCode).then((remoteExam) => {
          if (remoteExam) setSelectedExam(remoteExam);
        });
      }
    }
  }, [initialExamCode, exams, findExamByCode]);

  const normalizedInput = normalizeExamCode(examCodeInput);
  const matchedExam =
    exams.find((e) => normalizeExamCode(e.code) === normalizedInput) ||
    (selectedExam && normalizeExamCode(selectedExam.code) === normalizedInput ? selectedExam : null);

  const handleStartExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const codeToCheck = examCodeInput.trim();
    if (!codeToCheck) {
      setError('Please enter an Exam Code provided by your teacher.');
      return;
    }

    let targetExam = matchedExam;

    if (!targetExam) {
      setIsSearchingCode(true);
      try {
        targetExam = await findExamByCode(codeToCheck);
      } finally {
        setIsSearchingCode(false);
      }
    }

    if (!targetExam) {
      setError(`Exam with code "${codeToCheck.toUpperCase()}" was not found. Please verify the code with your instructor.`);
      return;
    }

    if (!targetExam.isActive) {
      setError('This exam is currently closed or has been ended by the instructor.');
      return;
    }

    const scheduleInfo = getExamScheduleInfo(targetExam);
    if (scheduleInfo.isUpcoming) {
      setError(`This exam has not started yet. Scheduled to open at ${scheduleInfo.startTimeFormatted}.`);
      return;
    }
    if (scheduleInfo.isExpired) {
      setError(`This exam window closed on ${scheduleInfo.endTimeFormatted}. New attempts are no longer accepted.`);
      return;
    }

    const attemptInfo = getExamAttemptInfo(targetExam, submissions);
    if (attemptInfo.isFull) {
      setError('No more sheets are available for this exam.');
      return;
    }

    if (targetExam.singleAttemptOnly !== false && isExamAttemptedOnDevice(targetExam.id, targetExam.code)) {
      setError('You have already attempted this exam on this device. Only 1 attempt is permitted.');
      return;
    }

    if (!studentName.trim()) {
      setError('Please enter your Full Name to begin.');
      return;
    }

    localStorage.setItem('surya_student_name', studentName.trim());

    setCandidateDetails({
      name: studentName.trim(),
      rollNumber: studentRoll.trim() || undefined,
      email: studentEmail.trim() || undefined,
    });
    setInstructionExam(targetExam);
  };

  if (instructionExam && candidateDetails) {
    return (
      <Suspense
        fallback={
          <div className="flex-1 flex items-center justify-center p-12 text-xs font-mono text-muted-foreground gap-2">
            <Loader2 className="size-4 animate-spin" />
            <span>Preparing exam briefing...</span>
          </div>
        }
      >
        <WelcomeInstructionScreen
          exam={instructionExam}
          candidateDetails={candidateDetails}
          onProceedToExam={(finalDetails) => {
            onStartExam(instructionExam, finalDetails);
          }}
          onCancel={() => {
            setInstructionExam(null);
          }}
        />
      </Suspense>
    );
  }

  return (
    <div className="relative flex-1 flex flex-col justify-center overflow-hidden">
      {/* Vercel-style subtle grid backdrop */}
      <div className="vercel-grid-bg absolute inset-0 pointer-events-none [mask-image:radial-gradient(ellipse_at_center,black_40%,transparent_80%)]" />

      <div className="relative max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 space-y-8 sm:space-y-10 animate-in fade-in-0 slide-in-from-bottom-2 duration-300">
        {/* Hero Header */}
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <Badge variant="outline" className="px-3 py-1 rounded-full bg-background/80 backdrop-blur-xs gap-1.5 text-xs">
            <GraduationCap className="size-3.5" />
            <span>Student Examination Portal</span>
          </Badge>

          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-foreground leading-[1.1]">
            Assessments, verified in real time.
          </h1>
          <p className="text-xs sm:text-base text-muted-foreground max-w-lg mx-auto leading-relaxed">
            Enter your unique assessment code to launch your timed session, AI proctoring check, and instant scorecard.
          </p>
        </div>

        {/* Join Exam Card */}
        <div className="max-w-md mx-auto w-full">
          <Card className="shadow-lg dark:shadow-none bg-card/95 backdrop-blur-sm">
            <CardHeader className="pb-4 border-b border-border text-center">
              <div className="mx-auto mb-1 inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                <Terminal className="size-3.5" />
                <span>Join Exam Session</span>
              </div>
              <CardTitle className="text-lg">Enter Assessment Code</CardTitle>
              <CardDescription>
                Provided by your instructor or test coordinator
              </CardDescription>
            </CardHeader>

            <CardContent className="pt-5">
              <form onSubmit={handleStartExam} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="exam-code-input" className="uppercase tracking-wider text-[11px]">
                    Exam Code *
                  </Label>
                  <Input
                    id="exam-code-input"
                    type="text"
                    value={examCodeInput}
                    onChange={(e) => {
                      setExamCodeInput(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="e.g. REACT-101"
                    className="h-11 text-center font-mono text-base font-semibold uppercase tracking-widest placeholder:font-sans placeholder:tracking-normal placeholder:font-normal"
                  />
                </div>

                {/* Live Auto-Verified Exam Preview */}
                {matchedExam && (() => {
                  const schedule = getExamScheduleInfo(matchedExam);
                  const attemptInfo = getExamAttemptInfo(matchedExam, submissions);
                  return (
                    <div className="p-3.5 rounded-lg bg-secondary/70 border border-border text-xs space-y-2.5 animate-in fade-in-0 zoom-in-95 duration-200">
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <span className="font-semibold text-foreground flex items-center gap-1.5 min-w-0 flex-1">
                          <ShieldCheck className="size-4 text-emerald-500 shrink-0" />
                          <span className="truncate">{matchedExam.title}</span>
                        </span>
                        <Badge variant="outline" className="font-mono text-[10px] rounded-md shrink-0">
                          {matchedExam.code}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3" />
                          <span>{matchedExam.durationMinutes} Mins</span>
                        </span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1">
                          <FileText className="size-3" />
                          <span>{matchedExam.questions.length} MCQs</span>
                        </span>
                        <span>•</span>
                        <Badge
                          variant={matchedExam.enableAiProctoring === true ? 'destructive' : 'success'}
                          className="rounded-md text-[10px]"
                        >
                          {matchedExam.enableAiProctoring === true ? (
                            <>
                              <Lock className="size-2.5" />
                              <span>AI Proctored</span>
                            </>
                          ) : (
                            <>
                              <BookOpen className="size-2.5" />
                              <span>Standard Exam</span>
                            </>
                          )}
                        </Badge>
                      </div>

                      {(matchedExam.startTime || matchedExam.endTime || attemptInfo.maxCandidates !== null || (matchedExam.singleAttemptOnly !== false && isExamAttemptedOnDevice(matchedExam.id, matchedExam.code))) && (
                        <>
                          <Separator />
                          <div className="space-y-1.5 text-[11px]">
                            {(matchedExam.startTime || matchedExam.endTime) && (
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-muted-foreground flex items-center gap-1">
                                  <Calendar className="size-3" />
                                  <span>Schedule:</span>
                                </span>
                                {schedule.isUpcoming ? (
                                  <Badge variant="warning" className="rounded-md text-[10px]">
                                    Starts {schedule.startTimeFormatted}
                                  </Badge>
                                ) : schedule.isExpired ? (
                                  <Badge variant="destructive" className="rounded-md text-[10px]">
                                    Ended {schedule.endTimeFormatted}
                                  </Badge>
                                ) : (
                                  <Badge variant="success" className="rounded-md text-[10px]">
                                    <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    <span>Live (Ends {schedule.endTimeFormatted || 'Open'})</span>
                                  </Badge>
                                )}
                              </div>
                            )}

                            {attemptInfo.maxCandidates !== null && (
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-muted-foreground flex items-center gap-1">
                                  <Users className="size-3" />
                                  <span>Sheets:</span>
                                </span>
                                {attemptInfo.isFull ? (
                                  <Badge variant="destructive" className="rounded-md text-[10px]">
                                    Full ({attemptInfo.attemptedCount}/{attemptInfo.maxCandidates})
                                  </Badge>
                                ) : (
                                  <Badge variant="success" className="rounded-md text-[10px]">
                                    {attemptInfo.remainingSheets} available ({attemptInfo.attemptedCount}/{attemptInfo.maxCandidates})
                                  </Badge>
                                )}
                              </div>
                            )}

                            {matchedExam.singleAttemptOnly !== false && isExamAttemptedOnDevice(matchedExam.id, matchedExam.code) && (() => {
                              const past = getDeviceExamAttempt(matchedExam.id, matchedExam.code);
                              return (
                                <Alert variant="warning" className="p-2.5 flex items-center justify-between gap-2">
                                  <AlertCircle className="size-3.5 shrink-0" />
                                  <AlertDescription className="flex items-center justify-between w-full gap-2 text-[11px] font-medium">
                                    <span className="truncate">Already attempted on device</span>
                                    {past?.submissionId && (
                                      <Button
                                        type="button"
                                        size="xs"
                                        variant="outline"
                                        onClick={() => viewSubmissionScorecard(past.submissionId)}
                                        className="h-6 px-2 text-[10px] shrink-0"
                                      >
                                        Scorecard
                                      </Button>
                                    )}
                                  </AlertDescription>
                                </Alert>
                              );
                            })()}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })()}

                <div className="space-y-1.5">
                  <Label htmlFor="student-name-input" className="uppercase tracking-wider text-[11px]">
                    Student Full Name *
                  </Label>
                  <div className="relative">
                    <User className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <Input
                      id="student-name-input"
                      type="text"
                      value={studentName}
                      onChange={(e) => {
                        setStudentName(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder="Enter your full name"
                      className="pl-9"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="student-roll-input" className="text-[11px]">
                      Roll / ID (Optional)
                    </Label>
                    <Input
                      id="student-roll-input"
                      type="text"
                      value={studentRoll}
                      onChange={(e) => setStudentRoll(e.target.value)}
                      placeholder="e.g. CS-104"
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="student-email-input" className="text-[11px]">
                      Email (Optional)
                    </Label>
                    <Input
                      id="student-email-input"
                      type="email"
                      value={studentEmail}
                      onChange={(e) => setStudentEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="h-8 text-xs"
                    />
                  </div>
                </div>

                {error && (
                  <Alert variant="destructive" className="animate-in fade-in-0 duration-150">
                    <AlertCircle className="size-4" />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                {(() => {
                  const currentTarget = matchedExam || selectedExam;
                  if (currentTarget) {
                    const schedule = getExamScheduleInfo(currentTarget);
                    const attempts = getExamAttemptInfo(currentTarget, submissions);
                    if (currentTarget.singleAttemptOnly !== false && isExamAttemptedOnDevice(currentTarget.id, currentTarget.code)) {
                      const past = getDeviceExamAttempt(currentTarget.id, currentTarget.code);
                      return (
                        <div className="space-y-2">
                          <Button type="button" disabled variant="secondary" className="w-full h-10">
                            <Lock className="size-4" />
                            <span>Already Attempted (1 Attempt Limit)</span>
                          </Button>
                          {past?.submissionId && (
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => viewSubmissionScorecard(past.submissionId)}
                              className="w-full h-9 text-xs"
                            >
                              <CheckCircle2 className="size-4 text-emerald-500" />
                              <span>View Previous Scorecard</span>
                            </Button>
                          )}
                        </div>
                      );
                    }

                    if (attempts.isFull) {
                      return (
                        <Button type="submit" disabled variant="destructive" className="w-full h-10">
                          <AlertCircle className="size-4" />
                          <span>No more sheets are available</span>
                        </Button>
                      );
                    }
                    if (schedule.isUpcoming) {
                      return (
                        <Button type="submit" disabled variant="secondary" className="w-full h-10">
                          <Clock className="size-4" />
                          <span>Exam Starts at {schedule.startTimeFormatted}</span>
                        </Button>
                      );
                    }
                    if (schedule.isExpired) {
                      return (
                        <Button type="submit" disabled variant="secondary" className="w-full h-10">
                          <AlertCircle className="size-4" />
                          <span>Exam Window Closed</span>
                        </Button>
                      );
                    }
                  }

                  return (
                    <Button
                      type="submit"
                      disabled={isSearchingCode}
                      className="w-full h-10 font-semibold"
                    >
                      {isSearchingCode ? (
                        <>
                          <Loader2 className="size-4 animate-spin" />
                          <span>Looking up Exam in Cloud...</span>
                        </>
                      ) : (
                        <>
                          <span>Continue to Pre-Exam Briefing</span>
                          <ArrowRight className="size-4" />
                        </>
                      )}
                    </Button>
                  );
                })()}
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
