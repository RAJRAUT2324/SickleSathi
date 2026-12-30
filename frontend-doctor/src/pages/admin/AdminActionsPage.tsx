import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, ClipboardCheck, Clock, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  addAdminAction,
  isAppOffline,
  loadAdminActions,
  MISSING_ADMIN_ENDPOINTS,
  updateAdminActionStatus,
  type ActionStatus,
  type AdminActionTask,
  type AdminDiseaseKey,
} from '@/api/adminApi';
import {
  AdminEmptyState,
  AdminOfflineBanner,
  SyntheticPreviewBadge,
} from '@/components/admin/AdminStateViews';

const DISTRICTS = ['Amravati', 'Wardha', 'Nagpur rural', 'Chandrapur', 'Gadchiroli'];
const STATUS_OPTIONS: { key: ActionStatus; label: string }[] = [
  { key: 'OPEN', label: 'Open' },
  { key: 'IN_PROGRESS', label: 'In Progress' },
  { key: 'COMPLETED', label: 'Completed' },
];

export function AdminActionsPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();

  const [tasks, setTasks] = useState<AdminActionTask[]>(() => loadAdminActions());
  const [filterStatus, setFilterStatus] = useState<'ALL' | ActionStatus>('ALL');
  const [title, setTitle] = useState(searchParams.get('prefillTitle') || '');
  const [region, setRegion] = useState(searchParams.get('prefillRegion') || 'Amravati');
  const [disease, setDisease] = useState<AdminDiseaseKey>(
    (searchParams.get('prefillDisease') as AdminDiseaseKey) || 'FEVER_OUTBREAK'
  );
  const [owner, setOwner] = useState('District Surveillance Officer');
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date(Date.now() + 7 * 86400 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [notes, setNotes] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const pt = searchParams.get('prefillTitle');
    const pr = searchParams.get('prefillRegion');
    const pd = searchParams.get('prefillDisease') as AdminDiseaseKey | null;
    if (pt) setTitle(pt);
    if (pr && DISTRICTS.includes(pr)) setRegion(pr);
    if (pd) setDisease(pd);
  }, [searchParams]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !owner.trim() || !dueDate) return;
    const updated = addAdminAction({
      title: title.trim(),
      region,
      disease,
      owner: owner.trim(),
      dueDate,
      status: 'OPEN',
      notes: notes.trim(),
    });
    setTasks(updated);
    setTitle('');
    setNotes('');
    if (searchParams.toString()) setSearchParams({}, { replace: true });
    setToast('Action task saved locally [Synthetic Preview].');
    window.setTimeout(() => setToast(null), 4000);
  };

  const handleStatus = (id: string, next: ActionStatus) => {
    setTasks(updateAdminActionStatus(id, next));
  };

  const filtered = tasks.filter((tItem) => filterStatus === 'ALL' || tItem.status === filterStatus);
  const counts = {
    OPEN: tasks.filter((x) => x.status === 'OPEN').length,
    IN_PROGRESS: tasks.filter((x) => x.status === 'IN_PROGRESS').length,
    COMPLETED: tasks.filter((x) => x.status === 'COMPLETED').length,
  };

  return (
    <div className="space-y-5 doc-fade-up">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--doc-primary)' }}>
            {t('adminPortal.actionsEyebrow', 'Public Health Follow-up')}
          </p>
          <h1 className="font-heading text-2xl sm:text-[28px] font-bold tracking-tight" style={{ color: 'var(--doc-text)' }}>
            {t('adminPortal.actionsTitle', 'Action Tracker')}
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--doc-text-secondary)' }}>
            {t('adminPortal.actionsSub', 'Track suggested district actions with owner, due date, and status.')}
          </p>
        </div>
        <SyntheticPreviewBadge label="[Synthetic Preview · Local]" />
      </div>

      {isAppOffline() && <AdminOfflineBanner />}

      <div
        className="rounded-[12px] px-4 py-2.5 text-xs"
        style={{ backgroundColor: 'var(--doc-bg)', border: '1px solid var(--doc-border)', color: 'var(--doc-text-secondary)' }}
      >
        <strong style={{ color: 'var(--doc-text)' }}>Backend note:</strong> Tasks persist in this browser until{' '}
        <code>{MISSING_ADMIN_ENDPOINTS.actions}</code> is implemented.
      </div>

      {toast && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-[12px] px-4 py-3 text-sm font-semibold"
          style={{ backgroundColor: 'var(--doc-primary-tint)', border: '1.5px solid #99F6E4', color: 'var(--doc-primary)' }}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {/* Summary Chips */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {STATUS_OPTIONS.map((opt) => (
          <button
            key={opt.key}
            type="button"
            onClick={() => setFilterStatus((prev) => (prev === opt.key ? 'ALL' : opt.key))}
            className="doc-card doc-lift p-4 text-left"
            style={{
              borderLeftWidth: '4px',
              borderLeftColor: opt.key === 'OPEN' ? '#C8102E' : opt.key === 'IN_PROGRESS' ? '#B45309' : '#0F766E',
              boxShadow: filterStatus === opt.key ? '0 0 0 2px rgba(15, 118, 110, 0.25)' : undefined,
            }}
          >
            <p className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--doc-text-secondary)' }}>
              {opt.label}
            </p>
            <p className="mt-1 font-heading text-3xl font-bold" style={{ color: 'var(--doc-text)' }}>
              {counts[opt.key]}
            </p>
          </button>
        ))}
      </div>

      {/* Create Action Form */}
      <form onSubmit={handleCreate} className="doc-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Plus className="h-4 w-4" style={{ color: 'var(--doc-primary)' }} aria-hidden="true" />
          <h2 className="font-heading text-base font-bold" style={{ color: 'var(--doc-text)' }}>
            New Tracked Public Health Task
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-4">
            <label className="block text-xs font-bold mb-1" style={{ color: 'var(--doc-text)' }}>
              Action Title *
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Schedule mobile fever screening camp in Chikhaldara"
              className="w-full min-h-[42px] rounded-[9px] px-3 text-sm"
              style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1" style={{ color: 'var(--doc-text)' }}>District</label>
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="w-full min-h-[42px] rounded-[9px] px-3 text-sm"
              style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
            >
              {DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1" style={{ color: 'var(--doc-text)' }}>Pathway</label>
            <select
              value={disease}
              onChange={(e) => setDisease(e.target.value as AdminDiseaseKey)}
              className="w-full min-h-[42px] rounded-[9px] px-3 text-sm"
              style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
            >
              <option value="FEVER_OUTBREAK">Fever / Outbreak</option>
              <option value="SICKLE_CELL">Sickle Cell</option>
              <option value="MATERNAL">Maternal</option>
              <option value="CHILD_NUTRITION">Child Nutrition</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1" style={{ color: 'var(--doc-text)' }}>Owner *</label>
            <input
              required
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              className="w-full min-h-[42px] rounded-[9px] px-3 text-sm"
              style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1" style={{ color: 'var(--doc-text)' }}>Due Date *</label>
            <input
              required
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full min-h-[42px] rounded-[9px] px-3 text-sm"
              style={{ backgroundColor: 'var(--doc-bg)', border: '1.5px solid var(--doc-border)', color: 'var(--doc-text)' }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button type="submit" className="doc-btn-primary text-sm">
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            <span>Add Action Task</span>
          </button>
        </div>
      </form>

      {/* Task List */}
      {filtered.length === 0 ? (
        <AdminEmptyState
          title="No tracked actions yet"
          description="Convert a suggestion from Predictions or add a task above to start tracking district follow-up."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((task) => {
            const color = task.status === 'COMPLETED' ? '#0F766E' : task.status === 'IN_PROGRESS' ? '#B45309' : '#C8102E';
            return (
              <article
                key={task.id}
                className="doc-card p-4 sm:p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                style={{ borderLeftWidth: '4px', borderLeftColor: color }}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-heading text-sm font-bold" style={{ color: 'var(--doc-text)' }}>
                      {task.title}
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase"
                      style={{ backgroundColor: 'var(--doc-primary-soft)', color: 'var(--doc-primary)' }}
                    >
                      {task.region}
                    </span>
                  </div>
                  <p className="text-xs flex flex-wrap items-center gap-x-3 gap-y-1" style={{ color: 'var(--doc-text-secondary)' }}>
                    <span>Owner: <strong style={{ color: 'var(--doc-text)' }}>{task.owner}</strong></span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      Due: <strong style={{ color: 'var(--doc-text)' }}>{task.dueDate}</strong>
                    </span>
                    <span>{task.disease.replace('_', ' ')}</span>
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5 shrink-0">
                  {STATUS_OPTIONS.map((opt) => {
                    const active = task.status === opt.key;
                    const bg = opt.key === 'COMPLETED' ? '#0F766E' : opt.key === 'IN_PROGRESS' ? '#B45309' : '#C8102E';
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => handleStatus(task.id, opt.key)}
                        className="rounded-[8px] px-3 py-1.5 text-xs font-bold transition-colors"
                        style={{
                          backgroundColor: active ? bg : 'var(--doc-bg)',
                          color: active ? '#FFFFFF' : 'var(--doc-text-secondary)',
                          border: `1.5px solid ${active ? bg : 'var(--doc-border)'}`,
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
