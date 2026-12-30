import { FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, KeyRound, Save, UserCircle } from 'lucide-react';
import { getStoredAuth } from '../lib/api';
import { AlertBox, Card, Input, Select } from '../components/ui';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

interface ProfileDto {
  id: string;
  username: string;
  name: string;
  role: string;
  phone?: string | null;
  email?: string | null;
  language: string;
  emailAlertsEnabled: boolean;
  village?: string | null;
  phc?: string | null;
  district?: string | null;
  pendingVillage?: string | null;
  pendingPhc?: string | null;
  visitsDoneThisMonth: number;
  patientsCoveredThisMonth: number;
}

export function ProfilePage() {
  const { i18n } = useTranslation();
  const lang = (i18n.language || 'en').slice(0, 2) as 'en' | 'mr' | 'hi';

  const copy =
    lang === 'mr'
      ? {
          title: 'माझे प्रोफाइल',
          subtitle: 'संपर्क माहिती, भाषा, सूचना आणि पासवर्ड व्यवस्थापित करा.',
          monthSummary: 'या महिन्याचा सारांश',
          visitsDone: 'पूर्ण भेटी',
          patientsCovered: 'भेट दिलेले रुग्ण',
          details: 'वैयक्तिक माहिती',
          name: 'पूर्ण नाव',
          phone: 'फोन नंबर',
          email: 'ईमेल पत्ता',
          prefLang: 'पसंतीची भाषा',
          emailAlerts: 'ईमेल सूचना सुरू ठेवा',
          village: 'नेमलेले गाव',
          phc: 'नेमलेले PHC',
          adminNote: 'गाव किंवा PHC बदलण्यासाठी अ‍ॅडमिनची मंजुरी आवश्यक आहे.',
          pending: 'मंजुरी प्रलंबित',
          save: 'प्रोफाइल जतन करा',
          saved: 'प्रोफाइल अद्यतनित केले.',
          pwTitle: 'पासवर्ड बदला',
          curPw: 'सध्याचा पासवर्ड',
          newPw: 'नवीन पासवर्ड (किमान 8 अक्षरे)',
          confPw: 'नवीन पासवर्डची पुष्टी करा',
          changePw: 'पासवर्ड बदला',
          pwMismatch: 'नवीन पासवर्ड जुळत नाहीत.',
          pwUpdated: 'पासवर्ड यशस्वीरित्या बदलला.',
        }
      : lang === 'hi'
      ? {
          title: 'मेरी प्रोफ़ाइल',
          subtitle: 'संपर्क जानकारी, भाषा, सूचनाएं और पासवर्ड प्रबंधित करें।',
          monthSummary: 'इस माह का सारांश',
          visitsDone: 'पूरी की गई भेंटें',
          patientsCovered: 'कवर किए गए मरीज',
          details: 'व्यक्तिगत जानकारी',
          name: 'पूरा नाम',
          phone: 'फ़ोन नंबर',
          email: 'ईमेल पता',
          prefLang: 'पसंदीदा भाषा',
          emailAlerts: 'ईमेल अलर्ट चालू रखें',
          village: 'निर्धारित गांव',
          phc: 'निर्धारित PHC',
          adminNote: 'गांव या PHC बदलने के लिए एडमिन की अनुमति आवश्यक है।',
          pending: 'अनुमति लंबित',
          save: 'प्रोफ़ाइल सहेजें',
          saved: 'प्रोफ़ाइल अपडेट की गई।',
          pwTitle: 'पासवर्ड बदलें',
          curPw: 'वर्तमान पासवर्ड',
          newPw: 'नया पासवर्ड (कम से कम 8 अक्षर)',
          confPw: 'नए पासवर्ड की पुष्टि करें',
          changePw: 'पासवर्ड बदलें',
          pwMismatch: 'नए पासवर्ड मेल नहीं खाते।',
          pwUpdated: 'पासवर्ड सफलतापूर्वक बदला गया।',
        }
      : {
          title: 'My Profile',
          subtitle: 'Manage contact info, language, email alerts, and password.',
          monthSummary: "This Month's Summary",
          visitsDone: 'Visits Done',
          patientsCovered: 'Patients Covered',
          details: 'Profile Details',
          name: 'Full Name',
          phone: 'Phone Number',
          email: 'Email Address',
          prefLang: 'Preferred Language',
          emailAlerts: 'Receive email alerts',
          village: 'Assigned Village',
          phc: 'Assigned PHC',
          adminNote: 'Changes to assigned village or PHC require admin approval.',
          pending: 'Pending admin approval',
          save: 'Save Profile',
          saved: 'Profile updated.',
          pwTitle: 'Change Password',
          curPw: 'Current Password',
          newPw: 'New Password (min 8 chars)',
          confPw: 'Confirm New Password',
          changePw: 'Update Password',
          pwMismatch: 'New passwords do not match.',
          pwUpdated: 'Password updated successfully.',
        };

  const [profile, setProfile] = useState<ProfileDto | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [prefLang, setPrefLang] = useState('en');
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [reqVillage, setReqVillage] = useState('');
  const [reqPhc, setReqPhc] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confPw, setConfPw] = useState('');
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);

  const authHeaders = () => {
    const token = getStoredAuth()?.token;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(`${API_BASE}/me`, { headers: authHeaders() });
        if (!res.ok) throw new Error('Unable to load profile');
        const data = (await res.json()) as ProfileDto;
        setProfile(data);
        setName(data.name || '');
        setPhone(data.phone || '');
        setEmail(data.email || '');
        setPrefLang(data.language || 'en');
        setEmailAlerts(data.emailAlertsEnabled);
        setReqVillage(data.pendingVillage || data.village || '');
        setReqPhc(data.pendingPhc || data.phc || '');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load profile.');
      }
    };
    void load();
  }, []);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/me`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({
          name,
          phone,
          email,
          language: prefLang,
          emailAlertsEnabled: emailAlerts,
          requestedVillage: reqVillage,
          requestedPhc: reqPhc,
        }),
      });
      if (!res.ok) throw new Error('Failed to update profile.');
      const updated = (await res.json()) as ProfileDto;
      setProfile(updated);
      if (updated.language && updated.language !== i18n.language) {
        void i18n.changeLanguage(updated.language);
      }
      setMessage(copy.saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile.');
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    setPwErr(null);
    if (newPw !== confPw) {
      setPwErr(copy.pwMismatch);
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/me/password`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ currentPassword: curPw, newPassword: newPw }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.message || 'Password update failed.');
      }
      setCurPw('');
      setNewPw('');
      setConfPw('');
      setPwMsg(copy.pwUpdated);
    } catch (err) {
      setPwErr(err instanceof Error ? err.message : 'Password update failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-brand-tint text-brand shrink-0">
          <UserCircle className="h-7 w-7" />
        </div>
        <div>
          <h1 className="ss-heading-accent font-heading text-2xl font-bold text-ink">{copy.title}</h1>
          <p className="text-sm text-ink-secondary">{copy.subtitle}</p>
        </div>
      </div>

      {/* Monthly Summary */}
      <Card className="p-5 space-y-3">
        <h2 className="font-heading text-base font-bold text-ink">{copy.monthSummary}</h2>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-control border border-border bg-surface p-4">
            <div className="text-xs font-medium text-ink-secondary">{copy.visitsDone}</div>
            <div className="mt-1 font-heading text-2xl font-bold text-brand">
              {profile?.visitsDoneThisMonth ?? 0}
            </div>
          </div>
          <div className="rounded-control border border-border bg-surface p-4">
            <div className="text-xs font-medium text-ink-secondary">{copy.patientsCovered}</div>
            <div className="mt-1 font-heading text-2xl font-bold text-ink">
              {profile?.patientsCoveredThisMonth ?? 0}
            </div>
          </div>
        </div>
      </Card>

      {/* Profile Form */}
      <Card className="p-5 space-y-4">
        <h2 className="font-heading text-base font-bold text-ink">{copy.details}</h2>
        {message && (
          <AlertBox variant="info">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-risk-low" /> {message}
            </span>
          </AlertBox>
        )}
        {error && <AlertBox variant="danger">{error}</AlertBox>}

        <form onSubmit={handleSaveProfile} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">{copy.name}</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">{copy.phone}</label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">{copy.email}</label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">{copy.prefLang}</label>
            <Select value={prefLang} onChange={(e) => setPrefLang(e.target.value)}>
              <option value="en">English</option>
              <option value="mr">मराठी (Marathi)</option>
              <option value="hi">हिंदी (Hindi)</option>
            </Select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">{copy.village}</label>
            <Input value={reqVillage} onChange={(e) => setReqVillage(e.target.value)} />
            {profile?.pendingVillage && (
              <p className="mt-1 text-[11px] font-semibold text-risk-moderate">
                {copy.pending}: {profile.pendingVillage}
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">{copy.phc}</label>
            <Input value={reqPhc} onChange={(e) => setReqPhc(e.target.value)} />
            {profile?.pendingPhc && (
              <p className="mt-1 text-[11px] font-semibold text-risk-moderate">
                {copy.pending}: {profile.pendingPhc}
              </p>
            )}
          </div>
          <p className="sm:col-span-2 text-xs text-ink-secondary">{copy.adminNote}</p>
          <label className="sm:col-span-2 inline-flex items-center gap-2 text-sm font-medium text-ink">
            <input
              type="checkbox"
              checked={emailAlerts}
              onChange={(e) => setEmailAlerts(e.target.checked)}
              className="h-4 w-4 accent-brand"
            />
            {copy.emailAlerts}
          </label>
          <div className="sm:col-span-2">
            <button type="submit" className="btn-primary text-sm inline-flex items-center gap-2">
              <Save className="h-4 w-4" />
              {copy.save}
            </button>
          </div>
        </form>
      </Card>

      {/* Change Password */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-brand" />
          <h2 className="font-heading text-base font-bold text-ink">{copy.pwTitle}</h2>
        </div>
        {pwMsg && <AlertBox variant="info">{pwMsg}</AlertBox>}
        {pwErr && <AlertBox variant="danger">{pwErr}</AlertBox>}
        <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            type="password"
            value={curPw}
            onChange={(e) => setCurPw(e.target.value)}
            placeholder={copy.curPw}
            required
          />
          <Input
            type="password"
            value={newPw}
            onChange={(e) => setNewPw(e.target.value)}
            placeholder={copy.newPw}
            minLength={8}
            required
          />
          <Input
            type="password"
            value={confPw}
            onChange={(e) => setConfPw(e.target.value)}
            placeholder={copy.confPw}
            minLength={8}
            required
          />
          <div className="sm:col-span-3">
            <button type="submit" className="btn-secondary text-sm">
              {copy.changePw}
            </button>
          </div>
        </form>
      </Card>
    </div>
  );
}
