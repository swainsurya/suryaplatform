import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Printer,
  CheckCircle2,
  XCircle,
  Clock,
  Calendar,
  User,
  Hash,
  FileCheck2,
  AlertTriangle,
  ShieldAlert,
  Eye,
  Users,
  Camera,
  Maximize,
  Mic,
  Columns2,
} from 'lucide-react';
import { ExamSubmission, Exam, Question, QuestionAnswer } from '../../types/exam';
import { cleanQuestionStatement } from '../../services/examUtils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface ScorecardDetailModalProps {
  submission: ExamSubmission;
  exam?: Exam;
  onClose: () => void;
}

export const ScorecardDetailModal: React.FC<ScorecardDetailModalProps> = ({
  submission,
  exam,
  onClose,
}) => {
  const [enlargedSnapshot, setEnlargedSnapshot] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState<number>(20);
  const scrollViewportRef = useRef<HTMLDivElement | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  const questionItems = useMemo(() => {
    if (!exam) return [];
    const questionMap = new Map<string, Question>();
    for (const q of exam.questions) {
      questionMap.set(q.id, q);
    }

    if (submission.answers && submission.answers.length > 0) {
      const items: { question: Question; cleanedText: string; studentAns?: QuestionAnswer }[] = [];
      for (const ans of submission.answers) {
        const q = questionMap.get(ans.questionId);
        if (q) {
          items.push({
            question: q,
            cleanedText: cleanQuestionStatement(q.questionText),
            studentAns: ans,
          });
        }
      }
      return items;
    }

    const answerMap = new Map<string, QuestionAnswer>();
    for (const a of submission.answers) {
      answerMap.set(a.questionId, a);
    }
    return exam.questions.map((q) => ({
      question: q,
      cleanedText: cleanQuestionStatement(q.questionText),
      studentAns: answerMap.get(q.id),
    }));
  }, [exam, submission.answers]);

  const visibleQuestions = useMemo(
    () => questionItems.slice(0, visibleCount),
    [questionItems, visibleCount]
  );

  useEffect(() => {
    const sentinel = loadMoreRef.current;
    const root = scrollViewportRef.current;
    if (!sentinel || !root || visibleCount >= questionItems.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(questionItems.length, prev + 20));
        }
      },
      { root, rootMargin: '250px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [visibleCount, questionItems.length]);

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainder = secs % 60;
    return `${mins}m ${remainder < 10 ? '0' : ''}${remainder}s`;
  };

  const handlePrint = () => {
    if (visibleCount < questionItems.length) {
      setVisibleCount(questionItems.length);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => window.print());
      });
      return;
    }
    window.print();
  };

  return (
    <>
      <Dialog open onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="sm:max-w-3xl p-0 overflow-hidden gap-0 flex flex-col max-h-[90vh] shadow-lg">
          {/* Header */}
          <div className="no-print shrink-0 p-4 sm:p-5 bg-secondary/60 border-b border-border flex items-center justify-between gap-2 sm:gap-3 pr-11 sm:pr-12">
            <div className="flex items-center gap-3 min-w-0">
              <div className="size-9 rounded-xl bg-background border border-border flex items-center justify-center shrink-0 shadow-2xs">
                <FileCheck2 className="size-4 text-foreground" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <DialogTitle className="text-base text-foreground">Participant Scorecard</DialogTitle>
                  <Badge variant={submission.isPassed ? 'success' : 'destructive'} className="rounded-md text-[10px] px-1.5 py-0">
                    {submission.percentage.toFixed(0)}%
                  </Badge>
                </div>
                <DialogDescription className="text-xs text-muted-foreground truncate font-mono mt-0.5">
                  {submission.examTitle} ({submission.examCode})
                </DialogDescription>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={handlePrint}
              className="shrink-0 bg-background"
            >
              <Printer className="size-3.5" />
              <span className="hidden xs:inline">Print</span>
            </Button>
          </div>

          <div
            ref={scrollViewportRef}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain will-change-scroll transform-gpu"
          >
            <div className="p-5 sm:p-6 space-y-5">
              {submission.isTerminatedByProctor && (
                <Alert variant="destructive">
                  <ShieldAlert className="size-4" />
                  <AlertTitle className="uppercase tracking-wide">
                    Candidate Disqualified by AI Proctor
                  </AlertTitle>
                  <AlertDescription className="space-y-1.5">
                    <p>
                      {submission.terminationReason ||
                        'Candidate exceeded the maximum allowed AI proctoring violations.'}
                    </p>
                    <Badge variant="destructive" className="font-mono rounded-md">
                      Total Violations: {submission.totalViolations || submission.violations?.length || 0}
                    </Badge>
                  </AlertDescription>
                </Alert>
              )}

              {submission.isEndedByTeacher && (
                <Alert variant="warning">
                  <AlertTriangle className="size-4" />
                  <AlertDescription>
                    This exam session was concluded early by the instructor. Answers were auto-submitted.
                  </AlertDescription>
                </Alert>
              )}

              {/* Student & Exam Meta */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-4 rounded-xl bg-secondary/50 border border-border text-xs">
                <div>
                  <span className="text-muted-foreground block mb-0.5 text-[10px] font-mono uppercase">
                    Student
                  </span>
                  <p className="font-semibold flex items-center gap-1.5 truncate">
                    <User className="size-3.5 text-muted-foreground shrink-0" />
                    <span className="truncate">{submission.studentName}</span>
                  </p>
                </div>

                <div>
                  <span className="text-muted-foreground block mb-0.5 text-[10px] font-mono uppercase">
                    Roll / ID
                  </span>
                  <p className="font-mono font-medium flex items-center gap-1.5 truncate">
                    <Hash className="size-3.5 text-muted-foreground shrink-0" />
                    <span className="truncate">{submission.studentRollNumber || 'N/A'}</span>
                  </p>
                </div>

                <div>
                  <span className="text-muted-foreground block mb-0.5 text-[10px] font-mono uppercase">
                    Submitted
                  </span>
                  <p className="font-mono flex items-center gap-1.5">
                    <Calendar className="size-3.5 text-muted-foreground shrink-0" />
                    <span>
                      {new Date(submission.submittedAt).toLocaleDateString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </p>
                </div>

                <div>
                  <span className="text-muted-foreground block mb-0.5 text-[10px] font-mono uppercase">
                    Time Taken
                  </span>
                  <p className="font-mono flex items-center gap-1.5">
                    <Clock className="size-3.5 text-muted-foreground shrink-0" />
                    <span>{formatTime(submission.timeTakenSeconds)}</span>
                  </p>
                </div>
              </div>

              {/* Score Summary Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="p-3 rounded-xl bg-secondary/50 border border-border">
                  <span className="text-[10px] font-mono uppercase text-muted-foreground block">
                    Score
                  </span>
                  <p className="text-xl font-bold font-mono mt-0.5">
                    {submission.totalScore}{' '}
                    <span className="text-xs font-normal text-muted-foreground">/ {submission.maxScore}</span>
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-secondary/50 border border-border">
                  <span className="text-[10px] font-mono uppercase text-muted-foreground block">
                    Percentage
                  </span>
                  <p className="text-xl font-bold font-mono mt-0.5">
                    {submission.percentage.toFixed(1)}%
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-secondary/50 border border-border">
                  <span className="text-[10px] font-mono uppercase text-muted-foreground block">
                    Correct / Wrong
                  </span>
                  <p className="text-xl font-bold font-mono mt-0.5">
                    <span className="text-emerald-600 dark:text-emerald-400">{submission.correctCount}</span>{' '}
                    <span className="text-xs text-muted-foreground">/</span>{' '}
                    <span className="text-red-600 dark:text-red-400">{submission.wrongCount}</span>
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-secondary/50 border border-border flex flex-col items-center justify-center">
                  <span className="text-[10px] font-mono uppercase text-muted-foreground block mb-1">
                    Result
                  </span>
                  <Badge variant={submission.isPassed ? 'success' : 'destructive'} className="rounded-md">
                    {submission.isPassed ? (
                      <>
                        <CheckCircle2 className="size-3" />
                        <span>PASSED</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="size-3" />
                        <span>FAILED</span>
                      </>
                    )}
                  </Badge>
                </div>
              </div>

              {/* AI Proctoring Audit Log */}
              {submission.violations && submission.violations.length > 0 && (
                <div className="space-y-2.5 p-4 rounded-xl bg-secondary/40 border border-border">
                  <div className="flex items-center justify-between pb-2 border-b border-border">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="size-4 text-red-500" />
                      <span className="font-semibold text-xs sm:text-sm">
                        AI Proctoring Audit Log ({submission.violations.length})
                      </span>
                    </div>
                    <Badge variant="destructive" className="font-mono text-[10px] rounded-md">
                      Integrity Review
                    </Badge>
                  </div>

                  <div className="space-y-2">
                    {submission.violations.map((violation, vIdx) => {
                      let badgeVariant: 'warning' | 'destructive' | 'info' = 'warning';
                      let icon = <AlertTriangle className="size-3.5 text-amber-500" />;

                      if (violation.type === 'MULTIPLE_FACES') {
                        badgeVariant = 'destructive';
                        icon = <Users className="size-3.5 text-red-500" />;
                      } else if (violation.type === 'NO_FACE') {
                        badgeVariant = 'warning';
                        icon = <Eye className="size-3.5 text-amber-500" />;
                      } else if (violation.type === 'LOOKING_AWAY') {
                        badgeVariant = 'info';
                        icon = <Camera className="size-3.5 text-[#0070f3]" />;
                      } else if (
                        violation.type === 'SCREENSHOT_ATTEMPT' ||
                        violation.type === 'SCREEN_RECORDING_DETECTED'
                      ) {
                        badgeVariant = 'destructive';
                        icon = <ShieldAlert className="size-3.5 text-red-500" />;
                      } else if (violation.type === 'FULLSCREEN_EXIT') {
                        badgeVariant = 'warning';
                        icon = <Maximize className="size-3.5 text-amber-500" />;
                      } else if (violation.type === 'AUDIO_DETECTED') {
                        badgeVariant = 'info';
                        icon = <Mic className="size-3.5 text-[#0070f3]" />;
                      } else if (violation.type === 'SPLIT_SCREEN_DETECTED') {
                        badgeVariant = 'destructive';
                        icon = <Columns2 className="size-3.5 text-red-500" />;
                      }

                      return (
                        <div
                          key={violation.id || vIdx}
                          className="p-2.5 rounded-lg bg-background border border-border flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="p-1.5 rounded-md bg-secondary shrink-0">{icon}</div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <Badge variant={badgeVariant} className="rounded text-[10px] font-mono">
                                  {violation.type}
                                </Badge>
                                <span className="text-[10px] text-muted-foreground font-mono">
                                  {violation.timestamp}
                                </span>
                              </div>
                              <p className="text-xs text-foreground mt-0.5 leading-snug break-words">
                                {violation.message}
                              </p>
                            </div>
                          </div>

                          {violation.snapshotDataUrl && (
                            <button
                              type="button"
                              onClick={() => setEnlargedSnapshot(violation.snapshotDataUrl || null)}
                              className="shrink-0 group relative cursor-pointer"
                              title="View full photo evidence"
                            >
                              <img
                                src={violation.snapshotDataUrl}
                                alt="Proctor evidence"
                                loading="lazy"
                                decoding="async"
                                className="w-12 h-9 rounded object-cover border border-border group-hover:ring-2 group-hover:ring-ring transition-all"
                              />
                              <div className="absolute inset-0 bg-black/50 rounded opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-[9px] font-semibold transition-opacity">
                                View
                              </div>
                            </button>
                          )}
                        </div>
                      );
                    })}
                    {visibleCount < questionItems.length && (
                      <div
                        ref={loadMoreRef}
                        className="no-print py-3 flex items-center justify-center gap-3 text-xs text-muted-foreground"
                      >
                        <span>
                          Showing {visibleCount} of {questionItems.length} questions
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => setVisibleCount(questionItems.length)}
                        >
                          Show All
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Question-by-Question Review */}
              <div className="space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-border">
                  <h4 className="text-xs sm:text-sm font-semibold">
                    Question Responses &amp; Grading
                  </h4>
                  <span className="text-[11px] font-mono text-muted-foreground">
                    {submission.answers.length} Questions
                  </span>
                </div>

                {exam ? (
                  <div className="space-y-3">
                    {visibleQuestions.map(({ question, cleanedText, studentAns }, qIdx) => {
                      const selectedIdx = studentAns?.selectedOptionIndex ?? null;
                      const isUnanswered = selectedIdx === null;
                      const isCorrect = studentAns?.isCorrect ?? false;

                      return (
                        <div
                          key={question.id}
                          className={`p-3.5 rounded-xl border text-xs space-y-2.5 [contain:layout_style_paint] ${
                            isCorrect
                              ? 'border-emerald-500/30 bg-emerald-500/5'
                              : isUnanswered
                              ? 'border-border bg-secondary/40'
                              : 'border-red-500/30 bg-red-500/5'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="flex items-start gap-2 flex-1">
                              <span
                                className={`size-5 rounded text-[10px] font-mono font-bold flex items-center justify-center shrink-0 ${
                                  isCorrect
                                    ? 'bg-emerald-600 text-white'
                                    : isUnanswered
                                    ? 'bg-secondary text-muted-foreground border border-border'
                                    : 'bg-red-600 text-white'
                                }`}
                              >
                                {qIdx + 1}
                              </span>
                              <p className="font-medium leading-snug text-xs sm:text-sm">
                                {cleanedText}
                              </p>
                            </div>

                            <Badge
                              variant={isCorrect ? 'success' : isUnanswered ? 'secondary' : 'destructive'}
                              className="font-mono rounded-md shrink-0"
                            >
                              {studentAns?.marksAwarded ?? 0} / {question.marks}
                            </Badge>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:pl-7">
                            {question.options.map((opt, optIdx) => {
                              const isKeyCorrect = question.correctOptionIndex === optIdx;
                              const wasChosenByStudent = selectedIdx === optIdx;

                              return (
                                <div
                                  key={optIdx}
                                  className={`p-2 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                                    isKeyCorrect
                                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 font-medium'
                                      : wasChosenByStudent && !isKeyCorrect
                                      ? 'border-red-500/30 bg-red-500/10 text-red-800 dark:text-red-200 line-through'
                                      : 'border-border bg-background text-muted-foreground'
                                  }`}
                                >
                                  <div className="flex items-start gap-1.5 min-w-0 flex-1">
                                    <span className="font-mono font-semibold opacity-70 shrink-0">
                                      {String.fromCharCode(65 + optIdx)}.
                                    </span>
                                    <span className="break-words min-w-0">{opt}</span>
                                  </div>

                                  <div className="flex items-center flex-wrap justify-end gap-1 shrink-0">
                                    {wasChosenByStudent && (
                                      <Badge variant="secondary" className="text-[9px] rounded-sm px-1.5 py-0">
                                        Picked
                                      </Badge>
                                    )}
                                    {isKeyCorrect && (
                                      <Badge variant="success" className="text-[9px] rounded-sm px-1.5 py-0 bg-emerald-600 text-white border-transparent">
                                        Correct
                                      </Badge>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {question.explanation && (
                            <div className="sm:pl-7 text-[11px] text-muted-foreground italic bg-background p-2 rounded-lg border border-border">
                              <strong>Note:</strong> {question.explanation}
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {visibleCount < questionItems.length && (
                      <div
                        ref={loadMoreRef}
                        className="no-print py-3 flex items-center justify-center gap-3 text-xs text-muted-foreground"
                      >
                        <span>
                          Showing {visibleCount} of {questionItems.length} questions
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => setVisibleCount(questionItems.length)}
                        >
                          Show All
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {submission.answers.map((ans, idx) => (
                      <div
                        key={idx}
                        className="p-3 bg-secondary/50 rounded-lg border border-border text-xs flex justify-between"
                      >
                        <span>Question #{idx + 1}</span>
                        <span className={ans.isCorrect ? 'text-emerald-500 font-semibold' : 'text-red-500'}>
                          {ans.isCorrect ? 'Correct (+1)' : 'Incorrect (0)'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <DialogFooter className="no-print shrink-0 p-4 bg-secondary/40 border-t border-border">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Close Scorecard
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Enlarged Photo Evidence Dialog */}
      <Dialog open={Boolean(enlargedSnapshot)} onOpenChange={(o) => !o && setEnlargedSnapshot(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-sm">
              <Camera className="size-4" />
              <span>AI Proctor Snapshot Evidence</span>
            </DialogTitle>
          </DialogHeader>
          {enlargedSnapshot && (
            <div className="rounded-lg overflow-hidden bg-black flex items-center justify-center aspect-[4/3] border border-border">
              <img
                src={enlargedSnapshot}
                alt="Enlarged proctor evidence"
                className="w-full h-full object-contain -scale-x-100"
              />
            </div>
          )}
          <DialogFooter>
            <Button type="button" size="sm" onClick={() => setEnlargedSnapshot(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
