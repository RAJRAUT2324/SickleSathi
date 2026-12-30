import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Lock,
  OctagonAlert,
  Plus,
  Printer,
  Search,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api, getAuthToken } from '@/lib/api';
import { type CreatePatientResponse } from '@/api/adminApi';
import { useAuth } from '@/lib/auth';
import { RegisterPatientDialog } from '@/components/RegisterPatientDialog';
import { formatDate, formatDateTime } from '@/lib/utils';
import {
  getDoctorPatientState,
  saveDoctorVisitEntry,
  statusBadgeLabel,
  updateDoctorMeetStatus,
  type DoctorPatientState,
  type PatientCondition,
  type VisitMeetStatus,
} from '@/lib/doctorVisits';
import { RiskBadge } from '@/components/RiskBadge';
import { EmptyState, ErrorState, LoadingTableSkeleton } from '@/components/StateViews';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/form';

const CONDITIONS: PatientCondition[] = [
  'Stable',
  'Needs Monitoring',
  'Recovering',
  'Critical / Urgent',
];

const STATUS_BUTTONS: { key: VisitMeetStatus; labelKey: string; fallback: string }[] = [
  { key: 'WAITING', labelKey: 'visitWs.statusWaiting', fallback: 'Waiting to Meet' },
  { key: 'SEEN', labelKey: 'visitWs.statusSeen', fallback: 'Mark as Met (Seen)' },
  { key: 'ADMITTED', labelKey: 'visitWs.statusAdmitted', fallback: 'Admitted / Under Care' },
  { key: 'REFERRED_DH', labelKey: 'visitWs.statusReferredDh', fallback: 'Referred to District Hospital' },
];

export function HandoverPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get('patientId') || '';
  const shouldAutoPrint = searchParams.get('print') === '1';
  const [addPatientOpen, setAddPatientOpen] = useState(false);
  const [createdPatient, setCreatedPatient] = useState<CreatePatientResponse | null>(null);

  const doctorName = user?.name || user?.username || 'Dr. Rajesh Kulkarni';

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  // Local visit workspace state
  const [docState, setDocState] = useState<DoctorPatientState | null>(null);
  const [status, setStatus] = useState<VisitMeetStatus>('WAITING');
  const [visitType, setVisitType] = useState<'CLINIC_VISIT' | 'TELECONSULT'>('CLINIC_VISIT');
  const [condition, setCondition] = useState<PatientCondition>('Stable');
  const [observations, setObservations] = useState('');
  const [adviceNote, setAdviceNote] = useState('');
  const [nextVisitDate, setNextVisitDate] = useState('');
  const [nextVisitReason, setNextVisitReason] = useState('');
  const [remindAsha, setRemindAsha] = useState(true);
  const [showUnscreened, setShowUnscreened] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const patientsQuery = useQuery({
    queryKey: ['doctor-patients-search', search, page],
    queryFn: () => api.getPatients({ search, page, size: 6 }),
  });

  const handoverQuery = useQuery({
    queryKey: ['patient-handover', selectedId],
    queryFn: () => api.getPatientHandover(selectedId),
    enabled: Boolean(selectedId),
  });

  // Load saved local state when patient changes
  useEffect(() => {
    if (!selectedId) {
      setDocState(null);
      return;
    }
    const existing = getDoctorPatientState(selectedId);
    setDocState(existing);
    if (existing?.latestEntry) {
      setStatus(existing.status);
      setCondition(existing.latestEntry.condition);
      setObservations(existing.latestEntry.observations);
      setAdviceNote(existing.latestEntry.adviceNote);
      setNextVisitDate(existing.latestEntry.nextVisitDate);
      setNextVisitReason(existing.latestEntry.nextVisitReason);
      setRemindAsha(existing.latestEntry.remindAsha);
    } else {
      setStatus(existing?.status || 'WAITING');
      setCondition('Stable');
      setObservations('');
      setAdviceNote('');
      setNextVisitDate('');
      setNextVisitReason('');
      setRemindAsha(true);
    }
    setShowUnscreened(false);
    setToast(null);
  }, [selectedId]);

  // Handle ?print=1 once handover loads
  useEffect(() => {
    if (shouldAutoPrint && handoverQuery.data && selectedId) {
      const timer = window.setTimeout(() => {
        window.print();
        setSearchParams({ patientId: selectedId }, { replace: true });
      }, 300);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [shouldAutoPrint, handoverQuery.data, selectedId, setSearchParams]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 4000);
  };

  const selectPatient = (id: string) => {
    setSearchParams({ patientId: id });
  };

  const handleQuickStatus = (nextStatus: VisitMeetStatus) => {
    if (!selectedId) return;
    const updated = updateDoctorMeetStatus(selectedId, nextStatus, doctorName);
    setDocState(updated);
    setStatus(nextStatus);
    showToast(
      t('visitWs.statusUpdatedToast', {
        status: statusBadgeLabel(nextStatus),
        defaultValue: `Status updated to ${statusBadgeLabel(nextStatus)}.`,
      })
    );
  };

  const handleSaveVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    const finalStatus: VisitMeetStatus = status === 'WAITING' ? 'SEEN' : status;
    const token = getAuthToken() || '';
    try {
      const apiBase = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
      const res = await fetch(`${apiBase}/patients/${selectedId}/visits`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          visitDate: new Date().toISOString().slice(0, 10),
          visitType,
          clinicalSummary: observations.trim(),
          adviceNotes: adviceNote.trim(),
          nextFollowUpDate: nextVisitDate || null,
          condition,
        }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const updated = saveDoctorVisitEntry({
        id: `doc-visit-${Date.now()}`,
        patientId: selectedId,
        status: finalStatus,
        condition,
        observations: observations.trim(),
        adviceNote: adviceNote.trim(),
        nextVisitDate,
        nextVisitReason: nextVisitReason.trim(),
        remindAsha,
        doctorName,
        savedAt: new Date().toISOString(),
      });
      setDocState(updated);
      setStatus(finalStatus);
      showToast(
        nextVisitDate
          ? t('visitWs.savedWithDate', {
              date: nextVisitDate,
              defaultValue: `Visit saved to backend & ASHA follow-up task created for ${nextVisitDate}.`,
            })
          : t('visitWs.savedBackendToast', 'Doctor visit saved to backend and synced to ASHA timeline.')
      );
    } catch {
      showToast(t('visitWs.saveError', 'Unable to save visit to backend (ensure signed in as DOCTOR and API is reachable).'));
    }
  };

  const translateRuleReason = (key: string) => {
    const rule = t(`ruleLabels.${key}`, { defaultValue: '' });
    if (rule) return rule;
    const rf = t(`redFlagLabels.${key}`, { defaultValue: '' });
    return rf || key.replace(/_/g, ' ');
  };

  const sexLabel = (sex: 'M' | 'F' | 'O') => {
    if (sex === 'M') return t('common.male');
    if (sex === 'F') return t('common.female');
    return t('common.other');
  };

  const ageLabel = (age: number) =>
    age === 1 ? t('overview.ageSingular', '1 yr') : t('overview.agePlural', '{{count}} yrs', { count: age });

  const conditionLabel = (c: PatientCondition) => {
    switch (c) {
      case 'Stable':
        return t('visitWs.condStable', 'Stable');
      case 'Needs Monitoring':
        return t('visitWs.condMonitor', 'Needs Monitoring');
      case 'Recovering':
        return t('visitWs.condRecover', 'Recovering');
      case 'Critical / Urgent':
        return t('visitWs.condCritical', 'Critical / Urgent');
    }
  };

  const handover = handoverQuery.data;

  return (
    <div className="space-y-5 doc-fade-up">
      {/* Header (screen only) */}
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl sm:text-[28px] font-bold tracking-tight" style={{ color: 'var(--doc-text)' }}>
            {t('visitWs.pageTitle', 'Patients & Visit Summary')}
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--doc-text-secondary)' }}>
            {t('visitWs.pageSubtitle', 'Review patient history, mark ASHA referrals as seen, write a printable visit note, and schedule the next meetup.')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {(user?.role === 'DOCTOR' || user?.role === 'ADMIN') && (
            <button
              type="button"
              onClick={() => setAddPatientOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] px-3.5 text-sm font-bold shrink-0"
              style={{ backgroundColor: 'var(--doc-surface)', border: '1.5px solid var(--doc-primary)', color: 'var(--doc-primary)' }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{t('adminPortal.addPatientBtn', 'Add Patient')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!handover}
            className="doc-btn-primary text-sm shrink-0"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>{t('visitWs.printSummary', 'Print Visit Summary')}</span>
          </button>
        </div>
      </div>

      {createdPatient && (
        <div
          role="status"
          className="no-print flex flex-wrap items-center justify-between gap-2 rounded-[12px] px-4 py-3 text-sm font-semibold"
          style={{ backgroundColor: 'var(--doc-primary-tint)', border: '1.5px solid #99F6E4', color: 'var(--doc-primary)' }}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {t('adminPortal.patientSavedSuccess', {
                name: createdPatient.name,
                id: createdPatient.syntheticId,
                defaultValue: `Registered ${createdPatient.name} (${createdPatient.syntheticId}) in MongoDB.`,
              })}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSearchParams({ patientId: createdPatient.id })}
              className="underline font-bold"
              style={{ color: 'var(--doc-primary)' }}
            >
              {t('adminPortal.viewNewPatient', 'View patient record →')}
            </button>
            <button type="button" onClick={() => setCreatedPatient(null)} aria-label="Dismiss" className="p-0.5 rounded hover:opacity-75">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <RegisterPatientDialog
        open={addPatientOpen}
        onOpenChange={setAddPatientOpen}
        onCreated={(saved) => {
          setCreatedPatient(saved);
          void queryClient.invalidateQueries({ queryKey: ['doctor-patients-search'] });
          void queryClient.invalidateQueries({ queryKey: ['admin-districts'] });
          setSearchParams({ patientId: saved.id });
        }}
      />

      {/* Patient Search Card (screen only) */}
      <div className="no-print doc-card p-4 space-y-3.5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: 'var(--doc-text-secondary)' }}
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={t('handover.searchPlaceholder')}
            aria-label={t('handover.searchPlaceholder')}
            className="pl-10 min-h-[44px]"
          />
        </div>

        {patientsQuery.isLoading ? (
          <LoadingTableSkeleton rows={2} />
        ) : patientsQuery.isError ? (
          <ErrorState
            message={(patientsQuery.error as { message?: string })?.message}
            onRetry={() => void patientsQuery.refetch()}
          />
        ) : patientsQuery.data && patientsQuery.data.items.length === 0 ? (
          <EmptyState />
        ) : patientsQuery.data ? (
          <>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {patientsQuery.data.items.map((p) => {
                const isSelected = p.id === selectedId || p.syntheticId === selectedId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => selectPatient(p.id)}
                    className="doc-lift flex flex-col items-start gap-1.5 rounded-[12px] p-3 text-left transition-colors"
                    style={{
                      border: `1.5px solid ${isSelected ? '#0F766E' : 'var(--doc-border)'}`,
                      backgroundColor: isSelected ? 'var(--doc-primary-tint)' : 'var(--doc-surface)',
                    }}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="font-heading text-sm font-bold" style={{ color: 'var(--doc-text)' }}>
                        {p.name}
                      </span>
                      <RiskBadge level={p.riskLevel} />
                    </div>
                    <span className="text-xs" style={{ color: 'var(--doc-text-secondary)' }}>
                      {p.syntheticId} · {p.village} · {p.phc}
                    </span>
                  </button>
                );
              })}
            </div>

            {patientsQuery.data.totalPages > 1 && (
              <div className="flex items-center justify-between pt-2.5" style={{ borderTop: '1px solid var(--doc-border-soft)' }}>
                <span className="text-xs" style={{ color: 'var(--doc-text-secondary)' }}>
                  {t('common.pageOf', {
                    page: patientsQuery.data.page,
                    total: patientsQuery.data.totalPages,
                  })}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    {t('common.previous')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= patientsQuery.data.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    {t('common.next')}
                  </Button>
                </div>
              </div>
            )}
          </>
        ) : null}
      </div>

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="no-print flex items-center gap-2 rounded-[12px] px-4 py-3 text-sm font-semibold doc-fade-up"
          style={{
            backgroundColor: 'var(--doc-primary-tint)',
            border: '1.5px solid #99F6E4',
            color: 'var(--doc-primary)',
          }}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {/* Main 2-Column Clinical Visit Workspace (screen only) */}
      {!selectedId ? (
        <div className="no-print doc-card p-8">
          <EmptyState
            title={t('visitWs.pageTitle', 'Patients & Visit Summary')}
            description={t('handover.selectPatientPrompt')}
          />
        </div>
      ) : handoverQuery.isLoading ? (
        <LoadingTableSkeleton rows={6} />
      ) : handoverQuery.isError ? (
        <ErrorState
          message={(handoverQuery.error as { message?: string })?.message}
          onRetry={() => void handoverQuery.refetch()}
        />
      ) : handover ? (
        <>
          <div className="no-print grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
            {/* LEFT COLUMN: Patient History & Quick Context */}
            <div className="lg:col-span-5 space-y-4">
              {/* Identity Header Card */}
              <section className="doc-card p-5 space-y-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--doc-primary)' }}>
                      {t('visitWs.patientContext', 'Patient Profile')}
                    </p>
                    <h2 className="mt-0.5 font-heading text-xl font-bold" style={{ color: 'var(--doc-text)' }}>
                      {handover.patient.name}
                    </h2>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--doc-text-secondary)' }}>
                      {handover.patient.syntheticId} · {ageLabel(handover.patient.age)} · {sexLabel(handover.patient.sex)}
                    </p>
                    <p className="text-xs" style={{ color: 'var(--doc-text-secondary)' }}>
                      {handover.patient.village}, {handover.patient.phc}, {handover.patient.district}
                    </p>
                  </div>
                  <RiskBadge level={handover.risk.level} />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {handover.patient.geneticConsentGranted && handover.patient.genotype ? (
                    <Badge variant="outline">{handover.patient.genotype}</Badge>
                  ) : (
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                      style={{ backgroundColor: 'var(--doc-bg)', border: '1px solid var(--doc-border)', color: 'var(--doc-text-secondary)' }}
                    >
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      {t('common.consentHidden')}
                    </span>
                  )}
                  {handover.patient.isPregnant && (
                    <Badge variant="primary">
                      {t('common.pregnant')}
                    </Badge>
                  )}
                  {handover.patient.onHydroxyurea && (
                    <Badge variant="outline">{t('common.huEnrolled')}</Badge>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-2 text-xs" style={{ borderTop: '1px solid var(--doc-border-soft)' }}>
                  <div>
                    <span className="block" style={{ color: 'var(--doc-text-secondary)' }}>{t('overview.lastVisit')}</span>
                    <strong style={{ color: 'var(--doc-text)' }}>{formatDate(handover.patient.lastVisitDate, i18n.language)}</strong>
                  </div>
                  <div>
                    <span className="block" style={{ color: 'var(--doc-text-secondary)' }}>{t('visitWs.missedDoses', 'Missed Doses')}</span>
                    <strong style={{ color: handover.missedDoses.stockout > 0 ? 'var(--doc-amber)' : 'var(--doc-text)' }}>
                      {handover.missedDoses.total} ({handover.missedDoses.stockout} {t('handover.missedStockout').toLowerCase()})
                    </strong>
                  </div>
                </div>
              </section>

              {/* Urgent Reason Banner */}
              {(handover.redFlagMessage || handover.risk.firedRules.length > 0) && (
                <section
                  className="rounded-[14px] p-4 space-y-1.5"
                  style={{
                    backgroundColor: handover.redFlagMessage ? 'var(--doc-safety-bg)' : 'var(--doc-amber-bg)',
                    border: `1.5px solid ${handover.redFlagMessage ? 'var(--doc-safety-border)' : 'var(--doc-amber-border)'}`,
                    borderLeftWidth: '4px',
                    borderLeftColor: handover.redFlagMessage ? '#B91C1C' : '#B45309',
                  }}
                >
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide" style={{ color: handover.redFlagMessage ? 'var(--doc-safety)' : 'var(--doc-amber)' }}>
                    <OctagonAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {handover.redFlagMessage
                        ? t('visitWs.urgentBannerTitle', 'Referred by ASHA — Needs Urgent Care')
                        : t('visitWs.reasonBannerTitle', 'Key Reasons to Review')}
                    </span>
                  </div>
                  <p className="text-sm font-medium" style={{ color: 'var(--doc-text)' }}>
                    {handover.risk.firedRules.length > 0
                      ? handover.risk.firedRules.map(translateRuleReason).join(' · ')
                      : handover.redFlagMessage}
                  </p>
                </section>
              )}

              {/* Compact 90-Day Timeline (includes saved Doctor visits) */}
              <section className="doc-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-heading text-sm font-bold flex items-center gap-1.5" style={{ color: 'var(--doc-text)' }}>
                    <Clock className="h-4 w-4" style={{ color: 'var(--doc-primary)' }} aria-hidden="true" />
                    {t('visitWs.timelineTitle', 'Recent 90-Day Timeline')}
                  </h3>
                  <span className="text-xs" style={{ color: 'var(--doc-text-secondary)' }}>
                    {(docState?.history.length || 0) + handover.timeline90Days.length}
                  </span>
                </div>

                {(docState?.history.length || 0) === 0 && handover.timeline90Days.length === 0 ? (
                  <p className="text-xs py-2" style={{ color: 'var(--doc-text-secondary)' }}>
                    {t('handover.noEvents')}
                  </p>
                ) : (
                  <ol className="relative space-y-3 pl-4" style={{ borderLeft: '2px solid var(--doc-border)' }}>
                    {(docState?.history || []).map((entry) => (
                      <li key={entry.id} className="relative text-xs">
                        <span
                          className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: '#0F766E' }}
                          aria-hidden="true"
                        />
                        <div className="flex flex-wrap items-center gap-1.5">
                          <strong style={{ color: 'var(--doc-primary)' }}>
                            {t('visitWs.doctorVisitBadge', 'Doctor Visit')} · {conditionLabel(entry.condition)}
                          </strong>
                          <span style={{ color: 'var(--doc-text-secondary)' }}>
                            {formatDate(entry.savedAt, i18n.language)}
                          </span>
                        </div>
                        {entry.observations && (
                          <p className="mt-0.5" style={{ color: 'var(--doc-text)' }}>{entry.observations}</p>
                        )}
                        {entry.nextVisitDate && (
                          <p className="mt-0.5 font-semibold" style={{ color: 'var(--doc-primary)' }}>
                            {t('visitWs.nextMeetupShort', 'Next meetup')}: {entry.nextVisitDate}
                            {entry.nextVisitReason ? ` — ${entry.nextVisitReason}` : ''}
                          </p>
                        )}
                      </li>
                    ))}
                    {handover.timeline90Days.slice(0, 8).map((ev) => (
                      <li key={ev.id} className="relative text-xs">
                        <span
                          className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: '#94A3B8' }}
                          aria-hidden="true"
                        />
                        <div className="flex flex-wrap items-center gap-1.5">
                          <strong style={{ color: 'var(--doc-text)' }}>
                            {t(`handover.eventTypes.${ev.type}`, { defaultValue: ev.type })}
                          </strong>
                          {typeof ev.severity === 'number' && (
                            <span style={{ color: 'var(--doc-amber)' }}>({ev.severity}/10)</span>
                          )}
                          <span style={{ color: 'var(--doc-text-secondary)' }}>
                            {formatDate(ev.eventDate, i18n.language)}
                          </span>
                        </div>
                        {ev.notes && (
                          <p className="mt-0.5" style={{ color: 'var(--doc-text-secondary)' }}>{ev.notes}</p>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </section>

              {/* Collapsible Family Screening Snapshot */}
              <section className="doc-card p-4">
                <button
                  type="button"
                  onClick={() => setShowUnscreened((v) => !v)}
                  className="flex w-full items-center justify-between gap-2 text-left"
                >
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 shrink-0" style={{ color: 'var(--doc-primary)' }} aria-hidden="true" />
                    <span className="font-heading text-sm font-bold" style={{ color: 'var(--doc-text)' }}>
                      {t('visitWs.familySnapshot', 'Family Screening')}:{' '}
                      <span style={{ color: 'var(--doc-primary)' }}>
                        {handover.household.screenedCount} / {handover.household.totalMembers}
                      </span>
                    </span>
                  </div>
                  {showUnscreened ? (
                    <ChevronUp className="h-4 w-4" style={{ color: 'var(--doc-text-secondary)' }} />
                  ) : (
                    <ChevronDown className="h-4 w-4" style={{ color: 'var(--doc-text-secondary)' }} />
                  )}
                </button>

                {showUnscreened && (
                  <div className="mt-3 pt-3 text-xs space-y-1.5" style={{ borderTop: '1px solid var(--doc-border-soft)' }}>
                    {handover.household.unscreenedMembers.length > 0 ? (
                      <>
                        <p className="font-semibold" style={{ color: 'var(--doc-text-secondary)' }}>
                          {t('visitWs.unscreenedToggleLabel', 'Unscreened family members')}:
                        </p>
                        <p style={{ color: 'var(--doc-text)' }}>
                          {handover.household.unscreenedMembers.join(', ')}
                        </p>
                      </>
                    ) : (
                      <p className="flex items-center gap-1.5 font-medium" style={{ color: 'var(--doc-primary)' }}>
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {t('handover.allMembersScreened')}
                      </p>
                    )}
                  </div>
                )}
              </section>
            </div>

            {/* RIGHT COLUMN: Interactive Doctor Action Panel */}
            <form onSubmit={handleSaveVisit} className="lg:col-span-7 doc-card p-5 sm:p-6 space-y-5">
              {/* Local Persistence Info Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3" style={{ borderBottom: '1px solid var(--doc-border-soft)' }}>
                <div className="flex items-center gap-2">
                  <UserCheck className="h-5 w-5" style={{ color: 'var(--doc-primary)' }} aria-hidden="true" />
                  <h3 className="font-heading text-lg font-bold" style={{ color: 'var(--doc-text)' }}>
                    {t('visitWs.actionPanelTitle', 'Doctor Visit Record & Follow-up')}
                  </h3>
                </div>
                {docState?.lastSeenAt && (
                  <span className="text-xs font-medium" style={{ color: 'var(--doc-primary)' }}>
                    {t('visitWs.seenByLabel', {
                      doctor: docState.lastSeenBy,
                      date: formatDate(docState.lastSeenAt, i18n.language),
                      defaultValue: `Seen by ${docState.lastSeenBy} · ${formatDate(docState.lastSeenAt, i18n.language)}`,
                    })}
                  </span>
                )}
              </div>

              {/* 1. One-click Status Buttons */}
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--doc-text-secondary)' }}>
                  {t('visitWs.meetStatusLabel', '1. Visit Status')}
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {STATUS_BUTTONS.map((btn) => {
                    const active = status === btn.key;
                    const activeColor = btn.key === 'REFERRED_DH' || btn.key === 'ADMITTED' ? '#B45309' : '#0F766E';
                    return (
                      <button
                        key={btn.key}
                        type="button"
                        onClick={() => handleQuickStatus(btn.key)}
                        className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-[10px] px-3 text-xs font-bold transition-colors"
                        style={{
                          backgroundColor: active ? activeColor : 'var(--doc-surface)',
                          color: active ? '#FFFFFF' : 'var(--doc-text)',
                          border: `1.5px solid ${active ? activeColor : 'var(--doc-border)'}`,
                        }}
                      >
                        {active && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                        <span>{t(btn.labelKey, btn.fallback)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Patient Condition Pills */}
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--doc-text-secondary)' }}>
                  {t('visitWs.conditionLabel', '2. Patient Condition')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {CONDITIONS.map((c) => {
                    const active = condition === c;
                    const color =
                      c === 'Critical / Urgent'
                        ? '#B91C1C'
                        : c === 'Needs Monitoring'
                        ? '#B45309'
                        : '#0F766E';
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCondition(c)}
                        className="min-h-[38px] rounded-full px-3.5 text-xs font-semibold transition-colors"
                        style={{
                          backgroundColor: active ? color : 'var(--doc-bg)',
                          color: active ? '#FFFFFF' : 'var(--doc-text)',
                          border: `1.5px solid ${active ? color : 'var(--doc-border)'}`,
                        }}
                      >
                        {conditionLabel(c)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Observations */}
              <div className="space-y-1.5">
                <label htmlFor="doc-observations" className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--doc-text-secondary)' }}>
                  {t('visitWs.observationsLabel', '3. Clinical Observations / Visit Note')}
                </label>
                <textarea
                  id="doc-observations"
                  rows={3}
                  value={observations}
                  onChange={(e) => setObservations(e.target.value)}
                  placeholder={t('visitWs.observationsPlaceholder', 'Record key findings, vitals checked, and overall progress...')}
                  className="w-full rounded-[10px] px-3.5 py-2.5 text-sm"
                  style={{
                    backgroundColor: 'var(--doc-surface)',
                    border: '1.5px solid var(--doc-border)',
                    color: 'var(--doc-text)',
                  }}
                />
              </div>

              {/* 4. Advice & Printable Prescription Note */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="doc-advice-note" className="text-xs font-bold uppercase tracking-wide flex items-center gap-1.5" style={{ color: 'var(--doc-text-secondary)' }}>
                    <FileText className="h-3.5 w-3.5" style={{ color: 'var(--doc-primary)' }} aria-hidden="true" />
                    {t('visitWs.adviceLabel', '4. Advice & Prescription Note')}
                  </label>
                  <span
                    className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                    style={{ backgroundColor: 'var(--doc-amber-bg)', color: 'var(--doc-amber)', border: '1px solid var(--doc-amber-border)' }}
                  >
                    {t('visitWs.demoNoteBadge', 'Demo printable note — verify clinically before use')}
                  </span>
                </div>
                <textarea
                  id="doc-advice-note"
                  rows={4}
                  value={adviceNote}
                  onChange={(e) => setAdviceNote(e.target.value)}
                  placeholder={t('visitWs.advicePlaceholder', 'Type medicines/care instructions for the patient and ASHA to carry...')}
                  className="w-full rounded-[10px] px-3.5 py-2.5 text-sm"
                  style={{
                    backgroundColor: 'var(--doc-surface)',
                    border: '1.5px solid var(--doc-border)',
                    color: 'var(--doc-text)',
                  }}
                />
              </div>

              {/* 5. Next Follow-up Meetup */}
              <div
                className="rounded-[12px] p-4 space-y-3"
                style={{ backgroundColor: 'var(--doc-tint)', border: '1px solid #99F6E4' }}
              >
                <p className="text-xs font-bold uppercase tracking-wide flex items-center gap-1.5" style={{ color: 'var(--doc-primary)' }}>
                  <CalendarClock className="h-4 w-4" aria-hidden="true" />
                  {t('visitWs.nextMeetupLabel', '5. Next Follow-up Meetup')}
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label htmlFor="doc-next-date" className="text-xs font-semibold" style={{ color: 'var(--doc-text)' }}>
                      {t('visitWs.nextDate', 'Next Visit Date')}
                    </label>
                    <input
                      id="doc-next-date"
                      type="date"
                      value={nextVisitDate}
                      onChange={(e) => setNextVisitDate(e.target.value)}
                      className="w-full min-h-[42px] rounded-[9px] px-3 text-sm"
                      style={{
                        backgroundColor: 'var(--doc-surface)',
                        border: '1.5px solid var(--doc-border)',
                        color: 'var(--doc-text)',
                      }}
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="doc-next-reason" className="text-xs font-semibold" style={{ color: 'var(--doc-text)' }}>
                      {t('visitWs.nextReason', 'Reason / Reminder')}
                    </label>
                    <input
                      id="doc-next-reason"
                      type="text"
                      value={nextVisitReason}
                      onChange={(e) => setNextVisitReason(e.target.value)}
                      placeholder={t('visitWs.nextReasonPlaceholder', 'e.g., Recheck BP & hydration in 7 days')}
                      className="w-full min-h-[42px] rounded-[9px] px-3 text-sm"
                      style={{
                        backgroundColor: 'var(--doc-surface)',
                        border: '1.5px solid var(--doc-border)',
                        color: 'var(--doc-text)',
                      }}
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-xs font-semibold cursor-pointer pt-1" style={{ color: 'var(--doc-text)' }}>
                  <input
                    type="checkbox"
                    checked={remindAsha}
                    onChange={(e) => setRemindAsha(e.target.checked)}
                    className="h-4 w-4 rounded accent-teal-700"
                  />
                  <Bell className="h-3.5 w-3.5" style={{ color: 'var(--doc-primary)' }} aria-hidden="true" />
                  <span>{t('visitWs.remindAsha', 'Send reminder to ASHA worker')}</span>
                </label>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Visit type"
                    value={visitType}
                    onChange={(e) => setVisitType(e.target.value as 'CLINIC_VISIT' | 'TELECONSULT')}
                    className="min-h-[38px] rounded-[9px] px-2.5 text-xs font-semibold"
                    style={{ backgroundColor: 'var(--doc-surface)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
                  >
                    <option value="CLINIC_VISIT">{t('visitWs.clinicVisit', 'Clinic visit')}</option>
                    <option value="TELECONSULT">{t('visitWs.teleconsult', 'Teleconsult')}</option>
                  </select>
                  <span className="text-[11px]" style={{ color: 'var(--doc-text-secondary)' }}>
                    {t('visitWs.backendNote', 'Saved to backend (DOCTOR_VISIT) and visible on ASHA timeline. No drug doses.')}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-[9px] px-4 text-sm font-semibold"
                    style={{
                      border: '1.5px solid var(--doc-border)',
                      backgroundColor: 'var(--doc-surface)',
                      color: 'var(--doc-text)',
                    }}
                  >
                    <Printer className="h-4 w-4" aria-hidden="true" />
                    <span>{t('visitWs.printSummary', 'Print Visit Summary')}</span>
                  </button>
                  <button type="submit" className="doc-btn-primary text-sm">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>{t('visitWs.saveAndSchedule', 'Save Visit & Schedule Meetup')}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* Hospital-Grade Printable One-Page Visit Summary */}
          <article className="print-only print-container space-y-5 text-slate-900">
            <header className="flex items-start justify-between gap-4 border-b-2 border-teal-800 pb-4 print-avoid-break">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-teal-800">
                  {t('app.name')} — {t('visitWs.printHeaderTitle', 'Clinical Visit Summary & Follow-Up Note')}
                </p>
                <h1 className="mt-1 text-2xl font-bold text-slate-900">
                  {handover.patient.name}
                </h1>
                <p className="text-xs text-slate-600">
                  {handover.patient.syntheticId} · {handover.patient.village}, {handover.patient.phc}, {handover.patient.district}
                </p>
              </div>
              <div className="text-right text-xs text-slate-700 space-y-0.5">
                <p className="font-bold text-teal-800">{statusBadgeLabel(status, Boolean(nextVisitDate))}</p>
                <p>{t('handover.generatedAt')}: {formatDateTime(new Date().toISOString(), i18n.language)}</p>
                <p>{t('visitWs.conditionShort', 'Condition')}: <strong>{conditionLabel(condition)}</strong></p>
              </div>
            </header>

            <section className="grid grid-cols-2 gap-4 rounded border border-slate-300 p-4 text-xs print-avoid-break">
              <div>
                <span className="text-slate-500">{t('common.age')} / {t('common.sex')}:</span>{' '}
                <strong>{ageLabel(handover.patient.age)} · {sexLabel(handover.patient.sex)}</strong>
              </div>
              <div>
                <span className="text-slate-500">{t('overview.genotype')}:</span>{' '}
                <strong>
                  {handover.patient.geneticConsentGranted && handover.patient.genotype
                    ? handover.patient.genotype
                    : t('common.consentHidden')}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">{t('handover.pregnancyStatus')}:</span>{' '}
                <strong>
                  {handover.patient.isPregnant
                    ? t('common.pregnant')
                    : t('handover.notPregnant')}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">{t('common.huFlag')}:</span>{' '}
                <strong>{handover.patient.onHydroxyurea ? t('common.huEnrolled') : t('common.huNotEnrolled')}</strong>
              </div>
              <div className="col-span-2">
                <span className="text-slate-500">{t('overview.riskReasons')}:</span>{' '}
                <strong>
                  {handover.risk.firedRules.length > 0
                    ? handover.risk.firedRules.map(translateRuleReason).join(', ')
                    : t('common.none')}
                </strong>
              </div>
            </section>

            <section className="rounded border border-slate-300 p-4 space-y-2 print-avoid-break">
              <h2 className="text-xs font-bold uppercase tracking-wide text-teal-800">
                {t('visitWs.observationsPrintTitle', 'Clinical Observations')}
              </h2>
              <p className="text-sm whitespace-pre-wrap text-slate-800 min-h-[56px]">
                {observations || '—'}
              </p>
            </section>

            <section className="rounded border border-slate-300 p-4 space-y-2 print-avoid-break">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wide text-teal-800">
                  {t('visitWs.advicePrintTitle', 'Advice & Prescription Note')}
                </h2>
                <span className="text-[10px] font-semibold text-amber-800">
                  {t('visitWs.demoNoteBadge', 'Demo printable note — verify clinically before use')}
                </span>
              </div>
              <p className="text-sm whitespace-pre-wrap text-slate-900 min-h-[96px]">
                {adviceNote || '—'}
              </p>
            </section>

            <section className="grid grid-cols-2 gap-4 rounded border border-teal-800/40 bg-teal-50/40 p-4 text-xs print-avoid-break">
              <div>
                <p className="font-bold uppercase tracking-wide text-teal-800">
                  {t('visitWs.nextDate', 'Next Visit Date')}
                </p>
                <p className="mt-1 text-base font-bold text-slate-900">
                  {nextVisitDate || t('visitWs.notScheduled', 'Not scheduled')}
                </p>
              </div>
              <div>
                <p className="font-bold uppercase tracking-wide text-teal-800">
                  {t('visitWs.nextReason', 'Reason / Reminder')}
                </p>
                <p className="mt-1 text-sm text-slate-800">
                  {nextVisitReason || '—'}
                  {remindAsha ? ` (${t('visitWs.ashaReminderOn', 'ASHA reminder enabled')})` : ''}
                </p>
              </div>
            </section>

            <footer className="pt-8 space-y-4 print-avoid-break">
              <div className="flex items-end justify-between text-xs text-slate-700">
                <div>
                  <p className="font-bold text-slate-900">{doctorName}</p>
                  <p>{handover.patient.phc}, {handover.patient.district}</p>
                </div>
                <div className="text-center w-48">
                  <div className="border-b border-slate-400 h-8" />
                  <p className="mt-1 font-semibold">{t('visitWs.signatureLine', 'Doctor Signature & Stamp')}</p>
                </div>
              </div>
              <p className="border-t border-slate-300 pt-2 text-center text-[10px] text-slate-600">
                {t('app.footerDisclaimer')} {t('visitWs.demoNoteBadge', 'Demo printable note — verify clinically before use')}
              </p>
            </footer>
          </article>
        </>
      ) : null}

      {/* Back link for easy mobile navigation */}
      <div className="no-print text-xs">
        <Link to="/" className="font-semibold hover:underline" style={{ color: 'var(--doc-primary)' }}>
          ← {t('visitWs.backOverview', 'Back to Overview')}
        </Link>
      </div>
    </div>
  );
}
