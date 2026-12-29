import { ShieldAlert } from 'lucide-react';
import { Card } from '../components/ui';

export function LimitsPage() {
  const items = [
    'This system does NOT diagnose any medical condition.',
    'This system does NOT prescribe medicines, recommend doses, or adjust treatment plans.',
    'The experimental ML model applies ONLY to sickle cell second-opinion estimates on synthetic data and NEVER overrides deterministic rules or red flags.',
    'Outbreak cluster markers are illustrative surveillance signals, NOT confirmed public health outbreaks.',
    'Incentive amounts shown in the ASHA Ledger are illustrative placeholders, NOT official government rates.',
    'CSV exports are generic HMIS-style tables, NOT official government HMIS/RCH/NSCAEM templates.',
    'All patient records, lab dates, coordinates, and phone numbers in this demo are synthetic.',
    'Clinical thresholds in rules.json are flagged as pending clinical review.',
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="ss-heading-accent font-heading text-2xl sm:text-[28px] font-bold text-ink">
          What this system does NOT do
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">
          Clear clinical safety, privacy, and demo boundaries for SickleSathi v3.
        </p>
      </div>

      <Card className="p-6 space-y-3">
        {items.map((text) => (
          <div key={text} className="flex items-start gap-2.5 text-sm text-ink">
            <ShieldAlert className="h-4 w-4 text-brand shrink-0 mt-0.5" />
            <span>{text}</span>
          </div>
        ))}
      </Card>
    </div>
  );
}
