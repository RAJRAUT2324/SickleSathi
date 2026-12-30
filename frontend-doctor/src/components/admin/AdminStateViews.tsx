import { AlertTriangle, Clock, FlaskConical, Inbox, RefreshCw, WifiOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function SyntheticPreviewBadge({ label }: { label?: string }) {
  const { t } = useTranslation();
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap"
      style={{
        backgroundColor: 'var(--doc-amber-bg)',
        color: 'var(--doc-amber)',
        border: '1px solid var(--doc-amber-border)',
      }}
    >
      <FlaskConical className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{label || t('adminPortal.syntheticPreview', '[Synthetic Preview]')}</span>
    </span>
  );
}

export function AdminOfflineBanner({ onRetry }: { onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] px-4 py-3 text-sm font-semibold"
      style={{
        backgroundColor: 'var(--doc-amber-bg)',
        border: '1.5px solid var(--doc-amber-border)',
        color: 'var(--doc-amber)',
      }}
    >
      <div className="flex items-center gap-2">
        <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          {t(
            'adminPortal.offlineBanner',
            'You are currently offline. Live district data is paused; local preview records remain available.'
          )}
        </span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-xs font-bold"
          style={{
            backgroundColor: '#FFFFFF',
            border: '1px solid var(--doc-amber-border)',
            color: 'var(--doc-amber)',
          }}
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          {t('common.retry', 'Retry')}
        </button>
      )}
    </div>
  );
}

export function OutdatedPredictionBanner({ message }: { message?: string }) {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-[12px] px-4 py-3 text-xs font-semibold"
      style={{
        backgroundColor: 'var(--doc-amber-bg)',
        border: '1px solid var(--doc-amber-border)',
        color: 'var(--doc-amber)',
      }}
    >
      <Clock className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
      <span>
        {message ||
          t(
            'adminPortal.outdatedBanner',
            'Some regional signals are marked low-confidence or older than 7 days. Treat as officer planning input only.'
          )}
      </span>
    </div>
  );
}

export function AdminSkeleton({ cards = 5, rows = 5 }: { cards?: number; rows?: number }) {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading">
      {cards > 0 && (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: cards }).map((_, i) => (
            <div
              key={i}
              className="doc-card p-5 space-y-2.5 animate-pulse"
            >
              <div className="h-3 w-24 rounded" style={{ backgroundColor: 'var(--doc-border-soft)' }} />
              <div className="h-8 w-16 rounded" style={{ backgroundColor: 'var(--doc-border-soft)' }} />
              <div className="h-2.5 w-32 rounded" style={{ backgroundColor: 'var(--doc-border-soft)' }} />
            </div>
          ))}
        </div>
      )}
      {rows > 0 && (
        <div className="doc-card p-5 space-y-3 animate-pulse">
          <div className="h-4 w-48 rounded" style={{ backgroundColor: 'var(--doc-border-soft)' }} />
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="h-10 w-full rounded" style={{ backgroundColor: 'var(--doc-bg)' }} />
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminEmptyState({ title, description }: { title?: string; description?: string }) {
  const { t } = useTranslation();
  return (
    <div className="doc-card flex flex-col items-center justify-center p-10 text-center space-y-2">
      <div
        className="flex h-12 w-12 items-center justify-center rounded-full"
        style={{ backgroundColor: 'var(--doc-primary-tint)', color: 'var(--doc-primary)' }}
      >
        <Inbox className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="font-heading text-base font-bold" style={{ color: 'var(--doc-text)' }}>
        {title || t('common.emptyTitle', 'No records found')}
      </h3>
      <p className="max-w-md text-xs" style={{ color: 'var(--doc-text-secondary)' }}>
        {description || t('common.emptyDescription', 'Try adjusting your filters or search criteria.')}
      </p>
    </div>
  );
}

export function AdminErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      className="rounded-[16px] p-6 flex flex-col items-center text-center space-y-3"
      style={{
        backgroundColor: 'var(--doc-safety-bg)',
        border: '1.5px solid var(--doc-safety-border)',
      }}
    >
      <AlertTriangle className="h-6 w-6" style={{ color: 'var(--doc-safety)' }} aria-hidden="true" />
      <p className="font-heading text-sm font-bold" style={{ color: 'var(--doc-safety)' }}>
        {t('common.errorTitle', 'Unable to load data')}
      </p>
      <p className="max-w-md text-xs" style={{ color: 'var(--doc-text-secondary)' }}>
        {message || t('common.errorGeneric', 'An unexpected error occurred while fetching data.')}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[8px] px-4 text-xs font-bold"
          style={{
            backgroundColor: '#FFFFFF',
            border: '1.5px solid var(--doc-safety-border)',
            color: 'var(--doc-safety)',
          }}
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          {t('common.retry', 'Retry')}
        </button>
      )}
    </div>
  );
}
