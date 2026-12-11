import React, { Suspense, lazy, useState } from 'react';
import {
  Plus,
  BookOpen,
  Users,
  Clock,
  Share2,
  Edit3,
  Trash2,
  Copy,
  Check,
  ExternalLink,
  Layers,
  Award,
  Sparkles,
  Database,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  StopCircle,
  PlayCircle,
  PowerOff,
  ShieldCheck,
  Calendar,
  Lock,
  Radio,
  X,
  Loader2,
} from 'lucide-react';
import { Exam, ExamSubmission } from '../../types/exam';
import { useExamStore } from '../../store/useExamStore';

const ExamEditor = lazy(() =>
  import('./ExamEditor').then((m) => ({ default: m.ExamEditor }))
);
const ParticipantScorecards = lazy(() =>
  import('./ParticipantScorecards').then((m) => ({ default: m.ParticipantScorecards }))
);
const LiveAttendanceMonitor = lazy(() =>
  import('./LiveAttendanceMonitor').then((m) => ({ default: m.LiveAttendanceMonitor }))
);

function TabFallback() {
  return (
    <div className="py-16 flex items-center justify-center gap-2 text-xs font-mono text-muted-foreground">
      <Loader2 className="size-4 animate-spin" />
      <span>Loading module...</span>
    </div>
  );
}
import { testFirestoreConnection } from '../../services/firebase';
import { getExamAttemptInfo, getExamScheduleInfo } from '../../services/examUtils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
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
import { Label } from '@/components/ui/label';

interface TeacherDashboardProps {
  exams: Exam[];
  submissions: ExamSubmission[];
  onRefreshData: () => void;
  onStudentPortalPreview: (examCode: string) => void;
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({
  exams,
  submissions,
  onRefreshData,
  onStudentPortalPreview,
}) => {
  const { saveExam, deleteExam, endExam, reopenExam, liveSessions, teacherUser } = useExamStore();

  const [activeTab, setActiveTab] = useState<'exams' | 'submissions' | 'live' | 'editor'>('exams');
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [shareModalExam, setShareModalExam] = useState<Exam | null>(null);
  const [confirmEndExam, setConfirmEndExam] = useState<Exam | null>(null);
  const [confirmDeleteExam, setConfirmDeleteExam] = useState<Exam | null>(null);
  const [isEndingExam, setIsEndingExam] = useState<boolean>(false);
  const [dbTestStatus, setDbTestStatus] = useState<{
    testing: boolean;
    message: string;
    connected?: boolean;
    details?: string;
  } | null>(null);

  const activeExamsCount = exams.filter((e) => e.isActive && !e.isEnded).length;

  const handleEndExam = async (examId: string) => {
    setIsEndingExam(true);
    try {
      await endExam(examId);
      setConfirmEndExam(null);
      onRefreshData();
    } finally {
      setIsEndingExam(false);
    }
  };

  const handleReopenExam = async (examId: string) => {
    await reopenExam(examId);
    onRefreshData();
  };

  const handleTestDatabase = async () => {
    setDbTestStatus({ testing: true, message: 'Testing connection to Firebase Firestore...' });
    const result = await testFirestoreConnection();
    setDbTestStatus({
      testing: false,
      message: result.message,
      connected: result.connected,
      details: result.details,
    });
  };

  const handleCreateNew = () => {
    setEditingExam(null);
    setActiveTab('editor');
  };

  const handleEdit = (exam: Exam) => {
    setEditingExam(exam);
    setActiveTab('editor');
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteExam) return;
    await deleteExam(confirmDeleteExam.id);
    setConfirmDeleteExam(null);
    onRefreshData();
  };

  const handleToggleStatus = async (exam: Exam) => {
    const updated = { ...exam, isActive: !exam.isActive };
    await saveExam(updated);
    onRefreshData();
  };

  const handleToggleProctoring = async (exam: Exam) => {
    const nextState = !exam.enableAiProctoring;
    const updated: Exam = {
      ...exam,
      enableAiProctoring: nextState,
      maxViolationsAllowed: exam.maxViolationsAllowed || 3,
    };
    await saveExam(updated);
    onRefreshData();
  };

  const getExamLink = (code: string) => {
    const isLocalhost =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const baseUrl = isLocalhost ? 'https://suryaplatform.vercel.app' : window.location.origin;
    return `${baseUrl}/?exam=${encodeURIComponent(code)}`;
  };

  const handleCopyLink = (code: string) => {
    const link = getExamLink(code);
    navigator.clipboard.writeText(link);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2500);
  };

  const handleSaveSuccess = (savedExam: Exam) => {
    onRefreshData();
    setActiveTab('exams');
    setShareModalExam(savedExam);
  };

  return (
    <div className="max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 animate-in fade-in-0 duration-200">
      {/* Vercel-style Monochrome Studio Header */}
      <Card className="relative overflow-hidden bg-zinc-950 text-zinc-50 border-zinc-800">
        <div className="vercel-grid-bg absolute inset-0 opacity-20 pointer-events-none" />
        <CardContent className="relative z-10 p-5 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="border-zinc-700 bg-zinc-900/90 text-zinc-300 gap-1.5">
                <Sparkles className="size-3" />
                <span>Teacher Studio</span>
              </Badge>
              {teacherUser && (
                <Badge variant="outline" className="border-zinc-800 bg-zinc-900/60 text-zinc-400 font-mono text-[10px]">
                  {teacherUser.displayName || teacherUser.email}
                </Badge>
              )}
              <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-300 font-mono text-[10px] gap-1.5">
                <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>
                  {activeExamsCount > 0 ? `${activeExamsCount} Active` : 'All Closed'}
                </span>
              </Badge>
              {liveSessions.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('live')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 text-[11px] font-medium hover:bg-emerald-500/25 transition-colors cursor-pointer"
                >
                  <Radio className="size-3 animate-pulse" />
                  <span>{liveSessions.length} Attending Live</span>
                </button>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Exam Administration &amp; Telemetry
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl">
              Build MCQs from text or PDFs, enforce AI proctoring, distribute links, and audit candidate analytics synced with Firestore.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleTestDatabase}
              disabled={dbTestStatus?.testing}
              className="border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800 hover:text-white"
            >
              {dbTestStatus?.testing ? (
                <RefreshCw className="size-3.5 animate-spin" />
              ) : (
                <Database className="size-3.5" />
              )}
              <span>{dbTestStatus?.testing ? 'Testing...' : 'Test DB Sync'}</span>
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={handleCreateNew}
              className="bg-white text-black hover:bg-zinc-200 font-semibold"
            >
              <Plus className="size-4" />
              <span>Create New Exam</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* DB Diagnostic Alert */}
      {dbTestStatus && (
        <Alert variant={dbTestStatus.connected ? 'success' : 'warning'} className="animate-in fade-in-0 duration-200">
          {dbTestStatus.connected ? (
            <CheckCircle2 className="size-4" />
          ) : (
            <AlertTriangle className="size-4" />
          )}
          <div className="flex items-start justify-between gap-3 w-full">
            <div className="space-y-1">
              <AlertTitle>{dbTestStatus.message}</AlertTitle>
              {dbTestStatus.details && (
                <AlertDescription className="font-mono text-[11px] bg-background/70 p-2 rounded border border-border">
                  {dbTestStatus.details}
                </AlertDescription>
              )}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => setDbTestStatus(null)}
            >
              <X className="size-3.5" />
            </Button>
          </div>
        </Alert>
      )}

      {/* Primary Navigation Tabs OR Editor */}
      {activeTab === 'editor' ? (
        <Suspense fallback={<TabFallback />}>
          <ExamEditor
            initialExam={editingExam}
            onSaveSuccess={handleSaveSuccess}
            onCancel={() => setActiveTab('exams')}
          />
        </Suspense>
      ) : (
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as 'exams' | 'submissions' | 'live')}
        >
          <TabsList className="w-full sm:w-auto h-10 justify-start sm:justify-center">
            <TabsTrigger value="exams" className="h-8 px-2.5 sm:px-3 text-xs sm:text-sm shrink-0">
              <BookOpen className="size-3.5" />
              <span>All Exams ({exams.length})</span>
            </TabsTrigger>
            <TabsTrigger value="submissions" className="h-8 px-2.5 sm:px-3 text-xs sm:text-sm shrink-0">
              <Users className="size-3.5" />
              <span>Scorecards ({submissions.length})</span>
            </TabsTrigger>
            <TabsTrigger value="live" className="h-8 px-2.5 sm:px-3 text-xs sm:text-sm shrink-0">
              <Radio className={`size-3.5 ${liveSessions.length > 0 ? 'text-emerald-500 animate-pulse' : ''}`} />
              <span>Live Attending</span>
              <Badge
                variant={liveSessions.length > 0 ? 'success' : 'secondary'}
                className="ml-1 px-1.5 py-0 text-[10px] font-mono"
              >
                {liveSessions.length}
              </Badge>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="live">
            <Suspense fallback={<TabFallback />}>
              <LiveAttendanceMonitor />
            </Suspense>
          </TabsContent>

          <TabsContent value="submissions">
            <Suspense fallback={<TabFallback />}>
              <ParticipantScorecards
                exams={exams}
                submissions={submissions}
                onSubmissionsUpdated={onRefreshData}
              />
            </Suspense>
          </TabsContent>

          <TabsContent value="exams" className="space-y-5">
            {exams.length === 0 ? (
              <Card className="border-dashed p-10 text-center">
                <BookOpen className="size-10 text-muted-foreground mx-auto mb-3" />
                <h3 className="text-base font-semibold">No Exams Created Yet</h3>
                <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto mb-5">
                  Create your first assessment manually, paste questions from text, or extract them from PDFs.
                </p>
                <Button type="button" size="sm" onClick={handleCreateNew}>
                  <Plus className="size-4" />
                  <span>Create Your First Exam</span>
                </Button>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {exams.map((exam) => {
                  const examSubmissions = submissions.filter((s) => s.examId === exam.id);
                  const schedule = getExamScheduleInfo(exam);
                  const attemptInfo = getExamAttemptInfo(exam, examSubmissions);
                  const liveCountForExam = liveSessions.filter(
                    (s) => s.examId === exam.id || s.examCode === exam.code
                  ).length;
                  const avgScore =
                    examSubmissions.length > 0
                      ? (
                          examSubmissions.reduce((sum, s) => sum + s.percentage, 0) /
                          examSubmissions.length
                        ).toFixed(0)
                      : null;

                  return (
                    <Card
                      key={exam.id}
                      className="flex flex-col justify-between overflow-hidden hover:border-foreground/25 transition-all group"
                    >
                      <CardHeader className="p-5 pb-3 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Badge variant="outline" className="font-mono text-[10px] rounded-md">
                              {exam.code}
                            </Badge>
                            {liveCountForExam > 0 && (
                              <button
                                type="button"
                                onClick={() => setActiveTab('live')}
                                className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 cursor-pointer"
                              >
                                <span className="size-1.5 rounded-full bg-emerald-500 animate-ping" />
                                <span>{liveCountForExam} Live</span>
                              </button>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleToggleStatus(exam)}
                            title="Click to toggle active state"
                            className="cursor-pointer"
                          >
                            <Badge variant={exam.isActive ? 'success' : 'secondary'}>
                              <span
                                className={`size-1.5 rounded-full ${
                                  exam.isActive ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground'
                                }`}
                              />
                              <span>
                                {exam.isActive ? 'Active' : exam.isEnded ? 'Ended' : 'Closed'}
                              </span>
                            </Badge>
                          </button>
                        </div>

                        <div>
                          <CardTitle className="text-base leading-snug group-hover:underline">
                            {exam.title}
                          </CardTitle>
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                            {exam.description || 'No instructions specified.'}
                          </p>
                        </div>
                      </CardHeader>

                      <CardContent className="px-5 pb-4 space-y-3">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <Badge variant="secondary" className="rounded-md font-mono font-normal">
                            <Clock className="size-3" />
                            <span>{exam.durationMinutes}m</span>
                          </Badge>
                          <Badge variant="secondary" className="rounded-md font-mono font-normal">
                            <Layers className="size-3" />
                            <span>{exam.questions.length} Qs</span>
                          </Badge>
                          <Badge variant="secondary" className="rounded-md font-mono font-normal">
                            <Award className="size-3" />
                            <span>{exam.totalMarks} Pts</span>
                          </Badge>
                          <Badge variant="secondary" className="rounded-md font-normal">
                            <Lock className="size-3" />
                            <span>{exam.singleAttemptOnly !== false ? '1 Attempt' : 'Multi'}</span>
                          </Badge>
                          <button
                            type="button"
                            onClick={() => handleToggleProctoring(exam)}
                            className="cursor-pointer"
                            title={`Switch to ${exam.enableAiProctoring ? 'Standard Mode' : 'AI Proctored Mode'}`}
                          >
                            <Badge
                              variant={exam.enableAiProctoring ? 'info' : 'outline'}
                              className="rounded-md"
                            >
                              <ShieldCheck className="size-3" />
                              <span>
                                {exam.enableAiProctoring
                                  ? `AI Proctor (${exam.maxViolationsAllowed ?? 3})`
                                  : 'Standard'}
                              </span>
                            </Badge>
                          </button>
                        </div>

                        {(exam.startTime || exam.endTime) && (
                          <div className="flex items-center justify-between flex-wrap gap-1.5 text-[11px] p-2.5 rounded-lg bg-secondary/50 border border-border">
                            <span className="text-muted-foreground flex items-center gap-1.5 shrink-0">
                              <Calendar className="size-3.5" />
                              <span>Schedule:</span>
                            </span>
                            {schedule.isUpcoming ? (
                              <span className="font-medium text-amber-600 dark:text-amber-400 text-[10px] truncate">
                                Starts {schedule.startTimeFormatted}
                              </span>
                            ) : schedule.isExpired ? (
                              <span className="font-medium text-red-600 dark:text-red-400 text-[10px] truncate">
                                Ended {schedule.endTimeFormatted}
                              </span>
                            ) : (
                              <span className="font-medium text-emerald-600 dark:text-emerald-400 text-[10px] truncate">
                                Live (Ends {schedule.endTimeFormatted || 'Open'})
                              </span>
                            )}
                          </div>
                        )}

                        <div className="p-2.5 rounded-lg bg-secondary/50 border border-border text-xs space-y-1.5">
                          <div className="flex items-center justify-between flex-wrap gap-1.5">
                            <span className="text-muted-foreground flex items-center gap-1.5 text-[11px]">
                              <Users className="size-3.5" />
                              <span>Submissions / Sheets:</span>
                            </span>
                            <div className="font-mono font-semibold text-[11px]">
                              {attemptInfo.maxCandidates !== null ? (
                                <span className={attemptInfo.isFull ? 'text-red-500' : 'text-emerald-600 dark:text-emerald-400'}>
                                  {attemptInfo.isFull
                                    ? `Full (${attemptInfo.attemptedCount}/${attemptInfo.maxCandidates})`
                                    : `${attemptInfo.remainingSheets} left (${attemptInfo.attemptedCount}/${attemptInfo.maxCandidates})`}
                                </span>
                              ) : (
                                <span>
                                  {examSubmissions.length} Attempt{examSubmissions.length === 1 ? '' : 's'}
                                  {avgScore ? ` • Avg ${avgScore}%` : ''}
                                </span>
                              )}
                            </div>
                          </div>
                          {attemptInfo.maxCandidates !== null && (
                            <Progress
                              value={Math.min(100, (attemptInfo.attemptedCount / attemptInfo.maxCandidates) * 100)}
                              className="h-1.5"
                              indicatorClassName={attemptInfo.isFull ? 'bg-red-500' : 'bg-foreground'}
                            />
                          )}
                        </div>

                        {exam.isEnded && (
                          <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/25 text-xs flex items-center justify-between text-amber-700 dark:text-amber-300">
                            <span className="flex items-center gap-1.5 text-[11px] font-medium">
                              <PowerOff className="size-3.5" />
                              <span>Ended by Teacher</span>
                            </span>
                            {exam.endedAt && (
                              <span className="text-[10px] font-mono">
                                {new Date(exam.endedAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            )}
                          </div>
                        )}
                      </CardContent>

                      <CardFooter className="p-3 bg-secondary/40 border-t border-border flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {exam.isActive ? (
                            <Button
                              type="button"
                              variant="destructive"
                              size="xs"
                              onClick={() => setConfirmEndExam(exam)}
                            >
                              <StopCircle className="size-3.5" />
                              <span>End</span>
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              onClick={() => handleReopenExam(exam.id)}
                              className="text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10"
                            >
                              <PlayCircle className="size-3.5" />
                              <span>Reopen</span>
                            </Button>
                          )}

                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() => setShareModalExam(exam)}
                          >
                            <Share2 className="size-3.5" />
                            <span>Share</span>
                          </Button>

                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            onClick={() => onStudentPortalPreview(exam.code)}
                          >
                            <ExternalLink className="size-3.5" />
                            <span className="hidden xs:inline">Test</span>
                          </Button>
                        </div>

                        <div className="flex items-center gap-1 ml-auto">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => handleEdit(exam)}
                            title="Edit Exam & Questions"
                          >
                            <Edit3 className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => setConfirmDeleteExam(exam)}
                            className="text-muted-foreground hover:text-red-500"
                            title="Delete Exam"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </CardFooter>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      )}

      {/* End Exam AlertDialog */}
      <AlertDialog open={Boolean(confirmEndExam)} onOpenChange={(o) => !o && setConfirmEndExam(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>End Exam Session?</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmEndExam && (
                <>
                  Ending <span className="font-mono font-semibold text-foreground">{confirmEndExam.code}</span> will immediately auto-submit all active candidates and prevent new entries. You can reopen it later.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isEndingExam}>Keep Running</AlertDialogCancel>
            <AlertDialogAction
              disabled={isEndingExam}
              onClick={() => confirmEndExam && handleEndExam(confirmEndExam.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isEndingExam ? 'Ending...' : 'Yes, End Exam'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Exam AlertDialog */}
      <AlertDialog open={Boolean(confirmDeleteExam)} onOpenChange={(o) => !o && setConfirmDeleteExam(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Exam?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{confirmDeleteExam?.title}</strong>? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete Exam
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Share Exam Dialog */}
      <Dialog open={Boolean(shareModalExam)} onOpenChange={(o) => !o && setShareModalExam(null)}>
        <DialogContent className="sm:max-w-md">
          {shareModalExam && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Share2 className="size-4" />
                  <span>Shareable Student Link</span>
                </DialogTitle>
                <DialogDescription className="truncate">
                  {shareModalExam.title}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Badge variant={shareModalExam.enableAiProctoring ? 'info' : 'secondary'} className="rounded-md">
                    {shareModalExam.enableAiProctoring ? (
                      <>
                        <Lock className="size-3" />
                        <span>AI Proctored</span>
                      </>
                    ) : (
                      <>
                        <BookOpen className="size-3" />
                        <span>Standard Mode</span>
                      </>
                    )}
                  </Badge>
                  {shareModalExam.enableAiProctoring && (
                    <span className="text-[11px] text-muted-foreground">
                      Max {shareModalExam.maxViolationsAllowed ?? 3} strikes
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label className="uppercase tracking-wider text-[10px]">Unique Exam Code</Label>
                  <div className="flex items-center justify-between flex-wrap gap-2 p-3 rounded-lg bg-secondary border border-border font-mono text-base font-bold tracking-wider">
                    <span className="break-all">{shareModalExam.code}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => {
                        navigator.clipboard.writeText(shareModalExam.code);
                        setCopiedCode('code');
                        setTimeout(() => setCopiedCode(null), 2000);
                      }}
                    >
                      {copiedCode === 'code' ? (
                        <Check className="size-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="size-3.5" />
                      )}
                      <span>{copiedCode === 'code' ? 'Copied' : 'Copy'}</span>
                    </Button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="uppercase tracking-wider text-[10px]">Direct Exam URL</Label>
                  <div className="p-2.5 rounded-lg bg-secondary border border-border text-xs font-mono text-muted-foreground break-all select-all">
                    {getExamLink(shareModalExam.code)}
                  </div>
                </div>

                <p className="text-[11px] text-muted-foreground">
                  Students opening this link enter directly with the {shareModalExam.durationMinutes}-minute countdown timer.
                </p>
              </div>

              <DialogFooter className="flex-row gap-2">
                <Button
                  type="button"
                  onClick={() => handleCopyLink(shareModalExam.code)}
                  className="flex-1"
                >
                  {copiedCode === shareModalExam.code ? (
                    <>
                      <Check className="size-4 text-emerald-400" />
                      <span>Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="size-4" />
                      <span>Copy Full Link</span>
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const code = shareModalExam.code;
                    setShareModalExam(null);
                    onStudentPortalPreview(code);
                  }}
                >
                  Launch
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
