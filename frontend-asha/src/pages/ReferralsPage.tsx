import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2, Phone } from 'lucide-react';
import { api } from '../lib/api';
import { offlineDb } from '../lib/db';
import { Referral, ReferralStatus } from '../types';

const STEPS: ReferralStatus[] = ['REFERRED', 'REACHED', 'ADMITTED', 'DISCHARGED'];

export function ReferralsPage() {
  const { t } = useTranslation();
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReferrals = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getReferrals();
      setReferrals(data);
    } catch (err) {
      const cached = await offlineDb.cachedReferrals.toArray();
      if (cached.length > 0) setReferrals(cached);
      else setError(err instanceof Error ? err.message : 'Unable to load referrals');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReferrals();
  }, [loadReferrals]);

  const handleStatusChange = async (id: string, status: ReferralStatus) => {
    try {
      await api.updateReferral(id, status);
      loadReferrals();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update referral');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold text-gray-900">{t('referralsTitle')}</h1>
        <a href="tel:108" className="btn-danger text-sm px-3.5 py-2">
          <Phone className="h-4 w-4" />
          {t('call108')}
        </a>
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">{error}</div>
      )}

      {loading ? (
        <div className="clinical-card p-8 text-center text-gray-600">{t('loading')}</div>
      ) : referrals.length === 0 ? (
        <div className="clinical-card p-8 text-center text-gray-600">{t('noReferrals')}</div>
      ) : (
        <div className="space-y-4">
          {referrals.map((ref) => {
            const activeIndex = STEPS.indexOf(ref.status);
            return (
              <div
                key={ref.id}
                className={`clinical-card p-5 space-y-4 ${ref.escalated ? 'border-red-300' : 'border-gray-200'}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-gray-900">{ref.reason}</span>
                      {ref.escalated && (
                        <span className="inline-flex items-center gap-1 rounded border border-red-300 bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-800">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          {t('escalated')}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-gray-600">
                      {ref.village} · Referred: {new Date(ref.referredAt).toLocaleString()}
                    </p>
                    <Link to={`/patients/${ref.patientId}`} className="text-sm font-medium text-primary hover:underline">
                      {t('patientProfile')}
                    </Link>
                  </div>
                </div>

                {/* Status Steps */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {STEPS.map((step, idx) => {
                    const reached = idx <= activeIndex;
                    return (
                      <div
                        key={step}
                        className={`flex items-center gap-1.5 rounded-md border px-2.5 py-2 text-xs font-medium ${
                          reached
                            ? 'border-blue-200 bg-blue-50 text-blue-900'
                            : 'border-gray-200 bg-gray-50 text-gray-500'
                        }`}
                      >
                        <CheckCircle2 className={`h-4 w-4 shrink-0 ${reached ? 'text-primary' : 'text-gray-300'}`} />
                        {t(`ref_${step}`)}
                      </div>
                    );
                  })}
                </div>

                {/* Status Transition Actions */}
                {ref.status !== 'DISCHARGED' && (
                  <div className="flex flex-wrap gap-2">
                    {ref.status === 'REFERRED' && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(ref.id, 'REACHED')}
                        className="btn-secondary text-sm px-3 py-1.5"
                      >
                        {t('markReached')}
                      </button>
                    )}
                    {(ref.status === 'REFERRED' || ref.status === 'REACHED') && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(ref.id, 'ADMITTED')}
                        className="btn-secondary text-sm px-3 py-1.5"
                      >
                        {t('markAdmitted')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleStatusChange(ref.id, 'DISCHARGED')}
                      className="btn-primary text-sm px-3 py-1.5"
                    >
                      {t('markDischarged')}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
