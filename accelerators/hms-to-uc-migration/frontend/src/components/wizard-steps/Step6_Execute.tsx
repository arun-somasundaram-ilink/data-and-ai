import React, { useState, useRef, useEffect } from 'react';
import {
  Play,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Info,
  Layers,
  Table2,
  Eye,
  Code2,
  Zap,
} from 'lucide-react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import { useWizard } from '../../context/WizardContext';
import { MigrationEvent } from '../../types';

const PHASES = ['Provisioning', 'Tables', 'Views', 'Functions'];

function EventIcon({ type, status }: { type: MigrationEvent['type']; status?: string }) {
  if (type === 'step_done') {
    if (status === 'SUCCEEDED' || status === 'DRY_RUN')
      return <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />;
    if (status === 'FAILED')
      return <XCircle size={13} className="text-red-400 shrink-0" />;
    if (status === 'SKIPPED')
      return <AlertTriangle size={13} className="text-yellow-400 shrink-0" />;
  }
  if (type === 'phase') return <Layers size={13} className="text-orange-400 shrink-0" />;
  if (type === 'error') return <XCircle size={13} className="text-red-400 shrink-0" />;
  if (type === 'warning') return <AlertTriangle size={13} className="text-yellow-400 shrink-0" />;
  if (type === 'complete') return <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />;
  return <Info size={13} className="text-slate-400 shrink-0" />;
}

function eventColor(type: MigrationEvent['type'], status?: string) {
  if (type === 'phase') return 'text-orange-300';
  if (type === 'step_done') {
    if (status === 'SUCCEEDED' || status === 'DRY_RUN') return 'text-emerald-300';
    if (status === 'FAILED') return 'text-red-300';
    if (status === 'SKIPPED') return 'text-yellow-300';
  }
  if (type === 'error') return 'text-red-300';
  if (type === 'warning') return 'text-yellow-300';
  if (type === 'complete') return 'text-emerald-300';
  return 'text-slate-300';
}

export default function Step6_Execute() {
  const { state, addMigrationEvent, setMigrationComplete, setFinalStats, setStep } = useWizard();
  const [running, setRunning] = useState(false);
  const [currentPhase, setCurrentPhase] = useState<string>('');
  const [progress, setProgress] = useState({ completed: 0, failed: 0, total: 0 });
  const [started, setStarted] = useState(state.migrationEvents.length > 0);
  const logRef = useRef<HTMLDivElement>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  const opts = state.migrationOptions;

  const totalSelected =
    state.selectedAssets.tables.length +
    state.selectedAssets.views.length +
    state.selectedAssets.functions.length;

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [state.migrationEvents]);

  useEffect(() => {
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, []);

  function buildPayload() {
    return {
      hms: state.hmsConnection
        ? {
            host: state.hmsConnection.host,
            warehouse_id: state.hmsConnection.warehouseId,
            token: state.hmsConnection.token,
          }
        : null,
      uc: state.ucConnection
        ? {
            workspace_url: state.ucConnection.workspaceUrl,
            token: state.ucConnection.token,
          }
        : null,
      target_catalog: state.targetCatalog,
      selected_assets: state.selectedAssets,
      database_mappings: state.databaseMappings,
      options: {
        dry_run: opts.dryRun,
        auto_convert_to_delta: opts.autoConvertToDelta,
        prefer_clone_for_managed: opts.preferCloneForManaged,
        create_missing_schemas: opts.createMissingSchemas,
      },
    };
  }

  async function handleStart() {
    setRunning(true);
    setStarted(true);
    setProgress({ completed: 0, failed: 0, total: totalSelected });

    const payload = buildPayload();

    // Use fetch + ReadableStream for SSE-like streaming
    try {
      const response = await fetch('/api/v1/migration/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        addMigrationEvent({
          type: 'error',
          message: errData.detail ?? `HTTP ${response.status}: Migration failed to start.`,
        });
        setRunning(false);
        return;
      }

      if (!response.body) {
        addMigrationEvent({ type: 'error', message: 'No response body from server.' });
        setRunning(false);
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith('data:')) continue;
          const jsonStr = trimmed.slice(5).trim();
          if (!jsonStr) continue;
          try {
            const event: MigrationEvent = JSON.parse(jsonStr);
            addMigrationEvent(event);

            if (event.type === 'phase' && event.phase) {
              setCurrentPhase(event.phase);
            }
            if (event.type === 'step_done') {
              setProgress((p) => ({
                ...p,
                completed: event.completed ?? p.completed,
                failed: event.failed ?? p.failed,
              }));
            }
            if (event.type === 'done' || event.type === 'complete') {
              const stats = {
                completed: event.completed ?? progress.completed,
                failed: event.failed ?? progress.failed,
                total: event.total ?? totalSelected,
              };
              setFinalStats(stats);
              setMigrationComplete(true);
              setRunning(false);
              setTimeout(() => setStep(7), 1500);
              return;
            }
          } catch {
            // skip malformed line
          }
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Network error during migration.';
      addMigrationEvent({ type: 'error', message: msg });
    } finally {
      setRunning(false);
    }
  }

  const progressPct =
    progress.total > 0 ? Math.round((progress.completed / progress.total) * 100) : 0;

  const sqlEvents = state.migrationEvents.filter((e) => e.sql);

  return (
    <div className="flex flex-col gap-5">
      {/* Summary */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { icon: Table2, label: 'Tables', count: state.selectedAssets.tables.length, color: 'text-orange-400' },
          { icon: Eye, label: 'Views', count: state.selectedAssets.views.length, color: 'text-purple-400' },
          { icon: Code2, label: 'Functions', count: state.selectedAssets.functions.length, color: 'text-emerald-400' },
        ].map(({ icon: Icon, label, count, color }) => (
          <div key={label} className="bg-slate-800 border border-slate-700 rounded-xl p-4 flex items-center gap-3">
            <Icon size={18} className={color} />
            <div>
              <p className="text-lg font-bold text-slate-100">{count}</p>
              <p className="text-xs text-slate-400">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Dry run badge */}
      {opts.dryRun && (
        <div className="flex items-center gap-2 p-3 bg-yellow-500/10 border border-yellow-500/25 rounded-lg">
          <AlertTriangle size={15} className="text-yellow-400" />
          <p className="text-sm text-yellow-300 font-medium">
            Dry Run Mode — no changes will be made to your catalogs
          </p>
        </div>
      )}

      {/* Start button */}
      {!started && (
        <Card>
          <div className="flex flex-col items-center gap-4 py-4">
            <div className="flex items-center justify-center w-16 h-16 rounded-2xl bg-orange-500/10 border border-orange-500/20">
              <Zap size={32} className="text-orange-400" />
            </div>
            <div className="text-center">
              <p className="text-slate-200 font-medium">Ready to migrate {totalSelected} assets</p>
              <p className="text-slate-400 text-sm mt-1">
                Target: <strong className="text-orange-300">{state.targetCatalog}</strong>
              </p>
            </div>
            <Button size="lg" onClick={handleStart} loading={running}>
              <Play size={18} />
              {opts.dryRun ? 'Start Dry Run' : 'Start Migration'}
            </Button>
          </div>
        </Card>
      )}

      {/* Progress section */}
      {started && (
        <Card title={running ? 'Migration Running...' : 'Migration Complete'}>
          <div className="flex flex-col gap-4">
            {/* Phase indicator */}
            <div className="flex items-center gap-2 flex-wrap">
              {PHASES.map((phase, i) => {
                const active = currentPhase.toLowerCase().includes(phase.toLowerCase());
                const done =
                  !running ||
                  PHASES.indexOf(currentPhase.split(' ')[0]) > i;
                return (
                  <React.Fragment key={phase}>
                    <span
                      className={`text-xs font-medium px-2 py-1 rounded-md transition-colors ${
                        active
                          ? 'bg-orange-500/20 text-orange-300 border border-orange-500/30'
                          : done
                          ? 'text-emerald-400'
                          : 'text-slate-500'
                      }`}
                    >
                      {phase}
                    </span>
                    {i < PHASES.length - 1 && (
                      <span className="text-slate-600 text-xs">→</span>
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            {/* Progress bar */}
            <div>
              <div className="flex justify-between text-xs text-slate-400 mb-1.5">
                <span>{progress.completed} / {progress.total} completed</span>
                <span className="text-red-400">{progress.failed} failed</span>
              </div>
              <div className="w-full h-2 bg-slate-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-orange-500 to-emerald-500 rounded-full transition-all duration-500"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <p className="text-xs text-slate-500 mt-1">{progressPct}%</p>
            </div>
          </div>
        </Card>
      )}

      {/* Live event log */}
      {started && (
        <Card title="Live Event Log">
          <div
            ref={logRef}
            className="h-72 overflow-y-auto scrollbar-thin bg-slate-900 rounded-lg p-3 font-mono text-xs space-y-1"
          >
            {state.migrationEvents.length === 0 && (
              <p className="text-slate-500 italic">Waiting for events...</p>
            )}
            {state.migrationEvents.map((evt, i) => (
              <div key={i} className={`flex items-start gap-2 ${eventColor(evt.type, evt.status)}`}>
                <span className="text-slate-600 shrink-0 w-16">
                  {new Date().toLocaleTimeString('en-US', { hour12: false })}
                </span>
                <EventIcon type={evt.type} status={evt.status} />
                <span className="break-all">
                  {evt.type === 'phase' && <><strong>[{evt.phase}]</strong> {evt.message}</>}
                  {evt.type === 'step_done' && (
                    <>
                      <Badge
                        variant={
                          evt.status === 'SUCCEEDED' ? 'success' :
                          evt.status === 'FAILED' ? 'error' :
                          evt.status === 'SKIPPED' ? 'warning' : 'info'
                        }
                        label={evt.status ?? ''}
                        className="mr-2"
                      />
                      {evt.asset}
                      {evt.strategy && <span className="text-slate-500"> [{evt.strategy}]</span>}
                      {evt.target && <span className="text-slate-500"> → {evt.target}</span>}
                      {evt.message && <span className="text-slate-500"> — {evt.message}</span>}
                    </>
                  )}
                  {evt.type === 'start' && <>{evt.message}</>}
                  {evt.type === 'info' && <>{evt.message}</>}
                  {evt.type === 'warning' && <><strong>WARN:</strong> {evt.message}</>}
                  {evt.type === 'error' && <><strong>ERROR:</strong> {evt.message}</>}
                  {evt.type === 'complete' && (
                    <strong>
                      Migration complete — {evt.completed} succeeded, {evt.failed} failed
                    </strong>
                  )}
                  {evt.type === 'done' && <strong>Done.</strong>}
                </span>
              </div>
            ))}
            {running && (
              <div className="flex items-center gap-2 text-orange-400">
                <div className="w-2 h-2 rounded-full bg-orange-400 animate-pulse" />
                <span>Processing...</span>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* SQL preview for dry run */}
      {opts.dryRun && sqlEvents.length > 0 && (
        <Card title="SQL Preview (Dry Run)">
          <div className="space-y-3 max-h-80 overflow-y-auto scrollbar-thin">
            {sqlEvents.map((e, i) => (
              <div key={i} className="bg-slate-900 rounded-lg p-3">
                <p className="text-xs text-slate-500 mb-1">{e.asset}</p>
                <pre className="text-xs text-emerald-300 whitespace-pre-wrap break-all font-mono">
                  {e.sql}
                </pre>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
