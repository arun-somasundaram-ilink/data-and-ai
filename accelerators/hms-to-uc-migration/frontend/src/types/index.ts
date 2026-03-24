export interface HMSConnection {
  host: string;
  warehouseId: string;
  token: string;
}

export interface UCConnection {
  workspaceUrl: string;
  token: string;
}

export type TableType = 'MANAGED' | 'EXTERNAL' | 'VIEW';
export type TableFormat = 'DELTA' | 'PARQUET' | 'ORC' | 'CSV' | 'JSON' | 'AVRO' | 'OTHER';
export type MigrationStrategy = 'SYNC' | 'CLONE' | 'CTAS' | 'CONVERT_AND_SYNC' | 'VIEW_RECREATE' | 'FUNCTION_RECREATE';
export type MigrationStatus = 'PENDING' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'SKIPPED' | 'DRY_RUN';

export interface HMSDatabase {
  name: string;
  table_count: number;
  view_count: number;
  function_count: number;
}

export interface HMSTable {
  database: string;
  name: string;
  table_type: TableType;
  data_format: TableFormat;
  location?: string;
  is_partitioned: boolean;
  partition_columns: string[];
}

export interface HMSView {
  database: string;
  name: string;
}

export interface HMSFunction {
  database: string;
  name: string;
}

export interface DiscoveryResult {
  databases: HMSDatabase[];
  tables: HMSTable[];
  views: HMSView[];
  functions: HMSFunction[];
}

export interface SelectedAssets {
  databases: string[];
  tables: string[];
  views: string[];
  functions: string[];
}

export interface DatabaseMapping {
  sourceDatabase: string;
  targetSchema: string;
}

export interface MigrationOptions {
  dryRun: boolean;
  autoConvertToDelta: boolean;
  preferCloneForManaged: boolean;
  createMissingSchemas: boolean;
}

export interface MigrationStep {
  id: string;
  asset_type: string;
  source: string;
  target: string;
  strategy: MigrationStrategy;
  status: MigrationStatus;
  message?: string;
  sql?: string;
}

export interface MigrationEvent {
  type: 'phase' | 'start' | 'step_start' | 'step_done' | 'complete' | 'error' | 'info' | 'warning' | 'done';
  job_id?: string;
  phase?: string;
  message?: string;
  step_id?: string;
  asset?: string;
  target?: string;
  strategy?: string;
  sql?: string;
  status?: string;
  completed?: number;
  failed?: number;
  total?: number;
  dry_run?: boolean;
}

export interface WizardState {
  currentStep: number;
  hmsConnection: HMSConnection | null;
  hmsConnected: boolean;
  discoveryResult: DiscoveryResult | null;
  selectedAssets: SelectedAssets;
  ucConnection: UCConnection | null;
  ucConnected: boolean;
  targetCatalog: string;
  createNewCatalog: boolean;
  existingCatalogs: string[];
  databaseMappings: DatabaseMapping[];
  migrationOptions: MigrationOptions;
  migrationEvents: MigrationEvent[];
  migrationComplete: boolean;
  finalStats: { completed: number; failed: number; total: number } | null;
}
