import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { WizardProvider, useWizard } from './context/WizardContext';
import StepProgressBar from './components/layout/StepProgressBar';
import Button from './components/ui/Button';
import Step1_HMSConnect from './components/wizard-steps/Step1_HMSConnect';
import Step2_AssetDiscovery from './components/wizard-steps/Step2_AssetDiscovery';
import Step3_AssetSelection from './components/wizard-steps/Step3_AssetSelection';
import Step4_UCTarget from './components/wizard-steps/Step4_UCTarget';
import Step5_MappingReview from './components/wizard-steps/Step5_MappingReview';
import Step6_Execute from './components/wizard-steps/Step6_Execute';
import Step7_Summary from './components/wizard-steps/Step7_Summary';

// --- Toast system ---
interface Toast {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

let toastIdCounter = 0;
type ToastListener = (toast: Toast) => void;
const toastListeners: ToastListener[] = [];

export function showToast(type: Toast['type'], message: string) {
  const toast: Toast = { id: ++toastIdCounter, type, message };
  toastListeners.forEach((fn) => fn(toast));
}

function ToastContainer() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    const listener: ToastListener = (t) => {
      setToasts((prev) => [...prev, t]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((x) => x.id !== t.id));
      }, 4000);
    };
    toastListeners.push(listener);
    return () => {
      const idx = toastListeners.indexOf(listener);
      if (idx !== -1) toastListeners.splice(idx, 1);
    };
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-50 flex flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-center gap-2 px-4 py-3 rounded-xl shadow-xl border text-sm font-medium transition-all duration-300 ${
            t.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : t.type === 'error'
              ? 'bg-red-500/10 border-red-500/30 text-red-300'
              : 'bg-blue-500/10 border-blue-500/30 text-blue-300'
          }`}
        >
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}

// --- Step labels ---
const STEP_LABELS = [
  'HMS Connect',
  'Discover Assets',
  'Select Assets',
  'UC Target',
  'Map & Review',
  'Execute',
  'Summary',
];

// --- Can advance logic ---
function useCanAdvance() {
  const { state } = useWizard();
  const s = state.currentStep;

  if (s === 1) return state.hmsConnected;
  if (s === 2) return state.discoveryResult !== null;
  if (s === 3) {
    return (
      state.selectedAssets.tables.length +
        state.selectedAssets.views.length +
        state.selectedAssets.functions.length >
      0
    );
  }
  if (s === 4) return state.ucConnected && state.targetCatalog.trim() !== '';
  if (s === 5) return true;
  // Steps 6 and 7 have no "Next" button
  return false;
}

// --- Main wizard shell ---
function WizardShell() {
  const { state, setStep } = useWizard();
  const canAdvance = useCanAdvance();
  const step = state.currentStep;

  function goBack() {
    if (step > 1) setStep(step - 1);
  }

  function goNext() {
    if (canAdvance && step < 5) setStep(step + 1);
    else if (step === 5) setStep(6);
  }

  const showNav = step <= 5;

  const stepComponents: Record<number, React.ReactNode> = {
    1: <Step1_HMSConnect />,
    2: <Step2_AssetDiscovery />,
    3: <Step3_AssetSelection />,
    4: <Step4_UCTarget />,
    5: <Step5_MappingReview />,
    6: <Step6_Execute />,
    7: <Step7_Summary />,
  };

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col">
      {/* Header */}
      <header className="bg-slate-900/80 backdrop-blur border-b border-slate-800 sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-gradient-to-br from-orange-500 to-red-600 shadow-lg shadow-orange-900/40">
              <Sparkles size={18} className="text-white" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-100 leading-tight">Migration Factory</p>
              <p className="text-xs text-slate-500 leading-tight">
                Hive Metastore → Unity Catalog
              </p>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
            <span className="text-orange-400 font-medium">{STEP_LABELS[step - 1]}</span>
            <span>·</span>
            <span>Step {step} of 7</span>
          </div>
        </div>

        {/* Progress bar in header */}
        <div className="max-w-5xl mx-auto px-6 pb-2">
          <StepProgressBar currentStep={step} />
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 max-w-5xl mx-auto w-full px-6 py-8">
        {/* Step heading */}
        <div className="mb-6">
          <h1 className="text-xl font-bold text-slate-100">
            {step === 1 && 'Connect to Hive Metastore'}
            {step === 2 && 'Discover Assets'}
            {step === 3 && 'Select Assets to Migrate'}
            {step === 4 && 'Configure Unity Catalog Target'}
            {step === 5 && 'Review Mapping & Options'}
            {step === 6 && 'Execute Migration'}
            {step === 7 && 'Migration Report'}
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            {step === 1 && 'Provide your Databricks workspace credentials to connect to the legacy Hive Metastore.'}
            {step === 2 && 'Scan your Hive Metastore to discover all databases, tables, views, and functions.'}
            {step === 3 && 'Choose which assets to include in the migration.'}
            {step === 4 && 'Connect to your Unity Catalog workspace and choose the target catalog.'}
            {step === 5 && 'Review schema mappings and configure migration behavior.'}
            {step === 6 && 'Run the migration and monitor progress in real time.'}
            {step === 7 && 'Review the results of your migration.'}
          </p>
        </div>

        {/* Current step */}
        {stepComponents[step]}
      </main>

      {/* Navigation footer */}
      {showNav && (
        <footer className="sticky bottom-0 bg-slate-900/95 backdrop-blur border-t border-slate-800 z-30">
          <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
            <Button
              variant="ghost"
              size="md"
              onClick={goBack}
              disabled={step === 1}
            >
              <ChevronLeft size={16} />
              Back
            </Button>

            <div className="flex items-center gap-3">
              {!canAdvance && step <= 5 && (
                <p className="text-xs text-slate-500">
                  {step === 1 && 'Test HMS connection to continue'}
                  {step === 2 && 'Scan your metastore to continue'}
                  {step === 3 && 'Select at least one asset to continue'}
                  {step === 4 && 'Connect to UC and choose a catalog to continue'}
                </p>
              )}
              <Button
                variant="primary"
                size="md"
                onClick={goNext}
                disabled={!canAdvance}
              >
                {step === 5 ? (
                  <>
                    {state.migrationOptions.dryRun ? 'Review & Dry Run' : 'Review & Execute'}
                    <ChevronRight size={16} />
                  </>
                ) : (
                  <>
                    Next
                    <ChevronRight size={16} />
                  </>
                )}
              </Button>
            </div>
          </div>
        </footer>
      )}

      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <WizardProvider>
      <WizardShell />
    </WizardProvider>
  );
}
