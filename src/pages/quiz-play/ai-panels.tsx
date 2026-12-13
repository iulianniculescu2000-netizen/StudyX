import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, Sparkles, Zap } from 'lucide-react';
import type { AIAnalysisResult, HintResult } from '../../ai/types';
import type { ContextSource } from '../../ai/contextBuilder';
import {
  CITATION_TIER_TAG, citationChipParts, citationFromSource, citationOpenLabel, openBookCitation, useCitationTiers,
} from '../../components/ai-chat/citations';
import type { Theme } from '../../theme/themes';
import { useAdaptiveMotion } from '../../hooks/useAdaptiveMotion';
import AIRichText from '../../components/ai-chat/AIRichText';
import { dur, ease, press } from '../../theme/motion';

interface HintPanelProps {
  calmMotion: boolean;
  examMode: boolean;
  usesRemoteAI: boolean;
  hintLevel: number;
  hintData: HintResult | null;
  hintLoading: boolean;
  error?: string | null;
  revealed: boolean;
  showSmartNudge: boolean;
  onGetHint: () => void;
  theme: Theme;
}

export function HintPanel({
  calmMotion,
  examMode,
  usesRemoteAI,
  hintLevel,
  hintData,
  hintLoading,
  error,
  revealed,
  showSmartNudge,
  onGetHint,
  theme,
}: HintPanelProps) {
  if (revealed || examMode || !usesRemoteAI) return null;

  return (
    <div className={hintLevel === 0 ? 'inline-flex flex-wrap items-center gap-2' : 'mb-4'}>
      {hintLevel === 0 && error && <AIErrorNote message={error} theme={theme} />}
      <AnimatePresence mode="wait">
        {hintLevel === 0 ? (
          <motion.button
            initial={{ opacity: 0, y: 5 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: showSmartNudge && !calmMotion ? [1, 1.02, 1] : 1,
            }}
            transition={showSmartNudge && !calmMotion
              ? { scale: { repeat: Infinity, duration: 3.6, ease: 'easeInOut' } }
              : { duration: calmMotion ? dur.instant : dur.fast }}
            exit={{ opacity: 0 }}
            onClick={onGetHint}
            disabled={hintLoading}
            className="group relative flex items-center gap-2 overflow-hidden rounded-full px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider transition-[background-color,border-color,color,opacity,transform]"
            style={{
              background: theme.surface,
              border: `1px solid ${showSmartNudge ? theme.accent : theme.border}`,
              color: theme.accentText,
              boxShadow: showSmartNudge ? 'var(--glow-1)' : 'var(--elev-1)',
            }}
            whileTap={calmMotion ? undefined : press.whileTap}
          >
            <div className="relative z-10 flex items-center gap-1.5">
              {hintLoading ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <Sparkles size={12} />
              )}
              <span>{hintLoading ? 'Analizez...' : (error ? 'Încearcă din nou' : 'Indiciu AI')}</span>
              <span className="ml-0.5 rounded border border-current px-1 font-mono text-[9px]" style={{ color: theme.text3 }}>H</span>
            </div>
          </motion.button>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: dur.base, ease: ease.standard }}
            className="glass-panel relative overflow-hidden rounded-[var(--r-lg)] p-4"
            style={{
              background: `${theme.accent}08`,
              border: `1px solid ${theme.accent}25`,
              boxShadow: 'var(--elev-1)',
            }}
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles size={14} style={{ color: theme.accentText }} />
                <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: theme.accentText }}>
                  Indiciu AI • Nivel {hintLevel}/3
                </span>
              </div>
              {hintLevel < 3 && (
                <button
                  onClick={onGetHint}
                  className="rounded-lg px-2 py-1 text-[10px] font-bold transition-[background-color,border-color,color,opacity,transform] hover:opacity-80"
                  style={{ background: `${theme.accent}15`, color: theme.accentText }}
                >
                  + Mai mult
                </button>
              )}
            </div>
            <p className="text-sm font-medium italic leading-relaxed" style={{ color: theme.text }}>
              "{hintLevel === 1 ? hintData?.light : hintLevel === 2 ? hintData?.medium : hintData?.full}"
            </p>

            <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full blur-[60px] opacity-20" style={{ background: theme.accent }} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Sursele citate cu [n] în explicație: un chip pe sursă, care deschide cartea la pagină (ca în chat). */
function ExplanationSources({ sources }: { sources: ContextSource[] }) {
  const citations = useMemo(() => sources.map((source) => citationFromSource(source)), [sources]);
  const tiers = useCitationTiers(citations);
  return (
    <div className="mt-4 flex flex-wrap gap-2" data-testid="explanation-sources">
      {citations.map((citation, index) => {
        const tier = tiers[index] ?? 'general';
        const chip = citationChipParts(citation);
        return (
          <button
            key={`${citation.n}-${chip.full}`}
            type="button"
            onClick={() => openBookCitation(citation)}
            className="citation-source"
            data-tier={tier}
            title={chip.full}
            aria-label={`${citationOpenLabel(citation)}, sursa ${citation.n}: ${CITATION_TIER_TAG[tier] ? `${CITATION_TIER_TAG[tier]}, ` : ''}${chip.full}`}
          >
            <span className="citation-source-n" aria-hidden="true">{citation.n}</span>
            {CITATION_TIER_TAG[tier] && <span className="citation-source-tier" aria-hidden="true">{CITATION_TIER_TAG[tier]}</span>}
            <span className="citation-source-title">{chip.title}</span>
            {chip.where && <span className="citation-source-page">{chip.where}</span>}
          </button>
        );
      })}
    </div>
  );
}

interface AIExplanationPanelProps {
  aiLoading: boolean;
  aiText: string | null;
  error?: string | null;
  analysisResult: AIAnalysisResult | null;
  examMode: boolean;
  nextTopicHint: string | null;
  revealed: boolean;
  onExplain: () => void;
  theme: Theme;
}

export function AIExplanationPanel({
  aiLoading,
  aiText,
  error,
  analysisResult,
  examMode,
  nextTopicHint,
  revealed,
  onExplain,
  theme,
}: AIExplanationPanelProps) {
  const { calmMotion } = useAdaptiveMotion();
  if (!revealed || examMode) return null;

  return (
    <motion.div
      initial={calmMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: calmMotion ? dur.instant : dur.fast, ease: ease.standard }}
      className="mb-3"
    >
      {aiText === null && error && <AIErrorNote message={error} theme={theme} />}
      {aiText === null ? (
        <button
          onClick={onExplain}
          disabled={aiLoading}
          className="flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-[background-color,border-color,color,opacity,transform] hover:opacity-80"
          style={{
            background: `${theme.accent2}15`,
            border: `1px solid ${theme.accent2}30`,
            color: theme.accent2,
            opacity: aiLoading ? 0.72 : 1,
            cursor: aiLoading ? 'wait' : 'pointer',
          }}
        >
          {aiLoading ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
          {aiLoading ? 'Pregătesc explicația...' : (error ? 'Încearcă din nou' : 'Explică cu AI')}
        </button>
      ) : (
        <div
          className="rounded-2xl p-4"
          style={{ background: `${theme.accent2}0C`, border: `1px solid ${theme.accent2}25` }}
        >
          <div className="mb-2.5 flex items-center gap-2">
            <Sparkles size={14} style={{ color: theme.accent2 }} />
            <span className="text-xs font-black uppercase tracking-widest" style={{ color: theme.accent2 }}>
              Explicație AI
            </span>
            {aiLoading && (
              <div
                className="ml-1 h-1.5 w-1.5 animate-pulse rounded-full"
                style={{ background: theme.accent2 }}
              />
            )}
          </div>
          <div className="text-sm leading-generous" style={{ color: theme.text2, lineHeight: '1.65', fontSize: '14.5px' }}>
            <AIRichText text={aiText} />
            {aiLoading && <span className="animate-pulse">...</span>}
          </div>
          {analysisResult?.citations && analysisResult.citations.length > 0 && (
            <ExplanationSources sources={analysisResult.citations} />
          )}
          {analysisResult?.mistakeType && (
            <div className="mt-3.5 border-t border-dashed pt-3 opacity-60" style={{ borderColor: `${theme.accent2}30` }}>
              <div className="mb-1 text-[10px] font-black uppercase tracking-widest" style={{ color: theme.accent2 }}>Analiză eroare</div>
              <div className="text-xs" style={{ color: theme.text3 }}>{analysisResult.mistakeType}</div>
            </div>
          )}
          {analysisResult?.rule && (
            <div className="mt-2 text-xs italic" style={{ color: theme.text3 }}>
              Regulă: {analysisResult.rule}
            </div>
          )}
          {nextTopicHint && (
            <div className="mt-2 text-xs font-bold" style={{ color: theme.accentText }}>
              Focus AI recomandat: {nextTopicHint}
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}

interface MnemonicPanelProps {
  examMode: boolean;
  mnemonicLoading: boolean;
  mnemonicText: string | null;
  error?: string | null;
  revealed: boolean;
  wasWrong: boolean;
  onGenerate: () => void;
  theme: Theme;
}

export function MnemonicPanel({
  examMode,
  mnemonicLoading,
  mnemonicText,
  error,
  revealed,
  wasWrong,
  onGenerate,
  theme,
}: MnemonicPanelProps) {
  const { calmMotion } = useAdaptiveMotion();
  if (!revealed || examMode || !wasWrong) return null;

  return (
    <motion.div
      initial={calmMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: calmMotion ? dur.instant : dur.fast, ease: ease.standard }}
      className="mb-3"
    >
      {mnemonicText === null && error && <AIErrorNote message={error} theme={theme} />}
      {mnemonicText === null ? (
        <button
          disabled={mnemonicLoading}
          onClick={onGenerate}
          className="flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-[background-color,border-color,color,opacity,transform] hover:opacity-80"
          style={{ background: `${theme.warning}15`, border: `1px solid ${theme.warning}30`, color: theme.warning }}
        >
          {mnemonicLoading
            ? <><Loader2 size={12} className="animate-spin" />Generez mnemonic...</>
            : <><Zap size={12} />{error ? 'Încearcă din nou' : 'Mnemonic AI'}</>}
        </button>
      ) : (
        <div
          className="rounded-2xl p-4"
          style={{ background: `${theme.warning}0C`, border: `1px solid ${theme.warning}25` }}
        >
          <div className="mb-2 flex items-center gap-2">
            <Zap size={12} style={{ color: theme.warning }} />
            <span className="text-xs font-semibold" style={{ color: theme.warning }}>Mnemonic</span>
          </div>
          <div className="text-sm leading-relaxed" style={{ color: theme.text2 }}><AIRichText text={mnemonicText} /></div>
        </div>
      )}
    </motion.div>
  );
}

function AIErrorNote({ message, theme }: { message: string; theme: Theme }) {
  return (
    <div className="mb-2 rounded-xl px-3 py-2 text-xs" role="alert" style={{ background: `${theme.danger}10`, border: `1px solid ${theme.danger}30`, color: theme.text2 }}>
      {message}{' '}
      <Link to="/settings" className="font-semibold underline" style={{ color: theme.accentText }}>Deschide Setări</Link>
    </div>
  );
}
