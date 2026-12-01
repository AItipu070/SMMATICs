import type { DepartmentId } from '../types';

export const FREE_SHIPPING_THRESHOLD = 250;
export const EXPRESS_SHIPPING_FEE = 25;

export interface DepartmentMeta {
  id: DepartmentId;
  index: string;
  name: string;
  categoryLabel: string;
  tagline: string;
  imageUrl: string;
}

export const DEPARTMENTS: DepartmentMeta[] = [
  {
    id: 'sanctuary',
    index: '01',
    name: 'Sanctuary',
    categoryLabel: 'Home Accessories',
    tagline: 'Carved Carrara marble vessels, architectural brass lighting, and travertine fragrance objects.',
    imageUrl: '/src/assets/images/sanctuary_calacatta_vessel_1796098498813.jpg',
  },
  {
    id: 'companions',
    index: '02',
    name: 'Companions',
    categoryLabel: 'Luxury Pet',
    tagline: 'Vegetable-tanned Florentine saddle leather collars, Belgian bouclé beds, and sculpted walnut feeders.',
    imageUrl: '/src/assets/images/companions_florentine_collar_1796098499623.jpg',
  },
  {
    id: 'atelier',
    index: '03',
    name: 'Atelier',
    categoryLabel: 'Designer Clothing',
    tagline: 'Double-faced unlined Mongolian cashmere outerwear, 22-momme Mulberry silk, and fine merino.',
    imageUrl: '/src/assets/images/atelier_cashmere_trench_1796098498694.jpg',
  },
  {
    id: 'bespoke',
    index: '04',
    name: 'Bespoke',
    categoryLabel: 'Artisanal Footwear',
    tagline: 'Blake-stitched Tuscan calfskin loafers, alabaster suede court silhouettes, and sculpted boots.',
    imageUrl: '/src/assets/images/bespoke_tuscan_loafer_1796098499316.jpg',
  },
];

export const DEPARTMENT_MAP: Record<DepartmentId, DepartmentMeta> = {
  sanctuary: DEPARTMENTS[0],
  companions: DEPARTMENTS[1],
  atelier: DEPARTMENTS[2],
  bespoke: DEPARTMENTS[3],
};

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
