import { RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/form';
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
  rightSlot,
}: {
  filters: FilterParams;
  options: LocationFilterOptions;
  onChange: (next: FilterParams) => void;
  rightSlot?: React.ReactNode;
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
    <div className="flex flex-wrap items-center gap-2.5 rounded-card border border-border bg-white p-3 shadow-card">
      <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
        <Select
          aria-label={t('common.district')}
          value={filters.district ?? ''}
          onChange={(e) =>
            onChange({
              district: e.target.value || undefined,
              phc: undefined,
              village: undefined,
            })
          }
          className="h-9 min-w-[140px] flex-1 sm:flex-none sm:w-[170px] bg-surface text-sm"
        >
          <option value="">{t('common.district')}: {t('common.all')}</option>
          {options.districts.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </Select>

        <Select
          aria-label={t('common.phc')}
          value={filters.phc ?? ''}
          onChange={(e) =>
            onChange({
              ...filters,
              phc: e.target.value || undefined,
              village: undefined,
            })
          }
          className="h-9 min-w-[140px] flex-1 sm:flex-none sm:w-[180px] bg-surface text-sm"
        >
          <option value="">{t('common.phc')}: {t('common.all')}</option>
          {availablePhcs.map((p) => (
            <option key={p.name} value={p.name}>
              {p.name}
            </option>
          ))}
        </Select>

        <Select
          aria-label={t('common.village')}
          value={filters.village ?? ''}
          onChange={(e) =>
            onChange({
              ...filters,
              village: e.target.value || undefined,
            })
          }
          className="h-9 min-w-[140px] flex-1 sm:flex-none sm:w-[165px] bg-surface text-sm"
        >
          <option value="">{t('common.village')}: {t('common.all')}</option>
          {availableVillages.map((v) => (
            <option key={v.name} value={v.name}>
              {v.name}
            </option>
          ))}
        </Select>

        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onChange({})}
            className="h-9 px-2.5 text-xs shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            {t('common.clearFilters')}
          </Button>
        )}
      </div>

      {rightSlot && <div className="flex flex-wrap items-center gap-1.5 shrink-0">{rightSlot}</div>}
    </div>
  );
}
