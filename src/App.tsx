import { Suspense, lazy, useEffect } from 'react';
import { Navbar } from './components/common/Navbar';
import { NetworkStatusBanner } from './components/common/NetworkStatusBanner';
import { StudentHome } from './components/student/StudentHome';
import { useExamStore } from './store/useExamStore';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { Lock, GraduationCap, Loader2 } from 'lucide-react';

const TeacherLogin = lazy(() =>
  import('./components/teacher/TeacherLogin').then((m) => ({ default: m.TeacherLogin }))
);
const TeacherDashboard = lazy(() =>
  import('./components/teacher/TeacherDashboard').then((m) => ({ default: m.TeacherDashboard }))
);
const ExamScreen = lazy(() =>
  import('./components/student/ExamScreen').then((m) => ({ default: m.ExamScreen }))
);
const StudentScorecard = lazy(() =>
  import('./components/student/StudentScorecard').then((m) => ({ default: m.StudentScorecard }))
);

function ViewFallback() {
  return (
    <div className="flex-1 flex items-center justify-center p-12 text-muted-foreground">
      <div className="flex items-center gap-2 text-xs font-mono">
        <Loader2 className="size-4 animate-spin" />
        <span>Loading view...</span>
      </div>
    </div>
  );
}

export function App() {
  const {
    exams,
    submissions,
    currentView,
    isTeacherAuth,
    activeTestSession,
    activeScorecard,
    urlExamCode,
    initStore,
    setCurrentView,
    setUrlExamCode,
    loginTeacher,
    startExam,
    finishExam,
    exitToHome,
    syncLiveSessions,
  } = useExamStore();
  const { isOnline } = useOnlineStatus();

  // Initialize store and check URL parameters on initial mount
  useEffect(() => {
    initStore();

    const urlParams = new URLSearchParams(window.location.search);
    const examParam = urlParams.get('exam') || urlParams.get('examId') || urlParams.get('code');
    const viewParam = urlParams.get('view') || urlParams.get('portal');
    const pathname = window.location.pathname.toLowerCase();

    if (examParam) {
      setUrlExamCode(examParam.toUpperCase());
      setCurrentView('student');
    } else if (viewParam === 'teacher' || pathname.startsWith('/teacher')) {
      setCurrentView('teacher');
    }
  }, []);

  const handleTestRunFromTeacher = (examCode: string) => {
    exitToHome();
    setUrlExamCode(examCode);
    setCurrentView('student');
  };

  return (
    <TooltipProvider delayDuration={150}>
      <div className="min-h-screen bg-background text-foreground flex flex-col font-sans selection:bg-primary selection:text-primary-foreground transition-colors duration-200">
        {/* Global Offline / Reconnected Banner */}
        <NetworkStatusBanner />

        {/* Global Navigation Bar (Hidden while taking an exam) */}
        {!activeTestSession && <Navbar />}

        {/* Main Content Area */}
        <main className="flex-1 flex flex-col">
          <Suspense fallback={<ViewFallback />}>
            {/* Case 1: Student is currently in an active exam */}
            {activeTestSession ? (
              <ExamScreen
                exam={activeTestSession.exam}
                studentName={activeTestSession.studentName}
                studentRollNumber={activeTestSession.studentRollNumber}
                studentEmail={activeTestSession.studentEmail}
                onFinishExam={finishExam}
                onCancel={exitToHome}
              />
            ) : activeScorecard ? (
              /* Case 2: Student just finished and is viewing their scorecard */
              <StudentScorecard
                submission={activeScorecard.submission}
                exam={activeScorecard.exam}
                onGoHome={exitToHome}
              />
            ) : currentView === 'teacher' ? (
              /* Case 3: Teacher Portal - strictly guarded */
              isTeacherAuth ? (
                <TeacherDashboard
                  exams={exams}
                  submissions={submissions}
                  onRefreshData={syncLiveSessions}
                  onStudentPortalPreview={handleTestRunFromTeacher}
                />
              ) : (
                <TeacherLogin
                  onSuccess={loginTeacher}
                  onGoToStudent={() => setCurrentView('student')}
                />
              )
            ) : (
              /* Case 4: Student Portal Home */
              <StudentHome
                exams={exams}
                initialExamCode={urlExamCode}
                onStartExam={startExam}
              />
            )}
          </Suspense>
        </main>

        {/* Vercel-style Minimal Footer */}
        {!activeTestSession && (
          <footer className="no-print border-t border-border bg-background/80 backdrop-blur-sm py-5 text-xs text-muted-foreground transition-colors">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-medium">
                <span className="inline-flex size-5 items-center justify-center rounded bg-foreground text-background">
                  <GraduationCap className="size-3" />
                </span>
                <span className="text-foreground font-semibold tracking-tight">SuryaPlatform</span>
                <span className="hidden sm:inline text-border">/</span>
                <span className="hidden sm:inline text-muted-foreground">
                  Secure Assessment &amp; Cloud Proctoring
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] sm:text-xs">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className={`size-1.5 rounded-full ${
                      isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-destructive'
                    }`}
                  />
                  <span className={isOnline ? undefined : 'text-destructive font-medium'}>
                    {isOnline ? 'Real-Time Sync' : 'Offline'}
                  </span>
                </span>
                <span className="text-border">•</span>
                <span>Automated Timer</span>
                <span className="text-border">•</span>
                <span>Instant Scorecards</span>

                {!isTeacherAuth && (
                  <>
                    <span className="text-border">•</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => setCurrentView('teacher')}
                      className="h-6 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                      title="Instructor Portal Access"
                    >
                      <Lock className="size-3" />
                      <span>Staff Access</span>
                    </Button>
                  </>
                )}
              </div>
            </div>
          </footer>
        )}
      </div>
    </TooltipProvider>
  );
}

export default App;
