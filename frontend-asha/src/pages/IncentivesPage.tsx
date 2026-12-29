import { useEffect, useState } from 'react';
import { Award } from 'lucide-react';
import { getStoredAuth } from '../lib/api';
import { AlertBox, Card, Skeleton } from '../components/ui';

interface IncentiveRow {
  id: string;
  monthYear: string;
  activityType: string;
  amountInr: number;
  status: string;
  rateLabel?: string;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export function IncentivesPage() {
  const [rows, setRows] = useState<IncentiveRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const auth = getStoredAuth();
    fetch(`${API_BASE}/incentives`, {
      headers: auth?.token ? { Authorization: `Bearer ${auth.token}` } : {},
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((data) => setRows(Array.isArray(data) ? data : []))
      .catch((e) => setError(e instanceof Error ? e.message : 'Unable to load incentives'))
      .finally(() => setLoading(false));
  }, []);

  const total = rows.reduce((sum, r) => sum + (r.amountInr || 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="ss-heading-accent font-heading text-2xl sm:text-[28px] font-bold text-ink">
          ASHA Incentive Ledger
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">
          Illustrative rates only — not an official government payment schedule.
        </p>
      </div>

      <AlertBox variant="warning">
        Illustrative rates: all INR amounts shown below are synthetic placeholder demo figures.
      </AlertBox>

      <Card className="p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-control bg-brand-tint text-brand">
            <Award className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-ink-secondary uppercase tracking-wide">Earned This Month (Illustrative)</p>
            <p className="font-heading text-2xl font-bold text-ink">INR {total}</p>
          </div>
        </div>
        <span className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-ink-secondary">
          {rows.length} activities
        </span>
      </Card>

      {loading ? (
        <Skeleton className="h-40 w-full" />
      ) : error ? (
        <AlertBox variant="danger">{error}</AlertBox>
      ) : rows.length === 0 ? (
        <Card className="p-6 text-center text-sm text-ink-secondary">
          No incentive records found for this account yet.
        </Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface text-xs uppercase text-ink-secondary">
              <tr>
                <th className="px-4 py-3">Month</th>
                <th className="px-4 py-3">Activity</th>
                <th className="px-4 py-3">Amount (INR)</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-medium">{r.monthYear}</td>
                  <td className="px-4 py-3">{r.activityType.replace(/_/g, ' ')}</td>
                  <td className="px-4 py-3 font-semibold">{r.amountInr}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs font-semibold">
                      {r.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
