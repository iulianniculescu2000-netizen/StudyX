import { useEffect, useState } from 'react';
import { BookOpen, Sparkles, StickyNote, Zap } from 'lucide-react';
import type { Option, Question } from '../../../types';
import type { AIAnalysisResult } from '../../../ai/types';
import type { Theme } from '../../../theme/themes';
import type { ParsedExplanation } from '../../../lib/explanationBreakdown';
import { useNotesStore } from '../../../store/notesStore';
import ExplanationBreakdown from './ExplanationBreakdown';
import BookSourceButton from './BookSourceButton';
import ChatContinuePanel from './ChatContinuePanel';
import NoteBox from './NoteBox';
import { AIExplanationPanel, MnemonicPanel } from '../ai-panels';
import type { BookSourceStatus } from '../hooks/useQuizAssist';

type PostTab = 'explanation' | 'ai' | 'mnemonic' | 'note';

interface PostRevealPanelProps {
  question: Question;
  originalOptions: Option[];
  cleanedExplanation: string;
  parsedExplanation: ParsedExplanation | null;
  theme: Theme;
  hasKey: boolean;
  wasWrong: boolean;
  wasPartial: boolean;
  isDesktopSplit: boolean;
  aiLoading: boolean;
  aiText: string | null;
  aiError: string | null;
  analysisResult: AIAnalysisResult | null;
  nextTopicHint: string | null;
  mnemonicLoading: boolean;
  mnemonicText: string | null;
  mnemonicError: string | null;
  studyFocusTopic: string | null;
  correctAnswerText: string;
  selectedAnswerText: string;
  sourceStatus: BookSourceStatus;
  sourceStepLabel: string;
  onOpenSource: () => void;
  onExplain: () => void;
  onGenerateMnemonic: () => void;
}

/**
 * Single tabbed card shown after revealing an answer (in the right column on desktop split-view,
 * or below the options on narrow/compact screens). Keeps Explanation, AI, Mnemonic and Note organized
 * without vertical stacking.
 */
export default function PostRevealPanel({
  question,
  originalOptions,
  cleanedExplanation,
  parsedExplanation,
  theme,
  hasKey,
  wasWrong,
  wasPartial,
  isDesktopSplit,
  aiLoading,
  aiText,
  aiError,
  analysisResult,
  nextTopicHint,
  mnemonicLoading,
  mnemonicText,
  mnemonicError,
  studyFocusTopic,
  correctAnswerText,
  selectedAnswerText,
  sourceStatus,
  sourceStepLabel,
  onOpenSource,
  onExplain,
  onGenerateMnemonic,
}: PostRevealPanelProps) {
  const hasNote = useNotesStore((s) => Boolean(s.notes[question.id]?.trim()));
  const hasExplanation = Boolean(parsedExplanation || cleanedExplanation);

  const [activeTab, setActiveTab] = useState<PostTab>(() =>
    hasExplanation ? 'explanation' : hasKey && wasWrong ? 'ai' : 'explanation',
  );

  // Reset default tab when moving to a different question.
  useEffect(() => {
    setActiveTab(hasExplanation ? 'explanation' : hasKey && wasWrong ? 'ai' : 'explanation');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);

  const tabs: Array<{ id: PostTab; label: string; icon: typeof BookOpen; show: boolean; dot?: boolean }> = [
    { id: 'explanation', label: 'Explicație', icon: BookOpen, show: true },
    { id: 'ai', label: 'AI', icon: Sparkles, show: true },
    { id: 'mnemonic', label: 'Mnemonic', icon: Zap, show: wasWrong },
    { id: 'note', label: 'Notiță', icon: StickyNote, show: true, dot: hasNote },
  ];

  return (
    <div className="glass-panel rounded-2xl p-4 sm:p-5" data-testid="post-reveal-panel">
      {/* Segmented tab bar */}
      <div
        role="tablist"
        aria-label="Panouri post-răspuns"
        className="mb-4 flex flex-wrap items-center gap-1.5 rounded-xl p-1"
        style={{ background: theme.surface2 }}
      >
        {tabs.filter((t) => t.show).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={(e) => {
                setActiveTab(tab.id);
                e.currentTarget.blur();
              }}
              className="press-feedback focus-ring relative inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold transition-colors"
              style={
                active
                  ? { background: theme.surface, color: theme.text, boxShadow: 'var(--elev-1)' }
                  : { color: theme.text3 }
              }
            >
              <Icon size={13} style={active ? { color: theme.accentText } : undefined} aria-hidden="true" />
              <span>{tab.label}</span>
              {tab.dot && (
                <span
                  aria-label="Are notiță"
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ background: theme.warning }}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      {activeTab === 'explanation' && (
        <div>
          {parsedExplanation ? (
            <ExplanationBreakdown
              parsed={parsedExplanation}
              options={originalOptions}
              displayedOptions={question.options}
              singleColumn={isDesktopSplit}
              theme={theme}
              footer={<BookSourceButton onOpen={onOpenSource} status={sourceStatus} loadingLabel={sourceStepLabel} theme={theme} />}
            />
          ) : cleanedExplanation ? (
            <div className="rounded-xl p-4" style={{ background: `${theme.accent}0C`, border: `1px solid ${theme.accent}25` }}>
              <p className="explanation-body text-sm whitespace-pre-line leading-relaxed" style={{ color: theme.text2 }}>
                <span className="font-semibold" style={{ color: theme.accentText }}>Explicație: </span>
                {cleanedExplanation}
              </p>
              <div className="mt-3">
                <BookSourceButton onOpen={onOpenSource} status={sourceStatus} loadingLabel={sourceStepLabel} theme={theme} />
              </div>
            </div>
          ) : (
            <div className="rounded-xl p-4" style={{ background: theme.surface2 }}>
              <p className="mb-3 text-[13px]" style={{ color: theme.text3 }}>
                Această grilă nu are o explicație predefinită. Poți verifica pasajul din carte sau genera o explicație cu AI.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <BookSourceButton onOpen={onOpenSource} status={sourceStatus} loadingLabel={sourceStepLabel} theme={theme} />
                <button
                  type="button"
                  onClick={() => setActiveTab('ai')}
                  className="press-feedback inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
                  style={{ background: `${theme.accent2}15`, color: theme.accent2, border: `1px solid ${theme.accent2}30` }}
                >
                  <Sparkles size={12} aria-hidden="true" /> Explică cu AI
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'ai' && (
        <div className="space-y-3">
          <AIExplanationPanel
            aiLoading={aiLoading}
            aiText={aiText}
            error={aiError}
            analysisResult={analysisResult}
            examMode={false}
            nextTopicHint={nextTopicHint}
            revealed
            onExplain={onExplain}
            theme={theme}
          />
          {hasKey && (
            <ChatContinuePanel
              theme={theme}
              question={question}
              analysisResult={analysisResult}
              studyFocusTopic={studyFocusTopic}
              correctAnswerText={correctAnswerText}
              selectedAnswerText={selectedAnswerText}
              wasWrong={wasWrong}
              wasPartial={wasPartial}
            />
          )}
        </div>
      )}

      {activeTab === 'mnemonic' && wasWrong && (
        <MnemonicPanel
          examMode={false}
          mnemonicLoading={mnemonicLoading}
          mnemonicText={mnemonicText}
          error={mnemonicError}
          revealed
          wasWrong={wasWrong}
          onGenerate={onGenerateMnemonic}
          theme={theme}
        />
      )}

      {activeTab === 'note' && (
        <NoteBox questionId={question.id} theme={theme} disableAutoScroll={isDesktopSplit} />
      )}
    </div>
  );
}
