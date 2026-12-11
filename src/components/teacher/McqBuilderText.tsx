import React, { useState } from 'react';
import {
  FileText,
  Sparkles,
  CheckCircle2,
  Plus,
  Info,
  Lightbulb,
} from 'lucide-react';
import { Question } from '../../types/exam';
import {
  parseMCQFromStructuredText,
  generateMCQsFromRawNotes,
  SAMPLE_MCQ_TEXT,
} from '../../services/mcqExtractor';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';

interface McqBuilderTextProps {
  onAddQuestions: (questions: Question[]) => void;
}

export const McqBuilderText: React.FC<McqBuilderTextProps> = ({ onAddQuestions }) => {
  const [inputText, setInputText] = useState('');
  const [parsedQuestions, setParsedQuestions] = useState<Question[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [statusMessage, setStatusMessage] = useState<{
    text: string;
    type: 'info' | 'success' | 'error';
  } | null>(null);

  const handleLoadSample = () => {
    setInputText(SAMPLE_MCQ_TEXT);
    setStatusMessage({
      text: 'Sample questions loaded. Click "Parse Structured MCQs" to preview.',
      type: 'info',
    });
  };

  const handleParseStructured = () => {
    if (!inputText.trim()) {
      setStatusMessage({ text: 'Please paste or enter some text first.', type: 'error' });
      return;
    }
    const results = parseMCQFromStructuredText(inputText);
    if (results.length === 0) {
      setStatusMessage({
        text: 'Could not detect structured questions (Q1. ... A) ... B) ... Answer: X). Try "Smart Generate from Notes" instead.',
        type: 'error',
      });
    } else {
      setParsedQuestions(results);
      setSelectedIds(new Set(results.map((q) => q.id)));
      setStatusMessage({
        text: `Successfully parsed ${results.length} questions from text.`,
        type: 'success',
      });
    }
  };

  const handleSmartGenerate = () => {
    if (!inputText.trim() || inputText.trim().length < 50) {
      setStatusMessage({
        text: 'Please paste at least a paragraph of lecture notes (50+ characters).',
        type: 'error',
      });
      return;
    }
    const results = generateMCQsFromRawNotes(inputText, 6);
    if (results.length === 0) {
      setStatusMessage({
        text: 'Could not auto-generate questions from this text. Ensure notes contain descriptive sentences.',
        type: 'error',
      });
    } else {
      setParsedQuestions(results);
      setSelectedIds(new Set(results.map((q) => q.id)));
      setStatusMessage({
        text: `Smart generator created ${results.length} MCQs from your notes.`,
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
      setStatusMessage({ text: 'Please select at least one question to import.', type: 'error' });
      return;
    }
    onAddQuestions(selected);
    setStatusMessage({
      text: `Imported ${selected.length} questions to your exam.`,
      type: 'success',
    });
    setParsedQuestions([]);
    setSelectedIds(new Set());
    setInputText('');
  };

  return (
    <Card>
      <CardHeader className="py-4 px-5 flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border space-y-0">
        <div>
          <CardTitle className="text-xs sm:text-sm flex items-center gap-2">
            <FileText className="size-4 text-muted-foreground" />
            <span>Create MCQs from Text</span>
          </CardTitle>
          <CardDescription className="text-[11px] mt-0.5">
            Paste formatted questions or raw lecture notes to extract MCQs automatically.
          </CardDescription>
        </div>

        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={handleLoadSample}
          className="self-start sm:self-auto"
        >
          <Lightbulb className="size-3.5" />
          <span>Sample Format</span>
        </Button>
      </CardHeader>

      <CardContent className="p-5 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="text-mcq-input" className="uppercase tracking-wider text-[11px]">
            Paste Text / Question Bank
          </Label>
          <Textarea
            id="text-mcq-input"
            rows={5}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={`Q1. What is React?\nA) A UI library\nB) A database\nC) An OS\nD) A protocol\nAnswer: A\nExplanation: React is a UI library.`}
            className="font-mono text-xs sm:text-sm placeholder:font-sans"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <Button type="button" size="sm" onClick={handleParseStructured}>
            <CheckCircle2 className="size-3.5" />
            <span>Parse Structured MCQs</span>
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={handleSmartGenerate}>
            <Sparkles className="size-3.5" />
            <span>Smart Generate from Notes</span>
          </Button>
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
            <Info className="size-4" />
            <AlertDescription>{statusMessage.text}</AlertDescription>
          </Alert>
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
                {parsedQuestions.map((q, qIdx) => {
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
                            {qIdx + 1}. {q.questionText}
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
