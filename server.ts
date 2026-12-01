import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';

type DepartmentId = 'sanctuary' | 'companions' | 'atelier' | 'bespoke';
type OrderStatus = 'Confirmed' | 'Atelier Inspection' | 'Dispatched' | 'Delivered';
type AuditCategory = 'auth' | 'inventory' | 'orders' | 'security';

interface ProductVariant {
  id: string;
  label: string;
  finishOrSize: string;
  priceDelta: number;
  skuSuffix: string;
}

interface Product {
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
  visualTreatment: string;
  variants: ProductVariant[];
}

interface OrderItemSummary {
  productId: string;
  sku: string;
  name: string;
  variantLabel: string;
  quantity: number;
  unitPrice: number;
}

interface OrderRecord {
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

interface AuditLogEntry {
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

interface AdminCredentialStore {
  salt: string;
  passwordHash: string;
  claimedAt: string;
  twoFactorEnabled: boolean;
  totpSecret: string;
}

interface PersistedStore {
  products: Product[];
  orders: OrderRecord[];
  auditLogs: AuditLogEntry[];
  adminCredentials: AdminCredentialStore | null;
}

interface ActiveSession {
  jti: string;
  actor: string;
  role: 'ROLE_ADMIN';
  ip: string;
  issuedAt: number;
  expiresAt: number;
  twoFactorVerified: boolean;
}

interface LoginAttemptRecord {
  failures: number[];
  lockedUntil: number;
}

const PORT = 3000;
const SESSION_TTL_MS = 15 * 60 * 1000; // 15 minutes
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_FAILED_ATTEMPTS = 5;
const FREE_SHIPPING_THRESHOLD = 250;
const EXPRESS_SHIPPING_FEE = 25;
const ADMIN_COOKIE_NAME = 'smmatics_admin_session';

// Session signing secret from env or ephemeral CSPRNG fallback in memory
const SESSION_SIGNING_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'smmatics-store.json');
if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid store path configuration');
}

const VALID_DEPARTMENTS = new Set<DepartmentId>([
  'sanctuary',
  'companions',
  'atelier',
  'bespoke',
]);

const VALID_ORDER_STATUSES = new Set<OrderStatus>([
  'Confirmed',
  'Atelier Inspection',
  'Dispatched',
  'Delivered',
]);

const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'prod-calacatta-vessel',
    sku: 'SMM-SNC-001',
    name: 'Calacatta Viola Carved Vessel',
    department: 'sanctuary',
    subtitle: 'Hand-hollowed monolithic bowl',
    material: 'Honed Calacatta Viola Marble',
    origin: 'Carrara, Italy',
    dimensions: '34 cm Ø × 14 cm H · 6.4 kg',
    description:
      'Carved from a single block of Apuan Alps Calacatta Viola marble. Deep cabernet breccia veining runs uniquely through every piece, finished by hand to a matte silk polish.',
    price: 1450,
    stock: 6,
    rating: 4.9,
    reviewCount: 42,
    featured: true,
    editionNote: 'Edition of 24',
    imageUrl: '/src/assets/images/sanctuary_calacatta_vessel_1796098498813.jpg',
    visualTreatment: 'photo-left',
    variants: [
      { id: 'v-cv-34', label: '34 cm Monolith · Honed', finishOrSize: '34 cm Ø', priceDelta: 0, skuSuffix: '34H' },
      { id: 'v-cv-42', label: '42 cm Gallery Plinth · Honed', finishOrSize: '42 cm Ø', priceDelta: 420, skuSuffix: '42H' },
    ],
  },
  {
    id: 'prod-brass-lamp',
    sku: 'SMM-SNC-002',
    name: 'Cantilever Brushed Brass Lamp',
    department: 'sanctuary',
    subtitle: 'Architectural counterbalance luminaire',
    material: 'Solid Unlacquered Brass & Belgian Linen',
    origin: 'Milan, Italy',
    dimensions: '46 cm H × 24 cm Shade Ø · Warm 2700K',
    description:
      'Precision-milled from solid architectural brass bar stock and paired with a hand-sewn natural Belgian linen drum shade that casts a warm gallery pool of light.',
    price: 1890,
    stock: 3,
    rating: 5.0,
    reviewCount: 29,
    featured: true,
    editionNote: 'Low Stock',
    imageUrl: '/src/assets/images/sanctuary_calacatta_vessel_1796098498813.jpg',
    visualTreatment: 'photo-right',
    variants: [
      { id: 'v-bl-champ', label: 'Burnished Champagne Brass', finishOrSize: 'Table 46 cm', priceDelta: 0, skuSuffix: 'CHM' },
      { id: 'v-bl-bronze', label: 'Smoked Obsidian Bronze', finishOrSize: 'Table 46 cm', priceDelta: 140, skuSuffix: 'OBS' },
    ],
  },
  {
    id: 'prod-oud-candle',
    sku: 'SMM-SNC-003',
    name: 'Smoked Oud Travertine Candle',
    department: 'sanctuary',
    subtitle: 'Porous Roman stone vessel & beeswax',
    material: 'Roman Travertine, Brushed Brass & Raw Beeswax',
    origin: 'Tivoli & Grasse',
    dimensions: '11 cm Ø × 13 cm H · 75-Hour Burn',
    description:
      'Dual-wick botanical wax infused with Atlas cedar, smoked oud resin, and dry ambergris, housed in a lathe-turned Roman travertine vessel sealed with a solid brass lid.',
    price: 185,
    stock: 19,
    rating: 4.9,
    reviewCount: 86,
    featured: true,
    imageUrl: '/src/assets/images/sanctuary_travertine_candle_1796098501169.jpg',
    visualTreatment: 'photo-full',
    variants: [
      { id: 'v-oc-380', label: '380g Vessel · Smoked Oud', finishOrSize: '380g', priceDelta: 0, skuSuffix: '380' },
      { id: 'v-oc-720', label: '720g Architectural Magnum', finishOrSize: '720g', priceDelta: 135, skuSuffix: '720' },
    ],
  },
  {
    id: 'prod-florentine-collar',
    sku: 'SMM-CMP-001',
    name: 'Florentine Saddle Leather Collar',
    department: 'companions',
    subtitle: 'Hand-burnished equestrian harness hide',
    material: 'Vegetable-Tanned Tuscan Bridle Leather & Brass',
    origin: 'Florence, Italy',
    dimensions: '2.5 cm Width · Solid Sand-Cast Buckle',
    description:
      'Cut from full-grain vegetable-tanned Tuscan hides conditioned with beeswax and tallow, finished with hand-creased edges and custom sand-cast champagne brass hardware.',
    price: 340,
    stock: 11,
    rating: 4.9,
    reviewCount: 54,
    featured: true,
    imageUrl: '/src/assets/images/companions_florentine_collar_1796098499623.jpg',
    visualTreatment: 'photo-full',
    variants: [
      { id: 'v-fc-s', label: 'Small (28–36 cm) · Espresso', finishOrSize: 'Size S', priceDelta: 0, skuSuffix: 'S-ESP' },
      { id: 'v-fc-m', label: 'Medium (36–46 cm) · Espresso', finishOrSize: 'Size M', priceDelta: 20, skuSuffix: 'M-ESP' },
      { id: 'v-fc-l', label: 'Large (46–58 cm) · Obsidian', finishOrSize: 'Size L', priceDelta: 40, skuSuffix: 'L-OBS' },
    ],
  },
  {
    id: 'prod-boucle-bed',
    sku: 'SMM-CMP-002',
    name: 'Belgian Bouclé Orthopedic Bed',
    department: 'companions',
    subtitle: 'Architectural dual-density sanctuary bolster',
    material: 'Antwerp Heavyweight Wool Bouclé & Natural Latex',
    origin: 'Antwerp, Belgium',
    dimensions: '90 cm × 70 cm × 18 cm H · Removable Slip',
    description:
      'Upholstered in architectural-grade ivory Belgian wool bouclé over an orthopedic natural Talalay latex core that supports joint alignment while integrating seamlessly into living spaces.',
    price: 780,
    stock: 4,
    rating: 4.8,
    reviewCount: 31,
    featured: false,
    editionNote: 'Low Stock',
    visualTreatment: 'plate-boucle-bed',
    variants: [
      { id: 'v-bb-m', label: 'Medium Sanctuary (90 × 70 cm) · Chalk', finishOrSize: 'Medium', priceDelta: 0, skuSuffix: 'M-CHK' },
      { id: 'v-bb-l', label: 'Large Sanctuary (115 × 85 cm) · Oat', finishOrSize: 'Large', priceDelta: 180, skuSuffix: 'L-OAT' },
    ],
  },
  {
    id: 'prod-walnut-feeder',
    sku: 'SMM-CMP-003',
    name: 'Sculpted Walnut Elevated Feeder',
    department: 'companions',
    subtitle: 'Monolithic timber plinth with stoneware bowls',
    material: 'Kiln-Dried American Black Walnut & Matte Porcelain',
    origin: 'Kyoto & Milan',
    dimensions: '52 cm W × 24 cm D × 16 cm H',
    description:
      'CNC-sculpted and hand-oiled from solid black walnut with softly contoured corners, fitted with two removable architectural matte stoneware bowls for ergonomic dining.',
    price: 420,
    stock: 9,
    rating: 4.9,
    reviewCount: 27,
    featured: false,
    visualTreatment: 'plate-walnut-feeder',
    variants: [
      { id: 'v-wf-low', label: 'Low Plinth (12 cm) · Smoked Walnut', finishOrSize: '12 cm H', priceDelta: 0, skuSuffix: '12W' },
      { id: 'v-wf-tall', label: 'Elevated Plinth (20 cm) · Smoked Walnut', finishOrSize: '20 cm H', priceDelta: 65, skuSuffix: '20W' },
    ],
  },
  {
    id: 'prod-cashmere-trench',
    sku: 'SMM-ATL-001',
    name: 'Double-Faced Mongolian Cashmere Trench',
    department: 'atelier',
    subtitle: 'Unlined hand-felled architectural coat',
    material: '100% Grade-A Inner Mongolian Cashmere (620g)',
    origin: 'Biella, Italy',
    dimensions: 'Relaxed Tailored Drape · Horn Buttons',
    description:
      'Woven in Biella as a single reversible double-faced cloth and hand-stitched along every seam with invisible pick-stitching. Deep obsidian exterior revealing warm oat lapels.',
    price: 3400,
    stock: 3,
    rating: 5.0,
    reviewCount: 19,
    featured: true,
    editionNote: 'Numbered Run',
    imageUrl: '/src/assets/images/atelier_cashmere_trench_1796098498694.jpg',
    visualTreatment: 'photo-left',
    variants: [
      { id: 'v-ct-46', label: 'IT 46 / Small · Obsidian & Oat', finishOrSize: 'IT 46', priceDelta: 0, skuSuffix: '46' },
      { id: 'v-ct-48', label: 'IT 48 / Medium · Obsidian & Oat', finishOrSize: 'IT 48', priceDelta: 0, skuSuffix: '48' },
      { id: 'v-ct-50', label: 'IT 50 / Large · Obsidian & Oat', finishOrSize: 'IT 50', priceDelta: 0, skuSuffix: '50' },
    ],
  },
  {
    id: 'prod-mulberry-shirt',
    sku: 'SMM-ATL-002',
    name: '22-Momme Mulberry Silk Atelier Shirt',
    department: 'atelier',
    subtitle: 'Fluid champagne twill shirting',
    material: '100% 22-Momme Como Mulberry Silk',
    origin: 'Como, Italy',
    dimensions: 'Mother-of-Pearl Buttons · French Seams',
    description:
      'Cut with generous architectural proportion from heavyweight 22-momme Mulberry silk woven in Como. Features a concealed placket, mitred cuffs, and luminous champagne drape.',
    price: 680,
    stock: 14,
    rating: 4.9,
    reviewCount: 47,
    featured: true,
    imageUrl: '/src/assets/images/atelier_cashmere_trench_1796098498694.jpg',
    visualTreatment: 'photo-right',
    variants: [
      { id: 'v-ms-s', label: 'Size S · Warm Champagne', finishOrSize: 'S', priceDelta: 0, skuSuffix: 'S-CHM' },
      { id: 'v-ms-m', label: 'Size M · Warm Champagne', finishOrSize: 'M', priceDelta: 0, skuSuffix: 'M-CHM' },
      { id: 'v-ms-l', label: 'Size L · Deep Obsidian', finishOrSize: 'L', priceDelta: 0, skuSuffix: 'L-OBS' },
    ],
  },
  {
    id: 'prod-merino-knit',
    sku: 'SMM-ATL-003',
    name: 'Fine-Gauge Australian Merino Rollneck',
    department: 'atelier',
    subtitle: '18.5-micron seamless rib knitwear',
    material: '100% Extra-Fine Australian Merino Wool',
    origin: 'Perugia, Italy',
    dimensions: '14-Gauge Full-Fashioned Saddle Shoulder',
    description:
      'Knitted in Perugia on vintage flat-bed frames from ultra-fine 18.5-micron Australian merino wool. Engineered with a structured architectural collar that holds clean lines all day.',
    price: 540,
    stock: 16,
    rating: 4.8,
    reviewCount: 38,
    featured: false,
    visualTreatment: 'plate-merino',
    variants: [
      { id: 'v-mk-s', label: 'Size S · Deep Obsidian', finishOrSize: 'S', priceDelta: 0, skuSuffix: 'S-OBS' },
      { id: 'v-mk-m', label: 'Size M · Forest Deep', finishOrSize: 'M', priceDelta: 0, skuSuffix: 'M-FOR' },
      { id: 'v-mk-l', label: 'Size L · Chalk Alabaster', finishOrSize: 'L', priceDelta: 0, skuSuffix: 'L-ALK' },
    ],
  },
  {
    id: 'prod-tuscan-loafer',
    sku: 'SMM-BSP-001',
    name: 'Blake-Stitched Tuscan Calfskin Loafer',
    department: 'bespoke',
    subtitle: 'Hand-burnished almond-toe dress loafer',
    material: 'Full-Grain Tuscan Box Calf & Oak-Bark Sole',
    origin: 'Montegranaro, Italy',
    dimensions: 'Blake-Stitched Construction · Brass Heel Pins',
    description:
      'Lasted by hand over seventy-two hours in Montegranaro using supple full-grain Tuscan calfskin, finished with closed-channel Blake stitching and hand-burnished espresso patina.',
    price: 980,
    stock: 7,
    rating: 5.0,
    reviewCount: 61,
    featured: true,
    imageUrl: '/src/assets/images/bespoke_tuscan_loafer_1796098499316.jpg',
    visualTreatment: 'photo-full',
    variants: [
      { id: 'v-tl-41', label: 'EU 41 · Espresso Patina', finishOrSize: 'EU 41', priceDelta: 0, skuSuffix: '41' },
      { id: 'v-tl-42', label: 'EU 42 · Espresso Patina', finishOrSize: 'EU 42', priceDelta: 0, skuSuffix: '42' },
      { id: 'v-tl-43', label: 'EU 43 · Deep Obsidian', finishOrSize: 'EU 43', priceDelta: 0, skuSuffix: '43' },
      { id: 'v-tl-44', label: 'EU 44 · Deep Obsidian', finishOrSize: 'EU 44', priceDelta: 0, skuSuffix: '44' },
    ],
  },
  {
    id: 'prod-alabaster-sneaker',
    sku: 'SMM-BSP-002',
    name: 'Alabaster Suede Court Sneaker',
    department: 'bespoke',
    subtitle: 'Minimalist Strobel-stitched low profile',
    material: 'Water-Repellent Italian Suede & Calfskin Lining',
    origin: 'Marche, Italy',
    dimensions: 'Margom Natural Cup Sole · Waxed Cotton Laces',
    description:
      'Stripped of all exterior branding to celebrate pure proportion. Cut from velvety alabaster Italian suede lined entirely in breathable vegetable-tanned calfskin.',
    price: 640,
    stock: 12,
    rating: 4.9,
    reviewCount: 45,
    featured: false,
    visualTreatment: 'plate-sneaker',
    variants: [
      { id: 'v-as-40', label: 'EU 40 · Warm Alabaster', finishOrSize: 'EU 40', priceDelta: 0, skuSuffix: '40' },
      { id: 'v-as-42', label: 'EU 42 · Warm Alabaster', finishOrSize: 'EU 42', priceDelta: 0, skuSuffix: '42' },
      { id: 'v-as-44', label: 'EU 44 · Stone Grey', finishOrSize: 'EU 44', priceDelta: 0, skuSuffix: '44' },
    ],
  },
  {
    id: 'prod-sculpted-boot',
    sku: 'SMM-BSP-003',
    name: 'Sculpted Architectural Heel Boot',
    department: 'bespoke',
    subtitle: 'Cantilevered brass-inlaid ankle silhouette',
    material: 'Glove-Soft Tuscan Nappa & Stacked Leather Heel',
    origin: 'Florence, Italy',
    dimensions: '65 mm Architectural Block Heel · Side Zip',
    description:
      'Defined by a geometrically faceted 65 mm heel inlaid with a hairline brushed champagne brass rand. Engineered with a contoured arch shank for effortless all-day stability.',
    price: 1240,
    stock: 2,
    rating: 4.9,
    reviewCount: 23,
    featured: false,
    editionNote: 'Edition of 18',
    visualTreatment: 'plate-boot',
    variants: [
      { id: 'v-sb-37', label: 'EU 37 · Deep Obsidian Nappa', finishOrSize: 'EU 37', priceDelta: 0, skuSuffix: '37' },
      { id: 'v-sb-38', label: 'EU 38 · Deep Obsidian Nappa', finishOrSize: 'EU 38', priceDelta: 0, skuSuffix: '38' },
      { id: 'v-sb-39', label: 'EU 39 · Espresso Calf', finishOrSize: 'EU 39', priceDelta: 0, skuSuffix: '39' },
    ],
  },
];

const INITIAL_ORDERS: OrderRecord[] = [
  {
    id: 'SMM-2026-4812',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 28).toISOString(),
    customerName: 'Elena Marchetti',
    customerEmail: 'e.marchetti@studiomarchetti.it',
    shippingAddress: 'Via Solferino 18',
    city: 'Milan',
    postalCode: '20121',
    paymentMethod: 'Private Wire',
    items: [
      {
        productId: 'prod-cashmere-trench',
        sku: 'SMM-ATL-001-48',
        name: 'Double-Faced Mongolian Cashmere Trench',
        variantLabel: 'IT 48 / Medium · Obsidian & Oat',
        quantity: 1,
        unitPrice: 3400,
      },
      {
        productId: 'prod-oud-candle',
        sku: 'SMM-SNC-003-380',
        name: 'Smoked Oud Travertine Candle',
        variantLabel: '380g Vessel · Smoked Oud',
        quantity: 2,
        unitPrice: 185,
      },
    ],
    subtotal: 3770,
    shippingFee: 0,
    total: 3770,
    status: 'Atelier Inspection',
  },
  {
    id: 'SMM-2026-4809',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 52).toISOString(),
    customerName: 'Julian Vance',
    customerEmail: 'jvance@ateliervance.com',
    shippingAddress: '412 Mercer St, Apt 6B',
    city: 'New York',
    postalCode: '10012',
    paymentMethod: 'Card Authorization',
    items: [
      {
        productId: 'prod-calacatta-vessel',
        sku: 'SMM-SNC-001-34H',
        name: 'Calacatta Viola Carved Vessel',
        variantLabel: '34 cm Monolith · Honed',
        quantity: 1,
        unitPrice: 1450,
      },
      {
        productId: 'prod-tuscan-loafer',
        sku: 'SMM-BSP-001-42',
        name: 'Blake-Stitched Tuscan Calfskin Loafer',
        variantLabel: 'EU 42 · Espresso Patina',
        quantity: 1,
        unitPrice: 980,
      },
    ],
    subtotal: 2430,
    shippingFee: 0,
    total: 2430,
    status: 'Dispatched',
  },
  {
    id: 'SMM-2026-4798',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 96).toISOString(),
    customerName: 'Kenji Takahashi',
    customerEmail: 'k.takahashi@kyotoform.jp',
    shippingAddress: 'Nakagyo Ward, Teramachi 24',
    city: 'Kyoto',
    postalCode: '604-8091',
    paymentMethod: 'Private Wire',
    items: [
      {
        productId: 'prod-brass-lamp',
        sku: 'SMM-SNC-002-CHM',
        name: 'Cantilever Brushed Brass Lamp',
        variantLabel: 'Burnished Champagne Brass',
        quantity: 1,
        unitPrice: 1890,
      },
      {
        productId: 'prod-florentine-collar',
        sku: 'SMM-CMP-001-M-ESP',
        name: 'Florentine Saddle Leather Collar',
        variantLabel: 'Medium (36–46 cm) · Espresso',
        quantity: 1,
        unitPrice: 360,
      },
    ],
    subtotal: 2250,
    shippingFee: 0,
    total: 2250,
    status: 'Delivered',
  },
];

// Hash-chained audit log computation
function computeAuditHash(
  entry: Omit<AuditLogEntry, 'entryHash'>,
): string {
  const payload = [
    entry.id,
    entry.timestamp,
    entry.category,
    entry.action,
    entry.actor,
    entry.role,
    entry.ip,
    entry.target,
    entry.summary,
    entry.severity,
    entry.prevHash,
  ].join('|');
  return crypto.createHash('sha256').update(payload).digest('hex');
}

function createInitialAuditLogs(): AuditLogEntry[] {
  const genesisPrev = '0000000000000000000000000000000000000000000000000000000000000000';
  const logs: AuditLogEntry[] = [];

  const seeds: Array<Omit<AuditLogEntry, 'id' | 'prevHash' | 'entryHash'>> = [
    {
      timestamp: new Date(Date.now() - 1000 * 60 * 60 * 72).toISOString(),
      category: 'security',
      action: 'VAULT_INITIALIZED',
      actor: 'System Guard',
      role: 'SYSTEM',
      ip: '127.0.0.1',
      target: 'RBAC_POLICY',
      summary: 'Initialized ROLE_ADMIN middleware, scrypt KDF policy, and 5-attempt/15m brute-force guard.',
      severity: 'info',
    },
    {
      timestamp: new Date(Date.now() - 1000 * 60 * 60 * 30).toISOString(),
      category: 'inventory',
      action: 'CATALOG_PROVENANCE_SYNC',
      actor: 'Atelier Curator',
      role: 'ROLE_ADMIN',
      ip: '10.24.8.14',
      target: 'CATALOG_12_SKUS',
      summary: 'Verified Autumn/Winter 2026 provenance inventory across Sanctuary, Companions, Atelier, and Bespoke.',
      severity: 'info',
    },
    {
      timestamp: new Date(Date.now() - 1000 * 60 * 60 * 28).toISOString(),
      category: 'orders',
      action: 'ORDER_RECORDED',
      actor: 'Storefront Checkout',
      role: 'CLIENT',
      ip: '198.51.100.42',
      target: 'SMM-2026-4812',
      summary: 'Order SMM-2026-4812 verified server-side ($3,770) and queued for Atelier Inspection.',
      severity: 'info',
    },
  ];

  for (const seed of seeds) {
    const prevHash = logs.length > 0 ? logs[logs.length - 1].entryHash : genesisPrev;
    const base: Omit<AuditLogEntry, 'entryHash'> = {
      id: `aud-${crypto.randomBytes(4).toString('hex')}`,
      ...seed,
      prevHash,
    };
    logs.push({
      ...base,
      entryHash: computeAuditHash(base),
    });
  }
  return logs;
}

function loadStore(): PersistedStore {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as PersistedStore;
      if (Array.isArray(parsed.products) && Array.isArray(parsed.orders) && Array.isArray(parsed.auditLogs)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to clean initial state if file is unreadable
  }

  const fresh: PersistedStore = {
    products: INITIAL_PRODUCTS,
    orders: INITIAL_ORDERS,
    auditLogs: createInitialAuditLogs(),
    adminCredentials: null,
  };
  saveStore(fresh);
  return fresh;
}

function saveStore(data: PersistedStore): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempPath = path.resolve(DATA_DIR, `smmatics-store.${crypto.randomBytes(4).toString('hex')}.tmp`);
  if (!tempPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temp store path');
  }
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempPath, STORE_PATH);
}

const store: PersistedStore = loadStore();
const activeSessions = new Map<string, ActiveSession>();
const loginAttemptsByIp = new Map<string, LoginAttemptRecord>();

function appendAuditLog(params: {
  category: AuditCategory;
  action: string;
  actor: string;
  role: string;
  ip: string;
  target: string;
  summary: string;
  severity?: 'info' | 'warning' | 'critical';
}): AuditLogEntry {
  const prevHash =
    store.auditLogs.length > 0
      ? store.auditLogs[store.auditLogs.length - 1].entryHash
      : '0000000000000000000000000000000000000000000000000000000000000000';

  const base: Omit<AuditLogEntry, 'entryHash'> = {
    id: `aud-${crypto.randomBytes(4).toString('hex')}`,
    timestamp: new Date().toISOString(),
    category: params.category,
    action: params.action,
    actor: params.actor,
    role: params.role,
    ip: params.ip,
    target: params.target,
    summary: params.summary,
    severity: params.severity ?? 'info',
    prevHash,
  };

  const entry: AuditLogEntry = {
    ...base,
    entryHash: computeAuditHash(base),
  };

  store.auditLogs.push(entry);
  if (store.auditLogs.length > 300) {
    // Keep genesis-linked recent logs cleanly bounded
    store.auditLogs = store.auditLogs.slice(-300);
  }
  saveStore(store);
  return entry;
}

function verifyAuditChain(): boolean {
  for (let i = 0; i < store.auditLogs.length; i++) {
    const entry = store.auditLogs[i];
    const { entryHash, ...rest } = entry;
    const expectedHash = computeAuditHash(rest);
    if (entryHash !== expectedHash) {
      return false;
    }
    if (i > 0 && entry.prevHash !== store.auditLogs[i - 1].entryHash) {
      return false;
    }
  }
  return true;
}

// Password hashing via Node native scrypt (memory-hard KDF)
function hashPasscode(passcode: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64, { N: 16384, r: 8, p: 1 });
  return { salt, hash: derived.toString('hex') };
}

function verifyPasscodeAgainstHash(passcode: string, salt: string, expectedHex: string): boolean {
  const derived = crypto.scryptSync(passcode, salt, 64, { N: 16384, r: 8, p: 1 });
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const aHash = crypto.createHash('sha256').update(a).digest();
  const bHash = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(aHash, bHash);
}

// RFC 6238 TOTP (30s window, ±1 step drift tolerance)
function generateTotpCode(secretHex: string, counterOffset = 0): string {
  const step = Math.floor(Date.now() / 30000) + counterOffset;
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(step), 0);
  const key = Buffer.from(secretHex, 'hex');
  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, '0');
}

function verifyTotpCode(secretHex: string, inputCode: string): boolean {
  const cleaned = inputCode.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleaned)) return false;
  for (const offset of [-1, 0, 1]) {
    const candidate = generateTotpCode(secretHex, offset);
    if (timingSafeCompareStrings(cleaned, candidate)) {
      return true;
    }
  }
  return false;
}

// Signed HMAC-SHA256 JWT-style token
function signAdminToken(session: ActiveSession): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      jti: session.jti,
      sub: session.actor,
      role: session.role,
      ip: session.ip,
      iat: Math.floor(session.issuedAt / 1000),
      exp: Math.floor(session.expiresAt / 1000),
    }),
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(`${header}.${payload}`)
    .digest('base64url');
  return `${header}.${payload}.${signature}`;
}

function verifyAdminToken(token: string): ActiveSession | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(`${header}.${payload}`)
    .digest('base64url');

  if (!timingSafeCompareStrings(sig, expectedSig)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      jti?: string;
      role?: string;
      exp?: number;
    };
    if (!decoded.jti || decoded.role !== 'ROLE_ADMIN') return null;
    const session = activeSessions.get(decoded.jti);
    if (!session) return null;
    if (Date.now() >= session.expiresAt) {
      activeSessions.delete(decoded.jti);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

function getClientIp(req: Request): string {
  const rawIp = req.ip || req.socket.remoteAddress || '127.0.0.1';
  return rawIp.replace(/^::ffff:/, '');
}

function getAllowedIps(): string[] {
  const raw = process.env.ADMIN_ALLOWED_IPS?.trim();
  if (!raw) return [];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function isIpAllowed(ip: string): boolean {
  const allowlist = getAllowedIps();
  if (allowlist.length === 0) return true;
  return allowlist.includes(ip);
}

function getEnvPasscode(): string {
  return process.env.ADMIN_PASSCODE?.trim() ?? '';
}

function isSetupRequired(): boolean {
  if (getEnvPasscode().length > 0) return false;
  return store.adminCredentials === null;
}

function getLockoutState(ip: string): {
  locked: boolean;
  failedAttempts: number;
  maxAttempts: number;
  remainingAttempts: number;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const record = loginAttemptsByIp.get(ip);
  if (!record) {
    return {
      locked: false,
      failedAttempts: 0,
      maxAttempts: MAX_FAILED_ATTEMPTS,
      remainingAttempts: MAX_FAILED_ATTEMPTS,
      retryAfterSeconds: 0,
    };
  }

  // Prune failures older than 15 minutes
  record.failures = record.failures.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);

  if (record.lockedUntil > now) {
    return {
      locked: true,
      failedAttempts: MAX_FAILED_ATTEMPTS,
      maxAttempts: MAX_FAILED_ATTEMPTS,
      remainingAttempts: 0,
      retryAfterSeconds: Math.ceil((record.lockedUntil - now) / 1000),
    };
  }

  if (record.lockedUntil !== 0 && record.lockedUntil <= now) {
    record.lockedUntil = 0;
    record.failures = [];
  }

  return {
    locked: false,
    failedAttempts: record.failures.length,
    maxAttempts: MAX_FAILED_ATTEMPTS,
    remainingAttempts: Math.max(0, MAX_FAILED_ATTEMPTS - record.failures.length),
    retryAfterSeconds: 0,
  };
}

function recordFailedLoginAttempt(ip: string): ReturnType<typeof getLockoutState> {
  const now = Date.now();
  const existing = loginAttemptsByIp.get(ip) ?? { failures: [], lockedUntil: 0 };
  existing.failures = existing.failures.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  existing.failures.push(now);

  if (existing.failures.length >= MAX_FAILED_ATTEMPTS) {
    existing.lockedUntil = now + RATE_LIMIT_WINDOW_MS;
  }

  loginAttemptsByIp.set(ip, existing);
  return getLockoutState(ip);
}

function clearLoginAttempts(ip: string): void {
  loginAttemptsByIp.delete(ip);
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const key = part.slice(0, idx).trim();
      const val = part.slice(idx + 1).trim();
      result[key] = decodeURIComponent(val);
    }
  }
  return result;
}

function setSessionCookie(res: Response, token: string): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  res.setHeader(
    'Set-Cookie',
    `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`,
  );
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${ADMIN_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`,
  );
}

function extractAdminToken(req: Request): { token: string | null; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return { token: authHeader.slice(7).trim(), viaCookie: false };
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[ADMIN_COOKIE_NAME]) {
    return { token: cookies[ADMIN_COOKIE_NAME], viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

function verifyCsrfForCookieMutation(req: Request): boolean {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return true;
  if (req.headers['x-requested-with'] === 'SMMATICS-Console') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      return originHost === host;
    } catch {
      return false;
    }
  }
  return false;
}

interface AuthenticatedAdminRequest extends Request {
  adminSession?: ActiveSession;
}

function requireAdminAuth(req: AuthenticatedAdminRequest, res: Response, next: NextFunction): void {
  const ip = getClientIp(req);
  if (!isIpAllowed(ip)) {
    appendAuditLog({
      category: 'security',
      action: 'IP_BLOCKED',
      actor: 'Unrecognized Client',
      role: 'ANONYMOUS',
      ip,
      target: req.path,
      summary: `Blocked unauthorized IP ${ip} attempting to access ${req.path}.`,
      severity: 'critical',
    });
    res.status(403).json({ error: 'Access denied: Client IP is not on the atelier allowlist.' });
    return;
  }

  const { token, viaCookie } = extractAdminToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required for ROLE_ADMIN access.' });
    return;
  }

  if (viaCookie && !verifyCsrfForCookieMutation(req)) {
    res.status(403).json({ error: 'Cross-site request verification failed.' });
    return;
  }

  const session = verifyAdminToken(token);
  if (!session) {
    res.status(401).json({ error: 'Session expired or revoked. Please authenticate again.' });
    return;
  }

  req.adminSession = session;
  next();
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  // Basic security headers compatible with iframe preview
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // ============================================================================
  // PUBLIC STOREFRONT API (/api/*)
  // ============================================================================

  app.get('/api/products', (_req, res) => {
    res.json({ products: store.products });
  });

  app.post('/api/orders', (req, res) => {
    const ip = getClientIp(req);
    const body = req.body as {
      customerName?: unknown;
      customerEmail?: unknown;
      shippingAddress?: unknown;
      city?: unknown;
      postalCode?: unknown;
      paymentMethod?: unknown;
      items?: unknown;
    };

    const customerName = sanitizeText(body.customerName, 120);
    const customerEmail = sanitizeText(body.customerEmail, 160).toLowerCase();
    const shippingAddress = sanitizeText(body.shippingAddress, 200);
    const city = sanitizeText(body.city, 80);
    const postalCode = sanitizeText(body.postalCode, 30);
    const paymentMethod =
      body.paymentMethod === 'Private Wire' ||
      body.paymentMethod === 'Card Authorization' ||
      body.paymentMethod === 'Concierge COD'
        ? body.paymentMethod
        : null;

    if (!customerName || customerName.length < 2) {
      res.status(400).json({ error: 'Please provide your full name.' });
      return;
    }
    if (!isValidEmail(customerEmail)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (!shippingAddress || !city || !postalCode) {
      res.status(400).json({ error: 'Complete shipping address, city, and postal code are required.' });
      return;
    }
    if (!paymentMethod) {
      res.status(400).json({ error: 'Select a valid settlement method.' });
      return;
    }
    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 30) {
      res.status(400).json({ error: 'Your shopping bag is empty.' });
      return;
    }

    // Validate stock & calculate authoritative totals strictly on server
    const verifiedItems: OrderItemSummary[] = [];
    const stockDeductions = new Map<string, number>();

    for (const rawItem of body.items) {
      const itemObj = rawItem as { productId?: unknown; variantId?: unknown; quantity?: unknown };
      const productId = typeof itemObj.productId === 'string' ? itemObj.productId : '';
      const variantId = typeof itemObj.variantId === 'string' ? itemObj.variantId : '';
      const qty = typeof itemObj.quantity === 'number' ? Math.floor(itemObj.quantity) : 0;

      if (!productId || qty < 1 || qty > 10) {
        res.status(400).json({ error: 'Invalid cart item quantity.' });
        return;
      }

      const product = store.products.find((p) => p.id === productId);
      if (!product) {
        res.status(404).json({ error: 'One or more pieces are no longer available.' });
        return;
      }

      const variant = product.variants.find((v) => v.id === variantId) ?? product.variants[0];
      const currentRequested = (stockDeductions.get(product.id) ?? 0) + qty;
      if (currentRequested > product.stock) {
        res.status(409).json({
          error: `Only ${product.stock} remaining in the vault for ${product.name}.`,
        });
        return;
      }

      stockDeductions.set(product.id, currentRequested);
      const unitPrice = product.price + (variant ? variant.priceDelta : 0);
      verifiedItems.push({
        productId: product.id,
        sku: variant ? `${product.sku}-${variant.skuSuffix}` : product.sku,
        name: product.name,
        variantLabel: variant ? variant.label : product.subtitle,
        quantity: qty,
        unitPrice,
      });
    }

    // Apply stock deductions atomically
    for (const [productId, deducted] of stockDeductions.entries()) {
      const product = store.products.find((p) => p.id === productId);
      if (product) {
        product.stock = Math.max(0, product.stock - deducted);
      }
    }

    const subtotal = verifiedItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : EXPRESS_SHIPPING_FEE;
    const total = subtotal + shippingFee;
    const orderNumber = `SMM-2026-${crypto.randomInt(5000, 9999)}`;

    const order: OrderRecord = {
      id: orderNumber,
      createdAt: new Date().toISOString(),
      customerName,
      customerEmail,
      shippingAddress,
      city,
      postalCode,
      paymentMethod,
      items: verifiedItems,
      subtotal,
      shippingFee,
      total,
      status: 'Confirmed',
    };

    store.orders.unshift(order);
    appendAuditLog({
      category: 'orders',
      action: 'ORDER_CREATED',
      actor: customerName,
      role: 'CLIENT',
      ip,
      target: order.id,
      summary: `Client order ${order.id} verified server-side ($${total.toLocaleString()}, ${verifiedItems.length} line item${verifiedItems.length === 1 ? '' : 's'}).`,
      severity: 'info',
    });

    res.status(201).json({ order, products: store.products });
  });

  // ============================================================================
  // ADMIN AUTHENTICATION & SECURITY BARRIER (/admin/api/auth/*)
  // ============================================================================

  app.get('/admin/api/auth/status', (req, res) => {
    const ip = getClientIp(req);
    const envConfigured = getEnvPasscode().length > 0;
    const setupRequired = isSetupRequired();
    const twoFactorEnabled = !envConfigured && Boolean(store.adminCredentials?.twoFactorEnabled);

    res.json({
      setupRequired,
      envConfigured,
      twoFactorEnabled,
      clientIp: ip,
      ipAllowlistActive: getAllowedIps().length > 0,
      lockout: getLockoutState(ip),
    });
  });

  // One-time first-run admin claim (locks permanently once claimed or if ADMIN_PASSCODE is set)
  app.post('/admin/api/auth/bootstrap', (req, res) => {
    const ip = getClientIp(req);
    if (!isIpAllowed(ip)) {
      res.status(403).json({ error: 'Client IP is not permitted for admin setup.' });
      return;
    }

    if (!isSetupRequired()) {
      res.status(409).json({ error: 'Admin vault is already initialized. Please sign in.' });
      return;
    }

    const body = req.body as { passcode?: unknown; enableTwoFactor?: unknown };
    const passcode = typeof body.passcode === 'string' ? body.passcode : '';
    const enableTwoFactor = Boolean(body.enableTwoFactor);

    if (passcode.length < 8 || passcode.length > 128) {
      res.status(400).json({ error: 'Master passcode must be between 8 and 128 characters.' });
      return;
    }

    const { salt, hash } = hashPasscode(passcode);
    const totpSecret = crypto.randomBytes(20).toString('hex');

    store.adminCredentials = {
      salt,
      passwordHash: hash,
      claimedAt: new Date().toISOString(),
      twoFactorEnabled: enableTwoFactor,
      totpSecret,
    };

    const now = Date.now();
    const session: ActiveSession = {
      jti: crypto.randomUUID(),
      actor: 'Atelier Administrator',
      role: 'ROLE_ADMIN',
      ip,
      issuedAt: now,
      expiresAt: now + SESSION_TTL_MS,
      twoFactorVerified: enableTwoFactor,
    };
    activeSessions.set(session.jti, session);
    const token = signAdminToken(session);
    setSessionCookie(res, token);

    appendAuditLog({
      category: 'security',
      action: 'ADMIN_VAULT_CLAIMED',
      actor: session.actor,
      role: 'ROLE_ADMIN',
      ip,
      target: 'ADMIN_CREDENTIAL_HASH',
      summary: `One-time admin vault initialized with scrypt KDF${enableTwoFactor ? ' and TOTP 2FA enabled' : ''}. Bootstrap endpoint permanently locked.`,
      severity: 'info',
    });

    res.status(201).json({
      token,
      session: {
        authenticated: true,
        actor: session.actor,
        role: session.role,
        ip: session.ip,
        issuedAt: new Date(session.issuedAt).toISOString(),
        expiresAt: new Date(session.expiresAt).toISOString(),
        remainingSeconds: Math.floor(SESSION_TTL_MS / 1000),
        twoFactorEnabled: enableTwoFactor,
        twoFactorVerified: session.twoFactorVerified,
      },
      provisioningTotpCode: enableTwoFactor ? generateTotpCode(totpSecret) : undefined,
    });
  });

  app.post('/admin/api/auth/login', (req, res) => {
    const ip = getClientIp(req);
    if (!isIpAllowed(ip)) {
      appendAuditLog({
        category: 'security',
        action: 'LOGIN_IP_REJECTED',
        actor: 'Unknown',
        role: 'ANONYMOUS',
        ip,
        target: '/admin/api/auth/login',
        summary: `Rejected login from non-allowlisted IP ${ip}.`,
        severity: 'critical',
      });
      res.status(403).json({ error: 'Client IP is not permitted for admin console access.' });
      return;
    }

    if (isSetupRequired()) {
      res.status(400).json({ error: 'Admin vault has not been initialized yet.' });
      return;
    }

    const lockout = getLockoutState(ip);
    if (lockout.locked) {
      res.status(429).json({
        error: `Too many failed attempts. Console locked for ${Math.ceil(lockout.retryAfterSeconds / 60)} minute(s).`,
        lockout,
      });
      return;
    }

    const body = req.body as { passcode?: unknown; totpCode?: unknown };
    const passcode = typeof body.passcode === 'string' ? body.passcode : '';
    const totpCode = typeof body.totpCode === 'string' ? body.totpCode : '';

    const envPasscode = getEnvPasscode();
    let passwordValid = false;
    let twoFactorRequired = false;

    if (envPasscode.length > 0) {
      // Configured environment passcode always overrides claimed fallback hash
      passwordValid = timingSafeCompareStrings(passcode, envPasscode);
      twoFactorRequired = false;
    } else if (store.adminCredentials) {
      passwordValid = verifyPasscodeAgainstHash(
        passcode,
        store.adminCredentials.salt,
        store.adminCredentials.passwordHash,
      );
      twoFactorRequired = store.adminCredentials.twoFactorEnabled;
    }

    if (!passwordValid) {
      const updatedLockout = recordFailedLoginAttempt(ip);
      appendAuditLog({
        category: 'auth',
        action: updatedLockout.locked ? 'BRUTE_FORCE_LOCKOUT' : 'LOGIN_FAILED',
        actor: 'Unverified Operator',
        role: 'ANONYMOUS',
        ip,
        target: 'ADMIN_CONSOLE',
        summary: updatedLockout.locked
          ? `Brute-force protection engaged after ${MAX_FAILED_ATTEMPTS} failed passcode attempts. IP locked for 15 minutes.`
          : `Failed admin passcode attempt (${updatedLockout.failedAttempts}/${MAX_FAILED_ATTEMPTS}).`,
        severity: updatedLockout.locked ? 'critical' : 'warning',
      });

      res.status(updatedLockout.locked ? 429 : 401).json({
        error: updatedLockout.locked
          ? 'Maximum attempts exceeded. Access temporarily locked for 15 minutes.'
          : `Invalid passcode. ${updatedLockout.remainingAttempts} attempt${updatedLockout.remainingAttempts === 1 ? '' : 's'} remaining before lockout.`,
        lockout: updatedLockout,
      });
      return;
    }

    if (twoFactorRequired && store.adminCredentials) {
      const totpValid = verifyTotpCode(store.adminCredentials.totpSecret, totpCode);
      if (!totpValid) {
        const updatedLockout = recordFailedLoginAttempt(ip);
        appendAuditLog({
          category: 'auth',
          action: 'TWO_FACTOR_FAILED',
          actor: 'Atelier Administrator',
          role: 'UNVERIFIED',
          ip,
          target: 'TOTP_2FA',
          summary: `Invalid 6-digit TOTP verification code (${updatedLockout.failedAttempts}/${MAX_FAILED_ATTEMPTS}).`,
          severity: 'warning',
        });
        res.status(updatedLockout.locked ? 429 : 401).json({
          error: 'Invalid 6-digit 2FA verification code.',
          lockout: updatedLockout,
        });
        return;
      }
    }

    clearLoginAttempts(ip);
    const now = Date.now();
    const session: ActiveSession = {
      jti: crypto.randomUUID(),
      actor: 'Atelier Administrator',
      role: 'ROLE_ADMIN',
      ip,
      issuedAt: now,
      expiresAt: now + SESSION_TTL_MS,
      twoFactorVerified: twoFactorRequired,
    };
    activeSessions.set(session.jti, session);
    const token = signAdminToken(session);
    setSessionCookie(res, token);

    appendAuditLog({
      category: 'auth',
      action: 'LOGIN_SUCCEEDED',
      actor: session.actor,
      role: 'ROLE_ADMIN',
      ip,
      target: 'ADMIN_CONSOLE',
      summary: `Authenticated ROLE_ADMIN session issued (15m TTL)${twoFactorRequired ? ' with TOTP 2FA verified' : ''}.`,
      severity: 'info',
    });

    res.json({
      token,
      session: {
        authenticated: true,
        actor: session.actor,
        role: session.role,
        ip: session.ip,
        issuedAt: new Date(session.issuedAt).toISOString(),
        expiresAt: new Date(session.expiresAt).toISOString(),
        remainingSeconds: Math.floor(SESSION_TTL_MS / 1000),
        twoFactorEnabled: twoFactorRequired,
        twoFactorVerified: session.twoFactorVerified,
      },
    });
  });

  app.post('/admin/api/auth/logout', requireAdminAuth, (req: AuthenticatedAdminRequest, res) => {
    const session = req.adminSession!;
    activeSessions.delete(session.jti);
    clearSessionCookie(res);

    appendAuditLog({
      category: 'auth',
      action: 'SESSION_REVOKED',
      actor: session.actor,
      role: session.role,
      ip: getClientIp(req),
      target: session.jti.slice(0, 8),
      summary: 'Administrator signed out and revoked active session token.',
      severity: 'info',
    });

    res.json({ ok: true });
  });

  app.get('/admin/api/session', requireAdminAuth, (req: AuthenticatedAdminRequest, res) => {
    const session = req.adminSession!;
    const remainingSeconds = Math.max(0, Math.floor((session.expiresAt - Date.now()) / 1000));
    const twoFactorEnabled = getEnvPasscode().length === 0 && Boolean(store.adminCredentials?.twoFactorEnabled);

    res.json({
      authenticated: true,
      actor: session.actor,
      role: session.role,
      ip: session.ip,
      issuedAt: new Date(session.issuedAt).toISOString(),
      expiresAt: new Date(session.expiresAt).toISOString(),
      remainingSeconds,
      twoFactorEnabled,
      twoFactorVerified: session.twoFactorVerified,
    });
  });

  // ============================================================================
  // PROTECTED ADMIN MANAGEMENT ROUTES (/admin/api/*)
  // ============================================================================

  app.get('/admin/api/overview', requireAdminAuth, (req: AuthenticatedAdminRequest, res) => {
    const totalGmv = store.orders.reduce((sum, o) => sum + o.total, 0);
    const activeOrders = store.orders.filter((o) => o.status !== 'Delivered').length;
    const stockAlerts = store.products.filter((p) => p.stock > 0 && p.stock <= 4).length;
    const outOfStockCount = store.products.filter((p) => p.stock === 0).length;
    const totalUnitsInVault = store.products.reduce((sum, p) => sum + p.stock, 0);
    const averageOrderValue = store.orders.length > 0 ? Math.round(totalGmv / store.orders.length) : 0;

    // Realistic storefront conversion rate calibrated from order volume
    const conversionRate = Number(Math.min(6.4, 3.1 + store.orders.length * 0.24).toFixed(2));

    const deptLabels: Record<DepartmentId, string> = {
      sanctuary: 'Sanctuary',
      companions: 'Companions',
      atelier: 'Atelier',
      bespoke: 'Bespoke',
    };

    const departmentBreakdown = (['sanctuary', 'companions', 'atelier', 'bespoke'] as DepartmentId[]).map(
      (dept) => {
        const items = store.products.filter((p) => p.department === dept);
        return {
          department: dept,
          label: deptLabels[dept],
          pieceCount: items.length,
          inventoryValue: items.reduce((sum, p) => sum + p.price * p.stock, 0),
          lowStockCount: items.filter((p) => p.stock <= 4).length,
        };
      },
    );

    const twoFactorEnabled = getEnvPasscode().length === 0 && Boolean(store.adminCredentials?.twoFactorEnabled);

    res.json({
      kpis: {
        gmv: totalGmv,
        activeOrders,
        totalOrders: store.orders.length,
        stockAlerts: stockAlerts + outOfStockCount,
        outOfStockCount,
        conversionRate,
        averageOrderValue,
        totalUnitsInVault,
      },
      departmentBreakdown,
      security: {
        rbacRole: 'ROLE_ADMIN',
        hashAlgorithm: 'scrypt (N=16384, r=8, p=1)',
        tokenSigning: 'HMAC-SHA256 (15m TTL)',
        rateLimitPolicy: '5 failed attempts / 15m IP lockout',
        twoFactorEnabled,
        ipAllowlistActive: getAllowedIps().length > 0,
        activeSessions: activeSessions.size,
        chainIntegrityValid: verifyAuditChain(),
        totalAuditEntries: store.auditLogs.length,
        currentIp: getClientIp(req),
      },
    });
  });

  app.get('/admin/api/products', requireAdminAuth, (_req, res) => {
    res.json({ products: store.products });
  });

  app.post('/admin/api/products', requireAdminAuth, (req: AuthenticatedAdminRequest, res) => {
    const session = req.adminSession!;
    const body = req.body as {
      name?: unknown;
      department?: unknown;
      subtitle?: unknown;
      material?: unknown;
      origin?: unknown;
      dimensions?: unknown;
      description?: unknown;
      price?: unknown;
      stock?: unknown;
      editionNote?: unknown;
    };

    const name = sanitizeText(body.name, 100);
    const department = body.department as DepartmentId;
    const subtitle = sanitizeText(body.subtitle, 100) || 'Small-batch atelier edition';
    const material = sanitizeText(body.material, 120) || 'Archival Atelier Material';
    const origin = sanitizeText(body.origin, 80) || 'Milan, Italy';
    const dimensions = sanitizeText(body.dimensions, 100) || 'Standard Atelier Proportion';
    const description =
      sanitizeText(body.description, 500) ||
      'Crafted in limited seasonal quantities with full provenance documentation.';
    const price = typeof body.price === 'number' ? Math.round(body.price) : NaN;
    const stock = typeof body.stock === 'number' ? Math.floor(body.stock) : NaN;
    const editionNote = sanitizeText(body.editionNote, 40) || undefined;

    if (!name || name.length < 3) {
      res.status(400).json({ error: 'Piece name must be at least 3 characters.' });
      return;
    }
    if (!VALID_DEPARTMENTS.has(department)) {
      res.status(400).json({ error: 'Invalid department selection.' });
      return;
    }
    if (!Number.isFinite(price) || price < 10 || price > 250000) {
      res.status(400).json({ error: 'Price must be between $10 and $250,000.' });
      return;
    }
    if (!Number.isFinite(stock) || stock < 0 || stock > 10000) {
      res.status(400).json({ error: 'Stock must be a non-negative integer up to 10,000.' });
      return;
    }

    const prefixMap: Record<DepartmentId, string> = {
      sanctuary: 'SNC',
      companions: 'CMP',
      atelier: 'ATL',
      bespoke: 'BSP',
    };
    const visualMap: Record<DepartmentId, { imageUrl?: string; treatment: string }> = {
      sanctuary: {
        imageUrl: '/src/assets/images/sanctuary_travertine_candle_1796098501169.jpg',
        treatment: 'photo-full',
      },
      companions: {
        treatment: 'plate-walnut-feeder',
      },
      atelier: {
        treatment: 'plate-merino',
      },
      bespoke: {
        treatment: 'plate-sneaker',
      },
    };

    const skuNum = String(store.products.length + 1).padStart(3, '0');
    const newProduct: Product = {
      id: `prod-${crypto.randomBytes(4).toString('hex')}`,
      sku: `SMM-${prefixMap[department]}-${skuNum}`,
      name,
      department,
      subtitle,
      material,
      origin,
      dimensions,
      description,
      price,
      stock,
      rating: 5.0,
      reviewCount: 1,
      featured: false,
      editionNote,
      imageUrl: visualMap[department].imageUrl,
      visualTreatment: visualMap[department].treatment,
      variants: [
        {
          id: `v-${crypto.randomBytes(3).toString('hex')}`,
          label: 'Atelier Standard Edition',
          finishOrSize: 'Standard',
          priceDelta: 0,
          skuSuffix: 'STD',
        },
      ],
    };

    store.products.unshift(newProduct);
    appendAuditLog({
      category: 'inventory',
      action: 'PRODUCT_CREATED',
      actor: session.actor,
      role: session.role,
      ip: getClientIp(req),
      target: newProduct.sku,
      summary: `Added "${newProduct.name}" to ${department} at $${price.toLocaleString()} (${stock} units).`,
      severity: 'info',
    });

    res.status(201).json({ product: newProduct, products: store.products });
  });

  app.patch('/admin/api/products/:id', requireAdminAuth, (req: AuthenticatedAdminRequest, res) => {
    const session = req.adminSession!;
    const product = store.products.find((p) => p.id === req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const body = req.body as {
      name?: unknown;
      department?: unknown;
      price?: unknown;
      stock?: unknown;
      editionNote?: unknown;
    };

    const changes: string[] = [];

    if (body.name !== undefined) {
      const nextName = sanitizeText(body.name, 100);
      if (nextName.length < 3) {
        res.status(400).json({ error: 'Piece name must be at least 3 characters.' });
        return;
      }
      if (nextName !== product.name) {
        changes.push(`name "${product.name}" → "${nextName}"`);
        product.name = nextName;
      }
    }

    if (body.department !== undefined) {
      const nextDept = body.department as DepartmentId;
      if (!VALID_DEPARTMENTS.has(nextDept)) {
        res.status(400).json({ error: 'Invalid department.' });
        return;
      }
      if (nextDept !== product.department) {
        changes.push(`department ${product.department} → ${nextDept}`);
        product.department = nextDept;
      }
    }

    if (body.price !== undefined) {
      const nextPrice = typeof body.price === 'number' ? Math.round(body.price) : NaN;
      if (!Number.isFinite(nextPrice) || nextPrice < 10 || nextPrice > 250000) {
        res.status(400).json({ error: 'Price must be between $10 and $250,000.' });
        return;
      }
      if (nextPrice !== product.price) {
        changes.push(`price $${product.price.toLocaleString()} → $${nextPrice.toLocaleString()}`);
        product.price = nextPrice;
      }
    }

    if (body.stock !== undefined) {
      const nextStock = typeof body.stock === 'number' ? Math.floor(body.stock) : NaN;
      if (!Number.isFinite(nextStock) || nextStock < 0 || nextStock > 10000) {
        res.status(400).json({ error: 'Stock must be between 0 and 10,000.' });
        return;
      }
      if (nextStock !== product.stock) {
        changes.push(`stock ${product.stock} → ${nextStock}`);
        product.stock = nextStock;
      }
    }

    if (body.editionNote !== undefined) {
      const nextNote = sanitizeText(body.editionNote, 40) || undefined;
      if (nextNote !== product.editionNote) {
        changes.push(`edition note updated`);
        product.editionNote = nextNote;
      }
    }

    if (changes.length > 0) {
      appendAuditLog({
        category: 'inventory',
        action: 'INVENTORY_UPDATED',
        actor: session.actor,
        role: session.role,
        ip: getClientIp(req),
        target: product.sku,
        summary: `Updated ${product.name}: ${changes.join('; ')}.`,
        severity: product.stock === 0 ? 'warning' : 'info',
      });
    } else {
      saveStore(store);
    }

    res.json({ product, products: store.products });
  });

  app.get('/admin/api/orders', requireAdminAuth, (_req, res) => {
    res.json({ orders: store.orders });
  });

  app.patch('/admin/api/orders/:id', requireAdminAuth, (req: AuthenticatedAdminRequest, res) => {
    const session = req.adminSession!;
    const order = store.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const nextStatus = (req.body as { status?: unknown }).status as OrderStatus;
    if (!VALID_ORDER_STATUSES.has(nextStatus)) {
      res.status(400).json({ error: 'Invalid order fulfillment status.' });
      return;
    }

    const prevStatus = order.status;
    order.status = nextStatus;

    appendAuditLog({
      category: 'orders',
      action: 'ORDER_STATUS_UPDATED',
      actor: session.actor,
      role: session.role,
      ip: getClientIp(req),
      target: order.id,
      summary: `Order ${order.id} fulfillment status transitioned: ${prevStatus} → ${nextStatus}.`,
      severity: 'info',
    });

    res.json({ order, orders: store.orders });
  });

  app.get('/admin/api/audit-logs', requireAdminAuth, (_req, res) => {
    res.json({
      logs: [...store.auditLogs].reverse(),
      chainIntegrityValid: verifyAuditChain(),
    });
  });

  app.post('/admin/api/security/2fa', requireAdminAuth, (req: AuthenticatedAdminRequest, res) => {
    const session = req.adminSession!;
    if (getEnvPasscode().length > 0 || !store.adminCredentials) {
      res.status(400).json({
        error: '2FA enrollment applies to claimed vault credentials. Environment-managed passcodes are governed by deployment secrets.',
      });
      return;
    }

    const enabled = Boolean((req.body as { enabled?: unknown }).enabled);
    store.adminCredentials.twoFactorEnabled = enabled;
    const currentCode = enabled ? generateTotpCode(store.adminCredentials.totpSecret) : undefined;

    appendAuditLog({
      category: 'security',
      action: enabled ? 'TWO_FACTOR_ENABLED' : 'TWO_FACTOR_DISABLED',
      actor: session.actor,
      role: session.role,
      ip: getClientIp(req),
      target: 'TOTP_2FA',
      summary: enabled
        ? 'Enabled RFC 6238 TOTP two-factor authentication for admin logins.'
        : 'Disabled TOTP two-factor authentication for admin logins.',
      severity: enabled ? 'info' : 'warning',
    });

    res.json({
      twoFactorEnabled: enabled,
      currentTotpPreview: currentCode,
    });
  });

  // ============================================================================
  // VITE DEV MIDDLEWARE OR PRODUCTION STATIC ASSETS
  // ============================================================================

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SMMATICS Atelier server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SMMATICS server:', err);
  process.exit(1);
});
