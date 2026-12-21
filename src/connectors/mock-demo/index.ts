import type {
  ConnectionTestResult,
  ConnectorAdapter,
  FieldDefinition,
  PushResult,
} from '@/core/connector.interface';
import type {
  Customer,
  EntityType,
  Order,
  PivotEntityMap,
  Product,
} from '@/core/pivot-schema';

export class MockDemoConnector implements ConnectorAdapter {
  readonly id = 'mock-demo';
  readonly displayName: string;
  readonly category: 'ecommerce' | 'erp';

  constructor(name = 'Boutique Démo', category: 'ecommerce' | 'erp' = 'ecommerce') {
    this.displayName = name;
    this.category = category;
  }

  async testConnection(): Promise<ConnectionTestResult> {
    return {
      success: true,
      message: `Connexion établie avec ${this.displayName}.`,
      latencyMs: 42,
    };
  }

  async pull<T extends EntityType>(
    entityType: T
  ): Promise<PivotEntityMap[T][]> {
    if (entityType === 'customer') {
      const data: Customer[] = [
        {
          externalId: 'CUST-101',
          type: 'B2B',
          companyName: 'Atelier Lumière SAS',
          email: 'contact@atelier-lumiere.fr',
          isActive: true,
          billingAddress: {
            street1: '12 Rue des Artisans',
            city: 'Lyon',
            zipCode: '69001',
            countryCode: 'FR',
          },
        },
      ];
      return data as PivotEntityMap[T][];
    }

    if (entityType === 'product') {
      const data: Product[] = [
        {
          externalId: 'PROD-201',
          sku: 'LAMPE-IND-01',
          name: 'Lampe industrielle laiton',
          priceExclTax: 89.5,
          taxRate: 20,
          currency: 'EUR',
          stockQuantity: 14,
          isActive: true,
        },
      ];
      return data as PivotEntityMap[T][];
    }

    const orders: Order[] = [
      {
        externalId: 'ORD-5001',
        reference: 'CMD-2026-0042',
        documentType: 'order',
        status: 'confirmed',
        customerExternalId: 'CUST-101',
        customerEmail: 'contact@atelier-lumiere.fr',
        currency: 'EUR',
        totalExclTax: 179.0,
        totalTax: 35.8,
        totalInclTax: 214.8,
        shippingExclTax: 0,
        orderDate: new Date().toISOString(),
        billingAddress: {
          street1: '12 Rue des Artisans',
          city: 'Lyon',
          zipCode: '69001',
          countryCode: 'FR',
        },
        shippingAddress: {
          street1: '12 Rue des Artisans',
          city: 'Lyon',
          zipCode: '69001',
          countryCode: 'FR',
        },
        lines: [
          {
            productSku: 'LAMPE-IND-01',
            productName: 'Lampe industrielle laiton',
            quantity: 2,
            unitPriceExclTax: 89.5,
            taxRate: 20,
            discountAmount: 0,
            totalExclTax: 179.0,
          },
        ],
      },
    ];
    return orders as PivotEntityMap[T][];
  }

  async push<T extends EntityType>(
    _entityType: T,
    data: PivotEntityMap[T][]
  ): Promise<PushResult[]> {
    return data.map((item) => ({
      externalId: item.externalId,
      success: true,
    }));
  }

  async getFieldSchema(entityType: EntityType): Promise<FieldDefinition[]> {
    const schemas: Record<EntityType, FieldDefinition[]> = {
      customer: [
        { key: 'email', label: 'Adresse e-mail', type: 'string', required: true },
        { key: 'companyName', label: 'Nom de la société', type: 'string', required: false },
      ],
      product: [
        { key: 'sku', label: 'Référence article', type: 'string', required: true },
        { key: 'stockQuantity', label: 'Stock disponible', type: 'number', required: true },
      ],
      order: [
        { key: 'reference', label: 'Numéro de commande', type: 'string', required: true },
        { key: 'totalInclTax', label: 'Total TTC', type: 'number', required: true },
      ],
    };
    return schemas[entityType];
  }
}
