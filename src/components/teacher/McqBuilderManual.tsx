import React, { useState } from 'react';
import { Plus, Check, HelpCircle } from 'lucide-react';
import { Question } from '../../types/exam';
import { generateId } from '../../services/mcqExtractor';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface McqBuilderManualProps {
  onAddQuestion: (question: Question) => void;
}

export const McqBuilderManual: React.FC<McqBuilderManualProps> = ({ onAddQuestion }) => {
  const [questionText, setQuestionText] = useState('');
  const [options, setOptions] = useState<string[]>(['', '', '', '']);
  const [correctOptionIndex, setCorrectOptionIndex] = useState<number>(0);
  const [explanation, setExplanation] = useState('');
  const [marks, setMarks] = useState<number>(1);
  const [error, setError] = useState('');

  const handleOptionChange = (idx: number, val: string) => {
    const updated = [...options];
    updated[idx] = val;
    setOptions(updated);
    if (error) setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionText.trim()) {
      setError('Please provide a question statement.');
      return;
    }

    const filledOptions = options.map((o) => o.trim());
    if (filledOptions.some((o) => !o)) {
      setError('Please fill in all 4 options.');
      return;
    }

    const newQuestion: Question = {
      id: generateId(),
      questionText: questionText.trim(),
      options: filledOptions,
      correctOptionIndex,
      explanation: explanation.trim() || undefined,
      marks: Math.max(1, Number(marks) || 1),
    };

    onAddQuestion(newQuestion);

    setQuestionText('');
    setOptions(['', '', '', '']);
    setCorrectOptionIndex(0);
    setExplanation('');
    setError('');
  };

  return (
    <Card>
      <form onSubmit={handleSubmit}>
        <CardHeader className="py-4 px-5 flex-row flex-wrap items-center justify-between gap-2 border-b border-border space-y-0">
          <CardTitle className="text-xs sm:text-sm flex items-center gap-2">
            <span>Manual Question Builder</span>
            <span className="text-[11px] font-normal text-muted-foreground">(Single Entry)</span>
          </CardTitle>
          <div className="flex items-center gap-2">
            <Label htmlFor="manual-q-marks" className="text-xs">
              Marks:
            </Label>
            <Input
              id="manual-q-marks"
              type="number"
              min="1"
              max="100"
              value={marks}
              onChange={(e) => setMarks(Number(e.target.value))}
              className="w-16 h-7 px-2 text-xs font-mono text-center"
            />
          </div>
        </CardHeader>

        <CardContent className="p-5 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="manual-q-text" className="uppercase tracking-wider text-[11px]">
              Question Statement *
            </Label>
            <Textarea
              id="manual-q-text"
              rows={3}
              value={questionText}
              onChange={(e) => {
                setQuestionText(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g. Which React Hook should be used for subscribing to WebSocket events?"
            />
          </div>

          <div className="space-y-2">
            <Label className="uppercase tracking-wider text-[11px]">
              Answer Options (Select correct option) *
            </Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {options.map((opt, idx) => {
                const letter = String.fromCharCode(65 + idx);
                const isCorrect = correctOptionIndex === idx;

                return (
                  <div
                    key={idx}
                    className={`flex items-center gap-2 p-2 rounded-lg border transition-colors ${
                      isCorrect
                        ? 'border-emerald-500/60 bg-emerald-500/5 ring-1 ring-emerald-500/30'
                        : 'border-border bg-secondary/40 hover:border-foreground/20'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setCorrectOptionIndex(idx)}
                      className={`size-7 rounded-md flex items-center justify-center text-xs font-mono font-semibold shrink-0 transition-colors cursor-pointer ${
                        isCorrect
                          ? 'bg-emerald-600 text-white'
                          : 'bg-background border border-border text-muted-foreground hover:text-foreground'
                      }`}
                      title={`Mark option ${letter} as correct`}
                    >
                      {isCorrect ? <Check className="size-3.5 stroke-[2.5]" /> : letter}
                    </button>
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) => handleOptionChange(idx, e.target.value)}
                      placeholder={`Option ${letter}`}
                      className="w-full bg-transparent text-xs sm:text-sm focus:outline-none px-1 text-foreground placeholder:text-muted-foreground"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="manual-q-expl" className="uppercase tracking-wider text-[11px]">
              <span>Explanation / Notes (Optional)</span>
              <HelpCircle className="size-3.5 text-muted-foreground" />
            </Label>
            <Input
              id="manual-q-expl"
              type="text"
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder="e.g. useEffect runs after component renders."
            />
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="flex justify-end pt-1">
            <Button type="submit" size="sm" className="w-full sm:w-auto">
              <Plus className="size-4" />
              <span>Add Question to Exam</span>
            </Button>
          </div>
        </CardContent>
      </form>
    </Card>
  );
};
