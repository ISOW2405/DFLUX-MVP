import type {
  ConnectionTestResult,
  ConnectorAdapter,
  ConnectorCredentials,
  FieldDefinition,
  PushResult,
} from '@/core/connector.interface';
import type { EntityType, PivotEntityMap } from '@/core/pivot-schema';
import {
  mapPivotCustomerToSage,
  mapPivotOrderToSage,
  mapPivotProductToSage,
  mapSageArticleToPivot,
  mapSageCustomerToPivot,
  mapSageDocumentToPivot,
  type Sage100Credentials,
  type SageArticleRecord,
  type SageCustomerRecord,
  type SageDocumentRecord,
} from './mapper';

const ENDPOINTS: Record<EntityType, { pull: string; push: string }> = {
  customer: {
    pull: '/api/v1/tiers/clients',
    push: '/api/v1/tiers/clients',
  },
  product: {
    pull: '/api/v1/articles',
    push: '/api/v1/articles',
  },
  order: {
    pull: '/api/v1/documents/ventes',
    push: '/api/v1/documents/ventes',
  },
};

export class Sage100PpiConnector implements ConnectorAdapter {
  readonly id = 'sage100-ppi';
  readonly displayName: string;
  readonly category = 'erp' as const;

  private readonly creds: Sage100Credentials;

  constructor(displayName: string, credentials: ConnectorCredentials) {
    this.displayName = displayName || 'Sage 100c (PPI)';
    const baseUrl = String(credentials.baseUrl ?? '').replace(/\/+$/, '');
    if (!baseUrl) {
      throw new Error(
        'L’adresse du service Webservices 100 (baseUrl) est obligatoire pour Sage 100c.'
      );
    }

    this.creds = {
      baseUrl,
      companyCode:
        typeof credentials.companyCode === 'string'
          ? credentials.companyCode
          : undefined,
      apiKey:
        typeof credentials.apiKey === 'string' ? credentials.apiKey : undefined,
      username:
        typeof credentials.username === 'string'
          ? credentials.username
          : undefined,
      password:
        typeof credentials.password === 'string'
          ? credentials.password
          : undefined,
      sessionId:
        typeof credentials.sessionId === 'string'
          ? credentials.sessionId
          : undefined,
      timeoutMs:
        typeof credentials.timeoutMs === 'number'
          ? credentials.timeoutMs
          : 15_000,
    };
  }

  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    };

    if (this.creds.apiKey) {
      headers.Authorization = `Bearer ${this.creds.apiKey}`;
      headers['X-API-Key'] = this.creds.apiKey;
    } else if (this.creds.username && this.creds.password) {
      const token = Buffer.from(
        `${this.creds.username}:${this.creds.password}`,
        'utf8'
      ).toString('base64');
      headers.Authorization = `Basic ${token}`;
    }

    if (this.creds.sessionId) {
      headers['X-Session-Id'] = this.creds.sessionId;
    }
    if (this.creds.companyCode) {
      headers['X-Sage-Company'] = this.creds.companyCode;
    }

    return headers;
  }

  private async requestJson<T>(path: string, init?: RequestInit): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      this.creds.timeoutMs ?? 15_000
    );

    try {
      const response = await fetch(`${this.creds.baseUrl}${path}`, {
        ...init,
        headers: {
          ...this.buildHeaders(),
          ...(init?.headers ?? {}),
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        const text = await response.text().catch(() => '');
        throw new Error(
          `Sage 100c a répondu ${response.status}${text ? ` : ${text.slice(0, 180)}` : ''}`
        );
      }

      return (await response.json()) as T;
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error(
          'Délai dépassé lors de l’appel à Sage 100c. Vérifiez l’accès réseau.'
        );
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  async testConnection(): Promise<ConnectionTestResult> {
    const startedAt = Date.now();
    try {
      const query = this.creds.companyCode
        ? `?company=${encodeURIComponent(this.creds.companyCode)}`
        : '';
      await this.requestJson<unknown>(`/api/v1/health${query}`, {
        method: 'GET',
      });

      return {
        success: true,
        message: `Connexion validée avec ${this.displayName}.`,
        latencyMs: Date.now() - startedAt,
      };
    } catch (error) {
      return {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : 'Impossible de joindre Sage 100c.',
        latencyMs: Date.now() - startedAt,
      };
    }
  }

  async pull<T extends EntityType>(
    entityType: T,
    sinceDate?: Date
  ): Promise<PivotEntityMap[T][]> {
    const params = new URLSearchParams();
    if (this.creds.companyCode) params.set('company', this.creds.companyCode);
    if (sinceDate) params.set('updatedSince', sinceDate.toISOString());

    const qs = params.toString() ? `?${params.toString()}` : '';
    const payload = await this.requestJson<
      unknown[] | { items?: unknown[]; data?: unknown[] }
    >(`${ENDPOINTS[entityType].pull}${qs}`, { method: 'GET' });

    const records = Array.isArray(payload)
      ? payload
      : payload.items ?? payload.data ?? [];

    if (entityType === 'customer') {
      return (records as SageCustomerRecord[]).map(
        mapSageCustomerToPivot
      ) as PivotEntityMap[T][];
    }
    if (entityType === 'product') {
      return (records as SageArticleRecord[]).map(
        mapSageArticleToPivot
      ) as PivotEntityMap[T][];
    }
    return (records as SageDocumentRecord[]).map(
      mapSageDocumentToPivot
    ) as PivotEntityMap[T][];
  }

  async push<T extends EntityType>(
    entityType: T,
    data: PivotEntityMap[T][]
  ): Promise<PushResult[]> {
    const results: PushResult[] = [];

    for (const item of data) {
      try {
        let body: unknown;
        let reference: string | undefined;

        if (entityType === 'customer') {
          const sageCustomer = mapPivotCustomerToSage(
            item as PivotEntityMap['customer']
          );
          reference = sageCustomer.CT_Num;
          body = sageCustomer;
        } else if (entityType === 'product') {
          const sageArticle = mapPivotProductToSage(
            item as PivotEntityMap['product']
          );
          reference = sageArticle.AR_Ref;
          body = sageArticle;
        } else {
          const sageDoc = mapPivotOrderToSage(item as PivotEntityMap['order']);
          reference = sageDoc.DO_Piece;
          body = sageDoc;
        }

        const query = this.creds.companyCode
          ? `?company=${encodeURIComponent(this.creds.companyCode)}`
          : '';

        await this.requestJson<unknown>(`${ENDPOINTS[entityType].push}${query}`, {
          method: 'POST',
          body: JSON.stringify(body),
        });

        results.push({ externalId: item.externalId, reference, success: true });
      } catch (error) {
        results.push({
          externalId: item.externalId,
          reference:
            'reference' in item && typeof item.reference === 'string'
              ? item.reference
              : undefined,
          success: false,
          errorMessage:
            error instanceof Error
              ? error.message
              : 'Erreur lors de l’écriture dans Sage 100c.',
        });
      }
    }

    return results;
  }

  async getFieldSchema(entityType: EntityType): Promise<FieldDefinition[]> {
    if (entityType === 'customer') {
      return [
        { key: 'CT_Num', label: 'Code client comptable', type: 'string', required: true, example: 'CATELIER' },
        { key: 'CT_Intitule', label: 'Nom ou raison sociale', type: 'string', required: true },
        { key: 'CT_Email', label: 'Adresse e-mail', type: 'string', required: false },
        { key: 'CT_Siret', label: 'Numéro SIRET', type: 'string', required: false },
      ];
    }
    if (entityType === 'product') {
      return [
        { key: 'AR_Ref', label: 'Référence article', type: 'string', required: true, example: 'LAMPE-IND-01' },
        { key: 'AR_Design', label: 'Désignation article', type: 'string', required: true },
        { key: 'AR_PrixVen', label: 'Prix de vente HT', type: 'number', required: true },
        { key: 'stockDisponible', label: 'Stock disponible', type: 'number', required: false },
      ];
    }
    return [
      { key: 'DO_Piece', label: 'Numéro de pièce', type: 'string', required: true, example: 'BC260042' },
      { key: 'DO_Tiers', label: 'Code client comptable (CT_Num)', type: 'string', required: true },
      { key: 'DO_TotalHT', label: 'Montant total HT', type: 'number', required: true },
      { key: 'DO_TotalTTC', label: 'Montant total TTC', type: 'number', required: true },
    ];
  }
}
