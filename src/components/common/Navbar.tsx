import React, { useState } from 'react';
import {
  BookOpen,
  LogOut,
  ShieldCheck,
  RotateCcw,
  Lock,
  Sun,
  Moon,
  GraduationCap,
} from 'lucide-react';
import { useExamStore } from '../../store/useExamStore';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

export const Navbar: React.FC = () => {
  const {
    currentView,
    setCurrentView,
    isTeacherAuth,
    teacherUser,
    logoutTeacher,
    resetDemoData,
    theme,
    toggleTheme,
  } = useExamStore();

  const [resetSuccess, setResetSuccess] = useState(false);

  const handleReset = () => {
    resetDemoData();
    setResetSuccess(true);
    setTimeout(() => setResetSuccess(false), 2500);
  };

  return (
    <header className="no-print sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-md transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-2">
        {/* Vercel-style Brand Lockup */}
        <div
          onClick={() => setCurrentView('student')}
          className="flex items-center gap-2.5 cursor-pointer group min-w-0"
        >
          <div className="size-8 rounded-lg bg-foreground text-background flex items-center justify-center shadow-2xs group-hover:scale-105 transition-transform shrink-0">
            <GraduationCap className="size-4" />
          </div>
          <span className="text-border hidden sm:inline text-lg font-light select-none">/</span>
          <div className="min-w-0 flex items-center gap-2">
            <span className="font-semibold text-sm sm:text-base tracking-tight text-foreground truncate">
              SuryaPlatform
            </span>
            <Badge variant="secondary" className="hidden sm:inline-flex font-mono text-[10px] rounded-md px-1.5 py-0">
              Exam Suite
            </Badge>
          </div>
        </div>

        {/* Right Navigation Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {resetSuccess && (
            <Badge variant="success" className="animate-in fade-in-0 slide-in-from-top-1 duration-200">
              Demo Reset
            </Badge>
          )}

          {/* Theme Toggle */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={toggleTheme}
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              >
                {theme === 'dark' ? (
                  <Sun className="size-4 text-amber-400 animate-in spin-in-90 duration-200" />
                ) : (
                  <Moon className="size-4 text-muted-foreground animate-in spin-in-90 duration-200" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            </TooltipContent>
          </Tooltip>

          {/* Teacher / Student Switcher */}
          {isTeacherAuth ? (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <Tabs
                value={currentView}
                onValueChange={(val) => setCurrentView(val as 'student' | 'teacher')}
              >
                <TabsList className="h-8 p-0.5">
                  <TabsTrigger value="student" className="h-7 px-2 sm:px-2.5 text-xs" title="Student View">
                    <BookOpen className="size-3.5" />
                    <span className="hidden sm:inline">Student</span>
                  </TabsTrigger>
                  <TabsTrigger value="teacher" className="h-7 px-2 sm:px-2.5 text-xs" title="Teacher View">
                    <ShieldCheck className="size-3.5" />
                    <span className="hidden sm:inline">Teacher</span>
                    <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  </TabsTrigger>
                </TabsList>
              </Tabs>

              {teacherUser && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Badge variant="outline" className="hidden md:inline-flex h-8 px-2.5 rounded-md gap-1.5 max-w-[170px] bg-secondary/60">
                      <span className="size-1.5 rounded-full bg-emerald-500 shrink-0" />
                      <span className="truncate font-normal">
                        {teacherUser.displayName || teacherUser.email?.split('@')[0]}
                      </span>
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent>
                    {teacherUser.email || teacherUser.displayName}
                  </TooltipContent>
                </Tooltip>
              )}

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={logoutTeacher}
                    className="h-8 text-xs text-red-600 dark:text-red-400 hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 hover:border-red-500/30"
                  >
                    <LogOut className="size-3.5" />
                    <span className="hidden md:inline">Logout</span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Logout from Teacher Portal</TooltipContent>
              </Tooltip>
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCurrentView('teacher')}
              className="h-8 text-xs"
            >
              <Lock className="size-3.5 text-muted-foreground" />
              <span>Teacher Portal</span>
            </Button>
          )}

          {/* Reset Demo Confirmation Dialog */}
          <AlertDialog>
            <Tooltip>
              <TooltipTrigger asChild>
                <AlertDialogTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="hidden xl:inline-flex h-8 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <RotateCcw className="size-3.5" />
                    <span>Reset Demo</span>
                  </Button>
                </AlertDialogTrigger>
              </TooltipTrigger>
              <TooltipContent>Reload initial sample exams</TooltipContent>
            </Tooltip>

            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Reset demo data?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will restore all exams and participant submissions in local storage back to the initial sample data.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleReset}>
                  Reset Data
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </header>
  );
};
