import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BookOpen, MessageSquare, Send, Sparkles, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { AgentMessageDto, Citation } from '../types';
import { AlertBox } from './ui';
import { VoiceNoteButton } from './VoiceNoteButton';
import { SpeakButton } from './SpeakButton';

interface AskAiPanelProps {
  patientId: string;
}

export function AskAiPanel({ patientId }: AskAiPanelProps) {
  const { t, i18n } = useTranslation();
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<AgentMessageDto[]>([]);
  const [hiddenBefore, setHiddenBefore] = useState<number>(0);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeCitation, setActiveCitation] = useState<Citation | null>(null);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const data = await api.getAgentMessages(patientId);
      setMessages(data);
    } catch {
      // silent if offline
    } finally {
      setLoadingHistory(false);
    }
  }, [patientId]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const sendQuestion = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    setSubmitting(true);
    setError(null);
    try {
      const saved = await api.askAgent(patientId, trimmed, i18n.language || 'en');
      setMessages((prev) => [saved, ...prev]);
      setQuestion('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI assistant.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendQuestion(question);
  };

  // Deduplicate identical questions and show latest 3 cleanly
  const visibleMessages = useMemo(() => {
    const seen = new Set<string>();
    const out: AgentMessageDto[] = [];
    for (const m of messages) {
      if (hiddenBefore > 0 && new Date(m.createdAt).getTime() <= hiddenBefore) continue;
      const key = m.question.trim().toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(m);
      if (out.length >= 3) break;
    }
    return out;
  }, [messages, hiddenBefore]);

  const prompts = [
    t('promptWarningSigns', 'What warning signs need urgent referral today?'),
    t('promptFollowUp', 'What follow-up steps are due next?'),
    t('promptWeatherHydration', 'How does current weather affect hydration reminders?'),
  ];

  const isLiveAi = (mode?: string) => mode === 'nvidia_nim_rag' || mode === 'llm_rag';

  return (
    <div className="clinical-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5 shrink-0" style={{ color: '#0F766E' }} />
          <div>
            <h2 className="font-heading text-lg font-bold" style={{ color: 'var(--asha-text)' }}>
              Ask AI Assistant
            </h2>
            <p className="text-xs" style={{ color: 'var(--asha-text-secondary)' }}>
              Brief, cited answers using de-identified context. Not a diagnosis or prescription.
            </p>
          </div>
        </div>

        {visibleMessages.length > 0 && (
          <button
            type="button"
            onClick={() => { setHiddenBefore(Date.now()); setActiveCitation(null); }}
            className="inline-flex items-center gap-1 rounded-[8px] px-2.5 py-1.5 text-xs font-semibold hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
            style={{ border: '1px solid var(--asha-border)', color: 'var(--asha-text-secondary)' }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear chat
          </button>
        )}
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-1.5">
        {prompts.map((p) => (
          <button
            key={p}
            type="button"
            disabled={submitting}
            onClick={() => sendQuestion(p)}
            style={{
              backgroundColor: 'var(--asha-primary-tint)',
              border: '1px solid #99F6E4',
              color: 'var(--asha-primary)',
            }}
            className="rounded-full px-3 py-1.5 text-xs font-semibold hover:opacity-85 disabled:opacity-50"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Input + Separate Voice Control */}
      <form onSubmit={handleSubmit} className="space-y-2.5">
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask in English, Marathi, or Hindi..."
            style={{
              border: '1.5px solid var(--asha-border)',
              backgroundColor: 'var(--asha-bg)',
              color: 'var(--asha-text)',
              minHeight: '44px',
            }}
            className="flex-1 rounded-[9px] px-3.5 text-sm focus:border-[#0F766E] focus:outline-none"
          />
          <button type="submit" disabled={submitting || !question.trim()} className="btn-primary text-sm shrink-0">
            <Send className="h-4 w-4" />
            {submitting ? 'Asking...' : 'Ask'}
          </button>
        </div>

        <VoiceNoteButton value={question} onChange={setQuestion} label={t('voiceQuestion', 'Voice question')} />
      </form>

      {error && <AlertBox variant="danger">{error}</AlertBox>}

      {/* Latest 3 Unique Messages */}
      <div className="space-y-3 pt-3" style={{ borderTop: '1px solid var(--asha-border-soft)' }}>
        {loadingHistory ? (
          <p className="text-xs" style={{ color: 'var(--asha-text-secondary)' }}>Loading...</p>
        ) : visibleMessages.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--asha-text-secondary)' }}>
            Ask a question above for a brief answer with guideline proof.
          </p>
        ) : (
          visibleMessages.map((m) => {
            const live = isLiveAi(m.sourceMode);
            return (
              <div
                key={m.id}
                className="rounded-[12px] p-3.5 space-y-2 text-sm"
                style={{ backgroundColor: 'var(--asha-bg)', border: '1px solid var(--asha-border)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-sm" style={{ color: 'var(--asha-text)' }}>{m.question}</p>
                  <div className="flex items-center gap-1.5">
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                      style={{
                        backgroundColor: live ? '#CCFBF1' : '#FFFBEB',
                        color: live ? '#0F766E' : '#B45309',
                      }}
                    >
                      <Sparkles className="h-3 w-3" />
                      {live ? 'Live NVIDIA AI' : 'Offline Fallback'}
                    </span>
                    <SpeakButton text={m.answer} compact />
                  </div>
                </div>

                <p className="whitespace-pre-line leading-relaxed text-sm" style={{ color: 'var(--asha-text)' }}>
                  {m.answer}
                </p>

                {m.citations && m.citations.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {m.citations.map((cit) => (
                      <button
                        key={`${m.id}-${cit.chunkId}`}
                        type="button"
                        onClick={() => setActiveCitation(activeCitation?.chunkId === cit.chunkId ? null : cit)}
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                        style={{
                          backgroundColor: 'var(--asha-surface)',
                          border: '1px solid var(--asha-border)',
                          color: 'var(--asha-primary)',
                        }}
                      >
                        <BookOpen className="h-3 w-3" />
                        {cit.source}{cit.page ? `, p. ${cit.page}` : ''}
                      </button>
                    ))}
                  </div>
                )}

                {activeCitation && m.citations?.some((c) => c.chunkId === activeCitation.chunkId) && (
                  <div
                    className="rounded-[8px] p-2.5 text-xs italic"
                    style={{ backgroundColor: 'var(--asha-primary-tint)', border: '1px solid #99F6E4', color: 'var(--asha-text)' }}
                  >
                    &ldquo;{activeCitation.excerpt}&rdquo;
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
