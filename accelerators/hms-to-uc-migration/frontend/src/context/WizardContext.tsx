import React, { createContext, useContext, useReducer, ReactNode } from 'react';
import {
  WizardState,
  HMSConnection,
  UCConnection,
  DiscoveryResult,
  SelectedAssets,
  DatabaseMapping,
  MigrationOptions,
  MigrationEvent,
} from '../types';

const initialState: WizardState = {
  currentStep: 1,
  hmsConnection: null,
  hmsConnected: false,
  discoveryResult: null,
  selectedAssets: { databases: [], tables: [], views: [], functions: [] },
  ucConnection: null,
  ucConnected: false,
  targetCatalog: '',
  createNewCatalog: true,
  existingCatalogs: [],
  databaseMappings: [],
  migrationOptions: {
    dryRun: false,
    autoConvertToDelta: true,
    preferCloneForManaged: true,
    createMissingSchemas: true,
  },
  migrationEvents: [],
  migrationComplete: false,
  finalStats: null,
};

type Action =
  | { type: 'SET_STEP'; payload: number }
  | { type: 'SET_HMS_CONNECTION'; payload: HMSConnection }
  | { type: 'SET_HMS_CONNECTED'; payload: boolean }
  | { type: 'SET_DISCOVERY_RESULT'; payload: DiscoveryResult }
  | { type: 'SET_SELECTED_ASSETS'; payload: SelectedAssets }
  | { type: 'SET_UC_CONNECTION'; payload: UCConnection }
  | { type: 'SET_UC_CONNECTED'; payload: boolean }
  | { type: 'SET_TARGET_CATALOG'; payload: string }
  | { type: 'SET_CREATE_NEW_CATALOG'; payload: boolean }
  | { type: 'SET_EXISTING_CATALOGS'; payload: string[] }
  | { type: 'SET_DATABASE_MAPPINGS'; payload: DatabaseMapping[] }
  | { type: 'SET_MIGRATION_OPTIONS'; payload: MigrationOptions }
  | { type: 'ADD_MIGRATION_EVENT'; payload: MigrationEvent }
  | { type: 'SET_MIGRATION_COMPLETE'; payload: boolean }
  | { type: 'SET_FINAL_STATS'; payload: { completed: number; failed: number; total: number } }
  | { type: 'RESET_WIZARD' };

function wizardReducer(state: WizardState, action: Action): WizardState {
  switch (action.type) {
    case 'SET_STEP':
      return { ...state, currentStep: action.payload };
    case 'SET_HMS_CONNECTION':
      return { ...state, hmsConnection: action.payload };
    case 'SET_HMS_CONNECTED':
      return { ...state, hmsConnected: action.payload };
    case 'SET_DISCOVERY_RESULT':
      return { ...state, discoveryResult: action.payload };
    case 'SET_SELECTED_ASSETS':
      return { ...state, selectedAssets: action.payload };
    case 'SET_UC_CONNECTION':
      return { ...state, ucConnection: action.payload };
    case 'SET_UC_CONNECTED':
      return { ...state, ucConnected: action.payload };
    case 'SET_TARGET_CATALOG':
      return { ...state, targetCatalog: action.payload };
    case 'SET_CREATE_NEW_CATALOG':
      return { ...state, createNewCatalog: action.payload };
    case 'SET_EXISTING_CATALOGS':
      return { ...state, existingCatalogs: action.payload };
    case 'SET_DATABASE_MAPPINGS':
      return { ...state, databaseMappings: action.payload };
    case 'SET_MIGRATION_OPTIONS':
      return { ...state, migrationOptions: action.payload };
    case 'ADD_MIGRATION_EVENT':
      return { ...state, migrationEvents: [...state.migrationEvents, action.payload] };
    case 'SET_MIGRATION_COMPLETE':
      return { ...state, migrationComplete: action.payload };
    case 'SET_FINAL_STATS':
      return { ...state, finalStats: action.payload };
    case 'RESET_WIZARD':
      return { ...initialState };
    default:
      return state;
  }
}

interface WizardContextValue {
  state: WizardState;
  setStep: (step: number) => void;
  setHMSConnection: (conn: HMSConnection) => void;
  setHMSConnected: (connected: boolean) => void;
  setDiscoveryResult: (result: DiscoveryResult) => void;
  setSelectedAssets: (assets: SelectedAssets) => void;
  setUCConnection: (conn: UCConnection) => void;
  setUCConnected: (connected: boolean) => void;
  setTargetCatalog: (catalog: string) => void;
  setCreateNewCatalog: (create: boolean) => void;
  setExistingCatalogs: (catalogs: string[]) => void;
  setDatabaseMappings: (mappings: DatabaseMapping[]) => void;
  setMigrationOptions: (options: MigrationOptions) => void;
  addMigrationEvent: (event: MigrationEvent) => void;
  setMigrationComplete: (complete: boolean) => void;
  setFinalStats: (stats: { completed: number; failed: number; total: number }) => void;
  resetWizard: () => void;
}

const WizardContext = createContext<WizardContextValue | null>(null);

export function WizardProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(wizardReducer, initialState);

  const value: WizardContextValue = {
    state,
    setStep: (step) => dispatch({ type: 'SET_STEP', payload: step }),
    setHMSConnection: (conn) => dispatch({ type: 'SET_HMS_CONNECTION', payload: conn }),
    setHMSConnected: (connected) => dispatch({ type: 'SET_HMS_CONNECTED', payload: connected }),
    setDiscoveryResult: (result) => dispatch({ type: 'SET_DISCOVERY_RESULT', payload: result }),
    setSelectedAssets: (assets) => dispatch({ type: 'SET_SELECTED_ASSETS', payload: assets }),
    setUCConnection: (conn) => dispatch({ type: 'SET_UC_CONNECTION', payload: conn }),
    setUCConnected: (connected) => dispatch({ type: 'SET_UC_CONNECTED', payload: connected }),
    setTargetCatalog: (catalog) => dispatch({ type: 'SET_TARGET_CATALOG', payload: catalog }),
    setCreateNewCatalog: (create) => dispatch({ type: 'SET_CREATE_NEW_CATALOG', payload: create }),
    setExistingCatalogs: (catalogs) => dispatch({ type: 'SET_EXISTING_CATALOGS', payload: catalogs }),
    setDatabaseMappings: (mappings) => dispatch({ type: 'SET_DATABASE_MAPPINGS', payload: mappings }),
    setMigrationOptions: (options) => dispatch({ type: 'SET_MIGRATION_OPTIONS', payload: options }),
    addMigrationEvent: (event) => dispatch({ type: 'ADD_MIGRATION_EVENT', payload: event }),
    setMigrationComplete: (complete) => dispatch({ type: 'SET_MIGRATION_COMPLETE', payload: complete }),
    setFinalStats: (stats) => dispatch({ type: 'SET_FINAL_STATS', payload: stats }),
    resetWizard: () => dispatch({ type: 'RESET_WIZARD' }),
  };

  return <WizardContext.Provider value={value}>{children}</WizardContext.Provider>;
}

export function useWizard(): WizardContextValue {
  const ctx = useContext(WizardContext);
  if (!ctx) throw new Error('useWizard must be used within WizardProvider');
  return ctx;
}
