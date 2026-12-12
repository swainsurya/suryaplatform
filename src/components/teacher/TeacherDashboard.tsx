import React, { Suspense, lazy, useMemo, useRef, useState } from 'react';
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
  Search,
  LayoutGrid,
  List,
  TrendingUp,
  Activity,
} from 'lucide-react';
import { Exam, ExamSubmission } from '../../types/exam';
import { useExamStore } from '../../store/useExamStore';
import { testFirestoreConnection } from '../../services/firebase';
import { getExamAttemptInfo, getExamScheduleInfo } from '../../services/examUtils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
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

interface TeacherDashboardProps {
  exams: Exam[];
  submissions: ExamSubmission[];
  onRefreshData: () => void;
  onStudentPortalPreview: (examCode: string) => void;
}

type StatusFilter = 'all' | 'active' | 'closed' | 'proctored';
type ViewMode = 'grid' | 'table';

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
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [dbTestStatus, setDbTestStatus] = useState<{
    testing: boolean;
    message: string;
    connected?: boolean;
    details?: string;
  } | null>(null);

  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { activeExamsCount, closedExamsCount, aiProctoredCount } = useMemo(() => {
    let active = 0;
    let proctored = 0;
    for (const e of exams) {
      if (e.isActive && !e.isEnded) active++;
      if (e.enableAiProctoring) proctored++;
    }
    return {
      activeExamsCount: active,
      closedExamsCount: exams.length - active,
      aiProctoredCount: proctored,
    };
  }, [exams]);

  const submissionsByExamId = useMemo(() => {
    const map = new Map<string, ExamSubmission[]>();
    for (const s of submissions) {
      const list = map.get(s.examId);
      if (list) list.push(s);
      else map.set(s.examId, [s]);
    }
    return map;
  }, [submissions]);

  const liveCountByExamKey = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of liveSessions) {
      if (s.examId) map.set(s.examId, (map.get(s.examId) || 0) + 1);
      if (s.examCode && s.examCode !== s.examId) {
        map.set(s.examCode, (map.get(s.examCode) || 0) + 1);
      }
    }
    return map;
  }, [liveSessions]);

  const overallAvgScore = useMemo(() => {
    if (submissions.length === 0) return null;
    const total = submissions.reduce((sum, s) => sum + s.percentage, 0);
    return Math.round(total / submissions.length);
  }, [submissions]);

  const passRate = useMemo(() => {
    if (submissions.length === 0) return null;
    const passed = submissions.filter((s) => s.isPassed).length;
    return Math.round((passed / submissions.length) * 100);
  }, [submissions]);

  const filteredExams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return exams.filter((exam) => {
      const isLiveActive = exam.isActive && !exam.isEnded;
      if (statusFilter === 'active' && !isLiveActive) return false;
      if (statusFilter === 'closed' && isLiveActive) return false;
      if (statusFilter === 'proctored' && !exam.enableAiProctoring) return false;

      if (!q) return true;
      return (
        exam.title.toLowerCase().includes(q) ||
        exam.code.toLowerCase().includes(q) ||
        (exam.subject && exam.subject.toLowerCase().includes(q)) ||
        (exam.description && exam.description.toLowerCase().includes(q))
      );
    });
  }, [exams, searchQuery, statusFilter]);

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
    const nextActive = !exam.isActive;
    const updated: Exam = {
      ...exam,
      isActive: nextActive,
      isEnded: nextActive ? false : exam.isEnded,
      endedAt: nextActive ? undefined : exam.endedAt,
    };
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

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard?.writeText(text);
    } catch {
      // Ignore clipboard permission errors in restricted contexts
    }
    setCopiedCode(key);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedCode(null), 2200);
  };

  const handleCopyLink = (code: string) => {
    handleCopyText(code, getExamLink(code));
  };

  const handleSaveSuccess = (savedExam: Exam) => {
    onRefreshData();
    setActiveTab('exams');
    setShareModalExam(savedExam);
  };

  const teacherInitial = (teacherUser?.displayName || teacherUser?.email || 'T')
    .charAt(0)
    .toUpperCase();

  return (
    <div className="max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 animate-in fade-in-0 duration-200">
      {/* Modern Architectural Studio Header */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
        <div className="vercel-grid-bg absolute inset-0 opacity-60 pointer-events-none" />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 92% 0%, rgba(0, 112, 243, 0.08), transparent 42%), radial-gradient(circle at 8% 100%, rgba(16, 185, 129, 0.07), transparent 42%)',
          }}
        />

        <div className="relative z-10 p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="gap-1.5 px-2.5 py-0.5 font-medium">
                <Sparkles className="size-3 text-[#0070f3] dark:text-[#3291ff]" />
                <span>Teacher Studio</span>
              </Badge>

              {teacherUser && (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/80 backdrop-blur-xs pl-1 pr-2.5 py-0.5 text-[11px] text-muted-foreground">
                  <span className="size-4 rounded-full bg-foreground text-background flex items-center justify-center text-[9px] font-bold">
                    {teacherInitial}
                  </span>
                  <span className="font-mono truncate max-w-[180px]">
                    {teacherUser.displayName || teacherUser.email}
                  </span>
                </div>
              )}

              <Badge
                variant={activeExamsCount > 0 ? 'success' : 'secondary'}
                className="font-mono text-[10px] gap-1.5"
              >
                <span
                  className={`size-1.5 rounded-full ${
                    activeExamsCount > 0 ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground'
                  }`}
                />
                <span>{activeExamsCount > 0 ? `${activeExamsCount} Active` : 'All Closed'}</span>
              </Badge>

              {liveSessions.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('live')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-medium hover:bg-emerald-500/25 transition-colors cursor-pointer"
                >
                  <Radio className="size-3 animate-pulse" />
                  <span>{liveSessions.length} Attending Live</span>
                </button>
              )}
            </div>

            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                Exam Administration &amp; Telemetry
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground mt-1 max-w-2xl">
                Build MCQs from text or PDFs, enforce AI proctoring, distribute links, and audit candidate analytics synced with Firestore.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRefreshData}
              title="Refresh live sessions and data"
              className="bg-background/80 backdrop-blur-xs"
            >
              <RefreshCw className="size-3.5" />
              <span className="hidden sm:inline">Refresh</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleTestDatabase}
              disabled={dbTestStatus?.testing}
              className="bg-background/80 backdrop-blur-xs"
            >
              {dbTestStatus?.testing ? (
                <RefreshCw className="size-3.5 animate-spin" />
              ) : (
                <Database className="size-3.5" />
              )}
              <span>{dbTestStatus?.testing ? 'Testing...' : 'Test DB Sync'}</span>
            </Button>

            <Button type="button" size="sm" onClick={handleCreateNew} className="font-semibold shadow-sm">
              <Plus className="size-4" />
              <span>Create New Exam</span>
            </Button>
          </div>
        </div>
      </div>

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

      {/* Bento KPI Summary Strip (hidden while in full-screen editor) */}
      {activeTab !== 'editor' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Card className="p-4 hover:border-foreground/20 transition-colors">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Total Exams</span>
              <span className="size-7 rounded-lg bg-[#0070f3]/10 border border-[#0070f3]/20 flex items-center justify-center text-[#0070f3] dark:text-[#3291ff]">
                <BookOpen className="size-3.5" />
              </span>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight tabular-nums">{exams.length}</span>
              <span className="text-[11px] text-muted-foreground">
                {activeExamsCount} active · {closedExamsCount} closed
              </span>
            </div>
          </Card>

          <Card className="p-4 hover:border-foreground/20 transition-colors">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Submissions</span>
              <span className="size-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                <Users className="size-3.5" />
              </span>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight tabular-nums">
                {submissions.length}
              </span>
              <span className="text-[11px] text-muted-foreground">
                {passRate !== null ? `${passRate}% pass rate` : 'No attempts yet'}
              </span>
            </div>
          </Card>

          <Card className="p-4 hover:border-foreground/20 transition-colors">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Average Score</span>
              <span className="size-7 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600 dark:text-amber-400">
                <TrendingUp className="size-3.5" />
              </span>
            </div>
            <div className="mt-2 space-y-1.5">
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold tracking-tight tabular-nums">
                  {overallAvgScore !== null ? `${overallAvgScore}%` : '—'}
                </span>
                <span className="text-[11px] text-muted-foreground">across all tests</span>
              </div>
              {overallAvgScore !== null && (
                <Progress value={overallAvgScore} className="h-1" />
              )}
            </div>
          </Card>

          <Card
            onClick={() => setActiveTab('live')}
            className="p-4 hover:border-foreground/25 transition-colors cursor-pointer group"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground group-hover:text-foreground transition-colors">
                Live &amp; Proctored
              </span>
              <span
                className={`size-7 rounded-lg border flex items-center justify-center ${
                  liveSessions.length > 0
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                    : 'bg-secondary border-border text-foreground'
                }`}
              >
                <Activity className={`size-3.5 ${liveSessions.length > 0 ? 'animate-pulse' : ''}`} />
              </span>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight tabular-nums">
                {liveSessions.length}
              </span>
              <span className="text-[11px] text-muted-foreground">
                live now · {aiProctoredCount} AI-guarded
              </span>
            </div>
          </Card>
        </div>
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
          className="space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <TabsList className="w-full sm:w-auto h-10 justify-start sm:justify-center">
              <TabsTrigger value="exams" className="h-8 px-3 text-xs sm:text-sm shrink-0">
                <BookOpen className="size-3.5" />
                <span>All Exams ({exams.length})</span>
              </TabsTrigger>
              <TabsTrigger value="submissions" className="h-8 px-3 text-xs sm:text-sm shrink-0">
                <Users className="size-3.5" />
                <span>Scorecards ({submissions.length})</span>
              </TabsTrigger>
              <TabsTrigger value="live" className="h-8 px-3 text-xs sm:text-sm shrink-0">
                <Radio
                  className={`size-3.5 ${
                    liveSessions.length > 0 ? 'text-emerald-500 animate-pulse' : ''
                  }`}
                />
                <span>Live Attending</span>
                <Badge
                  variant={liveSessions.length > 0 ? 'success' : 'secondary'}
                  className="ml-1 px-1.5 py-0 text-[10px] font-mono"
                >
                  {liveSessions.length}
                </Badge>
              </TabsTrigger>
            </TabsList>

            {activeTab === 'exams' && exams.length > 0 && (
              <div className="flex items-center gap-1.5 self-end sm:self-auto">
                <div className="inline-flex items-center rounded-lg border border-border bg-secondary/60 p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    title="Grid view"
                    aria-label="Grid view"
                    className={`inline-flex items-center justify-center size-7 rounded-md transition-colors cursor-pointer ${
                      viewMode === 'grid'
                        ? 'bg-background text-foreground shadow-2xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <LayoutGrid className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('table')}
                    title="Table view"
                    aria-label="Table view"
                    className={`inline-flex items-center justify-center size-7 rounded-md transition-colors cursor-pointer ${
                      viewMode === 'table'
                        ? 'bg-background text-foreground shadow-2xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <List className="size-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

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

          <TabsContent value="exams" className="space-y-4">
            {exams.length > 0 && (
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                {/* Search Input */}
                <div className="relative flex-1 max-w-md">
                  <Search className="size-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by exam title, code, or subject..."
                    className="pl-8 pr-8 h-9 text-xs sm:text-sm"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>

                {/* Filter Pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { key: 'all', label: 'All', count: exams.length },
                      { key: 'active', label: 'Active', count: activeExamsCount },
                      { key: 'closed', label: 'Closed', count: closedExamsCount },
                      { key: 'proctored', label: 'AI Proctored', count: aiProctoredCount },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setStatusFilter(item.key)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border transition-colors cursor-pointer ${
                        statusFilter === item.key
                          ? 'bg-foreground text-background border-foreground'
                          : 'bg-background text-muted-foreground border-border hover:text-foreground hover:border-foreground/25'
                      }`}
                    >
                      <span>{item.label}</span>
                      <span
                        className={`font-mono text-[10px] ${
                          statusFilter === item.key ? 'opacity-80' : 'text-muted-foreground'
                        }`}
                      >
                        {item.count}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {exams.length === 0 ? (
              <Card className="border-dashed p-12 text-center">
                <div className="size-12 rounded-2xl bg-secondary border border-border flex items-center justify-center mx-auto mb-3">
                  <BookOpen className="size-5 text-muted-foreground" />
                </div>
                <h3 className="text-base font-semibold">No Exams Created Yet</h3>
                <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto mb-5">
                  Create your first assessment manually, paste questions from text, or extract them from PDFs.
                </p>
                <Button type="button" size="sm" onClick={handleCreateNew}>
                  <Plus className="size-4" />
                  <span>Create Your First Exam</span>
                </Button>
              </Card>
            ) : filteredExams.length === 0 ? (
              <Card className="border-dashed p-10 text-center">
                <Search className="size-8 text-muted-foreground mx-auto mb-2.5" />
                <h3 className="text-sm font-semibold">No matching exams</h3>
                <p className="text-xs text-muted-foreground mt-1 mb-4">
                  Try adjusting your search query or status filter.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                  }}
                >
                  Clear Filters
                </Button>
              </Card>
            ) : viewMode === 'table' ? (
              <Card className="overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Exam</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Mode</TableHead>
                      <TableHead>Structure</TableHead>
                      <TableHead>Submissions</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredExams.map((exam) => {
                      const examSubmissions = submissionsByExamId.get(exam.id) || [];
                      const attemptInfo = getExamAttemptInfo(exam, examSubmissions);
                      const liveCountForExam =
                        liveCountByExamKey.get(exam.id) || liveCountByExamKey.get(exam.code) || 0;
                      const avgScore =
                        examSubmissions.length > 0
                          ? Math.round(
                              examSubmissions.reduce((sum, s) => sum + s.percentage, 0) /
                                examSubmissions.length
                            )
                          : null;

                      return (
                        <TableRow key={exam.id}>
                          <TableCell>
                            <div className="space-y-1 min-w-[200px]">
                              <div className="font-medium text-foreground leading-snug">
                                {exam.title}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleCopyText(`row-${exam.id}`, exam.code)}
                                  className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
                                  title="Copy exam code"
                                >
                                  <span>{exam.code}</span>
                                  {copiedCode === `row-${exam.id}` ? (
                                    <Check className="size-3 text-emerald-500" />
                                  ) : (
                                    <Copy className="size-3" />
                                  )}
                                </button>
                                {liveCountForExam > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => setActiveTab('live')}
                                    className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 cursor-pointer"
                                  >
                                    <span className="size-1.5 rounded-full bg-emerald-500 animate-ping" />
                                    <span>{liveCountForExam} Live</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(exam)}
                              className="cursor-pointer"
                              title="Click to toggle active state"
                            >
                              <Badge variant={exam.isActive ? 'success' : 'secondary'}>
                                <span
                                  className={`size-1.5 rounded-full ${
                                    exam.isActive
                                      ? 'bg-emerald-500 animate-pulse'
                                      : 'bg-muted-foreground'
                                  }`}
                                />
                                <span>
                                  {exam.isActive ? 'Active' : exam.isEnded ? 'Ended' : 'Closed'}
                                </span>
                              </Badge>
                            </button>
                          </TableCell>
                          <TableCell>
                            <button
                              type="button"
                              onClick={() => handleToggleProctoring(exam)}
                              className="cursor-pointer"
                              title="Toggle proctoring mode"
                            >
                              <Badge
                                variant={exam.enableAiProctoring ? 'info' : 'outline'}
                                className="rounded-md"
                              >
                                <ShieldCheck className="size-3" />
                                <span>
                                  {exam.enableAiProctoring
                                    ? `AI (${exam.maxViolationsAllowed ?? 3})`
                                    : 'Standard'}
                                </span>
                              </Badge>
                            </button>
                          </TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                            {exam.questions.length} Qs · {exam.durationMinutes}m · {exam.totalMarks} Pts
                          </TableCell>
                          <TableCell className="font-mono text-xs whitespace-nowrap">
                            {attemptInfo.maxCandidates !== null ? (
                              <span className={attemptInfo.isFull ? 'text-red-500' : 'text-foreground'}>
                                {attemptInfo.attemptedCount}/{attemptInfo.maxCandidates} sheets
                              </span>
                            ) : (
                              <span>
                                {examSubmissions.length}
                                {avgScore !== null ? ` · ${avgScore}% avg` : ''}
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              {exam.isActive ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-xs"
                                  onClick={() => setConfirmEndExam(exam)}
                                  title="End Exam"
                                  className="text-red-500 hover:text-red-600 hover:bg-red-500/10"
                                >
                                  <StopCircle className="size-3.5" />
                                </Button>
                              ) : (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-xs"
                                  onClick={() => handleReopenExam(exam.id)}
                                  title="Reopen Exam"
                                  className="text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10"
                                >
                                  <PlayCircle className="size-3.5" />
                                </Button>
                              )}
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => setShareModalExam(exam)}
                                title="Share Exam Link"
                              >
                                <Share2 className="size-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => onStudentPortalPreview(exam.code)}
                                title="Preview in Student Portal"
                              >
                                <ExternalLink className="size-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => handleEdit(exam)}
                                title="Edit Exam"
                              >
                                <Edit3 className="size-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => setConfirmDeleteExam(exam)}
                                title="Delete Exam"
                                className="text-muted-foreground hover:text-red-500"
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {filteredExams.map((exam) => {
                  const examSubmissions = submissionsByExamId.get(exam.id) || [];
                  const schedule = getExamScheduleInfo(exam);
                  const attemptInfo = getExamAttemptInfo(exam, examSubmissions);
                  const liveCountForExam =
                    liveCountByExamKey.get(exam.id) || liveCountByExamKey.get(exam.code) || 0;
                  const avgScore =
                    examSubmissions.length > 0
                      ? Math.round(
                          examSubmissions.reduce((sum, s) => sum + s.percentage, 0) /
                            examSubmissions.length
                        )
                      : null;

                  return (
                    <Card
                      key={exam.id}
                      className="flex flex-col justify-between overflow-hidden hover:border-foreground/25 hover:shadow-md transition-all group"
                    >
                      <div
                        className={`h-1 w-full ${
                          exam.isActive
                            ? 'bg-emerald-500'
                            : exam.isEnded
                            ? 'bg-amber-500/70'
                            : 'bg-border'
                        }`}
                      />
                      <CardHeader className="p-5 pb-3 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => handleCopyText(`card-${exam.id}`, exam.code)}
                              title="Click to copy exam code"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-border bg-secondary/70 hover:bg-secondary text-[11px] font-mono font-medium text-foreground transition-colors cursor-pointer"
                            >
                              <span>{exam.code}</span>
                              {copiedCode === `card-${exam.id}` ? (
                                <Check className="size-3 text-emerald-500" />
                              ) : (
                                <Copy className="size-3 text-muted-foreground" />
                              )}
                            </button>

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
                                  exam.isActive
                                    ? 'bg-emerald-500 animate-pulse'
                                    : 'bg-muted-foreground'
                                }`}
                              />
                              <span>
                                {exam.isActive ? 'Active' : exam.isEnded ? 'Ended' : 'Closed'}
                              </span>
                            </Badge>
                          </button>
                        </div>

                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <CardTitle className="text-base font-semibold leading-snug line-clamp-1 group-hover:text-foreground">
                              {exam.title}
                            </CardTitle>
                            {exam.subject && (
                              <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-secondary border border-border text-muted-foreground shrink-0 max-w-[110px] truncate">
                                {exam.subject}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-2 min-h-[2rem]">
                            {exam.description || 'No instructions specified.'}
                          </p>
                        </div>
                      </CardHeader>

                      <CardContent className="px-5 pb-4 space-y-3">
                        {/* Clean 3-column Metric Strip */}
                        <div className="grid grid-cols-3 divide-x divide-border rounded-xl border border-border bg-secondary/40 py-2 text-center">
                          <div className="px-2">
                            <div className="flex items-center justify-center gap-1 text-[10px] text-muted-foreground">
                              <Clock className="size-3" />
                              <span>Duration</span>
                            </div>
                            <div className="font-mono text-xs font-semibold mt-0.5">
                              {exam.durationMinutes}m
                            </div>
                          </div>
                          <div className="px-2">
                            <div className="flex items-center justify-center gap-1 text-[10px] text-muted-foreground">
                              <Layers className="size-3" />
                              <span>Questions</span>
                            </div>
                            <div className="font-mono text-xs font-semibold mt-0.5">
                              {exam.questions.length} Qs
                            </div>
                          </div>
                          <div className="px-2">
                            <div className="flex items-center justify-center gap-1 text-[10px] text-muted-foreground">
                              <Award className="size-3" />
                              <span>Marks</span>
                            </div>
                            <div className="font-mono text-xs font-semibold mt-0.5">
                              {exam.totalMarks} Pts
                            </div>
                          </div>
                        </div>

                        {/* Security & Attempt Policy */}
                        <div className="flex items-center justify-between gap-2">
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
                                  ? `AI${exam.enableAudioProctoring === false ? ' (Cam)' : ' + Audio'} · ${exam.maxViolationsAllowed ?? 3}`
                                  : 'Standard Mode'}
                              </span>
                            </Badge>
                          </button>

                          <Badge variant="secondary" className="rounded-md font-normal text-[10px]">
                            <Lock className="size-3" />
                            <span>{exam.singleAttemptOnly !== false ? '1 Attempt' : 'Multi'}</span>
                          </Badge>
                        </div>

                        {(exam.startTime || exam.endTime) && (
                          <div className="flex items-center justify-between flex-wrap gap-1.5 text-[11px] px-2.5 py-2 rounded-lg bg-secondary/40 border border-border">
                            <span className="text-muted-foreground flex items-center gap-1.5 shrink-0">
                              <Calendar className="size-3.5" />
                              <span>Schedule</span>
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

                        {/* Submissions / Capacity Progress */}
                        <div className="px-2.5 py-2 rounded-lg bg-secondary/40 border border-border text-xs space-y-1.5">
                          <div className="flex items-center justify-between flex-wrap gap-1.5">
                            <span className="text-muted-foreground flex items-center gap-1.5 text-[11px]">
                              <Users className="size-3.5" />
                              <span>Submissions</span>
                            </span>
                            <div className="font-mono font-semibold text-[11px] tabular-nums">
                              {attemptInfo.maxCandidates !== null ? (
                                <span
                                  className={
                                    attemptInfo.isFull
                                      ? 'text-red-500'
                                      : 'text-emerald-600 dark:text-emerald-400'
                                  }
                                >
                                  {attemptInfo.isFull
                                    ? `Full (${attemptInfo.attemptedCount}/${attemptInfo.maxCandidates})`
                                    : `${attemptInfo.remainingSheets} left (${attemptInfo.attemptedCount}/${attemptInfo.maxCandidates})`}
                                </span>
                              ) : (
                                <span>
                                  {examSubmissions.length} Attempt
                                  {examSubmissions.length === 1 ? '' : 's'}
                                  {avgScore !== null ? ` · ${avgScore}% avg` : ''}
                                </span>
                              )}
                            </div>
                          </div>
                          {attemptInfo.maxCandidates !== null && (
                            <Progress
                              value={Math.min(
                                100,
                                (attemptInfo.attemptedCount / attemptInfo.maxCandidates) * 100
                              )}
                              className="h-1.5"
                              indicatorClassName={attemptInfo.isFull ? 'bg-red-500' : 'bg-foreground'}
                            />
                          )}
                        </div>

                        {exam.isEnded && (
                          <div className="px-2.5 py-2 rounded-lg bg-amber-500/10 border border-amber-500/25 text-xs flex items-center justify-between text-amber-700 dark:text-amber-300">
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

                      <CardFooter className="px-4 py-3 bg-secondary/30 border-t border-border flex flex-wrap items-center justify-between gap-1.5">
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
                      onClick={() => handleCopyText('code', shareModalExam.code)}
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
