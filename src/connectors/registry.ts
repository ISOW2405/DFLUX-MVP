import type {
  ConnectorAdapter,
  ConnectorCredentials,
} from '@/core/connector.interface';
import { MockDemoConnector } from './mock-demo';
import { Sage100PpiConnector } from './sage100-ppi';

export interface ConnectorFactoryInput {
  connectorKey: string;
  displayName: string;
  credentials: ConnectorCredentials;
}

export function createConnectorAdapter(
  input: ConnectorFactoryInput
): ConnectorAdapter {
  switch (input.connectorKey) {
    case 'mock-demo':
      return new MockDemoConnector(
        input.displayName,
        input.credentials.role === 'erp' ? 'erp' : 'ecommerce'
      );

    case 'sage100-ppi':
      return new Sage100PpiConnector(input.displayName, input.credentials);

    default:
      throw new Error(`Connecteur non pris en charge : ${input.connectorKey}`);
  }
}
