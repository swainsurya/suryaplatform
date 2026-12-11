import React, { useState } from 'react';
import {
  FileUp,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Plus,
  Loader2,
} from 'lucide-react';
import { Question } from '../../types/exam';
import { extractTextFromPdf } from '../../services/pdfParser';
import { parseMCQFromStructuredText, generateMCQsFromRawNotes } from '../../services/mcqExtractor';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';

interface McqBuilderPdfProps {
  onAddQuestions: (questions: Question[]) => void;
}

export const McqBuilderPdf: React.FC<McqBuilderPdfProps> = ({ onAddQuestions }) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [extractedText, setExtractedText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [parsedQuestions, setParsedQuestions] = useState<Question[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [statusMessage, setStatusMessage] = useState<{
    text: string;
    type: 'success' | 'error' | 'info';
  } | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setStatusMessage({ text: 'Please upload a valid PDF document (.pdf)', type: 'error' });
      return;
    }

    setSelectedFile(file);
    setIsLoading(true);
    setStatusMessage({ text: `Extracting text from "${file.name}"...`, type: 'info' });

    try {
      const text = await extractTextFromPdf(file);
      setExtractedText(text);
      setIsLoading(false);
      setStatusMessage({
        text: `Extracted ${text.length} characters from ${file.name}.`,
        type: 'success',
      });

      const autoStructured = parseMCQFromStructuredText(text);
      if (autoStructured.length > 0) {
        setParsedQuestions(autoStructured);
        setSelectedIds(new Set(autoStructured.map((q) => q.id)));
      }
    } catch (err) {
      setIsLoading(false);
      const msg = err instanceof Error ? err.message : 'Failed to extract text from PDF';
      setStatusMessage({ text: msg, type: 'error' });
    }
  };

  const handleParseStructured = () => {
    if (!extractedText.trim()) {
      setStatusMessage({ text: 'No text extracted from PDF yet.', type: 'error' });
      return;
    }
    const questions = parseMCQFromStructuredText(extractedText);
    if (questions.length === 0) {
      setStatusMessage({
        text: 'No structured questions found (e.g. Q1... A) B) C) D) Answer: X). Try "Smart Generate" instead.',
        type: 'info',
      });
    } else {
      setParsedQuestions(questions);
      setSelectedIds(new Set(questions.map((q) => q.id)));
      setStatusMessage({ text: `Found ${questions.length} questions in PDF.`, type: 'success' });
    }
  };

  const handleSmartGenerate = () => {
    if (!extractedText.trim()) {
      setStatusMessage({ text: 'No text extracted from PDF yet.', type: 'error' });
      return;
    }
    const questions = generateMCQsFromRawNotes(extractedText, 8);
    if (questions.length === 0) {
      setStatusMessage({
        text: 'Could not auto-generate MCQs from this text. Ensure the PDF contains descriptive sentences.',
        type: 'error',
      });
    } else {
      setParsedQuestions(questions);
      setSelectedIds(new Set(questions.map((q) => q.id)));
      setStatusMessage({
        text: `Smart generator extracted ${questions.length} questions from PDF.`,
        type: 'success',
      });
    }
  };

  const toggleSelect = (id: string) => {
    const updated = new Set(selectedIds);
    if (updated.has(id)) {
      updated.delete(id);
    } else {
      updated.add(id);
    }
    setSelectedIds(updated);
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === parsedQuestions.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(parsedQuestions.map((q) => q.id)));
    }
  };

  const handleImportSelected = () => {
    const selected = parsedQuestions.filter((q) => selectedIds.has(q.id));
    if (selected.length === 0) {
      setStatusMessage({ text: 'Please select at least one question.', type: 'error' });
      return;
    }
    onAddQuestions(selected);
    setStatusMessage({
      text: `Successfully added ${selected.length} questions to exam.`,
      type: 'success',
    });
    setParsedQuestions([]);
    setSelectedIds(new Set());
    setSelectedFile(null);
    setExtractedText('');
  };

  return (
    <Card>
      <CardHeader className="py-4 px-5 border-b border-border space-y-0.5">
        <CardTitle className="text-xs sm:text-sm flex items-center gap-2">
          <FileUp className="size-4 text-muted-foreground" />
          <span>Upload PDF &amp; Generate MCQs</span>
        </CardTitle>
        <CardDescription className="text-[11px]">
          Upload any PDF containing question papers, past exams, or syllabus notes.
        </CardDescription>
      </CardHeader>

      <CardContent className="p-5 space-y-4">
        {/* Upload Dropzone */}
        <div className="border border-dashed border-border hover:border-foreground/40 bg-secondary/40 hover:bg-secondary/70 rounded-xl p-6 text-center transition-colors">
          <input
            type="file"
            id="pdf-upload"
            accept="application/pdf"
            onChange={handleFileChange}
            className="hidden"
            disabled={isLoading}
          />
          <label htmlFor="pdf-upload" className="cursor-pointer flex flex-col items-center justify-center gap-2">
            <div className="size-10 rounded-lg bg-background border border-border text-foreground flex items-center justify-center shadow-2xs">
              {isLoading ? <Loader2 className="size-5 animate-spin" /> : <FileUp className="size-5" />}
            </div>
            <div>
              <span className="text-xs sm:text-sm font-medium text-foreground hover:underline break-all">
                {selectedFile ? selectedFile.name : 'Click to upload PDF document'}
              </span>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Supports question papers, syllabus, notes (.pdf)
              </p>
            </div>
          </label>
        </div>

        {statusMessage && (
          <Alert
            variant={
              statusMessage.type === 'success'
                ? 'success'
                : statusMessage.type === 'error'
                ? 'destructive'
                : 'info'
            }
          >
            {statusMessage.type === 'error' ? (
              <AlertCircle className="size-4" />
            ) : (
              <CheckCircle2 className="size-4" />
            )}
            <AlertDescription>{statusMessage.text}</AlertDescription>
          </Alert>
        )}

        {extractedText && (
          <div className="space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <Label className="uppercase tracking-wider text-[11px]">
                Extracted Text ({extractedText.length} chars)
              </Label>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="xs" onClick={handleParseStructured}>
                  <CheckCircle2 className="size-3.5" />
                  <span>Parse Q&amp;A Format</span>
                </Button>
                <Button type="button" variant="secondary" size="xs" onClick={handleSmartGenerate}>
                  <Sparkles className="size-3.5" />
                  <span>Smart Generate</span>
                </Button>
              </div>
            </div>

            <Textarea
              rows={4}
              value={extractedText}
              onChange={(e) => setExtractedText(e.target.value)}
              className="font-mono text-xs"
            />
          </div>
        )}

        {parsedQuestions.length > 0 && (
          <div className="space-y-3 pt-1">
            <Separator />
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer select-none">
                <Checkbox
                  checked={selectedIds.size === parsedQuestions.length}
                  onCheckedChange={toggleSelectAll}
                />
                <span>
                  Select All ({selectedIds.size}/{parsedQuestions.length})
                </span>
              </label>

              <Button
                type="button"
                variant="success"
                size="sm"
                onClick={handleImportSelected}
                disabled={selectedIds.size === 0}
              >
                <Plus className="size-3.5" />
                <span>Import Selected ({selectedIds.size})</span>
              </Button>
            </div>

            <ScrollArea className="max-h-72 pr-2">
              <div className="space-y-2.5">
                {parsedQuestions.map((q, idx) => {
                  const isSelected = selectedIds.has(q.id);
                  return (
                    <div
                      key={q.id}
                      onClick={() => toggleSelect(q.id)}
                      className={`p-3 rounded-lg border text-xs cursor-pointer transition-colors ${
                        isSelected
                          ? 'border-foreground/50 bg-secondary'
                          : 'border-border bg-card hover:bg-secondary/50'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <Checkbox checked={isSelected} className="mt-0.5 pointer-events-none" />
                        <div className="flex-1 space-y-2 min-w-0">
                          <p className="font-medium text-foreground leading-snug">
                            {idx + 1}. {q.questionText}
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {q.options.map((opt, optIdx) => {
                              const isCorrect = q.correctOptionIndex === optIdx;
                              return (
                                <div
                                  key={optIdx}
                                  className={`px-2 py-1.5 rounded-md text-[11px] break-words border ${
                                    isCorrect
                                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-medium border-emerald-500/30'
                                      : 'text-muted-foreground bg-background border-border'
                                  }`}
                                >
                                  <span className="font-mono mr-1 opacity-70">
                                    {String.fromCharCode(65 + optIdx)}.
                                  </span>
                                  <span>{opt}</span>
                                </div>
                              );
                            })}
                          </div>
                          {q.explanation && (
                            <p className="text-[11px] text-muted-foreground italic">
                              Note: {q.explanation}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
