import { useTranslation } from 'react-i18next';
import { MessageCircle, VolumeX } from 'lucide-react';
import { SpeakButton } from '../components/SpeakButton';
import { AlertBox, Card } from '../components/ui';

export function CommunityPage() {
  const { i18n } = useTranslation();
  const lang = i18n.language?.startsWith('mr') ? 'mr' : i18n.language?.startsWith('hi') ? 'hi' : 'en';

  const scripts = [
    {
      id: 'trust',
      title:
        lang === 'mr'
          ? 'आदरयुक्त संवाद (लक्षणांबद्दल चर्चा)'
          : lang === 'hi'
          ? 'सम्मानजनक संवाद (लक्षणों पर चर्चा)'
          : 'Respectful conversation about warning signs',
      body:
        lang === 'mr'
          ? 'पारंपरिक विश्वास समजून घ्या आणि दोष न देता सांगा की ताप, छातीत दुखणे किंवा तीव्र फिकटपणा असल्यास जवळच्या आरोग्य केंद्रात तपासणी सुरक्षित ठरते.'
          : lang === 'hi'
          ? 'स्थानीय परंपराओं का सम्मान करें और बिना दोष दिए समझाएँ कि बुखार, सीने में दर्द या अधिक पीलापन होने पर स्वास्थ्य केंद्र पर जाँच सुरक्षित होती है।'
          : 'Acknowledge family beliefs respectfully and explain without judgment that fever, chest pain, or severe pallor should be checked promptly at the PHC.',
    },
    {
      id: 'stigma',
      title:
        lang === 'mr'
          ? 'वाहक स्थितीबद्दल गोपनीयता व आधार'
          : lang === 'hi'
          ? 'वाहक स्थिति पर गोपनीयता और सहयोग'
          : 'Confidential, stigma-free carrier counseling',
      body:
        lang === 'mr'
          ? 'वाहक असणे हा कोणाचाही दोष नाही. दोन्ही व्यक्तींच्या संमतीशिवाय अनुवांशिक माहिती कोणाशीही शेअर करू नका आणि प्रशिक्षित समुपदेशकाकडे मार्गदर्शन घ्या.'
          : lang === 'hi'
          ? 'वाहक होना किसी की गलती नहीं है। दोनों व्यक्तियों की सहमति के बिना आनुवंशिक जानकारी साझा न करें और प्रशिक्षित परामर्शदाता से मार्गदर्शन लें।'
          : 'Being a carrier is never anyone’s fault. Never share genetic results without explicit consent, and offer referral to a trained counselor.',
    },
    {
      id: 'hydration',
      title:
        lang === 'mr'
          ? 'पाणी आणि नियमित भेट आठवण'
          : lang === 'hi'
          ? 'पानी और नियमित जाँच की याद'
          : 'Hydration & routine follow-up reminder',
      body:
        lang === 'mr'
          ? 'उन्हाळ्याच्या आणि दमट दिवसांत पुरेसे पाणी पिण्यास आठवण करून द्या. औषध बदल किंवा डोसबाबत निर्णय नेहमी डॉक्टरच घेतात.'
          : lang === 'hi'
          ? 'गर्म और उमस भरे दिनों में पर्याप्त पानी पीने की याद दिलाएँ। दवा या खुराक में बदलाव का निर्णय हमेशा डॉक्टर लेते हैं।'
          : 'Remind families to drink water regularly during hot and humid days. Any medicine or dosing questions must always be answered by a doctor.',
    },
  ];

  const dialects = [
    { name: 'Gondi', status: 'Audio script pending verified translation' },
    { name: 'Korku', status: 'Audio script pending verified translation' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="ss-heading-accent font-heading text-2xl sm:text-[28px] font-bold text-ink">
          Community Liaison
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">
          Respectful, non-judgmental counseling scripts for rural and tribal communities.
        </p>
      </div>

      <div className="space-y-4">
        {scripts.map((s) => (
          <Card key={s.id} className="p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <MessageCircle className="h-5 w-5 text-brand shrink-0" />
                <h2 className="font-heading text-base font-bold text-ink">{s.title}</h2>
              </div>
              <SpeakButton text={s.body} compact />
            </div>
            <p className="text-sm text-ink-secondary leading-relaxed">{s.body}</p>
          </Card>
        ))}
      </div>

      <div className="space-y-3">
        <h2 className="font-heading text-lg font-bold text-ink">Local Tribal Dialect Audio</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {dialects.map((d) => (
            <Card key={d.name} className="p-4 flex items-center gap-3">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-control bg-surface border border-border text-ink-secondary shrink-0">
                <VolumeX className="h-5 w-5" />
              </div>
              <div>
                <p className="font-heading font-bold text-ink">{d.name}</p>
                <p className="text-xs text-ink-secondary">{d.status}</p>
              </div>
            </Card>
          ))}
        </div>
        <AlertBox variant="info">
          Dialect cards intentionally do not display unverified translations. Verified audio scripts will be added only after community review.
        </AlertBox>
      </div>
    </div>
  );
}
