import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Users, AlertTriangle, Plus, Baby } from 'lucide-react';
import { api } from '../lib/api';
import { offlineDb } from '../lib/db';
import { Household, HouseholdMember, PriorityListItem } from '../types';

export function HouseholdsPage() {
  const { t } = useTranslation();
  const [households, setHouseholds] = useState<Household[]>([]);
  const [patients, setPatients] = useState<PriorityListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Add household form
  const [headName, setHeadName] = useState('');
  const [village, setVillage] = useState('Wardha');
  const [district, setDistrict] = useState('Wardha');
  const [memberName, setMemberName] = useState('');
  const [memberRelation, setMemberRelation] = useState('Sibling');
  const [memberAge, setMemberAge] = useState(12);
  const [memberStatus, setMemberStatus] = useState<'SCREENED' | 'UNSCREENED' | 'PENDING'>('UNSCREENED');
  const [memberIsSibling, setMemberIsSibling] = useState(true);
  const [pendingMembers, setPendingMembers] = useState<HouseholdMember[]>([]);

  // Pregnancy update form
  const [pregPatientId, setPregPatientId] = useState('');
  const [isPregnant, setIsPregnant] = useState(false);
  const [trimester, setTrimester] = useState<number>(1);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [hh, pts] = await Promise.all([
        api.getHouseholds('ALL'),
        api.getPriorityList('ALL', 'ALL'),
      ]);
      setHouseholds(hh);
      setPatients(pts);
      const femalePts = pts.filter((p) => p.sex === 'F');
      if (!pregPatientId && femalePts.length > 0) {
        setPregPatientId(femalePts[0].patientId);
        setIsPregnant(femalePts[0].isPregnant);
        setTrimester(femalePts[0].trimester || 1);
      }
    } catch (err) {
      const cached = await offlineDb.cachedHouseholds.toArray();
      if (cached.length > 0) setHouseholds(cached);
      else setError(err instanceof Error ? err.message : 'Unable to load households');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddMember = () => {
    if (!memberName.trim()) return;
    setPendingMembers((prev) => [
      ...prev,
      {
        memberId: `M-${Date.now()}`,
        name: memberName.trim(),
        relation: memberRelation,
        age: memberAge,
        sex: 'F',
        screeningStatus: memberStatus,
        isSibling: memberIsSibling,
      },
    ]);
    setMemberName('');
  };

  const handleSaveHousehold = async (e: FormEvent) => {
    e.preventDefault();
    if (!headName.trim()) return;
    setMessage(null);
    setError(null);
    try {
      await api.createHousehold({
        headName: headName.trim(),
        village,
        district,
        members: pendingMembers,
      });
      setHeadName('');
      setPendingMembers([]);
      setMessage('Household saved.');
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save household');
    }
  };

  const handleSavePregnancy = async (e: FormEvent) => {
    e.preventDefault();
    if (!pregPatientId) return;
    setMessage(null);
    setError(null);
    try {
      await api.updatePregnancy(pregPatientId, isPregnant, isPregnant ? trimester : null);
      setMessage('Pregnancy status updated.');
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update pregnancy status');
    }
  };

  const femalePatients = patients.filter((p) => p.sex === 'F');

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-gray-900">{t('householdsTitle')}</h1>

      {message && (
        <div className="rounded-md border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Pregnancy Update Module */}
      <section className="clinical-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Baby className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold text-gray-900">{t('pregnancySection')}</h2>
        </div>
        <form onSubmit={handleSavePregnancy} className="grid grid-cols-1 gap-4 sm:grid-cols-4 items-end">
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-gray-800 mb-1">{t('selectPatient')}</label>
            <select
              value={pregPatientId}
              onChange={(e) => {
                const pt = femalePatients.find((p) => p.patientId === e.target.value);
                setPregPatientId(e.target.value);
                if (pt) {
                  setIsPregnant(pt.isPregnant);
                  setTrimester(pt.trimester || 1);
                }
              }}
              className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
            >
              {femalePatients.map((p) => (
                <option key={p.patientId} value={p.patientId}>
                  {p.name} ({p.village}) — {p.isPregnant ? `${t('pregnant')} T${p.trimester || ''}` : t('notPregnant')}
                </option>
              ))}
            </select>
          </div>
          <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-800 py-2">
            <input
              type="checkbox"
              checked={isPregnant}
              onChange={(e) => setIsPregnant(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-primary"
            />
            {t('pregnant')}
          </label>
          {isPregnant && (
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">{t('trimester')}</label>
              <select
                value={trimester}
                onChange={(e) => setTrimester(Number(e.target.value))}
                className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
              >
                <option value={1}>1</option>
                <option value={2}>2</option>
                <option value={3}>3</option>
              </select>
            </div>
          )}
          <button type="submit" className="btn-primary text-sm px-4 py-2 sm:col-span-4 w-fit">
            {t('savePregnancy')}
          </button>
        </form>
      </section>

      {/* Household Cards */}
      {loading ? (
        <div className="clinical-card p-8 text-center text-gray-600">{t('loading')}</div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {households.map((hh) => {
            const unscreenedSiblings = hh.unscreenedMembers.filter((m) => m.isSibling);
            return (
              <div key={hh.id} className="clinical-card p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 font-semibold text-gray-900">
                      <Users className="h-4 w-4 text-primary" />
                      {hh.headName}
                    </div>
                    <div className="text-sm text-gray-600">
                      {hh.village}, {hh.district}
                    </div>
                  </div>
                  {unscreenedSiblings.length > 0 && (
                    <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-900">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {t('unscreenedSiblings')}: {unscreenedSiblings.length}
                    </span>
                  )}
                </div>

                <ul className="divide-y divide-gray-200 rounded-md border border-gray-200 text-sm">
                  {hh.members.map((m) => (
                    <li key={m.memberId} className="flex items-center justify-between px-3 py-2">
                      <div>
                        <span className="font-medium text-gray-900">{m.name}</span>
                        <span className="ml-2 text-gray-500">
                          {m.relation} · {m.age} {t('ageYears')}
                        </span>
                      </div>
                      <span
                        className={`rounded border px-2 py-0.5 text-xs font-medium ${
                          m.screeningStatus === 'SCREENED'
                            ? 'border-green-200 bg-green-50 text-green-800'
                            : 'border-amber-200 bg-amber-50 text-amber-800'
                        }`}
                      >
                        {m.screeningStatus}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Household Form */}
      <section className="clinical-card p-5 space-y-4">
        <h2 className="text-lg font-semibold text-gray-900">{t('addHousehold')}</h2>
        <form onSubmit={handleSaveHousehold} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-1">{t('headName')}</label>
              <input
                type="text"
                required
                value={headName}
                onChange={(e) => setHeadName(e.target.value)}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-1">{t('village')}</label>
              <select
                value={village}
                onChange={(e) => {
                  setVillage(e.target.value);
                  setDistrict(e.target.value === 'Nagpur (rural)' ? 'Nagpur' : e.target.value);
                }}
                className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
              >
                <option value="Wardha">Wardha</option>
                <option value="Nagpur (rural)">Nagpur (rural)</option>
                <option value="Gadchiroli">Gadchiroli</option>
                <option value="Chandrapur">Chandrapur</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-800 mb-1">{t('district')}</label>
              <input
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="rounded-md border border-gray-200 bg-gray-50 p-3 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-5 items-end">
              <input
                type="text"
                placeholder={t('memberName')}
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                className="rounded-md border border-gray-300 bg-white px-2.5 py-2 text-sm sm:col-span-2"
              />
              <input
                type="text"
                placeholder={t('relation')}
                value={memberRelation}
                onChange={(e) => setMemberRelation(e.target.value)}
                className="rounded-md border border-gray-300 bg-white px-2.5 py-2 text-sm"
              />
              <input
                type="number"
                min={0}
                max={120}
                value={memberAge}
                onChange={(e) => setMemberAge(Number(e.target.value))}
                className="rounded-md border border-gray-300 bg-white px-2.5 py-2 text-sm"
              />
              <select
                value={memberStatus}
                onChange={(e) => setMemberStatus(e.target.value as 'SCREENED' | 'UNSCREENED' | 'PENDING')}
                className="rounded-md border border-gray-300 bg-white px-2.5 py-2 text-sm"
              >
                <option value="UNSCREENED">{t('unscreened')}</option>
                <option value="SCREENED">{t('screened')}</option>
                <option value="PENDING">{t('pending')}</option>
              </select>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-sm text-gray-800">
                <input
                  type="checkbox"
                  checked={memberIsSibling}
                  onChange={(e) => setMemberIsSibling(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-primary"
                />
                {t('siblingFlag')}
              </label>
              <button type="button" onClick={handleAddMember} className="btn-secondary text-sm px-3 py-1.5">
                <Plus className="h-4 w-4" />
                {t('addMember')}
              </button>
            </div>
            {pendingMembers.length > 0 && (
              <ul className="text-sm text-gray-700 space-y-1">
                {pendingMembers.map((m) => (
                  <li key={m.memberId}>
                    {m.name} — {m.relation}, {m.age} {t('ageYears')} ({m.screeningStatus})
                  </li>
                ))}
              </ul>
            )}
          </div>

          <button type="submit" className="btn-primary text-sm">
            {t('saveHousehold')}
          </button>
        </form>
      </section>
    </div>
  );
}
