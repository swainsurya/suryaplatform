import React, { useMemo, useState } from 'react';
import {
  Users,
  Search,
  Filter,
  Eye,
  Trash2,
  CheckCircle2,
  XCircle,
  Award,
  TrendingUp,
  FileSpreadsheet,
  StopCircle,
  PlayCircle,
  PowerOff,
  ShieldAlert,
  Calendar,
  AlertTriangle,
} from 'lucide-react';
import { Exam, ExamSubmission } from '../../types/exam';
import { ScorecardDetailModal } from './ScorecardDetailModal';
import { useExamStore } from '../../store/useExamStore';
import { getExamAttemptInfo, getExamScheduleInfo } from '../../services/examUtils';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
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

interface ParticipantScorecardsProps {
  exams: Exam[];
  submissions: ExamSubmission[];
  onSubmissionsUpdated: () => void;
}

export const ParticipantScorecards: React.FC<ParticipantScorecardsProps> = ({
  exams,
  submissions,
  onSubmissionsUpdated,
}) => {
  const { deleteSubmission, endExam, reopenExam } = useExamStore();
  const [selectedExamId, setSelectedExamId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeModalSubmission, setActiveModalSubmission] = useState<ExamSubmission | null>(null);
  const [confirmEndExam, setConfirmEndExam] = useState<Exam | null>(null);
  const [confirmDeleteSub, setConfirmDeleteSub] = useState<ExamSubmission | null>(null);
  const [isEnding, setIsEnding] = useState<boolean>(false);

  const selectedExam = selectedExamId !== 'all' ? exams.find((e) => e.id === selectedExamId) : null;

  const handleEndExam = async (examId: string) => {
    setIsEnding(true);
    try {
      await endExam(examId);
      setConfirmEndExam(null);
      onSubmissionsUpdated();
    } finally {
      setIsEnding(false);
    }
  };

  const handleReopenExam = async (examId: string) => {
    await reopenExam(examId);
    onSubmissionsUpdated();
  };

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return submissions.filter((sub) => {
      const matchesExam = selectedExamId === 'all' || sub.examId === selectedExamId;
      if (!matchesExam) return false;
      if (!q) return true;
      return (
        sub.studentName.toLowerCase().includes(q) ||
        (sub.studentRollNumber && sub.studentRollNumber.toLowerCase().includes(q)) ||
        sub.examTitle.toLowerCase().includes(q)
      );
    });
  }, [submissions, selectedExamId, searchQuery]);

  const { totalAttempts, passedCount, passRate, avgPercentage, highestPercentage } = useMemo(() => {
    const total = filteredSubmissions.length;
    if (total === 0) {
      return { totalAttempts: 0, passedCount: 0, passRate: 0, avgPercentage: 0, highestPercentage: 0 };
    }
    let passed = 0;
    let sumPct = 0;
    let maxPct = 0;
    for (const s of filteredSubmissions) {
      if (s.isPassed) passed++;
      sumPct += s.percentage;
      if (s.percentage > maxPct) maxPct = s.percentage;
    }
    return {
      totalAttempts: total,
      passedCount: passed,
      passRate: (passed / total) * 100,
      avgPercentage: sumPct / total,
      highestPercentage: maxPct,
    };
  }, [filteredSubmissions]);

  const handleConfirmDelete = async () => {
    if (!confirmDeleteSub) return;
    await deleteSubmission(confirmDeleteSub.id);
    setConfirmDeleteSub(null);
    onSubmissionsUpdated();
  };

  const handleExportCSV = () => {
    if (filteredSubmissions.length === 0) return;

    const headers = [
      'Student Name',
      'Roll Number',
      'Exam Title',
      'Exam Code',
      'Score',
      'Max Marks',
      'Percentage',
      'Status',
      'Time Taken (s)',
      'Submitted At',
    ];
    const rows = filteredSubmissions.map((s) => [
      `"${s.studentName.replace(/"/g, '""')}"`,
      `"${(s.studentRollNumber || '').replace(/"/g, '""')}"`,
      `"${s.examTitle.replace(/"/g, '""')}"`,
      `"${s.examCode}"`,
      s.totalScore,
      s.maxScore,
      s.percentage.toFixed(1) + '%',
      s.isPassed ? 'PASSED' : 'FAILED',
      s.timeTakenSeconds,
      `"${new Date(s.submittedAt).toLocaleString()}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Exam_Scorecards_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const formatSeconds = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainder = secs % 60;
    return `${mins}m ${remainder < 10 ? '0' : ''}${remainder}s`;
  };

  return (
    <div className="space-y-5">
      {/* Analytics Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-[10px] sm:text-xs font-mono uppercase tracking-wider">Attempts</span>
            <Users className="size-4" />
          </div>
          <p className="text-2xl font-bold tabular-nums">{totalAttempts}</p>
          <span className="text-[11px] text-muted-foreground">Total submissions</span>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-[10px] sm:text-xs font-mono uppercase tracking-wider">Average</span>
            <TrendingUp className="size-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-bold tabular-nums">{avgPercentage.toFixed(1)}%</p>
          <span className="text-[11px] text-muted-foreground">Cohort mean</span>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-[10px] sm:text-xs font-mono uppercase tracking-wider">Pass Rate</span>
            <CheckCircle2 className="size-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {passRate.toFixed(1)}%
          </p>
          <span className="text-[11px] text-muted-foreground">
            {passedCount} of {totalAttempts} passed
          </span>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-[10px] sm:text-xs font-mono uppercase tracking-wider">Highest</span>
            <Award className="size-4 text-amber-500" />
          </div>
          <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
            {highestPercentage.toFixed(1)}%
          </p>
          <span className="text-[11px] text-muted-foreground">Top score</span>
        </Card>
      </div>

      {/* Filter & Export Bar */}
      <Card>
        <CardContent className="p-3 sm:p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row flex-1 items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search student name, roll ID, or exam..."
                className="pl-9 text-xs sm:text-sm"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-64 min-w-0">
              <Filter className="size-4 text-muted-foreground shrink-0" />
              <Select value={selectedExamId} onValueChange={setSelectedExamId}>
                <SelectTrigger className="text-xs min-w-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Exams ({submissions.length})</SelectItem>
                  {exams.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.title} ({e.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            disabled={filteredSubmissions.length === 0}
          >
            <FileSpreadsheet className="size-4" />
            <span>Export CSV</span>
          </Button>
        </CardContent>
      </Card>

      {/* Selected Exam Control Banner */}
      {selectedExam && (
        <Card className="animate-in fade-in-0 duration-200">
          <CardContent className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`size-10 rounded-lg border flex items-center justify-center shrink-0 ${
                  selectedExam.isActive
                    ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400'
                    : 'bg-secondary border-border text-muted-foreground'
                }`}
              >
                {selectedExam.isActive ? (
                  <PlayCircle className="size-5 animate-pulse" />
                ) : (
                  <PowerOff className="size-5" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="outline" className="font-mono text-[10px] rounded-md">
                    {selectedExam.code}
                  </Badge>
                  <h4 className="font-semibold text-sm truncate">{selectedExam.title}</h4>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground mt-1">
                  <span
                    className={`inline-flex items-center gap-1.5 font-medium ${
                      selectedExam.isActive ? 'text-emerald-600 dark:text-emerald-400' : ''
                    }`}
                  >
                    <span
                      className={`size-1.5 rounded-full ${
                        selectedExam.isActive ? 'bg-emerald-500 animate-ping' : 'bg-muted-foreground'
                      }`}
                    />
                    {selectedExam.isActive ? 'Live & In Session' : 'Ended'}
                  </span>
                  {selectedExam.endedAt && (
                    <span>
                      • Ended at{' '}
                      {new Date(selectedExam.endedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  )}
                  {(() => {
                    const attempts = getExamAttemptInfo(selectedExam, submissions);
                    const schedule = getExamScheduleInfo(selectedExam);
                    return (
                      <>
                        {attempts.maxCandidates !== null && (
                          <Badge variant={attempts.isFull ? 'destructive' : 'success'} className="rounded-md text-[10px]">
                            {attempts.isFull
                              ? `Full (${attempts.attemptedCount}/${attempts.maxCandidates})`
                              : `Sheets: ${attempts.remainingSheets}/${attempts.maxCandidates}`}
                          </Badge>
                        )}
                        {(selectedExam.startTime || selectedExam.endTime) && (
                          <span className="inline-flex items-center gap-1 text-[10px]">
                            <Calendar className="size-3" />
                            <span>
                              {schedule.startTimeFormatted || 'Now'} → {schedule.endTimeFormatted || 'Open'}
                            </span>
                          </span>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>

            {selectedExam.isActive ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => setConfirmEndExam(selectedExam)}
              >
                <StopCircle className="size-3.5" />
                <span>End Exam for All</span>
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleReopenExam(selectedExam.id)}
                className="text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
              >
                <PlayCircle className="size-3.5" />
                <span>Reopen Exam</span>
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Submissions Table & Mobile Cards */}
      <Card className="overflow-hidden">
        {filteredSubmissions.length === 0 ? (
          <div className="text-center py-12 px-4">
            <Users className="size-10 text-muted-foreground mx-auto mb-2" />
            <h4 className="text-sm font-semibold">No Participant Submissions Found</h4>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
              Share the exam link with students or preview an exam to populate participant scorecards.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="block md:hidden divide-y divide-border">
              {filteredSubmissions.map((sub) => (
                <div key={sub.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-semibold text-sm">{sub.studentName}</h4>
                      <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-muted-foreground font-mono">
                        <span>{sub.studentRollNumber || 'No ID'}</span>
                        <span>•</span>
                        <span>{sub.examCode}</span>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <Badge variant={sub.isPassed ? 'success' : 'destructive'} className="rounded-md text-[10px]">
                        {sub.isPassed ? (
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
                      {sub.isTerminatedByProctor && (
                        <Badge variant="destructive" className="rounded-md text-[9px]">
                          <ShieldAlert className="size-2.5" />
                          <span>DISQUALIFIED</span>
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="bg-secondary/60 p-2.5 rounded-lg border border-border flex items-center justify-between text-xs">
                    <div>
                      <span className="text-[10px] text-muted-foreground uppercase font-mono block">Score</span>
                      <span className="font-bold font-mono">
                        {sub.totalScore} / {sub.maxScore} ({sub.percentage.toFixed(0)}%)
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-muted-foreground uppercase font-mono block">Time</span>
                      <span className="font-mono">{formatSeconds(sub.timeTakenSeconds)}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] text-muted-foreground font-mono">
                      {new Date(sub.submittedAt).toLocaleDateString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => setActiveModalSubmission(sub)}
                      >
                        <Eye className="size-3.5" />
                        <span>View Scorecard</span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => setConfirmDeleteSub(sub)}
                        className="text-muted-foreground hover:text-red-500"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Exam</TableHead>
                    <TableHead>Score</TableHead>
                    <TableHead>Percentage</TableHead>
                    <TableHead>Result</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSubmissions.map((sub) => (
                    <TableRow key={sub.id} className="text-xs">
                      <TableCell className="whitespace-normal max-w-[180px]">
                        <div className="font-semibold text-foreground break-words">{sub.studentName}</div>
                        <div className="text-[11px] text-muted-foreground font-mono">
                          {sub.studentRollNumber || 'No ID'}
                        </div>
                      </TableCell>

                      <TableCell className="whitespace-normal max-w-[220px]">
                        <div className="font-medium text-foreground break-words">{sub.examTitle}</div>
                        <Badge variant="outline" className="font-mono text-[10px] rounded-md mt-0.5">
                          {sub.examCode}
                        </Badge>
                      </TableCell>

                      <TableCell>
                        <span className="font-bold font-mono text-sm">{sub.totalScore}</span>
                        <span className="text-muted-foreground font-mono"> / {sub.maxScore}</span>
                        <div className="text-[10px] text-muted-foreground">
                          {sub.correctCount} correct, {sub.wrongCount} wrong
                        </div>
                      </TableCell>

                      <TableCell>
                        <span className="font-mono font-semibold">{sub.percentage.toFixed(1)}%</span>
                        <Progress
                          value={Math.min(100, sub.percentage)}
                          className="w-16 h-1.5 mt-1"
                          indicatorClassName={sub.percentage >= 50 ? 'bg-emerald-500' : 'bg-red-500'}
                        />
                      </TableCell>

                      <TableCell>
                        <div className="flex flex-col gap-1 items-start">
                          <Badge variant={sub.isPassed ? 'success' : 'destructive'} className="rounded-md text-[10px]">
                            {sub.isPassed ? (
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

                          {sub.isTerminatedByProctor && (
                            <Badge variant="destructive" className="rounded-md text-[9px]">
                              <ShieldAlert className="size-2.5" />
                              <span>DISQUALIFIED</span>
                            </Badge>
                          )}

                          {!sub.isTerminatedByProctor && sub.violations && sub.violations.length > 0 && (
                            <span className="inline-flex items-center gap-1 text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                              <AlertTriangle className="size-3" />
                              <span>
                                {sub.violations.length} violation{sub.violations.length > 1 ? 's' : ''}
                              </span>
                            </span>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="font-mono text-muted-foreground">
                        {formatSeconds(sub.timeTakenSeconds)}
                      </TableCell>

                      <TableCell className="font-mono text-muted-foreground text-[11px]">
                        {new Date(sub.submittedAt).toLocaleDateString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </TableCell>

                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() => setActiveModalSubmission(sub)}
                          >
                            <Eye className="size-3.5" />
                            <span>Scorecard</span>
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => setConfirmDeleteSub(sub)}
                            className="text-muted-foreground hover:text-red-500"
                            title="Delete attempt"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </Card>

      {/* End Exam AlertDialog */}
      <AlertDialog open={Boolean(confirmEndExam)} onOpenChange={(o) => !o && setConfirmEndExam(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>End Exam Session?</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmEndExam && (
                <>
                  Ending <span className="font-mono font-semibold text-foreground">{confirmEndExam.code}</span> will auto-submit all active candidates immediately.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isEnding}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={isEnding}
              onClick={() => confirmEndExam && handleEndExam(confirmEndExam.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isEnding ? 'Ending...' : 'Yes, End Exam'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Scorecard AlertDialog */}
      <AlertDialog open={Boolean(confirmDeleteSub)} onOpenChange={(o) => !o && setConfirmDeleteSub(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Scorecard?</AlertDialogTitle>
            <AlertDialogDescription>
              Remove submission record for <strong>{confirmDeleteSub?.studentName}</strong>? This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {activeModalSubmission && (
        <ScorecardDetailModal
          submission={activeModalSubmission}
          exam={exams.find((e) => e.id === activeModalSubmission.examId)}
          onClose={() => setActiveModalSubmission(null)}
        />
      )}
    </div>
  );
};
