import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Info, Server, ShieldCheck, Wifi } from 'lucide-react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Input from '../ui/Input';
import { useWizard } from '../../context/WizardContext';
import { testHMSConnection } from '../../api';

export default function Step1_HMSConnect() {
  const { state, setHMSConnection, setHMSConnected } = useWizard();

  const [host, setHost] = useState(state.hmsConnection?.host ?? '');
  const [warehouseId, setWarehouseId] = useState(state.hmsConnection?.warehouseId ?? '');
  const [token, setToken] = useState(state.hmsConnection?.token ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(state.hmsConnected);
  const [helpOpen, setHelpOpen] = useState(false);

  async function handleTest() {
    setError(null);
    setSuccess(false);
    setLoading(true);
    try {
      await testHMSConnection({ host, warehouse_id: warehouseId, token });
      setHMSConnection({ host, warehouseId, token });
      setHMSConnected(true);
      setSuccess(true);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
            'Connection failed. Please check your credentials.';
      setError(msg);
      setHMSConnected(false);
    } finally {
      setLoading(false);
    }
  }

  const canTest = host.trim() !== '' && warehouseId.trim() !== '' && token.trim() !== '';

  return (
    <div className="flex flex-col gap-5">
      {/* Info card */}
      <Card className="border-blue-500/20 bg-blue-500/5">
        <div className="flex gap-3">
          <Info size={18} className="text-blue-400 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm text-slate-300 font-medium mb-1">
              Connect to your Hive Metastore (HMS)
            </p>
            <p className="text-sm text-slate-400">
              Provide your Databricks workspace credentials to connect to the Hive Metastore. We'll
              use a SQL Warehouse to query system tables and discover all your databases, tables,
              views, and functions.
            </p>
          </div>
        </div>
      </Card>

      {/* Connection form */}
      <Card title="Hive Metastore Connection" subtitle="Enter your Databricks workspace details">
        <div className="flex flex-col gap-4">
          <Input
            label="Workspace URL / Host"
            placeholder="adb-xxxxx.azuredatabricks.net"
            value={host}
            onChange={setHost}
            helper="Your Databricks workspace hostname (without https://)"
          />
          <Input
            label="SQL Warehouse ID"
            placeholder="abc123def456"
            value={warehouseId}
            onChange={setWarehouseId}
            helper="Found in Compute → SQL Warehouses → Connection details"
          />
          <Input
            label="Personal Access Token"
            placeholder="dapi••••••••••••••••"
            value={token}
            onChange={setToken}
            type="password"
            helper="Settings → Developer → Access tokens"
          />

          {error && (
            <div className="flex items-start gap-2 p-3 bg-red-500/10 border border-red-500/25 rounded-lg">
              <ShieldCheck size={16} className="text-red-400 mt-0.5 shrink-0" />
              <p className="text-sm text-red-400">{error}</p>
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 p-3 bg-emerald-500/10 border border-emerald-500/25 rounded-lg">
              <CheckCircle2 size={16} className="text-emerald-400" />
              <p className="text-sm text-emerald-400 font-medium">
                Connected successfully to Hive Metastore
              </p>
            </div>
          )}

          <div className="flex justify-end pt-1">
            <Button
              onClick={handleTest}
              loading={loading}
              disabled={!canTest}
              size="md"
            >
              <Wifi size={15} />
              {loading ? 'Testing...' : success ? 'Re-test Connection' : 'Test Connection'}
            </Button>
          </div>
        </div>
      </Card>

      {/* Help section */}
      <Card className="border-slate-700/50">
        <button
          onClick={() => setHelpOpen((o) => !o)}
          className="flex items-center justify-between w-full text-left"
        >
          <div className="flex items-center gap-2">
            <Server size={16} className="text-slate-400" />
            <span className="text-sm font-medium text-slate-300">What is Hive Metastore?</span>
          </div>
          {helpOpen ? (
            <ChevronUp size={16} className="text-slate-500" />
          ) : (
            <ChevronDown size={16} className="text-slate-500" />
          )}
        </button>

        {helpOpen && (
          <div className="mt-4 space-y-3 text-sm text-slate-400 border-t border-slate-700 pt-4">
            <p>
              <strong className="text-slate-300">Hive Metastore (HMS)</strong> is the legacy
              metadata store used by Databricks workspaces before Unity Catalog. It stores metadata
              about databases, tables, views, and functions in the{' '}
              <code className="text-orange-400 bg-slate-700 px-1 rounded">hive_metastore</code>{' '}
              catalog.
            </p>
            <p>
              <strong className="text-slate-300">Why migrate?</strong> Unity Catalog provides
              fine-grained access control, data lineage, auditing, and cross-workspace sharing —
              features not available in HMS.
            </p>
            <p>
              <strong className="text-slate-300">What we need:</strong>
            </p>
            <ul className="list-disc list-inside space-y-1 ml-2">
              <li>
                <strong className="text-slate-300">Workspace URL</strong> — the hostname of your
                Databricks workspace
              </li>
              <li>
                <strong className="text-slate-300">SQL Warehouse ID</strong> — used to run
                discovery queries against{' '}
                <code className="text-orange-400 bg-slate-700 px-1 rounded">
                  information_schema
                </code>
              </li>
              <li>
                <strong className="text-slate-300">Personal Access Token</strong> — authenticates
                API and SQL calls; requires{' '}
                <code className="text-orange-400 bg-slate-700 px-1 rounded">
                  CAN USE
                </code>{' '}
                on the warehouse
              </li>
            </ul>
          </div>
        )}
      </Card>
    </div>
  );
}
