import { useEffect, useState } from 'react';
import { Bell, CheckCircle2, ShieldAlert } from 'lucide-react';
import { getStoredAuth } from '../lib/api';
import { AlertBox, Card } from '../components/ui';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

interface AshaNotification {
  id: string;
  patientRef?: string;
  triggerType?: string;
  subject?: string;
  message?: string;
  status?: string;
  acknowledgedBy?: string;
  createdAt?: string;
}

export function NotificationsPage() {
  const [items, setItems] = useState<AshaNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const authHeaders = () => {
    const token = getStoredAuth()?.token;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/notifications/me`, { headers: authHeaders() });
      if (!res.ok) throw new Error('Unable to load notifications.');
      setItems((await res.json()) as AshaNotification[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const acknowledge = async (id: string) => {
    const res = await fetch(`${API_BASE}/alert-logs/${id}/acknowledge`, {
      method: 'PATCH',
      headers: authHeaders(),
    });
    if (res.ok) void load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="ss-heading-accent font-heading text-2xl font-bold text-ink">
          Alerts &amp; Notifications
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">
          De-identified monitoring alerts for your assigned sickle cell patients.
        </p>
      </div>

      {error && <AlertBox variant="danger">{error}</AlertBox>}

      {loading ? (
        <Card className="p-6 text-sm text-ink-secondary">Loading notifications...</Card>
      ) : items.length === 0 ? (
        <Card className="p-8 text-center space-y-2">
          <Bell className="h-7 w-7 mx-auto text-ink-secondary" />
          <p className="text-sm font-semibold text-ink">No notifications yet.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <Card key={n.id} className="p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-brand shrink-0" />
                  <span className="font-mono text-xs font-bold text-ink">
                    {n.patientRef || 'NOTICE'}
                  </span>
                  <span className="rounded-full border border-border bg-surface px-2 py-0.5 text-[10px] font-semibold text-ink-secondary">
                    {n.triggerType || n.status}
                  </span>
                </div>
                <span className="text-xs text-ink-secondary">
                  {n.createdAt ? new Date(n.createdAt).toLocaleString() : ''}
                </span>
              </div>
              <p className="text-sm font-medium text-ink">{n.subject || n.message}</p>
              <div className="flex justify-end">
                {n.acknowledgedBy ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-risk-low">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Acknowledged
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => void acknowledge(n.id)}
                    className="btn-secondary min-h-[34px] text-xs"
                  >
                    Acknowledge
                  </button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
