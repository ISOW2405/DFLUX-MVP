import { z } from 'zod';

export const EntityTypeSchema = z.enum(['customer', 'product', 'order']);
export type EntityType = z.infer<typeof EntityTypeSchema>;

export const AddressSchema = z.object({
  companyName: z.string().optional(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  street1: z.string(),
  street2: z.string().optional(),
  city: z.string(),
  zipCode: z.string(),
  countryCode: z.string().length(2).default('FR'),
  phone: z.string().optional(),
});

export const CustomerSchema = z.object({
  externalId: z.string().min(1),
  accountCode: z.string().optional(),
  type: z.enum(['B2B', 'B2C']).default('B2C'),
  companyName: z.string().optional(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  email: z.string().email(),
  phone: z.string().optional(),
  vatNumber: z.string().optional(),
  siret: z.string().optional(),
  billingAddress: AddressSchema.optional(),
  shippingAddress: AddressSchema.optional(),
  isActive: z.boolean().default(true),
  updatedAt: z.string().datetime().optional(),
  customFields: z.record(z.string(), z.unknown()).optional(),
});

export const ProductSchema = z.object({
  externalId: z.string().min(1),
  sku: z.string().min(1),
  ean13: z.string().optional(),
  name: z.string().min(1),
  description: z.string().optional(),
  priceExclTax: z.number().nonnegative(),
  taxRate: z.number().min(0).max(100).default(20),
  currency: z.string().length(3).default('EUR'),
  stockQuantity: z.number().default(0),
  weightKg: z.number().nonnegative().optional(),
  isActive: z.boolean().default(true),
  parentSku: z.string().optional(),
  categoryName: z.string().optional(),
  updatedAt: z.string().datetime().optional(),
  customFields: z.record(z.string(), z.unknown()).optional(),
});

export const OrderLineSchema = z.object({
  productSku: z.string(),
  productName: z.string(),
  quantity: z.number().positive(),
  unitPriceExclTax: z.number().nonnegative(),
  taxRate: z.number().min(0).max(100).default(20),
  discountAmount: z.number().nonnegative().default(0),
  totalExclTax: z.number().nonnegative(),
});

export const OrderSchema = z.object({
  externalId: z.string().min(1),
  reference: z.string().min(1),
  documentType: z.enum(['quote', 'order', 'invoice']).default('order'),
  status: z.enum([
    'draft',
    'pending',
    'confirmed',
    'shipped',
    'delivered',
    'cancelled',
  ]),
  customerExternalId: z.string(),
  customerEmail: z.string().email(),
  customerAccountCode: z.string().optional(),
  currency: z.string().length(3).default('EUR'),
  totalExclTax: z.number().nonnegative(),
  totalTax: z.number().nonnegative(),
  totalInclTax: z.number().nonnegative(),
  shippingExclTax: z.number().nonnegative().default(0),
  billingAddress: AddressSchema,
  shippingAddress: AddressSchema,
  lines: z.array(OrderLineSchema).min(1),
  orderDate: z.string().datetime(),
  updatedAt: z.string().datetime().optional(),
  notes: z.string().optional(),
  customFields: z.record(z.string(), z.unknown()).optional(),
});

export type Address = z.infer<typeof AddressSchema>;
export type Customer = z.infer<typeof CustomerSchema>;
export type Product = z.infer<typeof ProductSchema>;
export type OrderLine = z.infer<typeof OrderLineSchema>;
export type Order = z.infer<typeof OrderSchema>;

export type PivotEntityMap = {
  customer: Customer;
  product: Product;
  order: Order;
};

export const PivotSchemaMap = {
  customer: CustomerSchema,
  product: ProductSchema,
  order: OrderSchema,
} as const;
