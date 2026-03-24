import React from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Download,
  RefreshCw,
  Table2,
  Eye,
  Code2,
  SkipForward,
} from 'lucide-react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import { useWizard } from '../../context/WizardContext';
import { MigrationEvent } from '../../types';

function StatusIcon({ status }: { status?: string }) {
  if (status === 'SUCCEEDED') return <CheckCircle2 size={14} className="text-emerald-400" />;
  if (status === 'FAILED') return <XCircle size={14} className="text-red-400" />;
  if (status === 'SKIPPED') return <SkipForward size={14} className="text-yellow-400" />;
  if (status === 'DRY_RUN') return <CheckCircle2 size={14} className="text-blue-400" />;
  return null;
}

export default function Step7_Summary() {
  const { state, resetWizard } = useWizard();
  const stats = state.finalStats ?? { completed: 0, failed: 0, total: 0 };
  const skipped = stats.total - stats.completed - stats.failed;

  const stepEvents: MigrationEvent[] = state.migrationEvents.filter(
    (e) => e.type === 'step_done',
  );

  const allSucceeded = stats.failed === 0 && stats.completed === stats.total;
  const allFailed = stats.completed === 0 && stats.failed > 0;
  const partial = !allSucceeded && !allFailed && stats.total > 0;
  const isDryRun = state.migrationOptions.dryRun;

  function handleDownload() {
    const report = {
      timestamp: new Date().toISOString(),
      dry_run: isDryRun,
      target_catalog: state.targetCatalog,
      stats,
      events: state.migrationEvents,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `migration-report-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function BannerContent() {
    if (isDryRun) {
      return (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-blue-500/15 border border-blue-500/25 flex items-center justify-center">
            <CheckCircle2 size={32} className="text-blue-400" />
          </div>
          <div>
            <p className="text-xl font-bold text-slate-100">Dry Run Complete</p>
            <p className="text-slate-400 text-sm mt-1">
              {stats.completed} migration steps previewed — no changes were made
            </p>
          </div>
        </div>
      );
    }
    if (allSucceeded) {
      return (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center">
            <CheckCircle2 size={32} className="text-emerald-400" />
          </div>
          <div>
            <p className="text-xl font-bold text-slate-100">Migration Successful!</p>
            <p className="text-slate-400 text-sm mt-1">
              All {stats.total} assets migrated to{' '}
              <strong className="text-orange-300">{state.targetCatalog}</strong>
            </p>
          </div>
        </div>
      );
    }
    if (allFailed) {
      return (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-red-500/15 border border-red-500/25 flex items-center justify-center">
            <XCircle size={32} className="text-red-400" />
          </div>
          <div>
            <p className="text-xl font-bold text-slate-100">Migration Failed</p>
            <p className="text-slate-400 text-sm mt-1">
              All {stats.total} assets failed. Check the event log for details.
            </p>
          </div>
        </div>
      );
    }
    if (partial) {
      return (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-yellow-500/15 border border-yellow-500/25 flex items-center justify-center">
            <AlertTriangle size={32} className="text-yellow-400" />
          </div>
          <div>
            <p className="text-xl font-bold text-slate-100">Partial Success</p>
            <p className="text-slate-400 text-sm mt-1">
              {stats.completed} succeeded, {stats.failed} failed out of {stats.total} assets
            </p>
          </div>
        </div>
      );
    }
    return null;
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Banner */}
      <Card>
        <BannerContent />
      </Card>

      {/* Stats cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          {
            icon: Table2,
            label: 'Total',
            count: stats.total,
            color: 'text-slate-300',
            bg: 'bg-slate-700/30',
          },
          {
            icon: CheckCircle2,
            label: isDryRun ? 'Previewed' : 'Succeeded',
            count: stats.completed,
            color: 'text-emerald-400',
            bg: 'bg-emerald-500/5',
          },
          {
            icon: XCircle,
            label: 'Failed',
            count: stats.failed,
            color: 'text-red-400',
            bg: 'bg-red-500/5',
          },
          {
            icon: SkipForward,
            label: 'Skipped',
            count: skipped < 0 ? 0 : skipped,
            color: 'text-yellow-400',
            bg: 'bg-yellow-500/5',
          },
        ].map(({ icon: Icon, label, count, color, bg }) => (
          <div
            key={label}
            className={`${bg} border border-slate-700 rounded-xl p-4 flex items-center gap-3`}
          >
            <Icon size={20} className={color} />
            <div>
              <p className={`text-2xl font-bold ${color}`}>{count}</p>
              <p className="text-xs text-slate-400">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Results table */}
      {stepEvents.length > 0 && (
        <Card
          title="Migration Results"
          subtitle={`${stepEvents.length} assets processed`}
          actions={
            <Button variant="secondary" size="sm" onClick={handleDownload}>
              <Download size={13} />
              Download Report
            </Button>
          }
        >
          <div className="overflow-x-auto max-h-96 overflow-y-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-800">
                <tr className="border-b border-slate-700">
                  <th className="text-left text-xs text-slate-500 font-semibold uppercase tracking-wider pb-2 pr-4">
                    Asset
                  </th>
                  <th className="text-left text-xs text-slate-500 font-semibold uppercase tracking-wider pb-2 pr-4">
                    Strategy
                  </th>
                  <th className="text-left text-xs text-slate-500 font-semibold uppercase tracking-wider pb-2 pr-4">
                    Target
                  </th>
                  <th className="text-left text-xs text-slate-500 font-semibold uppercase tracking-wider pb-2">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/30">
                {stepEvents.map((evt, i) => (
                  <tr key={i} className="hover:bg-slate-700/20">
                    <td className="py-2 pr-4 text-xs font-mono text-slate-300">{evt.asset}</td>
                    <td className="py-2 pr-4">
                      {evt.strategy && (
                        <Badge variant="info" label={evt.strategy.replace('_', ' ')} />
                      )}
                    </td>
                    <td className="py-2 pr-4 text-xs text-slate-400 font-mono">{evt.target ?? '—'}</td>
                    <td className="py-2">
                      <div className="flex items-center gap-1.5">
                        <StatusIcon status={evt.status} />
                        <Badge
                          variant={
                            evt.status === 'SUCCEEDED'
                              ? 'success'
                              : evt.status === 'FAILED'
                              ? 'error'
                              : evt.status === 'SKIPPED'
                              ? 'warning'
                              : 'info'
                          }
                          label={evt.status ?? ''}
                        />
                      </div>
                      {evt.message && evt.status === 'FAILED' && (
                        <p className="text-xs text-red-400 mt-0.5">{evt.message}</p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Actions */}
      <div className="flex items-center justify-between gap-4 pt-2">
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <Eye size={14} />
          <span>
            Target catalog:{' '}
            <strong className="text-orange-300">{state.targetCatalog}</strong>
          </span>
        </div>
        <div className="flex gap-3">
          <Button variant="secondary" size="md" onClick={handleDownload}>
            <Download size={15} />
            Download Report
          </Button>
          <Button variant="primary" size="md" onClick={resetWizard}>
            <RefreshCw size={15} />
            Start New Migration
          </Button>
        </div>
      </div>
    </div>
  );
}
