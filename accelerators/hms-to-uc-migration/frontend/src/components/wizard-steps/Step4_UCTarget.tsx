import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, Info, ShieldCheck, Wifi } from 'lucide-react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Input from '../ui/Input';
import { useWizard } from '../../context/WizardContext';
import { testUCConnection, listUCCatalogs, createUCCatalog } from '../../api';

export default function Step4_UCTarget() {
  const {
    state,
    setUCConnection,
    setUCConnected,
    setTargetCatalog,
    setCreateNewCatalog,
    setExistingCatalogs,
  } = useWizard();

  const [workspaceUrl, setWorkspaceUrl] = useState(state.ucConnection?.workspaceUrl ?? '');
  const [token, setToken] = useState(state.ucConnection?.token ?? '');
  const [connLoading, setConnLoading] = useState(false);
  const [connError, setConnError] = useState<string | null>(null);

  const [newCatalogName, setNewCatalogName] = useState(state.targetCatalog ?? '');
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogSuccess, setCatalogSuccess] = useState(false);

  async function handleTestConnection() {
    setConnError(null);
    setConnLoading(true);
    try {
      await testUCConnection({ workspace_url: workspaceUrl, token });
      setUCConnection({ workspaceUrl, token });
      setUCConnected(true);
      // Fetch existing catalogs
      try {
        const res = await listUCCatalogs({ workspace_url: workspaceUrl, token });
        setExistingCatalogs(res.catalogs ?? []);
      } catch {
        setExistingCatalogs([]);
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
        'Connection failed. Please verify your workspace URL and token.';
      setConnError(msg);
      setUCConnected(false);
    } finally {
      setConnLoading(false);
    }
  }

  async function handleCreateCatalog() {
    if (!state.ucConnection || !newCatalogName.trim()) return;
    setCatalogError(null);
    setCatalogSuccess(false);
    setCatalogLoading(true);
    try {
      await createUCCatalog({
        workspace_url: state.ucConnection.workspaceUrl,
        token: state.ucConnection.token,
        catalog_name: newCatalogName.trim(),
      });
      setTargetCatalog(newCatalogName.trim());
      setCatalogSuccess(true);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
        'Failed to create catalog.';
      setCatalogError(msg);
    } finally {
      setCatalogLoading(false);
    }
  }

  const canTest = workspaceUrl.trim() !== '' && token.trim() !== '';

  return (
    <div className="flex flex-col gap-5">
      {/* Info */}
      <Card className="border-blue-500/20 bg-blue-500/5">
        <div className="flex gap-3">
          <Info size={18} className="text-blue-400 mt-0.5 shrink-0" />
          <p className="text-sm text-slate-400">
            Connect to the <strong className="text-slate-300">Unity Catalog</strong> workspace where
            your migrated assets will land. This can be the same workspace or a different one.
          </p>
        </div>
      </Card>

      {/* UC Connection */}
      <Card
        title="Unity Catalog Workspace"
        subtitle="Provide credentials to your UC-enabled workspace"
      >
        <div className="flex flex-col gap-4">
          <Input
            label="UC Workspace URL"
            placeholder="https://adb-xxxxx.azuredatabricks.net"
            value={workspaceUrl}
            onChange={setWorkspaceUrl}
            helper="Include https:// prefix"
          />
          <Input
            label="Personal Access Token"
            placeholder="dapi••••••••••••••••"
            value={token}
            onChange={setToken}
            type="password"
            helper="Must have CREATE CATALOG privilege or be a metastore admin"
          />

          {connError && (
            <div className="flex items-start gap-2 p-3 bg-red-500/10 border border-red-500/25 rounded-lg">
              <ShieldCheck size={16} className="text-red-400 mt-0.5 shrink-0" />
              <p className="text-sm text-red-400">{connError}</p>
            </div>
          )}

          {state.ucConnected && (
            <div className="flex items-center gap-2 p-3 bg-emerald-500/10 border border-emerald-500/25 rounded-lg">
              <CheckCircle2 size={16} className="text-emerald-400" />
              <p className="text-sm text-emerald-400 font-medium">
                Connected to Unity Catalog workspace
              </p>
            </div>
          )}

          <div className="flex justify-end">
            <Button onClick={handleTestConnection} loading={connLoading} disabled={!canTest}>
              <Wifi size={15} />
              {connLoading ? 'Connecting...' : state.ucConnected ? 'Re-test Connection' : 'Test Connection'}
            </Button>
          </div>
        </div>
      </Card>

      {/* Target catalog — shown only after connection */}
      {state.ucConnected && (
        <Card title="Target Catalog" subtitle="Choose where to migrate your assets">
          <div className="flex flex-col gap-5">
            {/* Radio: new vs existing */}
            <div className="flex flex-col gap-3">
              <label className="flex items-start gap-3 cursor-pointer group">
                <div
                  className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center transition-colors ${
                    state.createNewCatalog
                      ? 'border-orange-500 bg-orange-500'
                      : 'border-slate-500 bg-transparent'
                  }`}
                  onClick={() => setCreateNewCatalog(true)}
                >
                  {state.createNewCatalog && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                </div>
                <div onClick={() => setCreateNewCatalog(true)}>
                  <p className="text-sm font-medium text-slate-200">Create new catalog</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Create a new catalog in Unity Catalog for migrated assets
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-3 cursor-pointer group">
                <div
                  className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center transition-colors ${
                    !state.createNewCatalog
                      ? 'border-orange-500 bg-orange-500'
                      : 'border-slate-500 bg-transparent'
                  }`}
                  onClick={() => setCreateNewCatalog(false)}
                >
                  {!state.createNewCatalog && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                </div>
                <div onClick={() => setCreateNewCatalog(false)}>
                  <p className="text-sm font-medium text-slate-200">Use existing catalog</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Select from catalogs already present in your Unity Catalog metastore
                  </p>
                </div>
              </label>
            </div>

            {/* New catalog form */}
            {state.createNewCatalog && (
              <div className="flex flex-col gap-3 border-t border-slate-700 pt-4">
                <Input
                  label="New Catalog Name"
                  placeholder="my_migration_catalog"
                  value={newCatalogName}
                  onChange={(v) => {
                    setNewCatalogName(v);
                    setCatalogSuccess(false);
                    if (!catalogSuccess) setTargetCatalog(v);
                  }}
                  helper="Lowercase letters, numbers, and underscores only"
                />

                {catalogError && (
                  <p className="text-sm text-red-400">{catalogError}</p>
                )}

                {catalogSuccess && (
                  <div className="flex items-center gap-2 p-3 bg-emerald-500/10 border border-emerald-500/25 rounded-lg">
                    <CheckCircle2 size={16} className="text-emerald-400" />
                    <p className="text-sm text-emerald-400">
                      Catalog <strong>{state.targetCatalog}</strong> created successfully
                    </p>
                  </div>
                )}

                <div className="flex gap-3">
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setTargetCatalog(newCatalogName.trim());
                      setCatalogSuccess(true);
                    }}
                    disabled={!newCatalogName.trim()}
                  >
                    Use This Name
                  </Button>
                  <Button
                    onClick={handleCreateCatalog}
                    loading={catalogLoading}
                    disabled={!newCatalogName.trim()}
                    variant="primary"
                  >
                    Create Catalog in UC
                  </Button>
                </div>
              </div>
            )}

            {/* Existing catalog dropdown */}
            {!state.createNewCatalog && (
              <div className="flex flex-col gap-3 border-t border-slate-700 pt-4">
                <label className="text-sm font-medium text-slate-300">Select Catalog</label>
                <div className="relative">
                  <select
                    value={state.targetCatalog}
                    onChange={(e) => setTargetCatalog(e.target.value)}
                    className="w-full bg-slate-700/60 border border-slate-600 rounded-lg px-3 py-2.5 text-sm text-slate-100 appearance-none focus:outline-none focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500/70"
                  >
                    <option value="" className="bg-slate-800 text-slate-400">
                      -- Select a catalog --
                    </option>
                    {state.existingCatalogs.map((c) => (
                      <option key={c} value={c} className="bg-slate-800">
                        {c}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={15}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                  />
                </div>
                {state.targetCatalog && (
                  <p className="text-xs text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 size={13} />
                    Target: <strong>{state.targetCatalog}</strong>
                  </p>
                )}
              </div>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
