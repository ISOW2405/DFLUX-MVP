import type { EntityType, PivotEntityMap } from './pivot-schema';

export interface FieldDefinition {
  key: string;
  label: string;
  description?: string;
  type: 'string' | 'number' | 'boolean' | 'date' | 'enum';
  required: boolean;
  example?: string;
}

export interface ConnectionTestResult {
  success: boolean;
  message: string;
  latencyMs?: number;
}

export interface PushResult {
  externalId: string;
  reference?: string;
  success: boolean;
  errorMessage?: string;
}

export interface ConnectorCredentials {
  baseUrl?: string;
  apiKey?: string;
  username?: string;
  password?: string;
  accessToken?: string;
  refreshToken?: string;
  [key: string]: unknown;
}

export interface ConnectorAdapter {
  readonly id: string;
  readonly displayName: string;
  readonly category: 'ecommerce' | 'crm' | 'pim' | 'erp';

  testConnection(): Promise<ConnectionTestResult>;

  pull<T extends EntityType>(
    entityType: T,
    sinceDate?: Date
  ): Promise<PivotEntityMap[T][]>;

  push<T extends EntityType>(
    entityType: T,
    data: PivotEntityMap[T][]
  ): Promise<PushResult[]>;

  getFieldSchema(entityType: EntityType): Promise<FieldDefinition[]>;
}
