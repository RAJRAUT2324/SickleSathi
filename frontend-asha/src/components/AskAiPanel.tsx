import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BookOpen, MessageSquare, Send, Sparkles, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { AgentMessageDto, Citation } from '../types';
import { AlertBox } from './ui';
import { VoiceNoteButton } from './VoiceNoteButton';
import { SpeakButton } from './SpeakButton';
import { cancelSpeech } from '../lib/speech';

interface AskAiPanelProps {
  patientId: string;
}

function dedupeCitations(citations?: Citation[]): Citation[] {
  if (!citations || citations.length === 0) return [];
  const seen = new Set<string>();
  const out: Citation[] = [];
  for (const c of citations) {
    const id = (c.chunkId || '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(c);
  }
  return out;
}

function truncateWords(text: string, maxWords = 25): string {
  const words = (text || '').trim().split(/\s+/);
  if (words.length <= maxWords) return text;
  return `${words.slice(0, maxWords).join(' ')}…`;
}

export function AskAiPanel({ patientId }: AskAiPanelProps) {
  const { i18n } = useTranslation();
  const lang = (i18n.language || 'en').slice(0, 2) as 'en' | 'mr' | 'hi';

  const copy = useMemo(() => {
    if (lang === 'mr') {
      return {
        title: 'एआय सहाय्यकाला विचारा',
        subtitle: 'ओळख लपवलेल्या संदर्भातून थोडक्यात व पुराव्यासह उत्तरे. हे निदान किंवा प्रिस्क्रिप्शन नाही.',
        clear: 'चॅट साफ करा',
        placeholder: 'मराठी, हिंदी किंवा इंग्रजीमध्ये विचारा...',
        ask: 'विचारा',
        loading: 'लोड होत आहे...',
        empty: 'पुराव्यासह थोडक्यात उत्तरासाठी खाली प्रश्न विचारा.',
        typing: 'उत्तर तयार करत आहे...',
        noProof: 'मार्गदर्शक पुरावा आढळला नाही.',
        liveAi: 'लाइव्ह AI',
        fallback: 'ऑफलाइन संदर्भ',
        voiceQuestion: 'आवाजाने प्रश्न विचारा',
        prompts: [
          'कोणत्या लक्षणांसाठी तात्काळ रुग्णालयात पाठवावे?',
          'पुढील कोणती फॉलो-अप भेट बाकी आहे?',
          'सध्याच्या हवामानानुसार पाणी पिण्याचा कोणता सल्ला द्यावा?',
        ],
      };
    }
    if (lang === 'hi') {
      return {
        title: 'एआई सहायक से पूछें',
        subtitle: 'पहचान-रहित संदर्भ से संक्षिप्त व प्रमाणित उत्तर। यह निदान या नुस्खा नहीं है।',
        clear: 'चैट साफ़ करें',
        placeholder: 'हिंदी, मराठी या अंग्रेज़ी में पूछें...',
        ask: 'पूछें',
        loading: 'लोड हो रहा है...',
        empty: 'प्रमाणित संक्षिप्त उत्तर के लिए नीचे प्रश्न पूछें।',
        typing: 'उत्तर तैयार हो रहा है...',
        noProof: 'कोई गाइडलाइन प्रमाण नहीं मिला।',
        liveAi: 'लाइव AI',
        fallback: 'ऑफ़लाइन संदर्भ',
        voiceQuestion: 'आवाज़ से प्रश्न पूछें',
        prompts: [
          'किन संकेतों पर तुरंत अस्पताल भेजना चाहिए?',
          'आगे कौन-सा फॉलो-अप बाकी है?',
          'मौसम के अनुसार पानी पीने की क्या सलाह दें?',
        ],
      };
    }
    return {
      title: 'Ask AI Assistant',
      subtitle: 'Brief, cited answers using de-identified context. Not a diagnosis or prescription.',
      clear: 'Clear chat',
      placeholder: 'Ask in English, Marathi, or Hindi...',
      ask: 'Ask',
      loading: 'Loading...',
      empty: 'Ask a question below for a brief answer with guideline proof.',
      typing: 'Thinking...',
      noProof: 'No guideline proof found.',
      liveAi: 'Live AI',
      fallback: 'Offline Guide',
      voiceQuestion: 'Voice question',
      prompts: [
        'What warning signs need urgent referral today?',
        'What follow-up steps are due next?',
        'How does current weather affect hydration reminders?',
      ],
    };
  }, [lang]);

  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<AgentMessageDto[]>([]);
  const [hiddenBefore, setHiddenBefore] = useState<number>(0);
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedByMsg, setExpandedByMsg] = useState<Record<string, string | null>>({});
  const threadEndRef = useRef<HTMLDivElement | null>(null);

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
    void loadHistory();
  }, [loadHistory]);

  // Chronological chat thread (oldest -> newest)
  const visibleMessages = useMemo(() => {
    const filtered = messages.filter((m) =>
      hiddenBefore > 0 ? new Date(m.createdAt).getTime() > hiddenBefore : true
    );
    return [...filtered].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
  }, [messages, hiddenBefore]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [visibleMessages.length, pendingQuestion]);

  const sendQuestion = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed || submitting) return;
    cancelSpeech();
    setSubmitting(true);
    setPendingQuestion(trimmed);
    setQuestion('');
    setError(null);
    try {
      const saved = await api.askAgent(patientId, trimmed, lang);
      setMessages((prev) => [...prev, saved]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI assistant.');
    } finally {
      setPendingQuestion(null);
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(question);
  };

  const toggleCitation = (msgId: string, chunkId: string) => {
    setExpandedByMsg((prev) => ({
      ...prev,
      [msgId]: prev[msgId] === chunkId ? null : chunkId,
    }));
  };

  const isLiveAi = (mode?: string) => mode === 'nvidia_nim_rag' || mode === 'llm_rag';
  const showSuggestions = !loadingHistory && visibleMessages.length === 0 && !pendingQuestion;

  return (
    <div className="clinical-card p-4 sm:p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-tint text-brand">
            <MessageSquare className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-heading text-base sm:text-lg font-bold text-ink">{copy.title}</h2>
            <p className="text-xs text-ink-secondary">{copy.subtitle}</p>
          </div>
        </div>

        {(visibleMessages.length > 0 || pendingQuestion) && (
          <button
            type="button"
            onClick={() => {
              setHiddenBefore(Date.now());
              setExpandedByMsg({});
              setError(null);
            }}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-control border border-border bg-bg px-2.5 py-1 text-xs font-semibold text-ink-secondary hover:bg-risk-redflagBg hover:text-risk-redflag ss-transition"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {copy.clear}
          </button>
        )}
      </div>

      {/* Chat Thread */}
      <div className="max-h-[420px] overflow-y-auto space-y-4 pr-1" role="log" aria-live="polite">
        {loadingHistory ? (
          <p className="text-xs text-ink-secondary py-6 text-center">{copy.loading}</p>
        ) : visibleMessages.length === 0 && !pendingQuestion ? (
          <p className="text-xs text-ink-secondary py-6 text-center">{copy.empty}</p>
        ) : (
          visibleMessages.map((m) => {
            const live = isLiveAi(m.sourceMode);
            const dedupedCits = dedupeCitations(m.citations);
            const activeChunkId = expandedByMsg[m.id] || null;
            const expandedCit = activeChunkId
              ? dedupedCits.find((c) => c.chunkId === activeChunkId) || null
              : null;

            return (
              <div key={m.id} className="space-y-2">
                {/* User bubble (right) */}
                <div className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-brand px-3.5 py-2.5 text-sm text-white shadow-sm">
                    {m.question}
                  </div>
                </div>

                {/* Assistant bubble (left) with citations INSIDE */}
                <div className="flex justify-start">
                  <div className="max-w-[92%] rounded-2xl rounded-bl-sm border border-border bg-surface px-4 py-3 text-sm text-ink space-y-2.5 shadow-card">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                          live
                            ? 'bg-risk-lowBg border-green-200 text-risk-low'
                            : 'bg-risk-moderateBg border-amber-200 text-risk-moderate'
                        }`}
                      >
                        <Sparkles className="h-3 w-3" />
                        {live ? copy.liveAi : copy.fallback}
                      </span>
                      <SpeakButton text={m.answer} compact />
                    </div>

                    <p className="whitespace-pre-line leading-relaxed text-sm text-ink">{m.answer}</p>

                    {/* Citations inside the same assistant message */}
                    {dedupedCits.length > 0 ? (
                      <div className="space-y-2 pt-1 border-t border-border/70">
                        <div className="flex flex-wrap gap-1.5">
                          {dedupedCits.map((cit) => {
                            const isOpen = activeChunkId === cit.chunkId;
                            return (
                              <button
                                key={`${m.id}-${cit.chunkId}`}
                                type="button"
                                aria-expanded={isOpen}
                                onClick={() => toggleCitation(m.id, cit.chunkId)}
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ss-transition ${
                                  isOpen
                                    ? 'border-brand bg-brand-tint text-brand'
                                    : 'border-border bg-bg text-ink-secondary hover:border-brand hover:text-brand'
                                }`}
                              >
                                <BookOpen className="h-3 w-3 shrink-0" />
                                {cit.source}
                                {cit.page ? `, p. ${cit.page}` : ''}
                              </button>
                            );
                          })}
                        </div>

                        {expandedCit && (
                          <div className="rounded-control border border-border bg-bg p-2.5 text-xs italic text-ink-secondary leading-relaxed">
                            &ldquo;{truncateWords(expandedCit.excerpt, 25)}&rdquo;
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="pt-1 border-t border-border/70 text-[11px] font-medium text-ink-secondary">
                        {copy.noProof}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}

        {/* Optimistic user bubble + typing indicator while waiting */}
        {pendingQuestion && (
          <div className="space-y-2">
            <div className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-brand px-3.5 py-2.5 text-sm text-white shadow-sm">
                {pendingQuestion}
              </div>
            </div>
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm border border-border bg-surface px-4 py-3 text-xs font-medium text-ink-secondary">
                <span className="inline-flex gap-1" aria-hidden="true">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="h-1.5 w-1.5 rounded-full bg-brand animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="h-1.5 w-1.5 rounded-full bg-brand animate-bounce" style={{ animationDelay: '300ms' }} />
                </span>
                <span>{copy.typing}</span>
              </div>
            </div>
          </div>
        )}
        <div ref={threadEndRef} />
      </div>

      {error && <AlertBox variant="danger">{error}</AlertBox>}

      {/* Suggested Question Chips — shown above input, disappear after first message */}
      {showSuggestions && (
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-border">
          {copy.prompts.map((p) => (
            <button
              key={p}
              type="button"
              disabled={submitting}
              onClick={() => void sendQuestion(p)}
              className="rounded-full border border-border bg-bg px-3 py-1.5 text-xs font-semibold text-ink hover:border-brand hover:bg-brand-tint hover:text-brand ss-transition disabled:opacity-50"
            >
              {p}
            </button>
          ))}
        </div>
      )}

      {/* Input + Voice */}
      <form onSubmit={handleSubmit} className="space-y-2.5 pt-2 border-t border-border">
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={copy.placeholder}
            className="min-h-[44px] flex-1 rounded-control border border-border bg-bg px-3.5 text-sm text-ink focus:border-brand focus:outline-none"
          />
          <button
            type="submit"
            disabled={submitting || !question.trim()}
            className="btn-primary text-sm shrink-0 min-h-[44px]"
          >
            <Send className="h-4 w-4" />
            {copy.ask}
          </button>
        </div>

        <VoiceNoteButton value={question} onChange={setQuestion} label={copy.voiceQuestion} />
      </form>
    </div>
  );
}
