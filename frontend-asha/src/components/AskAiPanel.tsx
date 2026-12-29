import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BookOpen, MessageSquare, Send } from 'lucide-react';
import { api } from '../lib/api';
import { AgentMessageDto, Citation } from '../types';
import { AlertBox, Button, Card, Input } from './ui';
import { VoiceNoteButton } from './VoiceNoteButton';
import { SpeakButton } from './SpeakButton';

interface AskAiPanelProps {
  patientId: string;
}

export function AskAiPanel({ patientId }: AskAiPanelProps) {
  const { t, i18n } = useTranslation();
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<AgentMessageDto[]>([]);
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
      setError(err instanceof Error ? err.message : t('agentUnavailable', 'Unable to reach AI assistant.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendQuestion(question);
  };

  const prompts = [
    t('promptWarningSigns', 'What warning signs need urgent referral today?'),
    t('promptFollowUp', 'What follow-up steps are due next?'),
    t('promptWeatherHydration', 'How does current weather affect hydration reminders?'),
  ];

  return (
    <Card className="p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-brand shrink-0" />
          <div>
            <h2 className="font-heading text-[18px] font-bold text-ink">
              {t('askAiTitle', 'Ask AI (NVIDIA RAG)')}
            </h2>
            <p className="text-xs text-ink-secondary">
              {t('askAiSubtitle', 'De-identified patient context + guideline citations. Decision support only, not a diagnosis or prescription.')}
            </p>
          </div>
        </div>
      </div>

      {/* Suggested prompts */}
      <div className="flex flex-wrap gap-2">
        {prompts.map((p) => (
          <button
            key={p}
            type="button"
            disabled={submitting}
            onClick={() => sendQuestion(p)}
            className="ss-transition rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:border-brand/50 hover:text-brand disabled:opacity-50"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Input row + dedicated separate Voice control */}
      <form onSubmit={handleSubmit} className="space-y-2.5">
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={t('askAiPlaceholder', 'Ask a follow-up question in English, Marathi, or Hindi...')}
            aria-label={t('askAiPlaceholder', 'Ask a question')}
            className="flex-1"
          />
          <Button type="submit" disabled={submitting || !question.trim()} className="shrink-0">
            <Send className="h-4 w-4" />
            {submitting ? t('sending', 'Asking...') : t('askButton', 'Ask')}
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <VoiceNoteButton
            value={question}
            onChange={setQuestion}
            label={t('voiceQuestion', 'Voice question')}
          />
        </div>
      </form>

      {error && <AlertBox variant="danger">{error}</AlertBox>}

      {/* Persisted Q&A Thread */}
      <div className="space-y-3 border-t border-border pt-3">
        {loadingHistory ? (
          <p className="text-xs text-ink-secondary">{t('loading')}</p>
        ) : messages.length === 0 ? (
          <p className="text-xs text-ink-secondary">
            {t('askAiEmpty', 'No questions asked for this patient yet.')}
          </p>
        ) : (
          messages.slice(0, 6).map((m) => (
            <div key={m.id} className="rounded-control border border-border bg-surface p-3.5 space-y-2 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-semibold text-ink">{m.question}</div>
                <div className="flex items-center gap-2">
                  <SpeakButton text={m.answer} compact />
                  <span className="text-[11px] text-ink-secondary tabular-nums">
                    {new Date(m.createdAt).toLocaleString()}
                  </span>
                </div>
              </div>
              <p className="text-ink leading-relaxed">{m.answer}</p>
              {m.citations && m.citations.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {m.citations.map((cit) => (
                    <button
                      key={`${m.id}-${cit.chunkId}`}
                      type="button"
                      onClick={() => setActiveCitation(activeCitation?.chunkId === cit.chunkId ? null : cit)}
                      className="inline-flex items-center gap-1 rounded-full border border-border bg-white px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-brand/50"
                    >
                      <BookOpen className="h-3 w-3 text-brand" />
                      {cit.source}{cit.page ? `, p. ${cit.page}` : ''}
                    </button>
                  ))}
                </div>
              )}
              {activeCitation && m.citations?.some((c) => c.chunkId === activeCitation.chunkId) && (
                <div className="rounded-control border border-brand/30 bg-brand-tint/40 p-2.5 text-xs text-ink">
                  <div className="font-semibold text-brand">
                    {activeCitation.source}{activeCitation.page ? ` — ${t('pageLabel', 'Page')} ${activeCitation.page}` : ''}
                  </div>
                  <p className="mt-0.5 italic">"{activeCitation.excerpt}"</p>
                </div>
              )}
              <div className="text-[11px] text-ink-secondary">
                {m.disclaimer}
                {m.sourceMode && ` · ${m.sourceMode.replace(/_/g, ' ')}`}
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
