import React, { useEffect } from 'react';
import {
  Trophy,
  Clock,
  CheckCircle2,
  XCircle,
  MinusCircle,
  Printer,
  ArrowLeft,
  Award,
  AlertTriangle,
  ShieldAlert,
} from 'lucide-react';
import { ExamSubmission, Exam, Question, QuestionAnswer } from '../../types/exam';
import { cleanQuestionStatement } from '../../services/examUtils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

interface StudentScorecardProps {
  submission: ExamSubmission;
  exam: Exam;
  onGoHome: () => void;
}

export const StudentScorecard: React.FC<StudentScorecardProps> = ({
  submission,
  exam,
  onGoHome,
}) => {
  useEffect(() => {
    if (submission.isPassed) {
      import('canvas-confetti')
        .then(({ default: confetti }) => {
          confetti({
            particleCount: 100,
            spread: 70,
            origin: { y: 0.6 },
          });
        })
        .catch((e) => {
          console.error('Confetti animation error:', e);
        });
    }
  }, [submission.isPassed]);

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainder = secs % 60;
    return `${mins}m ${remainder < 10 ? '0' : ''}${remainder}s`;
  };

  const handlePrint = () => {
    window.print();
  };

  const accuracy =
    submission.attemptedCount > 0
      ? ((submission.correctCount / submission.attemptedCount) * 100).toFixed(0)
      : '0';

  return (
    <div className="max-w-4xl w-full mx-auto px-3 sm:px-6 py-6 sm:py-8 space-y-6 animate-in fade-in-0 slide-in-from-bottom-2 duration-300">
      {/* Top Controls */}
      <div className="no-print flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <Button type="button" variant="ghost" size="sm" onClick={onGoHome} className="justify-start sm:justify-center -ml-2">
          <ArrowLeft className="size-4" />
          <span>Exit to Student Home</span>
        </Button>

        <Button type="button" variant="outline" size="sm" onClick={handlePrint}>
          <Printer className="size-4" />
          <span>Print / PDF</span>
        </Button>
      </div>

      {/* Ended Early Notice */}
      {submission.isEndedByTeacher && (
        <Alert variant="warning">
          <AlertTriangle className="size-4" />
          <AlertTitle>Exam Concluded Early by Instructor</AlertTitle>
          <AlertDescription>
            The instructor ended this examination from the administration panel. Your recorded answers were evaluated automatically.
          </AlertDescription>
        </Alert>
      )}

      {/* Proctor Disqualification Notice */}
      {submission.isTerminatedByProctor && (
        <Alert variant="destructive">
          <ShieldAlert className="size-4" />
          <AlertTitle>Exam Terminated &amp; Flagged by AI Proctor</AlertTitle>
          <AlertDescription className="space-y-1.5">
            <p>
              {submission.terminationReason ||
                'This exam was automatically terminated due to exceeding allowed proctoring violations.'}
            </p>
            <Badge variant="destructive" className="font-mono rounded-md">
              Total Violations: {submission.totalViolations || submission.violations?.length || 0}
            </Badge>
          </AlertDescription>
        </Alert>
      )}

      {/* Main Hero Scorecard */}
      <Card className="relative overflow-hidden text-center">
        <div
          className={`h-1.5 w-full ${
            submission.isPassed ? 'bg-emerald-500' : 'bg-red-500'
          }`}
        />
        <CardContent className="p-6 sm:p-8 space-y-5">
          <div
            className={`size-16 rounded-2xl mx-auto flex items-center justify-center border shadow-xs transition-transform hover:scale-105 ${
              submission.isPassed
                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400'
                : 'bg-red-500/10 border-red-500/25 text-red-600 dark:text-red-400'
            }`}
          >
            {submission.isPassed ? (
              <Trophy className="size-8 animate-pulse-subtle" />
            ) : (
              <Award className="size-8" />
            )}
          </div>

          <div className="space-y-1">
            <span className="text-[11px] font-mono uppercase tracking-widest text-muted-foreground">
              {submission.examTitle}
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {submission.isPassed ? 'Congratulations! Assessment Passed' : 'Assessment Completed'}
            </h1>
            <p className="text-xs text-muted-foreground">
              Candidate: <strong className="text-foreground">{submission.studentName}</strong>
              {submission.studentRollNumber && ` • ID: ${submission.studentRollNumber}`}
            </p>
          </div>

          {/* Score Breakdown Box */}
          <div className="max-w-lg mx-auto grid grid-cols-1 xs:grid-cols-3 gap-4 p-4 rounded-xl bg-secondary/60 border border-border">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
                Marks Scored
              </span>
              <div className="text-2xl sm:text-3xl font-bold tabular-nums mt-0.5">
                {submission.totalScore}{' '}
                <span className="text-sm font-normal text-muted-foreground">/ {submission.maxScore}</span>
              </div>
            </div>

            <div className="border-t xs:border-t-0 xs:border-l border-border pt-3 xs:pt-0 xs:pl-4">
              <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
                Percentage
              </span>
              <div
                className={`text-2xl sm:text-3xl font-bold tabular-nums mt-0.5 ${
                  submission.isPassed ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                }`}
              >
                {submission.percentage.toFixed(1)}%
              </div>
            </div>

            <div className="border-t xs:border-t-0 xs:border-l border-border pt-3 xs:pt-0 xs:pl-4">
              <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
                Status
              </span>
              <div className="mt-1.5 flex justify-center">
                {submission.isPassed ? (
                  <Badge variant="success" className="rounded-md px-2.5 py-0.5 font-semibold">
                    <CheckCircle2 className="size-3" />
                    <span>QUALIFIED</span>
                  </Badge>
                ) : (
                  <Badge variant="destructive" className="rounded-md px-2.5 py-0.5 font-semibold">
                    <XCircle className="size-3" />
                    <span>NEEDS RETRY</span>
                  </Badge>
                )}
              </div>
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            Passing threshold: {exam.passingPercentage}% ({Math.ceil((exam.passingPercentage / 100) * submission.maxScore)} marks)
          </p>
        </CardContent>
      </Card>

      {/* 4 Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="p-4 text-center space-y-1">
          <Clock className="size-4 text-muted-foreground mx-auto" />
          <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
            Time Taken
          </span>
          <p className="text-lg font-bold tabular-nums">{formatTime(submission.timeTakenSeconds)}</p>
          <span className="text-[10px] text-muted-foreground">Limit: {exam.durationMinutes}m</span>
        </Card>

        <Card className="p-4 text-center space-y-1">
          <CheckCircle2 className="size-4 text-emerald-500 mx-auto" />
          <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
            Correct
          </span>
          <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {submission.correctCount}
          </p>
          <span className="text-[10px] text-muted-foreground">Accuracy: {accuracy}%</span>
        </Card>

        <Card className="p-4 text-center space-y-1">
          <XCircle className="size-4 text-red-500 mx-auto" />
          <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
            Wrong
          </span>
          <p className="text-lg font-bold text-red-600 dark:text-red-400 tabular-nums">
            {submission.wrongCount}
          </p>
          <span className="text-[10px] text-muted-foreground">
            {exam.negativeMarking > 0 ? `-${(submission.wrongCount * exam.negativeMarking).toFixed(2)} neg` : 'No penalty'}
          </span>
        </Card>

        <Card className="p-4 text-center space-y-1">
          <MinusCircle className="size-4 text-muted-foreground mx-auto" />
          <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
            Skipped
          </span>
          <p className="text-lg font-bold tabular-nums">{submission.skippedCount}</p>
          <span className="text-[10px] text-muted-foreground">Unattempted</span>
        </Card>
      </div>

      {/* Question Analysis & Answer Key */}
      <Card>
        <CardHeader className="border-b border-border flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4">
          <div>
            <CardTitle className="text-base">Detailed Question Analysis &amp; Solution Key</CardTitle>
            <CardDescription>
              Review your chosen answers alongside verified answers and explanations.
            </CardDescription>
          </div>
          <Badge variant="secondary" className="font-mono rounded-md">
            {exam.questions.length} Questions
          </Badge>
        </CardHeader>

        <CardContent className="pt-5 space-y-4">
          {(submission.answers && submission.answers.length > 0
            ? submission.answers
                .map((ans) => {
                  const q = exam.questions.find((item) => item.id === ans.questionId);
                  return q ? { question: q, answerRecord: ans } : null;
                })
                .filter((entry): entry is { question: Question; answerRecord: QuestionAnswer } => Boolean(entry))
            : exam.questions.map((q) => ({
                question: q,
                answerRecord: submission.answers.find((a) => a.questionId === q.id),
              }))
          ).map(({ question, answerRecord }, qIdx) => {
            const userChoiceIdx = answerRecord?.selectedOptionIndex ?? null;
            const isUnattempted = userChoiceIdx === null;
            const isCorrect = answerRecord?.isCorrect ?? false;

            return (
              <div
                key={question.id}
                className={`p-4 rounded-xl border text-xs space-y-3 transition-colors ${
                  isCorrect
                    ? 'border-emerald-500/30 bg-emerald-500/5'
                    : isUnattempted
                    ? 'border-border bg-secondary/40'
                    : 'border-red-500/30 bg-red-500/5'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 flex-1">
                    <span
                      className={`size-6 rounded-md text-xs font-mono font-bold flex items-center justify-center shrink-0 ${
                        isCorrect
                          ? 'bg-emerald-600 text-white'
                          : isUnattempted
                          ? 'bg-secondary text-muted-foreground border border-border'
                          : 'bg-red-600 text-white'
                      }`}
                    >
                      {qIdx + 1}
                    </span>
                    <p className="font-medium text-foreground text-xs sm:text-sm leading-snug">
                      {cleanQuestionStatement(question.questionText)}
                    </p>
                  </div>

                  <Badge
                    variant={isCorrect ? 'success' : isUnattempted ? 'secondary' : 'destructive'}
                    className="rounded-md font-mono shrink-0"
                  >
                    {isCorrect ? `+${question.marks} Pts` : isUnattempted ? 'Skipped' : '0 Pts'}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:pl-8">
                  {question.options.map((opt, optIdx) => {
                    const isCorrectAnswer = question.correctOptionIndex === optIdx;
                    const isUserPick = userChoiceIdx === optIdx;

                    return (
                      <div
                        key={optIdx}
                        className={`p-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                          isCorrectAnswer
                            ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-800 dark:text-emerald-200 font-medium'
                            : isUserPick && !isCorrectAnswer
                            ? 'bg-red-500/10 border-red-500/30 text-red-800 dark:text-red-200 line-through'
                            : 'bg-background border-border text-muted-foreground'
                        }`}
                      >
                        <div className="flex items-start gap-2 min-w-0 flex-1">
                          <span className="font-mono text-muted-foreground font-semibold shrink-0">
                            {String.fromCharCode(65 + optIdx)}.
                          </span>
                          <span className="break-words min-w-0">{opt}</span>
                        </div>

                        <div className="flex items-center flex-wrap justify-end gap-1 shrink-0">
                          {isUserPick && (
                            <Badge variant={isCorrectAnswer ? 'success' : 'destructive'} className="text-[10px] rounded-sm px-1.5 py-0">
                              Your Pick
                            </Badge>
                          )}
                          {isCorrectAnswer && (
                            <Badge variant="success" className="text-[10px] rounded-sm px-1.5 py-0 bg-emerald-600 text-white border-transparent">
                              <CheckCircle2 className="size-2.5" />
                              <span>Correct</span>
                            </Badge>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {question.explanation && (
                  <div className="sm:pl-8">
                    <div className="p-2.5 rounded-lg bg-background border border-border text-[11px] text-muted-foreground">
                      <strong className="text-foreground">Explanation: </strong>
                      {question.explanation}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
};
