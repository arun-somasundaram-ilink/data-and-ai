import React, { useState } from 'react';
import {
  Database,
  Table2,
  Eye,
  Code2,
  Link2,
  Server,
  ChevronDown,
  ChevronRight,
  CheckSquare,
  Square,
} from 'lucide-react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import { useWizard } from '../../context/WizardContext';
import { TableFormat, TableType } from '../../types';

function formatBadgeVariant(format: TableFormat) {
  const map: Record<TableFormat, 'delta' | 'parquet' | 'orc' | 'csv' | 'json' | 'avro' | 'other'> =
    { DELTA: 'delta', PARQUET: 'parquet', ORC: 'orc', CSV: 'csv', JSON: 'json', AVRO: 'avro', OTHER: 'other' };
  return map[format] ?? 'other';
}

function typeBadgeVariant(type: TableType) {
  const map: Record<TableType, 'managed' | 'external' | 'info'> = {
    MANAGED: 'managed',
    EXTERNAL: 'external',
    VIEW: 'info',
  };
  return map[type] ?? 'info';
}

function Checkbox({ checked, indeterminate, onChange }: { checked: boolean; indeterminate?: boolean; onChange: () => void }) {
  return (
    <button onClick={onChange} className="shrink-0 focus:outline-none">
      {checked ? (
        <CheckSquare size={16} className="text-orange-400" />
      ) : indeterminate ? (
        <div className="w-4 h-4 rounded border-2 border-orange-400 flex items-center justify-center">
          <div className="w-2 h-0.5 bg-orange-400 rounded" />
        </div>
      ) : (
        <Square size={16} className="text-slate-500" />
      )}
    </button>
  );
}

export default function Step3_AssetSelection() {
  const { state, setSelectedAssets } = useWizard();
  const result = state.discoveryResult!;
  const selected = state.selectedAssets;

  const [expandedDbs, setExpandedDbs] = useState<Set<string>>(
    new Set(result.databases.map((d) => d.name)),
  );

  function toggleDb(name: string) {
    setExpandedDbs((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  function isTableSelected(db: string, name: string) {
    return selected.tables.includes(`${db}.${name}`);
  }
  function isViewSelected(db: string, name: string) {
    return selected.views.includes(`${db}.${name}`);
  }
  function isFunctionSelected(db: string, name: string) {
    return selected.functions.includes(`${db}.${name}`);
  }

  function toggleTable(db: string, name: string) {
    const key = `${db}.${name}`;
    const tables = selected.tables.includes(key)
      ? selected.tables.filter((t) => t !== key)
      : [...selected.tables, key];
    setSelectedAssets({ ...selected, tables });
  }

  function toggleView(db: string, name: string) {
    const key = `${db}.${name}`;
    const views = selected.views.includes(key)
      ? selected.views.filter((v) => v !== key)
      : [...selected.views, key];
    setSelectedAssets({ ...selected, views });
  }

  function toggleFunction(db: string, name: string) {
    const key = `${db}.${name}`;
    const functions = selected.functions.includes(key)
      ? selected.functions.filter((f) => f !== key)
      : [...selected.functions, key];
    setSelectedAssets({ ...selected, functions });
  }

  function toggleDatabase(dbName: string) {
    const dbTables = result.tables.filter((t) => t.database === dbName).map((t) => `${dbName}.${t.name}`);
    const dbViews = result.views.filter((v) => v.database === dbName).map((v) => `${dbName}.${v.name}`);
    const dbFunctions = result.functions.filter((f) => f.database === dbName).map((f) => `${dbName}.${f.name}`);

    const allSelected =
      dbTables.every((k) => selected.tables.includes(k)) &&
      dbViews.every((k) => selected.views.includes(k)) &&
      dbFunctions.every((k) => selected.functions.includes(k));

    if (allSelected) {
      setSelectedAssets({
        databases: selected.databases.filter((d) => d !== dbName),
        tables: selected.tables.filter((k) => !dbTables.includes(k)),
        views: selected.views.filter((k) => !dbViews.includes(k)),
        functions: selected.functions.filter((k) => !dbFunctions.includes(k)),
      });
    } else {
      setSelectedAssets({
        databases: selected.databases.includes(dbName) ? selected.databases : [...selected.databases, dbName],
        tables: Array.from(new Set([...selected.tables, ...dbTables])),
        views: Array.from(new Set([...selected.views, ...dbViews])),
        functions: Array.from(new Set([...selected.functions, ...dbFunctions])),
      });
    }
  }

  function dbCheckState(dbName: string): 'all' | 'partial' | 'none' {
    const dbTables = result.tables.filter((t) => t.database === dbName).map((t) => `${dbName}.${t.name}`);
    const dbViews = result.views.filter((v) => v.database === dbName).map((v) => `${dbName}.${v.name}`);
    const dbFunctions = result.functions.filter((f) => f.database === dbName).map((f) => `${dbName}.${f.name}`);
    const all = [...dbTables, ...dbViews, ...dbFunctions];
    if (all.length === 0) return 'none';
    const selectedCount =
      dbTables.filter((k) => selected.tables.includes(k)).length +
      dbViews.filter((k) => selected.views.includes(k)).length +
      dbFunctions.filter((k) => selected.functions.includes(k)).length;
    if (selectedCount === 0) return 'none';
    if (selectedCount === all.length) return 'all';
    return 'partial';
  }

  function selectAll() {
    setSelectedAssets({
      databases: result.databases.map((d) => d.name),
      tables: result.tables.map((t) => `${t.database}.${t.name}`),
      views: result.views.map((v) => `${v.database}.${v.name}`),
      functions: result.functions.map((f) => `${f.database}.${f.name}`),
    });
  }

  function deselectAll() {
    setSelectedAssets({ databases: [], tables: [], views: [], functions: [] });
  }

  const totalSelected =
    selected.tables.length + selected.views.length + selected.functions.length;

  return (
    <div className="flex flex-col gap-5 pb-20">
      <Card
        title="Select Assets to Migrate"
        subtitle="Choose which databases, tables, views, and functions to include"
        actions={
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={deselectAll}>
              Deselect All
            </Button>
            <Button variant="secondary" size="sm" onClick={selectAll}>
              Select All
            </Button>
          </div>
        }
      >
        <div className="flex flex-col divide-y divide-slate-700/50">
          {result.databases.map((db) => {
            const dbTables = result.tables.filter((t) => t.database === db.name);
            const dbViews = result.views.filter((v) => v.database === db.name);
            const dbFunctions = result.functions.filter((f) => f.database === db.name);
            const isOpen = expandedDbs.has(db.name);
            const checkState = dbCheckState(db.name);

            return (
              <div key={db.name} className="py-2">
                {/* Database row */}
                <div className="flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-slate-700/30 group">
                  <Checkbox
                    checked={checkState === 'all'}
                    indeterminate={checkState === 'partial'}
                    onChange={() => toggleDatabase(db.name)}
                  />
                  <button
                    onClick={() => toggleDb(db.name)}
                    className="flex items-center gap-2 flex-1 text-left"
                  >
                    {isOpen ? (
                      <ChevronDown size={14} className="text-slate-400" />
                    ) : (
                      <ChevronRight size={14} className="text-slate-400" />
                    )}
                    <Database size={15} className="text-blue-400" />
                    <span className="font-semibold text-slate-200 text-sm">{db.name}</span>
                  </button>
                  <span className="text-xs text-slate-500 ml-auto">
                    {dbTables.length}T · {dbViews.length}V · {dbFunctions.length}F
                  </span>
                </div>

                {/* Expanded content */}
                {isOpen && (
                  <div className="ml-8 mt-1 space-y-2">
                    {/* Tables */}
                    {dbTables.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-2 mb-1">
                          Tables
                        </p>
                        {dbTables.map((t) => (
                          <div
                            key={`${t.database}.${t.name}`}
                            className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-700/25"
                          >
                            <Checkbox
                              checked={isTableSelected(t.database, t.name)}
                              onChange={() => toggleTable(t.database, t.name)}
                            />
                            {t.table_type === 'EXTERNAL' ? (
                              <Link2 size={13} className="text-blue-400 shrink-0" />
                            ) : (
                              <Server size={13} className="text-purple-400 shrink-0" />
                            )}
                            <span className="text-sm text-slate-300 flex-1">{t.name}</span>
                            <div className="flex gap-1.5 ml-auto">
                              <Badge variant={typeBadgeVariant(t.table_type)} label={t.table_type} />
                              <Badge variant={formatBadgeVariant(t.data_format)} label={t.data_format} />
                              {t.is_partitioned && <Badge variant="info" label="partitioned" />}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Views */}
                    {dbViews.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-2 mb-1">
                          Views
                        </p>
                        {dbViews.map((v) => (
                          <div
                            key={`${v.database}.${v.name}`}
                            className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-700/25"
                          >
                            <Checkbox
                              checked={isViewSelected(v.database, v.name)}
                              onChange={() => toggleView(v.database, v.name)}
                            />
                            <Eye size={13} className="text-slate-400 shrink-0" />
                            <span className="text-sm text-slate-300">{v.name}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Functions */}
                    {dbFunctions.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-2 mb-1">
                          Functions
                        </p>
                        {dbFunctions.map((f) => (
                          <div
                            key={`${f.database}.${f.name}`}
                            className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-700/25"
                          >
                            <Checkbox
                              checked={isFunctionSelected(f.database, f.name)}
                              onChange={() => toggleFunction(f.database, f.name)}
                            />
                            <Code2 size={13} className="text-slate-400 shrink-0" />
                            <span className="text-sm text-slate-300">{f.name}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {/* Sticky selection summary */}
      <div className="fixed bottom-0 left-0 right-0 bg-slate-900/95 backdrop-blur border-t border-slate-700 px-6 py-3 flex items-center gap-4">
        <div className="flex items-center gap-4 text-sm">
          <span className="text-slate-400">Selected:</span>
          <span className="text-orange-400 font-semibold">{totalSelected} assets</span>
          <span className="text-slate-600">|</span>
          <span className="text-slate-400">
            <Table2 size={13} className="inline mr-1" />
            {selected.tables.length} tables
          </span>
          <span className="text-slate-400">
            <Eye size={13} className="inline mr-1" />
            {selected.views.length} views
          </span>
          <span className="text-slate-400">
            <Code2 size={13} className="inline mr-1" />
            {selected.functions.length} functions
          </span>
        </div>
        {totalSelected === 0 && (
          <span className="ml-auto text-xs text-yellow-400">Select at least one asset to continue</span>
        )}
      </div>
    </div>
  );
}
