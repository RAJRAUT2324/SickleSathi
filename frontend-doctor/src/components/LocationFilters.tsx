import { RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Label, Select } from '@/components/ui/form';
import type { FilterParams } from '@/types/contract';

export interface LocationFilterOptions {
  districts: string[];
  phcs: { name: string; district: string }[];
  villages: { name: string; phc: string; district: string }[];
}

export function LocationFilters({
  filters,
  options,
  onChange,
}: {
  filters: FilterParams;
  options: LocationFilterOptions;
  onChange: (next: FilterParams) => void;
}) {
  const { t } = useTranslation();

  const availablePhcs = filters.district
    ? options.phcs.filter((p) => p.district === filters.district)
    : options.phcs;

  const availableVillages = options.villages.filter((v) => {
    if (filters.district && v.district !== filters.district) return false;
    if (filters.phc && v.phc !== filters.phc) return false;
    return true;
  });

  const hasFilters = Boolean(filters.district || filters.phc || filters.village);

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <div className="min-w-[180px] flex-1 space-y-1.5">
        <Label htmlFor="filter-district">{t('common.district')}</Label>
        <Select
          id="filter-district"
          value={filters.district ?? ''}
          onChange={(e) =>
            onChange({
              district: e.target.value || undefined,
              phc: undefined,
              village: undefined,
            })
          }
        >
          <option value="">{t('common.all')}</option>
          {options.districts.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </Select>
      </div>

      <div className="min-w-[180px] flex-1 space-y-1.5">
        <Label htmlFor="filter-phc">{t('common.phc')}</Label>
        <Select
          id="filter-phc"
          value={filters.phc ?? ''}
          onChange={(e) =>
            onChange({
              ...filters,
              phc: e.target.value || undefined,
              village: undefined,
            })
          }
        >
          <option value="">{t('common.all')}</option>
          {availablePhcs.map((p) => (
            <option key={p.name} value={p.name}>
              {p.name}
            </option>
          ))}
        </Select>
      </div>

      <div className="min-w-[180px] flex-1 space-y-1.5">
        <Label htmlFor="filter-village">{t('common.village')}</Label>
        <Select
          id="filter-village"
          value={filters.village ?? ''}
          onChange={(e) =>
            onChange({
              ...filters,
              village: e.target.value || undefined,
            })
          }
        >
          <option value="">{t('common.all')}</option>
          {availableVillages.map((v) => (
            <option key={v.name} value={v.name}>
              {v.name}
            </option>
          ))}
        </Select>
      </div>

      {hasFilters && (
        <Button
          variant="outline"
          onClick={() => onChange({})}
          className="shrink-0"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          {t('common.clearFilters')}
        </Button>
      )}
    </div>
  );
}
