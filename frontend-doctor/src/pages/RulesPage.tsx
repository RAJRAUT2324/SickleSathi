import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Edit3,
  History,
  OctagonAlert,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDateTime } from '@/lib/utils';
import { previewRulesImpact } from '@/mocks/mockEngine';
import { RuleBanner } from '@/components/RuleBanner';
import { RiskBadge } from '@/components/RiskBadge';
import { EmptyState, ErrorState, LoadingTableSkeleton } from '@/components/StateViews';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, Label } from '@/components/ui/form';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { RulesConfig } from '@/types/contract';

export function RulesPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [editMode, setEditMode] = useState(false);
  const [draft, setDraft] = useState<RulesConfig | null>(null);
  const [newRedFlagText, setNewRedFlagText] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [changeNote, setChangeNote] = useState('');
  const [savedBanner, setSavedBanner] = useState<number | null>(null);

  const rulesQuery = useQuery({
    queryKey: ['rules'],
    queryFn: () => api.getRules(),
  });

  const saveMutation = useMutation({
    mutationFn: (payload: RulesConfig) =>
      api.updateRules(
        {
          weights: payload.weights,
          redFlags: payload.redFlags,
          thresholds: payload.thresholds,
          changeNote,
        },
        user?.name ?? 'Doctor'
      ),
    onSuccess: (res) => {
      queryClient.setQueryData(['rules'], res);
      void queryClient.invalidateQueries({ queryKey: ['doctor-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['doctor-analytics'] });
      void queryClient.invalidateQueries({ queryKey: ['doctor-referrals'] });
      void queryClient.invalidateQueries({ queryKey: ['patient-handover'] });
      setConfirmOpen(false);
      setEditMode(false);
      setDraft(null);
      setChangeNote('');
      setSavedBanner(res.rules.version);
    },
  });

  const activeRules = editMode && draft ? draft : rulesQuery.data?.rules ?? null;

  const impactPreview = useMemo(() => {
    if (!editMode || !draft) return null;
    return previewRulesImpact(draft);
  }, [editMode, draft]);

  const enterEdit = () => {
    if (!rulesQuery.data?.rules) return;
    setSavedBanner(null);
    setDraft(JSON.parse(JSON.stringify(rulesQuery.data.rules)) as RulesConfig);
    setEditMode(true);
  };

  const exitEdit = () => {
    setEditMode(false);
    setDraft(null);
    setNewRedFlagText('');
  };

  const updateWeight = (key: string, points: number) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const safePoints = Number.isNaN(points) ? 0 : Math.max(0, Math.min(20, Math.round(points)));
      return {
        ...prev,
        weights: prev.weights.map((w) => (w.key === key ? { ...w, points: safePoints } : w)),
      };
    });
  };

  const addRedFlag = () => {
    const label = newRedFlagText.trim();
    if (!label) return;
    const key = label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    setDraft((prev) => {
      if (!prev) return prev;
      if (prev.redFlags.some((r) => r.key === key)) return prev;
      return {
        ...prev,
        redFlags: [
          ...prev.redFlags,
          { key: key || `custom_${Date.now()}`, label, message: 'Refer Immediately' },
        ],
      };
    });
    setNewRedFlagText('');
  };

  const removeRedFlag = (key: string) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        redFlags: prev.redFlags.filter((r) => r.key !== key),
      };
    });
  };

  const currentVersion = rulesQuery.data?.rules.version ?? 0;
  const nextVersion = currentVersion + 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">{t('rules.title')}</h1>
            {activeRules && (
              <Badge variant="primary">
                {t('common.version', { version: activeRules.version })}
              </Badge>
            )}
          </div>
          <p className="mt-1 text-base text-slate-600">{t('rules.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!editMode ? (
            <Button onClick={enterEdit} disabled={!rulesQuery.data}>
              <Edit3 className="h-4 w-4" aria-hidden="true" />
              {t('rules.editMode')}
            </Button>
          ) : (
            <>
              <Button variant="outline" onClick={exitEdit}>
                <X className="h-4 w-4" aria-hidden="true" />
                {t('rules.exitEdit')}
              </Button>
              <Button onClick={() => setConfirmOpen(true)} disabled={!draft}>
                <Save className="h-4 w-4" aria-hidden="true" />
                {t('rules.saveChanges')}
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Non-negotiable illustrative weights banner */}
      <RuleBanner />

      {savedBanner !== null && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-md border border-risk-low-border bg-risk-low-bg px-4 py-3 text-sm font-medium text-risk-low"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t('rules.savedSuccess', { version: savedBanner })}</span>
        </div>
      )}

      {/* Live Risk-Level Impact Preview when editing */}
      {editMode && impactPreview && (
        <Card className="border-blue-200 bg-primary-soft/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-base text-primary">
              {t('rules.impactPreviewTitle')}
            </CardTitle>
            <CardDescription className="text-slate-700 font-medium">
              {impactPreview.totalChanged === 0
                ? t('rules.impactPreviewNone')
                : t('rules.impactPreviewChanged', { count: impactPreview.totalChanged })}
            </CardDescription>
          </CardHeader>
          {impactPreview.totalChanged > 0 && (
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {impactPreview.transitions.map((tr) => (
                  <Badge key={`${tr.from}-${tr.to}`} variant="outline" className="bg-white">
                    {t('rules.transitionLabel', {
                      from: t(`risk.${tr.from}`),
                      to: t(`risk.${tr.to}`),
                      count: tr.count,
                    })}
                  </Badge>
                ))}
              </div>
              <div className="rounded-md border border-slate-200 bg-white p-3">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {t('rules.affectedPatients')}
                </p>
                <div className="space-y-1.5">
                  {impactPreview.affectedPatients.map((ap) => (
                    <div
                      key={ap.id}
                      className="flex flex-wrap items-center justify-between gap-2 text-sm"
                    >
                      <span className="font-medium text-slate-900">
                        {ap.name}{' '}
                        <span className="text-slate-500">({ap.syntheticId})</span>
                      </span>
                      <div className="flex items-center gap-2">
                        <RiskBadge level={ap.oldLevel} />
                        <span className="text-slate-400">({ap.oldScore}) →</span>
                        <RiskBadge level={ap.newLevel} />
                        <span className="text-slate-600 font-medium">({ap.newScore})</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          )}
        </Card>
      )}

      {rulesQuery.isLoading ? (
        <LoadingTableSkeleton rows={8} />
      ) : rulesQuery.isError ? (
        <ErrorState
          message={(rulesQuery.error as { message?: string })?.message}
          onRetry={() => void rulesQuery.refetch()}
        />
      ) : activeRules ? (
        <div className="space-y-6">
          {/* Scoring Weights Table */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>{t('rules.weightsTitle')}</CardTitle>
                  <CardDescription>{t('rules.weightsSubtitle')}</CardDescription>
                </div>
                <Badge variant="outline">
                  {t('rules.thresholdsLabel', {
                    lowMax: activeRules.thresholds.lowMax,
                    modMin: activeRules.thresholds.lowMax + 1,
                    modMax: activeRules.thresholds.moderateMax,
                    highMin: activeRules.thresholds.highMin,
                  })}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('rules.ruleName')}</TableHead>
                    <TableHead>{t('rules.category')}</TableHead>
                    <TableHead>{t('rules.condition')}</TableHead>
                    <TableHead className="w-36 text-right">{t('rules.weightPoints')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activeRules.weights.map((rule) => (
                    <TableRow key={rule.key}>
                      <TableCell className="font-medium text-slate-900">
                        {t(`ruleLabels.${rule.key}`, { defaultValue: rule.label })}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{rule.category}</Badge>
                      </TableCell>
                      <TableCell className="font-mono text-sm text-slate-600">
                        {rule.condition}
                      </TableCell>
                      <TableCell className="text-right">
                        {editMode ? (
                          <Input
                            type="number"
                            min={0}
                            max={20}
                            aria-label={`${rule.label} ${t('rules.weightPoints')}`}
                            value={rule.points}
                            onChange={(e) => updateWeight(rule.key, Number(e.target.value))}
                            className="ml-auto w-24 text-right font-semibold"
                          />
                        ) : (
                          <span className="font-bold text-slate-900">+{rule.points}</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Red-Flag Override List */}
          <Card className="border-risk-redflag-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-risk-redflag">
                <OctagonAlert className="h-5 w-5" aria-hidden="true" />
                {t('rules.redFlagsTitle')}
              </CardTitle>
              <CardDescription>{t('rules.redFlagsSubtitle')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="divide-y divide-slate-200 rounded-md border border-slate-200">
                {activeRules.redFlags.map((rf) => (
                  <div
                    key={rf.key}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                  >
                    <span className="font-medium text-slate-900">
                      {t(`redFlagLabels.${rf.key}`, { defaultValue: rf.label })}
                    </span>
                    <div className="flex items-center gap-2">
                      <Badge variant="redFlag">{t('app.referImmediately')}</Badge>
                      {editMode && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removeRedFlag(rf.key)}
                          aria-label={`${t('rules.remove')} ${rf.label}`}
                        >
                          <Trash2 className="h-4 w-4 text-risk-high" aria-hidden="true" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {editMode && (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    value={newRedFlagText}
                    onChange={(e) => setNewRedFlagText(e.target.value)}
                    placeholder={t('rules.newRedFlagPlaceholder')}
                    aria-label={t('rules.addRedFlag')}
                  />
                  <Button type="button" variant="outline" onClick={addRedFlag} className="shrink-0">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    {t('rules.addRedFlag')}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Change History (Audit Log) */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="h-5 w-5 text-slate-600" aria-hidden="true" />
                {t('rules.historyTitle')}
              </CardTitle>
              <CardDescription>
                {t('rules.historySubtitle')} · {t('common.updatedBy')}:{' '}
                {activeRules.updatedBy} · {formatDateTime(activeRules.updatedAt, i18n.language)}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {!rulesQuery.data?.history || rulesQuery.data.history.length === 0 ? (
                <div className="p-5">
                  <EmptyState description={t('rules.noHistory')} />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('common.date')}</TableHead>
                      <TableHead>{t('common.updatedBy')}</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>{t('common.notes')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rulesQuery.data.history.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell className="whitespace-nowrap text-sm text-slate-600">
                          {formatDateTime(log.at, i18n.language)}
                        </TableCell>
                        <TableCell className="font-medium text-slate-900">{log.userId}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{log.entity}</Badge>
                        </TableCell>
                        <TableCell className="text-sm text-slate-700">
                          {log.summary || log.action}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Confirmation Dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('rules.confirmDialogTitle')}</DialogTitle>
            <DialogDescription>
              {t('rules.confirmDialogDescription', { nextVersion })}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            {impactPreview && (
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800">
                {impactPreview.totalChanged === 0
                  ? t('rules.impactPreviewNone')
                  : t('rules.impactPreviewChanged', { count: impactPreview.totalChanged })}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="rules-change-note">{t('rules.changeNoteLabel')}</Label>
              <Input
                id="rules-change-note"
                value={changeNote}
                onChange={(e) => setChangeNote(e.target.value)}
                placeholder={t('rules.changeNotePlaceholder')}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              onClick={() => draft && saveMutation.mutate(draft)}
              disabled={saveMutation.isPending}
            >
              {saveMutation.isPending
                ? t('rules.saving')
                : t('rules.confirmSave', { nextVersion })}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
