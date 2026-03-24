import React, { useEffect } from 'react';
import { ArrowRight, AlertTriangle, Info, ToggleLeft, ToggleRight } from 'lucide-react';
import Card from '../ui/Card';
import Badge from '../ui/Badge';
import { useWizard } from '../../context/WizardContext';
import { DatabaseMapping, MigrationStrategy, TableFormat } from '../../types';

function inferStrategy(
  tableType: string,
  format: TableFormat,
  autoConvert: boolean,
  preferClone: boolean,
): MigrationStrategy {
  if (tableType === 'VIEW') return 'VIEW_RECREATE';
  if (tableType === 'FUNCTION') return 'FUNCTION_RECREATE';
  if (tableType === 'MANAGED') {
    return preferClone ? 'CLONE' : 'SYNC';
  }
  // EXTERNAL
  if (format === 'DELTA') return 'SYNC';
  if (autoConvert) return 'CONVERT_AND_SYNC';
  return 'CTAS';
}

function strategyBadge(strategy: MigrationStrategy) {
  const map: Record<MigrationStrategy, 'delta' | 'managed' | 'external' | 'info' | 'warning'> = {
    SYNC: 'delta',
    CLONE: 'managed',
    CTAS: 'external',
    CONVERT_AND_SYNC: 'warning',
    VIEW_RECREATE: 'info',
    FUNCTION_RECREATE: 'info',
  };
  return map[strategy];
}

function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div>
        <p className="text-sm font-medium text-slate-200">{label}</p>
        <p className="text-xs text-slate-500 mt-0.5">{description}</p>
      </div>
      <button
        onClick={() => onChange(!checked)}
        className="shrink-0 mt-0.5 focus:outline-none"
        aria-pressed={checked}
      >
        {checked ? (
          <ToggleRight size={28} className="text-orange-500" />
        ) : (
          <ToggleLeft size={28} className="text-slate-600" />
        )}
      </button>
    </div>
  );
}

export default function Step5_MappingReview() {
  const { state, setDatabaseMappings, setMigrationOptions } = useWizard();
  const result = state.discoveryResult!;
  const opts = state.migrationOptions;

  // Initialise mappings from selected databases
  useEffect(() => {
    if (state.databaseMappings.length === 0 && result.databases.length > 0) {
      const selectedDbs = Array.from(
        new Set([
          ...state.selectedAssets.tables.map((k) => k.split('.')[0]),
          ...state.selectedAssets.views.map((k) => k.split('.')[0]),
          ...state.selectedAssets.functions.map((k) => k.split('.')[0]),
        ]),
      );
      const mappings: DatabaseMapping[] = selectedDbs.map((db) => ({
        sourceDatabase: db,
        targetSchema: db,
      }));
      setDatabaseMappings(mappings);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function updateTargetSchema(sourceDatabase: string, targetSchema: string) {
    setDatabaseMappings(
      state.databaseMappings.map((m) =>
        m.sourceDatabase === sourceDatabase ? { ...m, targetSchema } : m,
      ),
    );
  }

  // Build strategy preview from selected tables
  const tableStrategies = state.selectedAssets.tables.map((key) => {
    const [db, name] = key.split('.');
    const table = result.tables.find((t) => t.database === db && t.name === name);
    if (!table) return null;
    const needsConvert = table.data_format !== 'DELTA' && table.table_type === 'EXTERNAL';
    return {
      key,
      name,
      db,
      type: table.table_type,
      format: table.data_format,
      strategy: inferStrategy(table.table_type, table.data_format, opts.autoConvertToDelta, opts.preferCloneForManaged),
      needsConvert,
    };
  }).filter(Boolean) as NonNullable<ReturnType<typeof tableStrategies[number]>>[];

  const viewStrategies = state.selectedAssets.views.map((key) => {
    const [db, name] = key.split('.');
    return { key, name, db, type: 'VIEW', format: 'N/A' as TableFormat, strategy: 'VIEW_RECREATE' as MigrationStrategy, needsConvert: false };
  });

  const fnStrategies = state.selectedAssets.functions.map((key) => {
    const [db, name] = key.split('.');
    return { key, name, db, type: 'FUNCTION', format: 'N/A' as TableFormat, strategy: 'FUNCTION_RECREATE' as MigrationStrategy, needsConvert: false };
  });

  const allStrategies = [...tableStrategies, ...viewStrategies, ...fnStrategies];
  const convertWarnings = tableStrategies.filter((t) => t.needsConvert && opts.autoConvertToDelta);

  function assetCount(dbName: string) {
    return (
      state.selectedAssets.tables.filter((k) => k.startsWith(`${dbName}.`)).length +
      state.selectedAssets.views.filter((k) => k.startsWith(`${dbName}.`)).length +
      state.selectedAssets.functions.filter((k) => k.startsWith(`${dbName}.`)).length
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Database → Schema mapping */}
      <Card
        title="Database → Schema Mapping"
        subtitle={`Source hive_metastore databases → Target ${state.targetCatalog} schemas`}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700">
                <th className="text-left text-xs text-slate-500 font-semibold uppercase tracking-wider pb-2 pr-4">
                  Source (HMS)
                </th>
                <th className="pb-2 pr-4 w-8" />
                <th className="text-left text-xs text-slate-500 font-semibold uppercase tracking-wider pb-2 pr-4">
                  Target (UC)
                </th>
                <th className="text-right text-xs text-slate-500 font-semibold uppercase tracking-wider pb-2">
                  Assets
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/50">
              {state.databaseMappings.map((m) => (
                <tr key={m.sourceDatabase} className="hover:bg-slate-700/20">
                  <td className="py-2.5 pr-4">
                    <code className="text-blue-400 text-xs bg-slate-700/50 px-2 py-1 rounded">
                      hive_metastore.{m.sourceDatabase}
                    </code>
                  </td>
                  <td className="py-2.5 pr-4">
                    <ArrowRight size={14} className="text-slate-500" />
                  </td>
                  <td className="py-2.5 pr-4">
                    <div className="flex items-center gap-1.5">
                      <code className="text-orange-400 text-xs bg-slate-700/50 px-1.5 py-1 rounded">
                        {state.targetCatalog}.
                      </code>
                      <input
                        value={m.targetSchema}
                        onChange={(e) => updateTargetSchema(m.sourceDatabase, e.target.value)}
                        className="bg-slate-700/60 border border-slate-600 rounded px-2 py-1 text-xs text-slate-100 focus:outline-none focus:ring-1 focus:ring-orange-500/50 focus:border-orange-500/70 min-w-[120px]"
                      />
                    </div>
                  </td>
                  <td className="py-2.5 text-right text-slate-400 text-xs">
                    {assetCount(m.sourceDatabase)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Conversion warnings */}
      {convertWarnings.length > 0 && (
        <Card className="border-yellow-500/20 bg-yellow-500/5">
          <div className="flex gap-3">
            <AlertTriangle size={18} className="text-yellow-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-yellow-300 mb-1">
                {convertWarnings.length} table(s) will be converted to Delta format
              </p>
              <p className="text-xs text-slate-400 mb-2">
                These external tables are not in Delta format. With "Auto-convert to Delta" enabled,
                they will be rewritten as Delta tables during migration.
              </p>
              <div className="flex flex-wrap gap-1.5">
                {convertWarnings.map((t) => (
                  <span
                    key={t.key}
                    className="text-xs bg-yellow-500/10 border border-yellow-500/20 rounded px-2 py-0.5 text-yellow-300"
                  >
                    {t.db}.{t.name} ({t.format})
                  </span>
                ))}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Strategy preview */}
      <Card title="Migration Strategy Preview" subtitle="Auto-detected strategy for each asset">
        <div className="overflow-x-auto max-h-72 overflow-y-auto scrollbar-thin">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-slate-800">
              <tr className="border-b border-slate-700">
                <th className="text-left text-xs text-slate-500 font-semibold uppercase tracking-wider pb-2 pr-4">Asset</th>
                <th className="text-left text-xs text-slate-500 font-semibold uppercase tracking-wider pb-2 pr-4">Type</th>
                <th className="text-left text-xs text-slate-500 font-semibold uppercase tracking-wider pb-2">Strategy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/30">
              {allStrategies.map((a) => (
                <tr key={a.key} className="hover:bg-slate-700/20">
                  <td className="py-2 pr-4 text-slate-300 text-xs font-mono">{a.db}.{a.name}</td>
                  <td className="py-2 pr-4">
                    <Badge
                      variant={a.type === 'MANAGED' ? 'managed' : a.type === 'EXTERNAL' ? 'external' : 'info'}
                      label={a.type}
                    />
                  </td>
                  <td className="py-2">
                    <Badge variant={strategyBadge(a.strategy)} label={a.strategy.replace('_', ' ')} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500 border-t border-slate-700 pt-3">
          <span className="flex items-center gap-1"><Info size={11} /> SYNC = register external table in UC</span>
          <span>CLONE = deep-clone managed table</span>
          <span>CTAS = CREATE TABLE AS SELECT</span>
          <span>CONVERT_AND_SYNC = convert to Delta then register</span>
        </div>
      </Card>

      {/* Migration options */}
      <Card title="Migration Options">
        <div className="divide-y divide-slate-700/50">
          <Toggle
            checked={opts.dryRun}
            onChange={(v) => setMigrationOptions({ ...opts, dryRun: v })}
            label="Dry Run Mode"
            description="Generate and preview SQL without executing. No changes will be made."
          />
          <Toggle
            checked={opts.autoConvertToDelta}
            onChange={(v) => setMigrationOptions({ ...opts, autoConvertToDelta: v })}
            label="Auto-convert non-Delta to Delta"
            description="Rewrite Parquet, ORC, CSV, and other formats as Delta tables during migration."
          />
          <Toggle
            checked={opts.preferCloneForManaged}
            onChange={(v) => setMigrationOptions({ ...opts, preferCloneForManaged: v })}
            label="Prefer CLONE for managed tables"
            description="Use DEEP CLONE instead of SYNC for managed tables (faster, preserves history)."
          />
          <Toggle
            checked={opts.createMissingSchemas}
            onChange={(v) => setMigrationOptions({ ...opts, createMissingSchemas: v })}
            label="Create missing schemas"
            description="Auto-create UC schemas that don't exist yet based on your mapping above."
          />
        </div>
      </Card>
    </div>
  );
}
