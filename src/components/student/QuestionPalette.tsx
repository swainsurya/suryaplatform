import React, { useState } from 'react';
import { Bookmark, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';

interface QuestionPaletteProps {
  totalQuestions: number;
  currentIndex: number;
  userAnswers: Record<string, number | null>;
  markedForReview: Set<string>;
  questionIds: string[];
  onSelectQuestion: (index: number) => void;
}

type PaletteFilter = 'all' | 'answered' | 'unanswered' | 'review';

export const QuestionPalette: React.FC<QuestionPaletteProps> = React.memo(({
  totalQuestions,
  currentIndex,
  userAnswers,
  markedForReview,
  questionIds,
  onSelectQuestion,
}) => {
  const [filter, setFilter] = useState<PaletteFilter>('all');

  let answeredCount = 0;
  let markedCount = 0;
  let unansweredCount = 0;

  questionIds.forEach((id) => {
    const isAnswered = userAnswers[id] !== undefined && userAnswers[id] !== null;
    const isMarked = markedForReview.has(id);

    if (isAnswered) answeredCount++;
    if (isMarked) markedCount++;
    if (!isAnswered) unansweredCount++;
  });

  const completionPercent =
    totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  const handleJumpNextUnanswered = () => {
    for (let i = 0; i < questionIds.length; i++) {
      const idx = (currentIndex + 1 + i) % questionIds.length;
      const qId = questionIds[idx];
      if (userAnswers[qId] === undefined || userAnswers[qId] === null) {
        onSelectQuestion(idx);
        return;
      }
    }
  };

  const handleJumpNextMarked = () => {
    for (let i = 0; i < questionIds.length; i++) {
      const idx = (currentIndex + 1 + i) % questionIds.length;
      const qId = questionIds[idx];
      if (markedForReview.has(qId)) {
        onSelectQuestion(idx);
        return;
      }
    }
  };

  const filteredIndices = questionIds
    .map((qId, idx) => ({ qId, idx }))
    .filter(({ qId }) => {
      const isAnswered = userAnswers[qId] !== undefined && userAnswers[qId] !== null;
      const isMarked = markedForReview.has(qId);

      if (filter === 'answered') return isAnswered;
      if (filter === 'unanswered') return !isAnswered;
      if (filter === 'review') return isMarked;
      return true;
    });

  return (
    <Card className="overflow-hidden">
      <CardHeader className="p-4 pb-3 space-y-2.5 border-b border-border">
        <div className="flex items-center justify-between">
          <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Question Palette
          </CardTitle>
          <span className="text-xs font-mono font-semibold text-foreground tabular-nums">
            {answeredCount}/{totalQuestions} ({completionPercent}%)
          </span>
        </div>
        <Progress value={completionPercent} className="h-1.5" indicatorClassName="bg-emerald-500" />
      </CardHeader>

      <CardContent className="p-4 space-y-3.5">
        {/* Filter Tabs */}
        <Tabs value={filter} onValueChange={(v) => setFilter(v as PaletteFilter)}>
          <TabsList className="grid grid-cols-4 w-full h-8 p-0.5">
            <TabsTrigger value="all" className="h-7 px-1 min-w-0 truncate text-[10px] sm:text-[11px]">
              All ({totalQuestions})
            </TabsTrigger>
            <TabsTrigger value="answered" className="h-7 px-1 min-w-0 truncate text-[10px] sm:text-[11px]">
              Done ({answeredCount})
            </TabsTrigger>
            <TabsTrigger value="review" className="h-7 px-1 min-w-0 truncate text-[10px] sm:text-[11px]">
              Flag ({markedCount})
            </TabsTrigger>
            <TabsTrigger value="unanswered" className="h-7 px-1 min-w-0 truncate text-[10px] sm:text-[11px]">
              Left ({unansweredCount})
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Legend */}
        <div className="grid grid-cols-2 gap-1.5 text-[10px] text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-emerald-500 shrink-0" />
            <span>Answered</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-amber-500 shrink-0" />
            <span>Marked Review</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-secondary border border-border shrink-0" />
            <span>Unanswered</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-primary ring-2 ring-ring/30 shrink-0" />
            <span>Current Active</span>
          </div>
        </div>

        {/* Number Grid */}
        <ScrollArea className="max-h-56 sm:max-h-64 border-t border-border pt-3">
          {filteredIndices.length === 0 ? (
            <div className="py-6 text-center text-xs text-muted-foreground">
              No questions match this filter
            </div>
          ) : (
            <div className="grid grid-cols-5 sm:grid-cols-4 md:grid-cols-5 gap-1.5 pr-1">
              {filteredIndices.map(({ qId, idx }) => {
                const isCurrent = currentIndex === idx;
                const isAnswered = userAnswers[qId] !== undefined && userAnswers[qId] !== null;
                const isMarked = markedForReview.has(qId);

                let btnClasses =
                  'border-border bg-secondary/70 text-foreground hover:bg-accent';
                if (isCurrent) {
                  btnClasses =
                    'border-primary bg-primary text-primary-foreground ring-2 ring-ring/40 font-semibold';
                } else if (isMarked) {
                  btnClasses =
                    'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40 hover:bg-amber-500/25 font-semibold';
                } else if (isAnswered) {
                  btnClasses =
                    'bg-emerald-600 text-white border-emerald-700 hover:bg-emerald-700 font-semibold';
                }

                return (
                  <button
                    key={qId}
                    type="button"
                    onClick={() => onSelectQuestion(idx)}
                    className={`h-9 rounded-md border text-xs font-mono transition-all flex items-center justify-center cursor-pointer relative select-none active:scale-95 ${btnClasses}`}
                    title={`Question ${idx + 1}${isAnswered ? ' (Answered)' : ''}${isMarked ? ' (Marked for review)' : ''}`}
                  >
                    <span>{idx + 1}</span>
                    {isMarked && !isCurrent && (
                      <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-amber-500 border border-background" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </ScrollArea>

        {/* Quick Jump Helpers */}
        {(unansweredCount > 0 || markedCount > 0) && (
          <div className="pt-2 border-t border-border flex items-center gap-2">
            {unansweredCount > 0 && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={handleJumpNextUnanswered}
                className="flex-1 text-[11px]"
              >
                <span>Next Left</span>
                <ArrowRight className="size-3" />
              </Button>
            )}
            {markedCount > 0 && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={handleJumpNextMarked}
                className="flex-1 text-[11px] border-amber-500/30 text-amber-700 dark:text-amber-300 hover:bg-amber-500/10"
              >
                <Bookmark className="size-3" />
                <span>Next Review</span>
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
});
