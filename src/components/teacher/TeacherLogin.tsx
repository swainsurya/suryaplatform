import React, { useState } from 'react';
import {
  ShieldCheck,
  ArrowRight,
  AlertCircle,
  ArrowLeft,
  Sparkles,
  CheckCircle2,
  Lock,
  LogIn,
  Loader2,
} from 'lucide-react';
import {
  loginWithGoogle,
  formatAuthError,
  AUTHORIZED_TEACHER_EMAIL,
} from '../../services/firebaseAuth';
import { TeacherUser } from '../../types/exam';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';

interface TeacherLoginProps {
  onSuccess: (user?: TeacherUser) => void;
  onGoToStudent: () => void;
}

export const TeacherLogin: React.FC<TeacherLoginProps> = ({ onSuccess, onGoToStudent }) => {
  const [error, setError] = useState('');
  const [infoMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleGoogleSignIn = async () => {
    setError('');
    setIsSubmitting(true);
    try {
      const teacher = await loginWithGoogle();
      onSuccess(teacher);
    } catch (err: any) {
      setError(formatAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative flex-1 flex items-center justify-center p-4 overflow-hidden">
      <div className="vercel-grid-bg absolute inset-0 pointer-events-none [mask-image:radial-gradient(ellipse_at_center,black_35%,transparent_75%)]" />

      <div className="relative w-full max-w-md animate-in fade-in-0 zoom-in-95 duration-200">
        <Card className="shadow-xl dark:shadow-none bg-card/95 backdrop-blur-sm">
          <CardHeader className="text-center pb-4 space-y-2">
            <div className="size-12 rounded-xl bg-primary text-primary-foreground flex items-center justify-center mx-auto shadow-xs mb-1">
              <ShieldCheck className="size-6" />
            </div>
            <Badge variant="outline" className="mx-auto rounded-full font-mono text-[10px]">
              Staff Authentication
            </Badge>
            <CardTitle className="text-2xl font-bold tracking-tight">
              Teacher Portal Login
            </CardTitle>
            <CardDescription>
              Protected examination studio &amp; live AI proctoring console
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            {/* Authorized Account Info */}
            <div className="p-3.5 rounded-lg bg-secondary/70 border border-border flex items-start gap-3">
              <div className="size-8 rounded-md bg-primary text-primary-foreground flex items-center justify-center shrink-0 mt-0.5">
                <Sparkles className="size-4" />
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-muted-foreground block">
                  Single Authorized Account
                </span>
                <div className="text-xs sm:text-sm font-semibold font-mono text-foreground truncate">
                  {AUTHORIZED_TEACHER_EMAIL}
                </div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Only this verified Google account can manage exams, inspect question banks, and monitor candidates.
                </p>
              </div>
            </div>

            {error && (
              <Alert variant="destructive" className="animate-in fade-in-0 duration-150">
                <AlertCircle className="size-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {infoMessage && (
              <Alert variant="success" className="animate-in fade-in-0 duration-150">
                <CheckCircle2 className="size-4" />
                <AlertDescription>{infoMessage}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-3">
              <Button
                type="button"
                size="lg"
                onClick={handleGoogleSignIn}
                disabled={isSubmitting}
                className="w-full justify-between group font-semibold"
              >
                <span className="flex items-center gap-2.5">
                  {isSubmitting ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <LogIn className="size-4" />
                  )}
                  <span>
                    {isSubmitting ? 'Authenticating with Google...' : 'Continue with Google'}
                  </span>
                </span>
                <ArrowRight className="size-4 opacity-70 group-hover:translate-x-0.5 transition-transform" />
              </Button>

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
                <Lock className="size-3" />
                <span>Protected by Firebase Google Single Sign-On</span>
              </div>
            </div>

            <Separator />

            <div className="flex justify-center">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onGoToStudent}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="size-3.5" />
                <span>Return to Student Examination Portal</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
