export type DepartmentId = 'sanctuary' | 'companions' | 'atelier' | 'bespoke';

export type VisualTreatment =
  | 'photo-full'
  | 'photo-left'
  | 'photo-right'
  | 'plate-merino'
  | 'plate-sneaker'
  | 'plate-boot'
  | 'plate-boucle-bed'
  | 'plate-walnut-feeder';

export interface ProductVariant {
  id: string;
  label: string;
  finishOrSize: string;
  priceDelta: number;
  skuSuffix: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  department: DepartmentId;
  subtitle: string;
  material: string;
  origin: string;
  dimensions: string;
  description: string;
  price: number;
  stock: number;
  rating: number;
  reviewCount: number;
  featured: boolean;
  editionNote?: string;
  imageUrl?: string;
  visualTreatment: VisualTreatment;
  variants: ProductVariant[];
}

export interface CartItem {
  productId: string;
  variantId: string;
  variantLabel: string;
  sku: string;
  name: string;
  department: DepartmentId;
  unitPrice: number;
  quantity: number;
  imageUrl?: string;
  visualTreatment: VisualTreatment;
}

export type OrderStatus = 'Confirmed' | 'Atelier Inspection' | 'Dispatched' | 'Delivered';

export interface OrderItemSummary {
  productId: string;
  sku: string;
  name: string;
  variantLabel: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderRecord {
  id: string;
  createdAt: string;
  customerName: string;
  customerEmail: string;
  shippingAddress: string;
  city: string;
  postalCode: string;
  paymentMethod: 'Private Wire' | 'Card Authorization' | 'Concierge COD';
  items: OrderItemSummary[];
  subtotal: number;
  shippingFee: number;
  total: number;
  status: OrderStatus;
}

export type AuditCategory = 'auth' | 'inventory' | 'orders' | 'security';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  category: AuditCategory;
  action: string;
  actor: string;
  role: string;
  ip: string;
  target: string;
  summary: string;
  severity: 'info' | 'warning' | 'critical';
  prevHash: string;
  entryHash: string;
}

export interface AdminAuthStatus {
  setupRequired: boolean;
  envConfigured: boolean;
  twoFactorEnabled: boolean;
  clientIp: string;
  ipAllowlistActive: boolean;
  lockout: {
    locked: boolean;
    failedAttempts: number;
    maxAttempts: number;
    remainingAttempts: number;
    retryAfterSeconds: number;
  };
}

export interface AdminSessionInfo {
  authenticated: boolean;
  actor: string;
  role: 'ROLE_ADMIN';
  ip: string;
  issuedAt: string;
  expiresAt: string;
  remainingSeconds: number;
  twoFactorEnabled: boolean;
  twoFactorVerified: boolean;
}

export interface AdminOverviewData {
  kpis: {
    gmv: number;
    activeOrders: number;
    totalOrders: number;
    stockAlerts: number;
    outOfStockCount: number;
    conversionRate: number;
    averageOrderValue: number;
    totalUnitsInVault: number;
  };
  departmentBreakdown: Array<{
    department: DepartmentId;
    label: string;
    pieceCount: number;
    inventoryValue: number;
    lowStockCount: number;
  }>;
  security: {
    rbacRole: 'ROLE_ADMIN';
    hashAlgorithm: string;
    tokenSigning: string;
    rateLimitPolicy: string;
    twoFactorEnabled: boolean;
    ipAllowlistActive: boolean;
    activeSessions: number;
    chainIntegrityValid: boolean;
    totalAuditEntries: number;
    currentIp: string;
  };
}
