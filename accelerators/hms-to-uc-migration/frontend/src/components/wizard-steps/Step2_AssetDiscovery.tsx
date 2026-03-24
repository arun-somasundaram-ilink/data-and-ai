import React, { useState, useEffect, useRef } from 'react';
import {
  Database,
  Table2,
  Eye,
  Code2,
  ScanSearch,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
} from 'lucide-react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import { useWizard } from '../../context/WizardContext';
import { scanHMSAssets } from '../../api';
import { TableFormat, TableType } from '../../types';

const SCAN_MESSAGES = [
  'Connecting to SQL Warehouse...',
  'Scanning databases...',
  'Discovering tables...',
  'Loading views...',
  'Loading functions...',
  'Almost done...',
];

function formatBadgeVariant(format: TableFormat) {
  const map: Record<TableFormat, 'delta' | 'parquet' | 'orc' | 'csv' | 'json' | 'avro' | 'other'> = {
    DELTA: 'delta',
    PARQUET: 'parquet',
    ORC: 'orc',
    CSV: 'csv',
    JSON: 'json',
    AVRO: 'avro',
    OTHER: 'other',
  };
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

export default function Step2_AssetDiscovery() {
  const { state, setDiscoveryResult } = useWizard();
  const [scanning, setScanning] = useState(false);
  const [scanMsgIdx, setScanMsgIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [expandedDbs, setExpandedDbs] = useState<Set<string>>(new Set());
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (scanning) {
      intervalRef.current = setInterval(() => {
        setScanMsgIdx((i) => (i + 1) % SCAN_MESSAGES.length);
      }, 1200);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [scanning]);

  async function handleScan() {
    if (!state.hmsConnection) return;
    setError(null);
    setScanning(true);
    setScanMsgIdx(0);
    try {
      const result = await scanHMSAssets({
        host: state.hmsConnection.host,
        warehouse_id: state.hmsConnection.warehouseId,
        token: state.hmsConnection.token,
      });
      setDiscoveryResult(result);
      // Expand first 3 dbs by default
      if (result.databases?.length) {
        setExpandedDbs(new Set(result.databases.slice(0, 3).map((d: { name: string }) => d.name)));
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
        'Scan failed. Please retry.';
      setError(msg);
    } finally {
      setScanning(false);
    }
  }

  function toggleDb(name: string) {
    setExpandedDbs((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  const result = state.discoveryResult;

  return (
    <div className="flex flex-col gap-5">
      {/* Scan card */}
      <Card
        title="Scan Hive Metastore"
        subtitle="Discover all databases, tables, views, and functions"
      >
        <div className="flex flex-col items-center gap-5 py-4">
          {!scanning && !result && (
            <>
              <div className="flex items-center justify-center w-16 h-16 rounded-2xl bg-orange-500/10 border border-orange-500/20">
                <ScanSearch size={32} className="text-orange-400" />
              </div>
              <p className="text-slate-400 text-sm text-center max-w-md">
                Click below to connect to your Hive Metastore and discover all available assets.
                This may take 30–60 seconds depending on the size of your metastore.
              </p>
              {error && (
                <div className="w-full p-3 bg-red-500/10 border border-red-500/25 rounded-lg text-sm text-red-400">
                  {error}
                </div>
              )}
              <Button size="lg" onClick={handleScan}>
                <ScanSearch size={18} />
                Scan Hive Metastore
              </Button>
            </>
          )}

          {scanning && (
            <div className="flex flex-col items-center gap-4 py-6">
              <div className="relative w-16 h-16">
                <div className="absolute inset-0 rounded-full border-4 border-slate-700" />
                <div className="absolute inset-0 rounded-full border-4 border-t-orange-500 animate-spin" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <ScanSearch size={20} className="text-orange-400" />
                </div>
              </div>
              <p className="text-sm text-orange-300 font-medium animate-pulse">
                {SCAN_MESSAGES[scanMsgIdx]}
              </p>
              <p className="text-xs text-slate-500">Please wait, this may take a moment...</p>
            </div>
          )}

          {result && !scanning && (
            <div className="flex items-center gap-2 text-sm text-emerald-400">
              <CheckCircle2 size={16} />
              <span>Scan complete</span>
              <Button variant="ghost" size="sm" onClick={handleScan}>
                Re-scan
              </Button>
            </div>
          )}
        </div>
      </Card>

      {/* Summary cards */}
      {result && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { icon: Database, label: 'Databases', count: result.databases.length, color: 'text-blue-400' },
            { icon: Table2, label: 'Tables', count: result.tables.length, color: 'text-orange-400' },
            { icon: Eye, label: 'Views', count: result.views.length, color: 'text-purple-400' },
            { icon: Code2, label: 'Functions', count: result.functions.length, color: 'text-emerald-400' },
          ].map(({ icon: Icon, label, count, color }) => (
            <div
              key={label}
              className="bg-slate-800/80 border border-slate-700 rounded-xl p-4 flex flex-col gap-2"
            >
              <Icon size={20} className={color} />
              <div>
                <p className="text-2xl font-bold text-slate-100">{count}</p>
                <p className="text-xs text-slate-400">{label}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Database detail accordion */}
      {result && result.databases.length > 0 && (
        <Card title="Discovered Assets" subtitle="Expand each database to see its contents">
          <div className="flex flex-col divide-y divide-slate-700/50">
            {result.databases.map((db) => {
              const dbTables = result.tables.filter((t) => t.database === db.name);
              const dbViews = result.views.filter((v) => v.database === db.name);
              const dbFunctions = result.functions.filter((f) => f.database === db.name);
              const isOpen = expandedDbs.has(db.name);

              return (
                <div key={db.name} className="py-2">
                  <button
                    onClick={() => toggleDb(db.name)}
                    className="flex items-center gap-3 w-full text-left hover:bg-slate-700/30 rounded-lg px-2 py-2 transition-colors"
                  >
                    {isOpen ? (
                      <ChevronDown size={15} className="text-slate-400 shrink-0" />
                    ) : (
                      <ChevronRight size={15} className="text-slate-400 shrink-0" />
                    )}
                    <Database size={15} className="text-blue-400 shrink-0" />
                    <span className="font-medium text-slate-200 text-sm">{db.name}</span>
                    <span className="ml-auto text-xs text-slate-500">
                      {db.table_count}T · {db.view_count}V · {db.function_count}F
                    </span>
                  </button>

                  {isOpen && (
                    <div className="ml-8 mt-2 space-y-3">
                      {dbTables.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                            Tables ({dbTables.length})
                          </p>
                          <div className="space-y-1">
                            {dbTables.map((t) => (
                              <div
                                key={`${t.database}.${t.name}`}
                                className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-700/30"
                              >
                                <Table2 size={13} className="text-slate-500 shrink-0" />
                                <span className="text-sm text-slate-300">{t.name}</span>
                                <div className="ml-auto flex gap-1.5">
                                  <Badge
                                    variant={typeBadgeVariant(t.table_type)}
                                    label={t.table_type}
                                  />
                                  <Badge
                                    variant={formatBadgeVariant(t.data_format)}
                                    label={t.data_format}
                                  />
                                  {t.is_partitioned && (
                                    <Badge variant="info" label="partitioned" />
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      {dbViews.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                            Views ({dbViews.length})
                          </p>
                          <div className="space-y-1">
                            {dbViews.map((v) => (
                              <div
                                key={`${v.database}.${v.name}`}
                                className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-700/30"
                              >
                                <Eye size={13} className="text-slate-500 shrink-0" />
                                <span className="text-sm text-slate-300">{v.name}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      {dbFunctions.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                            Functions ({dbFunctions.length})
                          </p>
                          <div className="space-y-1">
                            {dbFunctions.map((f) => (
                              <div
                                key={`${f.database}.${f.name}`}
                                className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-700/30"
                              >
                                <Code2 size={13} className="text-slate-500 shrink-0" />
                                <span className="text-sm text-slate-300">{f.name}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
