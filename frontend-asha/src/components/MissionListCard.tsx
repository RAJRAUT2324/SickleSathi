import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldAlert } from 'lucide-react';
import { getStoredAuth, isEffectivelyOnline } from '../lib/api';
import { Card } from './ui';

interface MissionItem {
  patientId: string;
  syntheticId: string;
  patientName: string;
  village: string;
  category: string;
  reason: string;
  urgency: string;
  riskLevel: string;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export function MissionListCard() {
  const [missions, setMissions] = useState<MissionItem[]>([]);

  useEffect(() => {
    if (!isEffectivelyOnline()) return;
    const auth = getStoredAuth();
    fetch(`${API_BASE}/mission-list`, {
      headers: auth?.token ? { Authorization: `Bearer ${auth.token}` } : {},
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setMissions(Array.isArray(d) ? d : []))
      .catch(() => setMissions([]));
  }, []);

  if (missions.length === 0) return null;

  return (
    <Card className="p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-heading text-lg font-bold text-ink">Daily Mission List</h2>
        <span className="rounded-full bg-brand-tint px-2.5 py-0.5 text-xs font-semibold text-brand">
          Top {missions.length}
        </span>
      </div>
      <div className="divide-y divide-border">
        {missions.map((m) => (
          <div key={m.patientId} className="py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2">
                {m.urgency === 'URGENT' && <ShieldAlert className="h-4 w-4 text-risk-redflag shrink-0" />}
                <p className="font-semibold text-ink truncate">{m.patientName}</p>
                <span className="rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink-secondary">
                  {m.category.replace(/_/g, ' ')}
                </span>
              </div>
              <p className="text-xs text-ink-secondary">{m.reason}</p>
            </div>
            <Link
              to={`/events/new?patientId=${encodeURIComponent(m.patientId)}`}
              className="ss-transition inline-flex min-h-[38px] items-center gap-1.5 rounded-control border border-brand bg-white px-3 text-xs font-semibold text-brand hover:bg-brand-tint shrink-0"
            >
              Start visit
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ))}
      </div>
    </Card>
  );
}
