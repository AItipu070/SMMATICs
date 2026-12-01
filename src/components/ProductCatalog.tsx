import { useMemo } from 'react';
import { ArrowUpDown, Eye, Plus, Search, Star } from 'lucide-react';
import { DEPARTMENT_MAP, DEPARTMENTS, formatCurrency } from '../lib/format';
import type { DepartmentId, Product } from '../types';
import { AtelierVisual } from './AtelierVisual';

export type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'rating-desc';

interface ProductCatalogProps {
  products: Product[];
  loading: boolean;
  activeDepartment: DepartmentId | 'all';
  onSelectDepartment: (dept: DepartmentId | 'all') => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  onQuickView: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export function ProductCatalog({
  products,
  loading,
  activeDepartment,
  onSelectDepartment,
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  onQuickView,
  onQuickAdd,
}: ProductCatalogProps) {
  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (activeDepartment !== 'all' && p.department !== activeDepartment) {
        return false;
      }
      if (!query) return true;
      const haystack = `${p.name} ${p.subtitle} ${p.material} ${p.origin} ${p.sku} ${DEPARTMENT_MAP[p.department].name} ${DEPARTMENT_MAP[p.department].categoryLabel}`.toLowerCase();
      return haystack.includes(query);
    });

    const sorted = [...list];
    switch (sortBy) {
      case 'price-asc':
        sorted.sort((a, b) => a.price - b.price);
        break;
      case 'price-desc':
        sorted.sort((a, b) => b.price - a.price);
        break;
      case 'rating-desc':
        sorted.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
        break;
      default:
        sorted.sort((a, b) => Number(b.featured) - Number(a.featured));
        break;
    }
    return sorted;
  }, [products, activeDepartment, searchQuery, sortBy]);

  return (
    <section id="catalog" className="max-w-[1360px] mx-auto px-4 sm:px-8 py-16">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-[13px] text-[#6B7280] mb-1.5">
            Curated Catalogue · Live Vault Inventory
          </p>
          <h2 className="font-serif text-[28px] sm:text-[34px] font-normal text-[#0B0D11] leading-tight">
            {activeDepartment === 'all'
              ? 'Complete Atelier Archive'
              : `${DEPARTMENT_MAP[activeDepartment].name} — ${DEPARTMENT_MAP[activeDepartment].categoryLabel}`}
          </h2>
        </div>
        <p className="text-[13px] text-[#6B7280] tabular-nums">
          Showing {filteredProducts.length} of {products.length} curated pieces
        </p>
      </div>

      {/* Interactive Filter & Search Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-8 mb-8 border-b border-[#E5E1DA]">
        {/* Interactive Department Filter Segmented Control */}
        <div
          role="tablist"
          aria-label="Filter by department"
          className="flex flex-wrap items-center gap-1.5 bg-[#F1EEE8] p-1 border border-[#E5E1DA]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeDepartment === 'all'}
            onClick={() => onSelectDepartment('all')}
            className={`px-3.5 py-2 text-[13px] font-medium transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
              activeDepartment === 'all'
                ? 'bg-[#0B0D11] text-[#F9F8F5]'
                : 'text-[#0B0D11]/70 hover:text-[#0B0D11]'
            }`}
          >
            All Departments
          </button>
          {DEPARTMENTS.map((dept) => {
            const active = activeDepartment === dept.id;
            return (
              <button
                key={dept.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectDepartment(dept.id)}
                className={`px-3.5 py-2 text-[13px] font-medium transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0B0D11] text-[#F9F8F5]'
                    : 'text-[#0B0D11]/70 hover:text-[#0B0D11]'
                }`}
              >
                {dept.name}
              </button>
            );
          })}
        </div>

        {/* Search Input + Sort Dropdown */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search
              className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Filter pieces or materials..."
              aria-label="Filter pieces or materials"
              className="w-full h-10 pl-10 pr-3 bg-[#FFFFFF] border border-[#E5E1DA] text-[13px] text-[#0B0D11] placeholder:text-[#6B7280] focus:outline-none focus:border-[#C8A253] transition-colors"
            />
          </div>

          <div className="relative flex items-center">
            <ArrowUpDown
              className="w-3.5 h-3.5 text-[#6B7280] absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <select
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as SortOption)}
              aria-label="Sort catalog"
              className="h-10 pl-9 pr-8 bg-[#FFFFFF] border border-[#E5E1DA] text-[13px] text-[#0B0D11] focus:outline-none focus:border-[#C8A253] cursor-pointer appearance-none"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="rating-desc">Highest Rated</option>
            </select>
          </div>
        </div>
      </div>

      {/* Loading Skeleton State */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="bg-[#FFFFFF] border border-[#E5E1DA] animate-pulse">
              <div className="aspect-[4/3] bg-[#EFECE5]" />
              <div className="p-6 space-y-3">
                <div className="h-3 w-36 bg-[#EFECE5]" />
                <div className="h-5 w-52 bg-[#EFECE5]" />
                <div className="h-4 w-24 bg-[#EFECE5]" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty Search State */}
      {!loading && filteredProducts.length === 0 && (
        <div className="bg-[#FFFFFF] border border-[#E5E1DA] py-16 px-6 text-center">
          <p className="font-serif text-[22px] text-[#0B0D11]">
            No pieces match your current selection
          </p>
          <p className="mt-2 text-[14px] text-[#6B7280] max-w-md mx-auto">
            Try clearing your search query or viewing all four departments to explore the full archive.
          </p>
          <button
            type="button"
            onClick={() => {
              onSelectDepartment('all');
              onSearchChange('');
            }}
            className="mt-6 h-10 px-5 bg-[#0B0D11] text-[#F9F8F5] text-[13px] font-medium hover:bg-[#1E222B] transition-colors cursor-pointer"
          >
            Reset Catalog Filters
          </button>
        </div>
      )}

      {/* Uniform 3-Column Luxury Product Grid */}
      {!loading && filteredProducts.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredProducts.map((product) => {
            const dept = DEPARTMENT_MAP[product.department];
            const outOfStock = product.stock === 0;
            const lowStock = product.stock > 0 && product.stock <= 4;

            return (
              <article
                key={product.id}
                className="group bg-[#FFFFFF] border border-[#E5E1DA] hover:border-[#0B0D11]/30 transition-all duration-300 hover:-translate-y-0.5 flex flex-col"
              >
                {/* 4:3 Uniform Studio Frame */}
                <div className="relative aspect-[4/3] overflow-hidden bg-[#EFECE5]">
                  <button
                    type="button"
                    onClick={() => onQuickView(product)}
                    aria-label={`Inspect ${product.name}`}
                    className="block h-full w-full text-left cursor-pointer"
                  >
                    <AtelierVisual
                      name={product.name}
                      material={product.material}
                      origin={product.origin}
                      sku={product.sku}
                      imageUrl={product.imageUrl}
                      visualTreatment={product.visualTreatment}
                      className="h-full w-full"
                    />
                  </button>

                  {/* Hover Action Overlay */}
                  <div className="absolute inset-x-3 bottom-3 flex items-center gap-2 opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 focus-within:opacity-100 focus-within:translate-y-0 transition-all duration-200">
                    <button
                      type="button"
                      onClick={() => onQuickView(product)}
                      className="flex-1 h-10 px-3 bg-[#F9F8F5]/95 backdrop-blur-sm text-[#0B0D11] border border-[#E5E1DA] text-[12px] font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#FFFFFF] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Quick View</span>
                    </button>
                    <button
                      type="button"
                      disabled={outOfStock}
                      onClick={() => onQuickAdd(product)}
                      className={`flex-1 h-10 px-3 text-[12px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                        outOfStock
                          ? 'bg-[#6B7280] text-[#F9F8F5] cursor-not-allowed'
                          : 'bg-[#0B0D11]/95 text-[#F9F8F5] hover:bg-[#142B24] cursor-pointer'
                      }`}
                    >
                      <Plus className="w-3.5 h-3.5 text-[#DFC48A]" aria-hidden="true" />
                      <span>{outOfStock ? 'Vault Depleted' : 'Quick Add'}</span>
                    </button>
                  </div>
                </div>

                {/* Clean Unboxed Card Body (Identical Field Order Across All Cards) */}
                <div className="p-6 flex flex-col flex-1">
                  {/* Line 1: Quiet Unboxed Metadata + Stock Status (No Pill Clutter) */}
                  <div className="flex items-center justify-between gap-2 text-[12px] text-[#6B7280]">
                    <span className="truncate">
                      {dept.name} <span aria-hidden="true">·</span> {product.origin}
                    </span>
                    <span
                      className={`shrink-0 font-medium ${
                        outOfStock
                          ? 'text-[#991B1B]'
                          : lowStock
                            ? 'text-[#9A6B19]'
                            : 'text-[#142B24]'
                      }`}
                    >
                      {outOfStock
                        ? 'Sold Out'
                        : lowStock
                          ? `${product.stock} Left`
                          : product.editionNote ?? 'In Stock'}
                    </span>
                  </div>

                  {/* Line 2: Product Name & Subtitle */}
                  <button
                    type="button"
                    onClick={() => onQuickView(product)}
                    className="mt-2 text-left cursor-pointer group/title"
                  >
                    <h3 className="font-serif text-[19px] font-normal text-[#0B0D11] leading-snug group-hover/title:text-[#8E6D28] transition-colors">
                      {product.name}
                    </h3>
                  </button>
                  <p className="mt-1 text-[13px] text-[#6B7280] line-clamp-1">
                    {product.material}
                  </p>

                  {/* Line 3: Price + Reviews + Direct Mobile-Friendly Action */}
                  <div className="mt-auto pt-5 flex items-center justify-between gap-3 border-t border-[#E5E1DA]/70">
                    <div>
                      <p className="text-[16px] font-semibold text-[#0B0D11] tabular-nums">
                        {formatCurrency(product.price)}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-[12px] text-[#6B7280] tabular-nums">
                        <Star
                          className="w-3 h-3 fill-[#C8A253] text-[#C8A253]"
                          aria-hidden="true"
                        />
                        <span>{product.rating.toFixed(1)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{product.reviewCount} reviews</span>
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={outOfStock}
                      onClick={() => onQuickAdd(product)}
                      className={`h-10 px-4 text-[12px] font-medium border transition-colors whitespace-nowrap shrink-0 ${
                        outOfStock
                          ? 'border-[#E5E1DA] text-[#6B7280] cursor-not-allowed'
                          : 'border-[#0B0D11] text-[#0B0D11] hover:bg-[#0B0D11] hover:text-[#F9F8F5] cursor-pointer'
                      }`}
                    >
                      {outOfStock ? 'Unavailable' : 'Add to Bag'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
