import type {
  Address,
  Customer,
  Order,
  OrderLine,
  Product,
} from '@/core/pivot-schema';

export interface Sage100Credentials {
  baseUrl: string;
  companyCode?: string;
  apiKey?: string;
  username?: string;
  password?: string;
  sessionId?: string;
  timeoutMs?: number;
}

export interface SageCustomerRecord {
  CT_Num: string;
  CT_Intitule: string;
  CT_Type?: number;
  CT_Adresse?: string;
  CT_Complement?: string;
  CT_CodePostal?: string;
  CT_Ville?: string;
  CT_Pays?: string;
  CT_Telephone?: string;
  CT_Email?: string;
  CT_Siret?: string;
  CT_Identifiant?: string;
  CT_Sommeil?: number;
  dateModification?: string;
}

export interface SageArticleRecord {
  AR_Ref: string;
  AR_Design: string;
  AR_CodeBarre?: string;
  AR_PrixVen?: number;
  AR_PoidsNet?: number;
  AR_Sommeil?: number;
  stockDisponible?: number;
  tauxTva?: number;
  dateModification?: string;
}

export interface SageDocumentLineRecord {
  AR_Ref: string;
  DL_Design: string;
  DL_Qte: number;
  DL_PrixUnitaire: number;
  DL_Remise?: number;
  DL_MontantHT: number;
  DL_Taxe1?: number;
}

export interface SageDocumentRecord {
  DO_Domaine?: number;
  DO_Type: number;
  DO_Piece: string;
  DO_Tiers: string;
  DO_Date: string;
  DO_TotalHT: number;
  DO_TotalTTC: number;
  DO_NetAPayer?: number;
  DO_Ref?: string;
  adresseLivraison?: {
    intitule?: string;
    adresse?: string;
    complement?: string;
    codePostal?: string;
    ville?: string;
    pays?: string;
    telephone?: string;
  };
  lignes: SageDocumentLineRecord[];
  dateModification?: string;
}

function normalizeCountryCode(country?: string): string {
  if (!country) return 'FR';
  const trimmed = country.trim().toUpperCase();
  if (trimmed.length === 2) return trimmed;
  if (trimmed.includes('FRANCE')) return 'FR';
  if (trimmed.includes('BELGI')) return 'BE';
  if (trimmed.includes('SUISSE')) return 'CH';
  return 'FR';
}

function toIsoDate(value?: string): string {
  if (!value) return new Date().toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? new Date().toISOString()
    : parsed.toISOString();
}

export function buildSageAccountCode(customer: Customer): string {
  const candidate = customer.accountCode?.trim();
  if (candidate) return candidate.slice(0, 17);
  const base = (customer.companyName || customer.lastName || customer.externalId)
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 12);
  return `C${base || 'WEB'}`.slice(0, 17);
}

export function mapSageCustomerToPivot(raw: SageCustomerRecord): Customer {
  const address: Address | undefined = raw.CT_Adresse
    ? {
        companyName: raw.CT_Intitule,
        street1: raw.CT_Adresse,
        street2: raw.CT_Complement,
        city: raw.CT_Ville || 'Non renseignée',
        zipCode: raw.CT_CodePostal || '00000',
        countryCode: normalizeCountryCode(raw.CT_Pays),
        phone: raw.CT_Telephone,
      }
    : undefined;

  return {
    externalId: raw.CT_Num,
    accountCode: raw.CT_Num,
    type: raw.CT_Siret || raw.CT_Identifiant ? 'B2B' : 'B2C',
    companyName: raw.CT_Intitule,
    email: raw.CT_Email || `${raw.CT_Num.toLowerCase()}@sage-local.invalid`,
    phone: raw.CT_Telephone,
    vatNumber: raw.CT_Identifiant,
    siret: raw.CT_Siret,
    billingAddress: address,
    shippingAddress: address,
    isActive: raw.CT_Sommeil !== 1,
    updatedAt: raw.dateModification ? toIsoDate(raw.dateModification) : undefined,
  };
}

export function mapPivotCustomerToSage(customer: Customer): SageCustomerRecord {
  const ctNum = buildSageAccountCode(customer);
  const addr = customer.billingAddress ?? customer.shippingAddress;
  const fullName =
    customer.companyName ||
    [customer.firstName, customer.lastName].filter(Boolean).join(' ') ||
    customer.email;

  return {
    CT_Num: ctNum,
    CT_Intitule: fullName.slice(0, 69),
    CT_Type: 0,
    CT_Adresse: addr?.street1,
    CT_Complement: addr?.street2,
    CT_CodePostal: addr?.zipCode,
    CT_Ville: addr?.city,
    CT_Pays: addr?.countryCode ?? 'FR',
    CT_Telephone: customer.phone ?? addr?.phone,
    CT_Email: customer.email,
    CT_Siret: customer.siret,
    CT_Identifiant: customer.vatNumber,
    CT_Sommeil: customer.isActive ? 0 : 1,
  };
}

export function mapSageArticleToPivot(raw: SageArticleRecord): Product {
  const priceExclTax = Number(raw.AR_PrixVen ?? 0);
  return {
    externalId: raw.AR_Ref,
    sku: raw.AR_Ref,
    ean13: raw.AR_CodeBarre,
    name: raw.AR_Design,
    priceExclTax: Number.isFinite(priceExclTax) ? priceExclTax : 0,
    taxRate: Number(raw.tauxTva ?? 20),
    currency: 'EUR',
    stockQuantity: Number(raw.stockDisponible ?? 0),
    weightKg: raw.AR_PoidsNet,
    isActive: raw.AR_Sommeil !== 1,
    updatedAt: raw.dateModification ? toIsoDate(raw.dateModification) : undefined,
  };
}

export function mapPivotProductToSage(product: Product): SageArticleRecord {
  return {
    AR_Ref: product.sku.slice(0, 19),
    AR_Design: product.name.slice(0, 69),
    AR_CodeBarre: product.ean13,
    AR_PrixVen: product.priceExclTax,
    AR_PoidsNet: product.weightKg,
    AR_Sommeil: product.isActive ? 0 : 1,
    stockDisponible: product.stockQuantity,
    tauxTva: product.taxRate,
  };
}

function mapSageDocTypeToPivot(doType: number): Order['documentType'] {
  if (doType === 0) return 'quote';
  if (doType === 6) return 'invoice';
  return 'order';
}

function mapPivotDocTypeToSage(docType: Order['documentType']): number {
  if (docType === 'quote') return 0;
  if (docType === 'invoice') return 6;
  return 1;
}

export function mapSageDocumentToPivot(raw: SageDocumentRecord): Order {
  const totalExclTax = Number(raw.DO_TotalHT ?? 0);
  const totalInclTax = Number(raw.DO_TotalTTC ?? totalExclTax);
  const totalTax = Math.max(0, Number((totalInclTax - totalExclTax).toFixed(2)));

  const shippingAddr: Address = {
    companyName: raw.adresseLivraison?.intitule,
    street1: raw.adresseLivraison?.adresse || 'Adresse Sage 100c',
    street2: raw.adresseLivraison?.complement,
    city: raw.adresseLivraison?.ville || 'Non renseignée',
    zipCode: raw.adresseLivraison?.codePostal || '00000',
    countryCode: normalizeCountryCode(raw.adresseLivraison?.pays),
    phone: raw.adresseLivraison?.telephone,
  };

  const lines: OrderLine[] = (raw.lignes ?? []).map((line) => ({
    productSku: line.AR_Ref,
    productName: line.DL_Design,
    quantity: Math.max(0.01, Number(line.DL_Qte || 1)),
    unitPriceExclTax: Number(line.DL_PrixUnitaire ?? 0),
    taxRate: Number(line.DL_Taxe1 ?? 20),
    discountAmount: Number(line.DL_Remise ?? 0),
    totalExclTax: Number(line.DL_MontantHT ?? 0),
  }));

  return {
    externalId: raw.DO_Piece,
    reference: raw.DO_Piece,
    documentType: mapSageDocTypeToPivot(raw.DO_Type),
    status: 'confirmed',
    customerExternalId: raw.DO_Tiers,
    customerAccountCode: raw.DO_Tiers,
    customerEmail: `${raw.DO_Tiers.toLowerCase()}@sage-local.invalid`,
    currency: 'EUR',
    totalExclTax,
    totalTax,
    totalInclTax,
    shippingExclTax: 0,
    orderDate: toIsoDate(raw.DO_Date),
    updatedAt: raw.dateModification ? toIsoDate(raw.dateModification) : undefined,
    billingAddress: shippingAddr,
    shippingAddress: shippingAddr,
    lines:
      lines.length > 0
        ? lines
        : [
            {
              productSku: 'DIVERS',
              productName: 'Ligne Sage 100c',
              quantity: 1,
              unitPriceExclTax: totalExclTax,
              taxRate: 20,
              discountAmount: 0,
              totalExclTax,
            },
          ],
  };
}

export function mapPivotOrderToSage(order: Order): SageDocumentRecord {
  const ctNum = (order.customerAccountCode || order.customerExternalId)
    .toUpperCase()
    .slice(0, 17);

  return {
    DO_Domaine: 0,
    DO_Type: mapPivotDocTypeToSage(order.documentType),
    DO_Piece: order.reference.slice(0, 17),
    DO_Tiers: ctNum,
    DO_Date: order.orderDate.slice(0, 10),
    DO_TotalHT: order.totalExclTax,
    DO_TotalTTC: order.totalInclTax,
    DO_NetAPayer: order.totalInclTax,
    DO_Ref: order.externalId,
    adresseLivraison: {
      intitule: order.shippingAddress.companyName,
      adresse: order.shippingAddress.street1,
      complement: order.shippingAddress.street2,
      codePostal: order.shippingAddress.zipCode,
      ville: order.shippingAddress.city,
      pays: order.shippingAddress.countryCode,
      telephone: order.shippingAddress.phone,
    },
    lignes: order.lines.map((line) => ({
      AR_Ref: line.productSku.slice(0, 19),
      DL_Design: line.productName.slice(0, 69),
      DL_Qte: line.quantity,
      DL_PrixUnitaire: line.unitPriceExclTax,
      DL_Remise: line.discountAmount,
      DL_MontantHT: line.totalExclTax,
      DL_Taxe1: line.taxRate,
    })),
  };
}
