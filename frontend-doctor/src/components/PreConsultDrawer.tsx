import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, CheckCircle2, Lock, Stethoscope, X } from 'lucide-react';
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getAuthToken } from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export interface PreConsultPayload {
  patientId: string;
  syntheticId: string;
  name: string;
  age: number;
  sex: string;
  village: string;
  district: string;
  bloodGroup?: string;
  genotype?: string | null;
  genotypeConsent: boolean;
  malnutritionStatus?: string;
  muacCm?: number;
  isPregnant: boolean;
  trimester?: number;
  allergies: string[];
  activeMedications: string[];
  vitalsTrend: Array<Record<string, unknown>>;
  lastAshaNote?: string;
  openTasks: Array<{ id: string; title?: string; type?: string; dueDate?: string; status?: string }>;
  disclaimer: string;
}

export function PreConsultDrawer({
  patientId,
  onClose,
}: {
  patientId: string | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [data, setData] = useState<PreConsultPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!patientId) return;
    let active = true;
    setLoading(true);
    setError(null);
    const token = getAuthToken();
    fetch(`${API_BASE}/patients/${encodeURIComponent(patientId)}/preconsult`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((json: PreConsultPayload) => {
        if (active) setData(json);
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : 'Unable to load summary');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [patientId]);

  if (!patientId) return null;

  const ageLabel = (age: number) =>
    age === 1 ? t('overview.ageSingular', '1 yr') : t('overview.agePlural', '{{count}} yrs', { count: age });

  const chartData = (data?.vitalsTrend || [])
    .map((row) => ({
      date: String(row.date || '').slice(5),
      bp: row.bpSystolic ? Number(row.bpSystolic) : undefined,
      temp: row.tempC ? Number(row.tempC) : undefined,
      spo2: row.spo2 ? Number(row.spo2) : undefined,
    }))
    .reverse();

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45" role="dialog" aria-modal="true">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <aside className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-border bg-white text-ink shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2">
            <Stethoscope className="h-5 w-5" style={{ color: '#0F766E' }} />
            <h2 className="font-heading text-lg font-bold text-ink">
              {t('preconsult.title', 'Quick Summary')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('nav.closeMenu', 'Close')}
            className="inline-flex h-9 w-9 items-center justify-center rounded-control border border-border text-ink-secondary hover:bg-surface hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {loading ? (
            <div className="space-y-3">
              <div className="h-7 w-2/3 animate-pulse rounded bg-surface" />
              <div className="h-24 animate-pulse rounded-card bg-surface" />
              <div className="h-36 animate-pulse rounded-card bg-surface" />
            </div>
          ) : error ? (
            <div className="rounded-card border border-risk-redflag-border bg-risk-redflag-bg p-4 text-sm text-risk-redflag">
              {error}
            </div>
          ) : data ? (
            <>
              <div className="space-y-2">
                <h3 className="font-heading text-xl font-bold text-ink">{data.name}</h3>
                <p className="text-sm text-ink-secondary">
                  {data.syntheticId} · {ageLabel(data.age)} · {data.sex} · {data.village}, {data.district}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <Badge variant="outline">
                    {t('preconsult.bloodGroup', 'Blood')}: {data.bloodGroup || '—'}
                  </Badge>
                  {data.genotypeConsent && data.genotype ? (
                    <Badge variant="primary">{data.genotype}</Badge>
                  ) : (
                    <Badge variant="outline">
                      <Lock className="h-3 w-3" />
                      {t('common.consentRequired')}
                    </Badge>
                  )}
                  {data.isPregnant && (
                    <Badge variant="high">
                      {t('common.pregnant')} · T{data.trimester || '?'}
                    </Badge>
                  )}
                  {data.malnutritionStatus && data.malnutritionStatus !== 'NORMAL' && (
                    <Badge variant={data.malnutritionStatus === 'SAM' ? 'redFlag' : 'moderate'}>
                      {data.malnutritionStatus} ({data.muacCm} cm)
                    </Badge>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-card border border-border bg-surface p-3.5 space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-ink-secondary">
                    {t('preconsult.allergies', 'Allergies')}
                  </p>
                  <p className="text-sm font-medium text-ink">
                    {data.allergies.length ? data.allergies.join(', ') : t('preconsult.noneRecorded', 'None recorded')}
                  </p>
                </div>
                <div className="rounded-card border border-border bg-surface p-3.5 space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-ink-secondary">
                    {t('preconsult.activeMeds', 'Active Meds (names only)')}
                  </p>
                  <p className="text-sm font-medium text-ink">
                    {data.activeMedications.length
                      ? data.activeMedications.join(', ')
                      : t('preconsult.noneRecorded', 'None recorded')}
                  </p>
                </div>
              </div>

              <div className="rounded-card border border-border bg-white p-4 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wide text-ink-secondary">
                  {t('preconsult.vitalsTrend', 'Vitals Trend')}
                </p>
                {chartData.length === 0 ? (
                  <p className="text-xs text-ink-secondary py-4 text-center">
                    {t('preconsult.noVitals', 'No structured vitals trend logged yet.')}
                  </p>
                ) : (
                  <div className="h-36 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData}>
                        <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 10 }} width={32} />
                        <Tooltip />
                        <Line type="monotone" dataKey="bp" stroke="#B91C1C" strokeWidth={2} dot={{ r: 3 }} name="BP Sys" />
                        <Line type="monotone" dataKey="spo2" stroke="#0F766E" strokeWidth={1.75} dot={{ r: 2 }} name="SpO2" />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {data.lastAshaNote && (
                <div className="rounded-card border border-border bg-surface p-3.5 space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-ink-secondary">
                    {t('preconsult.lastAshaNote', 'Last ASHA Note')}
                  </p>
                  <p className="text-sm text-ink leading-relaxed">{data.lastAshaNote}</p>
                </div>
              )}

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wide text-ink-secondary">
                  {t('preconsult.openTasks', 'Open Tasks')} ({data.openTasks.length})
                </p>
                {data.openTasks.length === 0 ? (
                  <p className="flex items-center gap-1.5 text-xs text-risk-low">
                    <CheckCircle2 className="h-4 w-4" />
                    {t('preconsult.noOpenTasks', 'No pending care tasks')}
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {data.openTasks.slice(0, 5).map((task) => (
                      <div key={task.id} className="flex items-center justify-between rounded-control border border-border bg-surface px-3 py-2 text-xs">
                        <span className="font-medium text-ink">{task.title || task.type}</span>
                        <span className="text-ink-secondary shrink-0">{task.dueDate || task.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <p className="text-[11px] text-ink-secondary">{data.disclaimer}</p>
            </>
          ) : null}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border bg-surface px-5 py-3">
          <Button variant="outline" size="sm" onClick={onClose}>
            {t('common.close', 'Close')}
          </Button>
          {data && (
            <Button asChild size="sm" className="doc-btn-primary">
              <Link to={`/handover?patientId=${encodeURIComponent(data.patientId)}`}>
                {t('overview.openSummaryBtn', 'Open Summary')}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          )}
        </div>
      </aside>
    </div>
  );
}
