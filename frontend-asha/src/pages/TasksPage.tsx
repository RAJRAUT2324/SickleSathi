import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, AlertTriangle, Clock } from 'lucide-react';
import { api } from '../lib/api';
import { offlineDb } from '../lib/db';
import { TaskItem } from '../types';

export function TasksPage() {
  const { t } = useTranslation();
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getTasks(statusFilter, typeFilter);
      setTasks(data);
    } catch (err) {
      const cached = await offlineDb.cachedTasks.toArray();
      if (cached.length > 0) {
        setTasks(
          cached.filter((task) => {
            const ms = statusFilter === 'ALL' || task.status === statusFilter;
            const mt = typeFilter === 'ALL' || task.type === typeFilter;
            return ms && mt;
          })
        );
      } else {
        setError(err instanceof Error ? err.message : 'Unable to load tasks');
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, typeFilter]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const handleMarkDone = async (id: string) => {
    try {
      await api.updateTask(id, 'DONE');
      loadTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update task');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-2xl font-semibold text-gray-900">{t('tasksTitle')}</h1>
        <div className="flex flex-wrap gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">{t('statusFilter')}</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
            >
              <option value="ALL">All</option>
              <option value="OPEN">{t('status_OPEN')}</option>
              <option value="ESCALATED">{t('status_ESCALATED')}</option>
              <option value="DONE">{t('status_DONE')}</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">{t('typeFilter')}</label>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
            >
              <option value="ALL">All</option>
              <option value="overdue_visit">{t('task_overdue_visit')}</option>
              <option value="missed_dose">{t('task_missed_dose')}</option>
              <option value="cbc_due">{t('task_cbc_due')}</option>
              <option value="referral_followup">{t('task_referral_followup')}</option>
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">{error}</div>
      )}

      {loading ? (
        <div className="clinical-card p-8 text-center text-gray-600">{t('loading')}</div>
      ) : tasks.length === 0 ? (
        <div className="clinical-card p-8 text-center text-gray-600">{t('noTasks')}</div>
      ) : (
        <div className="space-y-3">
          {tasks.map((task) => (
            <div key={task.id} className="clinical-card p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-semibold ${
                      task.status === 'ESCALATED'
                        ? 'border-red-300 bg-red-50 text-red-800'
                        : task.status === 'DONE'
                        ? 'border-green-200 bg-green-50 text-green-800'
                        : 'border-amber-200 bg-amber-50 text-amber-800'
                    }`}
                  >
                    {task.status === 'ESCALATED' ? (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    ) : task.status === 'DONE' ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <Clock className="h-3.5 w-3.5" />
                    )}
                    {t(`status_${task.status}`)}
                  </span>
                  <span className="rounded border border-gray-200 bg-gray-50 px-2 py-0.5 text-xs text-gray-700">
                    {t(`task_${task.type}`)}
                  </span>
                  <span className="text-xs text-gray-500">Due: {task.dueDate}</span>
                </div>
                <div className="text-base font-medium text-gray-900">{task.title}</div>
                {task.notes && <p className="text-sm text-gray-600">{task.notes}</p>}
                <Link to={`/patients/${task.patientId}`} className="text-sm font-medium text-primary hover:underline">
                  {t('patientProfile')}
                </Link>
              </div>
              {task.status !== 'DONE' && (
                <button type="button" onClick={() => handleMarkDone(task.id)} className="btn-secondary text-sm px-3 py-2">
                  <CheckCircle2 className="h-4 w-4 text-green-700" />
                  {t('markDone')}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
