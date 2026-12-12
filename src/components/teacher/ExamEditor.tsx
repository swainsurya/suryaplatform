import React, { useState } from 'react';
import {
  ArrowLeft,
  Save,
  Clock,
  HelpCircle,
  Trash2,
  Check,
  Plus,
  Layers,
  FileText,
  FileUp,
  Sliders,
  AlertCircle,
  ShieldCheck,
  Calendar,
  Users,
  Loader2,
  Mic,
  MicOff,
} from 'lucide-react';
import { Exam, Question } from '../../types/exam';
import { McqBuilderManual } from './McqBuilderManual';
import { McqBuilderText } from './McqBuilderText';
import { McqBuilderPdf } from './McqBuilderPdf';
import { useExamStore } from '../../store/useExamStore';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';

interface ExamEditorProps {
  initialExam?: Exam | null;
  onSaveSuccess: (savedExam: Exam) => void;
  onCancel: () => void;
}

function toDatetimeLocal(isoStr?: string): string {
  if (!isoStr) return '';
  try {
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return '';
  }
}

export const ExamEditor: React.FC<ExamEditorProps> = ({
  initialExam,
  onSaveSuccess,
  onCancel,
}) => {
  const { saveExam } = useExamStore();
  const [title, setTitle] = useState(initialExam?.title || '');
  const [description, setDescription] = useState(
    initialExam?.description ||
      'Read all questions carefully. Choose the single best answer. The timer will auto-submit upon expiration.'
  );
  const [subject, setSubject] = useState(initialExam?.subject || 'General');
  const [code, setCode] = useState(
    initialExam?.code || `EXAM-${Math.floor(1000 + Math.random() * 9000)}`
  );
  const [durationMinutes, setDurationMinutes] = useState<number>(
    initialExam?.durationMinutes || 15
  );
  const [passingPercentage, setPassingPercentage] = useState<number>(
    initialExam?.passingPercentage || 40
  );
  const [negativeMarking, setNegativeMarking] = useState<number>(
    initialExam?.negativeMarking || 0
  );
  const [shuffleQuestions, setShuffleQuestions] = useState<boolean>(
    initialExam?.shuffleQuestions ?? true
  );
  const [enableAiProctoring, setEnableAiProctoring] = useState<boolean>(
    initialExam ? Boolean(initialExam.enableAiProctoring) : false
  );
  const [enableAudioProctoring, setEnableAudioProctoring] = useState<boolean>(
    initialExam?.enableAudioProctoring !== undefined
      ? Boolean(initialExam.enableAudioProctoring)
      : true
  );
  const [maxViolationsAllowed, setMaxViolationsAllowed] = useState<number>(
    initialExam?.maxViolationsAllowed ?? 3
  );
  const [startTime, setStartTime] = useState<string>(toDatetimeLocal(initialExam?.startTime));
  const [endTime, setEndTime] = useState<string>(toDatetimeLocal(initialExam?.endTime));
  const [maxCandidates, setMaxCandidates] = useState<string>(
    initialExam?.maxCandidates ? String(initialExam.maxCandidates) : ''
  );
  const [singleAttemptOnly, setSingleAttemptOnly] = useState<boolean>(
    initialExam?.singleAttemptOnly !== undefined ? Boolean(initialExam.singleAttemptOnly) : true
  );
  const [isActive, setIsActive] = useState<boolean>(initialExam?.isActive ?? true);

  const [questions, setQuestions] = useState<Question[]>(initialExam?.questions || []);
  const [activeTab, setActiveTab] = useState<'manual' | 'text' | 'pdf'>('manual');
  const [validationError, setValidationError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);

  const handleAddQuestion = (q: Question) => {
    setQuestions((prev) => [...prev, q]);
    setValidationError('');
  };

  const handleAddMultipleQuestions = (newQuestions: Question[]) => {
    setQuestions((prev) => [...prev, ...newQuestions]);
    setValidationError('');
  };

  const handleDeleteQuestion = (id: string) => {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
  };

  const handleQuestionMarksChange = (id: string, marks: number) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, marks: Math.max(1, marks) } : q))
    );
  };

  const totalCalculatedMarks = questions.reduce((sum, q) => sum + (q.marks || 1), 0);

  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setValidationError('Please provide an Exam Title.');
      return;
    }
    if (!code.trim()) {
      setValidationError('Please provide a unique Exam Code.');
      return;
    }
    if (durationMinutes <= 0) {
      setValidationError('Duration must be at least 1 minute.');
      return;
    }
    if (questions.length === 0) {
      setValidationError('Please add at least 1 MCQ question to the exam.');
      return;
    }
    if (startTime && endTime) {
      const s = new Date(startTime).getTime();
      const eTime = new Date(endTime).getTime();
      if (!isNaN(s) && !isNaN(eTime) && eTime <= s) {
        setValidationError('Exam End Time must be later than Start Time.');
        return;
      }
    }
    if (maxCandidates && (isNaN(Number(maxCandidates)) || Number(maxCandidates) <= 0)) {
      setValidationError('Available sheets / candidate limit must be a positive number.');
      return;
    }

    const examData: Exam = {
      id: initialExam?.id || `exam-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      code: code.trim().toUpperCase(),
      title: title.trim(),
      description: description.trim(),
      subject: subject.trim(),
      durationMinutes: Number(durationMinutes),
      totalMarks: totalCalculatedMarks,
      passingPercentage: Number(passingPercentage),
      negativeMarking: Number(negativeMarking),
      shuffleQuestions,
      enableAiProctoring,
      enableAudioProctoring: enableAiProctoring ? enableAudioProctoring : false,
      maxViolationsAllowed: Number(maxViolationsAllowed),
      startTime: startTime ? new Date(startTime).toISOString() : undefined,
      endTime: endTime ? new Date(endTime).toISOString() : undefined,
      maxCandidates:
        maxCandidates && Number(maxCandidates) > 0 ? Math.floor(Number(maxCandidates)) : undefined,
      attemptedCount: initialExam?.attemptedCount || 0,
      singleAttemptOnly,
      createdAt: initialExam?.createdAt || new Date().toISOString(),
      isActive,
      isEnded: isActive ? false : (initialExam?.isEnded ?? false),
      endedAt: isActive ? undefined : initialExam?.endedAt,
      questions,
    };

    setIsSaving(true);
    setSaveStatus('Saving exam with MCQs to Firebase database...');
    try {
      await saveExam(examData);
      setSaveStatus('Exam & questions successfully saved to Firebase.');
      setTimeout(() => {
        onSaveSuccess(examData);
      }, 400);
    } catch (err) {
      console.error('Error saving exam:', err);
      onSaveSuccess(examData);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5 animate-in fade-in-0 duration-200">
      {/* Top Action Bar */}
      <Card>
        <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button type="button" variant="outline" size="icon-sm" onClick={onCancel} title="Back to Dashboard">
              <ArrowLeft className="size-4" />
            </Button>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-semibold tracking-tight">
                  {initialExam ? 'Edit Exam' : 'Create New Exam'}
                </h2>
                <Badge variant="secondary" className="font-mono text-[10px] rounded-md">
                  {questions.length} Qs · {totalCalculatedMarks} Pts · {durationMinutes}m
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Configure assessment settings &amp; build MCQs via Form, Text, or PDF
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button type="button" variant="outline" size="sm" onClick={onCancel} className="flex-1 sm:flex-initial">
              Cancel
            </Button>
            <Button type="button" size="sm" onClick={handleSaveExam} disabled={isSaving} className="flex-1 sm:flex-initial">
              {isSaving ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="size-3.5" />
                  <span>Publish Exam</span>
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {saveStatus && (
        <Alert variant="success" className="animate-in fade-in-0 duration-200">
          <Check className="size-4" />
          <AlertDescription>{saveStatus}</AlertDescription>
        </Alert>
      )}

      {validationError && (
        <Alert variant="destructive" className="animate-in fade-in-0 duration-200">
          <AlertCircle className="size-4" />
          <AlertDescription>{validationError}</AlertDescription>
        </Alert>
      )}

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: Exam Configuration */}
        <div className="space-y-4 min-w-0">
          <Card>
            <CardHeader className="py-4 px-5 border-b border-border">
              <CardTitle className="text-sm flex items-center gap-2">
                <Sliders className="size-4 text-muted-foreground" />
                <span>Exam Configuration</span>
              </CardTitle>
            </CardHeader>

            <CardContent className="p-5 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="editor-title" className="uppercase tracking-wider text-[11px]">
                  Exam Title *
                </Label>
                <Input
                  id="editor-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Data Structures Mid-Term"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="editor-subject" className="uppercase tracking-wider text-[11px]">
                    Subject
                  </Label>
                  <Input
                    id="editor-subject"
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. CS"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="editor-code" className="uppercase tracking-wider text-[11px]">
                    Exam Code *
                  </Label>
                  <Input
                    id="editor-code"
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="e.g. REACT-101"
                    className="font-mono font-semibold uppercase"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="editor-duration" className="uppercase tracking-wider text-[11px]">
                    <Clock className="size-3.5" />
                    <span>Timer (Minutes) *</span>
                  </Label>
                  <Badge variant="secondary" className="font-mono text-[10px]">
                    {durationMinutes} min
                  </Badge>
                </div>
                <Input
                  id="editor-duration"
                  type="number"
                  min="1"
                  max="300"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Math.max(1, Number(e.target.value)))}
                  className="font-mono font-semibold"
                />
                <p className="text-[11px] text-muted-foreground">
                  Auto-submits when countdown reaches zero.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="editor-pass" className="uppercase tracking-wider text-[11px]">
                    Pass Mark (%)
                  </Label>
                  <Input
                    id="editor-pass"
                    type="number"
                    min="1"
                    max="100"
                    value={passingPercentage}
                    onChange={(e) => setPassingPercentage(Number(e.target.value))}
                    className="font-mono"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="uppercase tracking-wider text-[11px]">Negative Mark</Label>
                  <Select
                    value={String(negativeMarking)}
                    onValueChange={(val) => setNegativeMarking(Number(val))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">None (0)</SelectItem>
                      <SelectItem value="0.25">-0.25 (1/4th)</SelectItem>
                      <SelectItem value="0.33">-0.33 (1/3rd)</SelectItem>
                      <SelectItem value="0.5">-0.5 (Half)</SelectItem>
                      <SelectItem value="1">-1 (Full)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="editor-desc" className="uppercase tracking-wider text-[11px]">
                  Instructions for Student
                </Label>
                <Textarea
                  id="editor-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Guidelines or instructions"
                  className="text-xs"
                />
              </div>

              <Separator />

              {/* Schedule Window */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <Label className="uppercase tracking-wider text-[11px]">
                    <Calendar className="size-3.5" />
                    <span>Schedule Window</span>
                  </Label>
                  {(startTime || endTime) && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => {
                        setStartTime('');
                        setEndTime('');
                      }}
                      className="h-6 px-1.5 text-[10px] text-red-500 hover:text-red-600"
                    >
                      Clear
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label htmlFor="editor-start" className="text-[10px]">
                      Start Date &amp; Time
                    </Label>
                    <Input
                      id="editor-start"
                      type="datetime-local"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="h-8 text-xs px-2"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="editor-end" className="text-[10px]">
                      End Date &amp; Time
                    </Label>
                    <Input
                      id="editor-end"
                      type="datetime-local"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="h-8 text-xs px-2"
                    />
                  </div>
                </div>
                <p className="text-[10px] text-muted-foreground">
                  Leave blank for anytime access.
                </p>
              </div>

              <Separator />

              {/* Candidate Limit */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="editor-sheets" className="uppercase tracking-wider text-[11px]">
                    <Users className="size-3.5" />
                    <span>Available Sheets</span>
                  </Label>
                  <Badge variant="secondary" className="font-mono text-[10px]">
                    {maxCandidates ? `${maxCandidates} sheets` : 'Unlimited'}
                  </Badge>
                </div>
                <Input
                  id="editor-sheets"
                  type="number"
                  min="1"
                  placeholder="e.g. 50 (blank = unlimited)"
                  value={maxCandidates}
                  onChange={(e) => setMaxCandidates(e.target.value)}
                />
              </div>

              <Separator />

              {/* Switches */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="sw-active" className="text-xs text-foreground cursor-pointer">
                    Active &amp; Accepting Submissions
                  </Label>
                  <Switch id="sw-active" checked={isActive} onCheckedChange={setIsActive} />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="sw-shuffle" className="text-xs text-foreground cursor-pointer">
                    Shuffle Questions
                  </Label>
                  <Switch
                    id="sw-shuffle"
                    checked={shuffleQuestions}
                    onCheckedChange={setShuffleQuestions}
                  />
                </div>

                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <Label htmlFor="sw-single" className="text-xs text-foreground cursor-pointer">
                      Single Attempt Only
                    </Label>
                    <p className="text-[10px] text-muted-foreground">
                      Restricts candidates to 1 attempt per device.
                    </p>
                  </div>
                  <Switch
                    id="sw-single"
                    checked={singleAttemptOnly}
                    onCheckedChange={setSingleAttemptOnly}
                  />
                </div>
              </div>

              <Separator />

              {/* Proctoring Mode */}
              <div className="space-y-2.5">
                <Label className="uppercase tracking-wider text-[11px]">
                  Exam Mode &amp; Proctoring
                </Label>

                <div className="grid grid-cols-1 xs:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEnableAiProctoring(false)}
                    className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                      !enableAiProctoring
                        ? 'border-foreground bg-secondary ring-1 ring-foreground/20'
                        : 'border-border bg-card hover:bg-secondary/50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-xs">Standard</span>
                      {!enableAiProctoring && <span className="size-2 rounded-full bg-foreground" />}
                    </div>
                    <p className="text-[10px] text-muted-foreground leading-snug">
                      No camera required.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setEnableAiProctoring(true)}
                    className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                      enableAiProctoring
                        ? 'border-foreground bg-secondary ring-1 ring-foreground/20'
                        : 'border-border bg-card hover:bg-secondary/50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-xs flex items-center gap-1">
                        <ShieldCheck className="size-3.5 text-emerald-500" />
                        <span>AI Proctored</span>
                      </span>
                      {enableAiProctoring && <span className="size-2 rounded-full bg-emerald-500" />}
                    </div>
                    <p className="text-[10px] text-muted-foreground leading-snug">
                      Webcam, tab lock &amp; optional audio.
                    </p>
                  </button>
                </div>

                {enableAiProctoring && (
                  <div className="p-3 rounded-lg bg-secondary/70 border border-border space-y-3 animate-in fade-in-0 duration-150">
                    <div className="flex items-center justify-between gap-3">
                      <div className="space-y-0.5 min-w-0">
                        <Label htmlFor="audio-proctoring-toggle" className="text-[11px] flex items-center gap-1.5 cursor-pointer">
                          {enableAudioProctoring ? (
                            <Mic className="size-3.5 text-emerald-500 shrink-0" />
                          ) : (
                            <MicOff className="size-3.5 text-muted-foreground shrink-0" />
                          )}
                          <span>Audio Proctoring</span>
                        </Label>
                        <p className="text-[10px] text-muted-foreground leading-snug">
                          {enableAudioProctoring
                            ? 'Detects sustained voices & background noise via microphone.'
                            : 'Microphone disabled — camera & tab lock only.'}
                        </p>
                      </div>
                      <Switch
                        id="audio-proctoring-toggle"
                        checked={enableAudioProctoring}
                        onCheckedChange={setEnableAudioProctoring}
                      />
                    </div>

                    <Separator />

                    <div className="space-y-1.5">
                      <Label className="text-[11px]">Auto-Terminate After Strikes</Label>
                      <Select
                        value={String(maxViolationsAllowed)}
                        onValueChange={(val) => setMaxViolationsAllowed(Number(val))}
                      >
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1">1 Strike (Strict)</SelectItem>
                          <SelectItem value="2">2 Strikes (High security)</SelectItem>
                          <SelectItem value="3">3 Strikes (Recommended)</SelectItem>
                          <SelectItem value="5">5 Strikes (Lenient)</SelectItem>
                          <SelectItem value="999">Unlimited (Log only)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Summary Card */}
          <Card className="bg-secondary/50">
            <CardContent className="p-4 text-xs space-y-2">
              <div className="flex justify-between font-semibold">
                <span>Total Questions</span>
                <span className="font-mono">{questions.length}</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span>Total Marks</span>
                <span className="font-mono">{totalCalculatedMarks} pts</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Time Allowed</span>
                <span className="font-mono">{durationMinutes} min</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Available Sheets</span>
                <span className="font-mono">{maxCandidates ? `${maxCandidates}` : 'Unlimited'}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Attempt Policy</span>
                <span>{singleAttemptOnly ? '1 Attempt Only' : 'Multiple'}</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right: MCQ Builders & Question List */}
        <div className="lg:col-span-2 space-y-5 min-w-0">
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'manual' | 'text' | 'pdf')}>
            <TabsList className="grid grid-cols-3 w-full h-10">
              <TabsTrigger value="manual" className="h-8 text-xs">
                <Plus className="size-3.5" />
                <span>Manual Form</span>
              </TabsTrigger>
              <TabsTrigger value="text" className="h-8 text-xs">
                <FileText className="size-3.5" />
                <span>From Text</span>
              </TabsTrigger>
              <TabsTrigger value="pdf" className="h-8 text-xs">
                <FileUp className="size-3.5" />
                <span>From PDF</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="manual">
              <McqBuilderManual onAddQuestion={handleAddQuestion} />
            </TabsContent>
            <TabsContent value="text">
              <McqBuilderText onAddQuestions={handleAddMultipleQuestions} />
            </TabsContent>
            <TabsContent value="pdf">
              <McqBuilderPdf onAddQuestions={handleAddMultipleQuestions} />
            </TabsContent>
          </Tabs>

          {/* Question List */}
          <Card>
            <CardHeader className="py-4 px-5 border-b border-border flex-row items-center justify-between space-y-0">
              <CardTitle className="text-sm flex items-center gap-2">
                <Layers className="size-4 text-muted-foreground" />
                <span>Questions in Exam ({questions.length})</span>
              </CardTitle>
              <Badge variant="secondary" className="font-mono">
                Total: {totalCalculatedMarks} Pts
              </Badge>
            </CardHeader>

            <CardContent className="p-5">
              {questions.length === 0 ? (
                <div className="text-center py-10 px-4 bg-secondary/40 rounded-lg border border-dashed border-border">
                  <HelpCircle className="size-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-xs sm:text-sm font-medium text-foreground">No questions added yet</p>
                  <p className="text-[11px] text-muted-foreground max-w-sm mx-auto mt-1">
                    Use Manual Form, Paste Text, or Upload PDF above to populate this assessment.
                  </p>
                </div>
              ) : (
                <ScrollArea className="max-h-[500px] pr-2">
                  <div className="space-y-3">
                    {questions.map((q, idx) => (
                      <div
                        key={q.id}
                        className="p-3.5 rounded-lg border border-border bg-secondary/30 hover:bg-secondary/60 transition-colors space-y-2.5 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-start gap-2.5 flex-1 min-w-0">
                            <span className="size-5 rounded bg-primary text-primary-foreground font-mono font-semibold flex items-center justify-center shrink-0 text-[10px]">
                              {idx + 1}
                            </span>
                            <p className="font-medium text-foreground leading-snug">
                              {q.questionText}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <div className="flex items-center gap-1">
                              <Label className="text-[10px]">Pts:</Label>
                              <Input
                                type="number"
                                min="1"
                                max="50"
                                value={q.marks || 1}
                                onChange={(e) => handleQuestionMarksChange(q.id, Number(e.target.value))}
                                className="w-12 h-7 px-1 text-center font-mono text-xs"
                              />
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              onClick={() => handleDeleteQuestion(q.id)}
                              className="text-muted-foreground hover:text-red-500"
                              title="Delete Question"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:pl-7">
                          {q.options.map((opt, oIdx) => {
                            const isCorrect = q.correctOptionIndex === oIdx;
                            return (
                              <div
                                key={oIdx}
                                className={`p-2 rounded-md text-[11px] flex items-start gap-1.5 border ${
                                  isCorrect
                                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-medium border-emerald-500/30'
                                    : 'bg-background text-muted-foreground border-border'
                                }`}
                              >
                                <span className="font-mono opacity-70 shrink-0">{String.fromCharCode(65 + oIdx)}.</span>
                                <span className="break-words min-w-0 flex-1">{opt}</span>
                                {isCorrect && <Check className="size-3.5 text-emerald-500 ml-auto shrink-0" />}
                              </div>
                            );
                          })}
                        </div>

                        {q.explanation && (
                          <p className="text-[11px] text-muted-foreground italic sm:pl-7">
                            Note: {q.explanation}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
