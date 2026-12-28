import { FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Calculator, ShieldCheck } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { api } from '../lib/api';
import { CounselingResponse } from '../types';

export function CounselingPage() {
  const { t } = useTranslation();

  const [consent1, setConsent1] = useState(false);
  const [consent2, setConsent2] = useState(false);
  const [status1, setStatus1] = useState('CARRIER');
  const [status2, setStatus2] = useState('CARRIER');
  const [referToCounselor, setReferToCounselor] = useState(true);
  const [result, setResult] = useState<CounselingResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCalculate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);

    if (!consent1 || !consent2) {
      setError(t('counselingConsentNote'));
      return;
    }

    setLoading(true);
    try {
      const res = await api.calculateCounseling({
        status1,
        status2,
        consentPerson1: consent1,
        consentPerson2: consent2,
        referToCounselor,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to calculate outcome probabilities');
    } finally {
      setLoading(false);
    }
  };

  const chartData = result
    ? [
        { name: t('outcomeDisease'), value: result.outcomeProbabilities.disease, color: '#B91C1C' },
        { name: t('outcomeCarrier'), value: result.outcomeProbabilities.carrier, color: '#B45309' },
        { name: t('outcomeNormal'), value: result.outcomeProbabilities.normal, color: '#15803D' },
      ]
    : [];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">{t('counselingTitle')}</h1>
        <p className="mt-1 text-sm text-gray-600">{t('counselingConsentNote')}</p>
      </div>

      <form onSubmit={handleCalculate} className="clinical-card p-5 space-y-5">
        {/* Consent First */}
        <div className="rounded-md border border-blue-200 bg-blue-50/50 p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-blue-900">
            <ShieldCheck className="h-4 w-4" />
            Consent Verification (Required)
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-800">
            <input
              type="checkbox"
              checked={consent1}
              onChange={(e) => setConsent1(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-primary"
            />
            {t('consentPerson1')}
          </label>
          <label className="flex items-center gap-2 text-sm text-gray-800">
            <input
              type="checkbox"
              checked={consent2}
              onChange={(e) => setConsent2(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-primary"
            />
            {t('consentPerson2')}
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="status1" className="block text-sm font-medium text-gray-800 mb-1">
              {t('statusPerson1')}
            </label>
            <select
              id="status1"
              value={status1}
              onChange={(e) => setStatus1(e.target.value)}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2.5"
            >
              <option value="NORMAL">{t('statusNormal')}</option>
              <option value="CARRIER">{t('statusCarrier')}</option>
              <option value="DISEASE">{t('statusDisease')}</option>
            </select>
          </div>

          <div>
            <label htmlFor="status2" className="block text-sm font-medium text-gray-800 mb-1">
              {t('statusPerson2')}
            </label>
            <select
              id="status2"
              value={status2}
              onChange={(e) => setStatus2(e.target.value)}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2.5"
            >
              <option value="NORMAL">{t('statusNormal')}</option>
              <option value="CARRIER">{t('statusCarrier')}</option>
              <option value="DISEASE">{t('statusDisease')}</option>
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm text-gray-800">
          <input
            type="checkbox"
            checked={referToCounselor}
            onChange={(e) => setReferToCounselor(e.target.checked)}
            className="h-4 w-4 rounded border-gray-300 text-primary"
          />
          {t('referToCounselor')}
        </label>

        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800" role="alert">
            {error}
          </div>
        )}

        <button type="submit" disabled={loading || !consent1 || !consent2} className="btn-primary">
          <Calculator className="h-5 w-5" />
          {t('calculate')}
        </button>
      </form>

      {result && (
        <section className="clinical-card p-5 space-y-5">
          <h2 className="text-lg font-semibold text-gray-900">Inheritance Outcome Probabilities</h2>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border border-gray-200 rounded-md">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-2.5 font-semibold text-gray-700">Outcome</th>
                  <th className="px-4 py-2.5 font-semibold text-gray-700 text-right">Probability</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                <tr>
                  <td className="px-4 py-2.5 font-medium text-red-800">{t('outcomeDisease')}</td>
                  <td className="px-4 py-2.5 text-right font-semibold">{result.outcomeProbabilities.disease}%</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium text-amber-800">{t('outcomeCarrier')}</td>
                  <td className="px-4 py-2.5 text-right font-semibold">{result.outcomeProbabilities.carrier}%</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium text-green-800">{t('outcomeNormal')}</td>
                  <td className="px-4 py-2.5 text-right font-semibold">{result.outcomeProbabilities.normal}%</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                <XAxis dataKey="name" tick={{ fontSize: 13 }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 13 }} />
                <Tooltip formatter={(val) => `${val}%`} />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="rounded-md border border-gray-200 bg-gray-50 p-4 text-sm text-gray-800">
            <div className="font-semibold text-gray-900 mb-1">{t('plainLanguage')}</div>
            <p>{result.plainLanguageExplanation}</p>
          </div>
        </section>
      )}
    </div>
  );
}
