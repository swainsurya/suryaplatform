import React, { useState, useMemo, useEffect } from 'react';
import {
  Users,
  Activity,
  Clock,
  ShieldAlert,
  Search,
  Filter,
  AlertTriangle,
  UserX,
  CheckCircle2,
  RefreshCw,
  Radio,
  Timer,
  Check,
  Eye,
  X,
  BookOpen,
  ExternalLink,
} from 'lucide-react';
import { useExamStore } from '../../store/useExamStore';
import { LiveCandidateSession } from '../../types/exam';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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

export const LiveAttendanceMonitor: React.FC = () => {
  const {
    liveSessions,
    exams,
    terminateLiveCandidateByTeacher,
    cleanUpLiveSession,
    syncLiveSessions,
  } = useExamStore();

  const [selectedExamId, setSelectedExamId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'ONLINE' | 'IDLE' | 'FLAGGED'>('all');
  const [candidateToTerminate, setCandidateToTerminate] = useState<LiveCandidateSession | null>(null);
  const [selectedCandidateDetail, setSelectedCandidateDetail] = useState<LiveCandidateSession | null>(
    null
  );
  const [isTerminating, setIsTerminating] = useState<boolean>(false);
  const [terminatedToast, setTerminatedToast] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    syncLiveSessions();
    // Firestore onSnapshot already pushes live updates; only tick the clock for relative ping ages
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 3000);
    return () => clearInterval(timer);
  }, [syncLiveSessions]);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      await syncLiveSessions();
      setNow(Date.now());
    } finally {
      setTimeout(() => setIsRefreshing(false), 500);
    }
  };

  const enhancedSessions = useMemo(() => {
    return liveSessions.map((session) => {
      let lastPingMs = 0;
      if (typeof session.lastHeartbeat === 'number') {
        lastPingMs = session.lastHeartbeat;
      } else if (typeof session.lastHeartbeat === 'string') {
        const parsed = new Date(session.lastHeartbeat).getTime();
        lastPingMs = isNaN(parsed) ? 0 : parsed;
      } else if (session.startedAt) {
        const parsed = new Date(session.startedAt).getTime();
        lastPingMs = isNaN(parsed) ? 0 : parsed;
      }

      const ageSeconds = lastPingMs > 0 ? Math.max(0, Math.floor((now - lastPingMs) / 1000)) : 999;

      let computedStatus: 'ONLINE' | 'IDLE' | 'DISCONNECTED' = session.status || 'ONLINE';
      if (session.isTerminatedByTeacher) {
        computedStatus = 'DISCONNECTED';
      } else if (ageSeconds > 30) {
        computedStatus = 'DISCONNECTED';
      } else if (ageSeconds > 10 || session.status === 'IDLE') {
        computedStatus = 'IDLE';
      } else {
        computedStatus = 'ONLINE';
      }

      return {
        ...session,
        computedStatus,
        pingAgeSeconds: ageSeconds,
      };
    });
  }, [liveSessions, now]);

  const filteredSessions = useMemo(() => {
    return enhancedSessions.filter((s) => {
      if (selectedExamId !== 'all' && s.examId !== selectedExamId) {
        return false;
      }
      if (statusFilter === 'ONLINE' && s.computedStatus !== 'ONLINE') return false;
      if (statusFilter === 'IDLE' && s.computedStatus !== 'IDLE') return false;
      if (statusFilter === 'FLAGGED' && s.violationsCount === 0) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const nameMatch = s.studentName.toLowerCase().includes(q);
        const rollMatch = s.studentRollNumber?.toLowerCase().includes(q);
        const examMatch =
          s.examTitle.toLowerCase().includes(q) || s.examCode.toLowerCase().includes(q);
        return nameMatch || rollMatch || examMatch;
      }
      return true;
    });
  }, [enhancedSessions, selectedExamId, statusFilter, searchQuery]);

  const totalCount = enhancedSessions.length;
  const activeCount = enhancedSessions.filter((s) => s.computedStatus === 'ONLINE').length;
  const idleCount = enhancedSessions.filter((s) => s.computedStatus === 'IDLE').length;
  const flaggedCount = enhancedSessions.filter((s) => s.violationsCount > 0).length;

  const handleConfirmTerminate = async () => {
    if (!candidateToTerminate) return;
    setIsTerminating(true);
    try {
      await terminateLiveCandidateByTeacher(candidateToTerminate.sessionId);
      setTerminatedToast(`Disqualified and terminated ${candidateToTerminate.studentName} successfully.`);
      setTimeout(() => setTerminatedToast(null), 4000);
      setCandidateToTerminate(null);
    } finally {
      setIsTerminating(false);
    }
  };

  const handlePruneSession = (sessionId: string) => {
    cleanUpLiveSession(sessionId);
  };

  const formatSeconds = (sec: number) => {
    if (sec <= 0) return '00:00';
    const mins = Math.floor(sec / 60);
    const secs = sec % 60;
    return `${mins}m ${secs < 10 ? '0' : ''}${secs}s`;
  };

  return (
    <div className="space-y-5">
      {terminatedToast && (
        <Alert variant="destructive" className="animate-in fade-in-0 duration-200">
          <CheckCircle2 className="size-4" />
          <AlertDescription>{terminatedToast}</AlertDescription>
        </Alert>
      )}

      {/* Telemetry Header & Interactive Counters */}
      <Card>
        <CardContent className="p-5 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="relative flex size-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full size-2.5 bg-emerald-500" />
                </span>
                <h2 className="text-lg sm:text-xl font-semibold tracking-tight">
                  Live Attending Candidates
                </h2>
                <Badge variant="success" className="font-mono text-[10px] rounded-md">
                  Live Stream
                </Badge>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                Real-time stream of active examinees. Heartbeats pulse every 5 seconds.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleManualRefresh}
                disabled={isRefreshing}
              >
                <RefreshCw className={`size-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>{isRefreshing ? 'Syncing...' : 'Refresh'}</span>
              </Button>
              <Badge variant="secondary" className="h-8 px-3 rounded-md gap-1.5 font-mono text-[11px]">
                <Radio className="size-3.5 text-emerald-500 animate-pulse" />
                <span>Sync Active</span>
              </Badge>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`p-3.5 rounded-lg border text-left transition-all cursor-pointer ${
                statusFilter === 'all'
                  ? 'border-foreground bg-secondary ring-1 ring-foreground/20'
                  : 'border-border bg-card hover:bg-secondary/50'
              }`}
            >
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-xs font-medium">Total Live</span>
                <Users className="size-4" />
              </div>
              <div className="text-2xl font-bold font-mono mt-1">{totalCount}</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">All active sessions</div>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('ONLINE')}
              className={`p-3.5 rounded-lg border text-left transition-all cursor-pointer ${
                statusFilter === 'ONLINE'
                  ? 'border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500/30'
                  : 'border-border bg-card hover:bg-secondary/50'
              }`}
            >
              <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400">
                <span className="text-xs font-medium">Actively Writing</span>
                <Activity className="size-4" />
              </div>
              <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                {activeCount}
              </div>
              <div className="text-[11px] text-muted-foreground mt-0.5">Online &amp; focused</div>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('IDLE')}
              className={`p-3.5 rounded-lg border text-left transition-all cursor-pointer ${
                statusFilter === 'IDLE'
                  ? 'border-amber-500 bg-amber-500/10 ring-1 ring-amber-500/30'
                  : 'border-border bg-card hover:bg-secondary/50'
              }`}
            >
              <div className="flex items-center justify-between text-amber-600 dark:text-amber-400">
                <span className="text-xs font-medium">Idle / Away</span>
                <Clock className="size-4" />
              </div>
              <div className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-1">
                {idleCount}
              </div>
              <div className="text-[11px] text-muted-foreground mt-0.5">Tab hidden or slow ping</div>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('FLAGGED')}
              className={`p-3.5 rounded-lg border text-left transition-all cursor-pointer ${
                statusFilter === 'FLAGGED'
                  ? 'border-red-500 bg-red-500/10 ring-1 ring-red-500/30'
                  : 'border-border bg-card hover:bg-secondary/50'
              }`}
            >
              <div className="flex items-center justify-between text-red-600 dark:text-red-400">
                <span className="text-xs font-medium">Infractions</span>
                <ShieldAlert className="size-4" />
              </div>
              <div className="text-2xl font-bold font-mono text-red-600 dark:text-red-400 mt-1">
                {flaggedCount}
              </div>
              <div className="text-[11px] text-muted-foreground mt-0.5">Proctor strikes &gt; 0</div>
            </button>
          </div>
        </CardContent>
      </Card>

      {/* Filter & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 min-w-0">
          <div className="relative flex-1 w-full sm:min-w-[220px]">
            <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              type="text"
              placeholder="Search candidate name or roll number..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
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
                <SelectItem value="all">All Active Exams</SelectItem>
                {exams.map((exam) => (
                  <SelectItem key={exam.id} value={exam.id}>
                    {exam.title} ({exam.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {(searchQuery || selectedExamId !== 'all' || statusFilter !== 'all') && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => {
              setSearchQuery('');
              setSelectedExamId('all');
              setStatusFilter('all');
            }}
            className="self-end sm:self-center"
          >
            <RefreshCw className="size-3.5" />
            <span>Reset Filters</span>
          </Button>
        )}
      </div>

      {/* Live Candidates Grid */}
      {filteredSessions.length === 0 ? (
        <Card className="text-center py-14 px-4">
          <div className="size-12 mx-auto mb-3 rounded-xl bg-secondary border border-border flex items-center justify-center text-muted-foreground">
            <Radio className="size-6" />
          </div>
          <h3 className="text-base font-semibold">
            {totalCount === 0 ? 'No Candidates Currently Attending' : 'No Candidates Match Filters'}
          </h3>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto mt-1.5">
            {totalCount === 0
              ? 'When students join an exam, their real-time telemetry, focus state, and answering progress stream here automatically.'
              : 'Clear your search query or select a different exam filter.'}
          </p>

          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button type="button" size="sm" onClick={handleManualRefresh} disabled={isRefreshing}>
              <RefreshCw className={`size-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>Refresh Status</span>
            </Button>
            {exams.length > 0 && (
              <Button type="button" variant="outline" size="sm" asChild>
                <a href={`?exam=${exams[0]?.code}`} target="_blank" rel="noreferrer">
                  <span>Launch Test Candidate ({exams[0]?.code})</span>
                  <ExternalLink className="size-3.5" />
                </a>
              </Button>
            )}
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSessions.map((candidate) => {
            const answeredPercent =
              candidate.totalQuestions > 0
                ? Math.round((candidate.answeredCount / candidate.totalQuestions) * 100)
                : 0;
            const isOnline = candidate.computedStatus === 'ONLINE';
            const isIdle = candidate.computedStatus === 'IDLE';

            return (
              <Card key={candidate.sessionId} className="flex flex-col justify-between hover:border-foreground/25 transition-all">
                <CardHeader className="p-5 pb-3 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h4 className="text-base font-semibold truncate">{candidate.studentName}</h4>
                      <p className="text-xs text-muted-foreground truncate mt-0.5 font-mono">
                        {candidate.studentRollNumber ? `Roll: ${candidate.studentRollNumber} • ` : ''}
                        <span className="text-foreground font-medium">{candidate.examCode}</span>
                      </p>
                    </div>

                    <Badge
                      variant={isOnline ? 'success' : isIdle ? 'warning' : 'secondary'}
                      className="shrink-0"
                    >
                      <span
                        className={`size-1.5 rounded-full ${
                          isOnline
                            ? 'bg-emerald-500 animate-pulse'
                            : isIdle
                            ? 'bg-amber-500'
                            : 'bg-muted-foreground'
                        }`}
                      />
                      <span>{isOnline ? 'Online' : isIdle ? 'Idle' : 'Offline'}</span>
                    </Badge>
                  </div>

                  <div className="text-xs text-muted-foreground font-medium truncate bg-secondary/60 px-2.5 py-1.5 rounded-md border border-border flex items-center gap-1.5">
                    <BookOpen className="size-3.5 shrink-0" />
                    <span className="truncate">{candidate.examTitle}</span>
                  </div>
                </CardHeader>

                <CardContent className="px-5 pb-4 space-y-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Answered</span>
                      <span className="font-mono font-semibold text-foreground">
                        {candidate.answeredCount} / {candidate.totalQuestions} ({answeredPercent}%)
                      </span>
                    </div>
                    <Progress value={answeredPercent} className="h-1.5" />
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground font-mono pt-0.5">
                      <span>Q#{candidate.currentIndex + 1}</span>
                      <span>{candidate.markedForReviewCount} flagged</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-border text-xs">
                    <div className="flex items-center gap-1.5 font-mono">
                      <Timer className="size-3.5 text-muted-foreground shrink-0" />
                      <span className="font-semibold">{formatSeconds(candidate.timeRemainingSeconds)}</span>
                    </div>
                    <div className="text-right text-[11px] text-muted-foreground font-mono">
                      Ping: {candidate.pingAgeSeconds < 6 ? 'Now' : `${candidate.pingAgeSeconds}s`}
                    </div>
                  </div>

                  {candidate.violationsCount > 0 ? (
                    <Alert variant="destructive" className="p-2.5">
                      <AlertTriangle className="size-3.5" />
                      <AlertDescription className="text-[11px] truncate">
                        <strong>
                          {candidate.violationsCount} Violation{candidate.violationsCount > 1 ? 's' : ''}
                        </strong>
                        {candidate.lastViolationMessage ? ` • ${candidate.lastViolationMessage}` : ''}
                      </AlertDescription>
                    </Alert>
                  ) : (
                    <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1.5 rounded-md">
                      <Check className="size-3.5" />
                      <span>Zero infractions recorded</span>
                    </div>
                  )}
                </CardContent>

                <CardFooter className="p-3 bg-secondary/40 border-t border-border flex items-center justify-between gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => setSelectedCandidateDetail(candidate)}
                  >
                    <Eye className="size-3.5" />
                    <span>Details</span>
                  </Button>

                  <div className="flex items-center gap-1.5">
                    {candidate.computedStatus === 'DISCONNECTED' && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => handlePruneSession(candidate.sessionId)}
                        title="Dismiss inactive session"
                      >
                        <X className="size-3.5" />
                      </Button>
                    )}

                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => setCandidateToTerminate(candidate)}
                      disabled={candidate.isTerminatedByTeacher}
                      className="text-red-600 dark:text-red-400 border-red-500/30 hover:bg-red-500/10"
                    >
                      <UserX className="size-3.5" />
                      <span>{candidate.isTerminatedByTeacher ? 'Terminated' : 'Disqualify'}</span>
                    </Button>
                  </div>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      {/* Disqualify AlertDialog */}
      <AlertDialog
        open={Boolean(candidateToTerminate)}
        onOpenChange={(o) => !o && setCandidateToTerminate(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disqualify and Terminate Candidate?</AlertDialogTitle>
            <AlertDialogDescription>
              {candidateToTerminate && (
                <>
                  Terminating <strong className="text-foreground">{candidateToTerminate.studentName}</strong> will immediately freeze and submit their active exam with a disqualification strike.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isTerminating}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={isTerminating}
              onClick={handleConfirmTerminate}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isTerminating ? 'Terminating...' : 'Confirm Disqualification'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Candidate Telemetry Detail Dialog */}
      <Dialog
        open={Boolean(selectedCandidateDetail)}
        onOpenChange={(o) => !o && setSelectedCandidateDetail(null)}
      >
        <DialogContent className="sm:max-w-lg">
          {selectedCandidateDetail && (
            <>
              <DialogHeader className="pb-2 border-b border-border">
                <DialogTitle>Live Telemetry Details</DialogTitle>
                <DialogDescription className="font-mono text-xs truncate">
                  Session: {selectedCandidateDetail.sessionId}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-2.5 text-xs sm:text-sm">
                <div className="flex items-center justify-between gap-3 py-1.5 border-b border-border">
                  <span className="text-muted-foreground shrink-0">Candidate</span>
                  <span className="font-semibold text-right break-words">{selectedCandidateDetail.studentName}</span>
                </div>
                {selectedCandidateDetail.studentRollNumber && (
                  <div className="flex items-center justify-between gap-3 py-1.5 border-b border-border">
                    <span className="text-muted-foreground shrink-0">Roll Number</span>
                    <span className="font-mono text-right break-all">{selectedCandidateDetail.studentRollNumber}</span>
                  </div>
                )}
                {selectedCandidateDetail.studentEmail && (
                  <div className="flex items-center justify-between gap-3 py-1.5 border-b border-border">
                    <span className="text-muted-foreground shrink-0">Email</span>
                    <span className="font-mono text-right break-all">{selectedCandidateDetail.studentEmail}</span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-3 py-1.5 border-b border-border">
                  <span className="text-muted-foreground shrink-0">Assessment</span>
                  <span className="font-medium text-right break-words">
                    {selectedCandidateDetail.examTitle} ({selectedCandidateDetail.examCode})
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border">
                  <span className="text-muted-foreground">Current Question</span>
                  <span className="font-mono">
                    #{selectedCandidateDetail.currentIndex + 1} / {selectedCandidateDetail.totalQuestions}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border">
                  <span className="text-muted-foreground">Answered</span>
                  <span className="font-mono">{selectedCandidateDetail.answeredCount}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border">
                  <span className="text-muted-foreground">Marked For Review</span>
                  <span className="font-mono">{selectedCandidateDetail.markedForReviewCount}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border">
                  <span className="text-muted-foreground">Time Remaining</span>
                  <span className="font-mono font-semibold">
                    {formatSeconds(selectedCandidateDetail.timeRemainingSeconds)}
                  </span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-muted-foreground">Violations</span>
                  <Badge
                    variant={selectedCandidateDetail.violationsCount > 0 ? 'destructive' : 'success'}
                    className="font-mono"
                  >
                    {selectedCandidateDetail.violationsCount} strikes
                  </Badge>
                </div>

                {selectedCandidateDetail.lastViolationMessage && (
                  <Alert variant="destructive">
                    <AlertTriangle className="size-4" />
                    <AlertDescription>
                      <strong>Latest:</strong> {selectedCandidateDetail.lastViolationMessage}
                    </AlertDescription>
                  </Alert>
                )}
              </div>

              <DialogFooter>
                <Button type="button" onClick={() => setSelectedCandidateDetail(null)}>
                  Close
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
