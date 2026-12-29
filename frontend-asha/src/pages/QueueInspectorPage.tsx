import { useEffect, useState } from 'react';
import { MessageSquareWarning, RefreshCw, ShieldAlert } from 'lucide-react';
import { offlineDb, QueuedEvent } from '../lib/db';
import { api, isEffectivelyOnline } from '../lib/api';
import { buildSmsDeepLink, buildSmsPayload } from '../lib/smsFallback';
import { AlertBox, Button, Card } from '../components/ui';

export function QueueInspectorPage() {
  const [queue, setQueue] = useState<QueuedEvent[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadQueue = async () => {
    setQueue(await offlineDb.offlineQueue.toArray());
  };

  useEffect(() => {
    loadQueue();
  }, []);

  const handleSyncNow = async () => {
    if (!isEffectivelyOnline()) {
      setStatusMsg('Device is offline (or simulated offline). Connect before syncing.');
      return;
    }
    setSyncing(true);
    setStatusMsg(null);
    try {
      const res = await api.syncQueue();
      setStatusMsg(`Synced ${res.syncedCount}, skipped duplicates ${res.skippedDuplicateCount}, failed ${res.failedCount}.`);
      await loadQueue();
      window.dispatchEvent(new CustomEvent('sicklesathi:queue-updated'));
    } catch (e) {
      setStatusMsg(e instanceof Error ? e.message : 'Sync failed');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="ss-heading-accent font-heading text-2xl sm:text-[28px] font-bold text-ink">
            Offline Queue Inspector
          </h1>
          <p className="mt-2 text-sm text-ink-secondary">
            Pending visits stored locally. Red flags generate a coded, name-free SMS alert link (max 160 chars).
          </p>
        </div>
        <Button onClick={handleSyncNow} disabled={syncing || queue.length === 0}>
          <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
          Sync Now
        </Button>
      </div>

      {statusMsg && <AlertBox variant="info">{statusMsg}</AlertBox>}

      {queue.length === 0 ? (
        <Card className="p-6 text-center text-sm text-ink-secondary">
          No pending offline events. All queued visits are synced.
        </Card>
      ) : (
        <div className="space-y-3">
          {queue.map((item) => {
            const isRedFlag = item.localRedFlags && item.localRedFlags.length > 0;
            const smsBody = buildSmsPayload({
              patientRef: item.payload.patientId.slice(0, 12),
              facilityCode: 'PHC',
              levelCode: isRedFlag ? 'RED' : 'AMB',
              flagCodes: isRedFlag ? item.localRedFlags.map((f) => f.slice(0, 6)) : ['SYNC'],
            });
            const smsHref = buildSmsDeepLink('108', smsBody);

            return (
              <Card key={item.clientEventId} className="p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {isRedFlag && <ShieldAlert className="h-5 w-5 text-risk-redflag shrink-0" />}
                    <p className="font-heading font-bold text-ink">
                      {item.patientName || 'Patient'} — {item.payload.type}
                    </p>
                  </div>
                  <span className="text-xs text-ink-secondary">
                    {new Date(item.queuedAt).toLocaleString()}
                  </span>
                </div>

                {isRedFlag && (
                  <div className="rounded-control border border-red-200 bg-risk-redflagBg p-3 space-y-2">
                    <p className="text-xs font-semibold text-risk-redflag">
                      Red flag detected offline: {item.localRedFlags.join(', ')}
                    </p>
                    <p className="font-mono text-xs text-ink break-all">
                      SMS ({smsBody.length}/160 chars, no PII): {smsBody}
                    </p>
                    <a
                      href={smsHref}
                      className="btn-danger inline-flex min-h-[40px] items-center gap-2 rounded-control px-3 text-sm font-semibold"
                    >
                      <MessageSquareWarning className="h-4 w-4" />
                      Send alert SMS
                    </a>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
