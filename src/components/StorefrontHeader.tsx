import { useState } from 'react';
import { Lock, Search, ShoppingBag, X } from 'lucide-react';
import { DEPARTMENTS } from '../lib/format';
import type { DepartmentId } from '../types';

interface StorefrontHeaderProps {
  activeDepartment: DepartmentId | 'all';
  onSelectDepartment: (dept: DepartmentId | 'all') => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  cartCount: number;
  onOpenCart: () => void;
  onOpenAdmin: () => void;
}

export function StorefrontHeader({
  activeDepartment,
  onSelectDepartment,
  searchQuery,
  onSearchChange,
  cartCount,
  onOpenCart,
  onOpenAdmin,
}: StorefrontHeaderProps) {
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const handleNavClick = (dept: DepartmentId) => {
    onSelectDepartment(dept);
    const catalog = document.getElementById('catalog');
    if (catalog) {
      catalog.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="sticky top-0 z-40">
      {/* Slim dismissible worldwide concierge strip (36px max) */}
      {!bannerDismissed && (
        <div className="bg-[#0B0D11] text-[#F9F8F5] border-b border-white/10">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-8 h-9 flex items-center justify-between gap-4 text-[12px]">
            <p className="truncate text-[#F9F8F5]/85 tracking-[0.01em]">
              Complimentary express courier on worldwide acquisitions over $250
              <span className="hidden md:inline text-[#DFC48A] ml-2">· Milan &amp; Kyoto Dispatch</span>
            </p>
            <div className="flex items-center gap-4 shrink-0">
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1.5 text-[12px] text-[#DFC48A] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lock className="w-3 h-3" aria-hidden="true" />
                <span>Admin Console</span>
              </button>
              <button
                type="button"
                onClick={() => setBannerDismissed(true)}
                aria-label="Dismiss concierge notice"
                className="text-[#F9F8F5]/60 hover:text-white transition-colors p-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main 3-Zone Architectural Navigation Bar */}
      <header className="bg-[#F9F8F5]/95 backdrop-blur-md border-b border-[#E5E1DA]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark with Burnished Champagne Emblem */}
          <button
            type="button"
            onClick={() => {
              onSelectDepartment('all');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-2.5 text-[#0B0D11] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C8A253]"
          >
            <svg
              viewBox="0 0 24 24"
              className="w-5 h-5 shrink-0"
              aria-hidden="true"
            >
              <rect x="2.5" y="2.5" width="19" height="19" fill="none" stroke="#C8A253" strokeWidth="1.5" />
              <path d="M7.5 16.5 L12 6.5 L16.5 16.5" fill="none" stroke="#0B0D11" strokeWidth="1.5" />
              <line x1="9.2" y1="13" x2="14.8" y2="13" stroke="#C8A253" strokeWidth="1.3" />
            </svg>
            <span className="font-serif text-[20px] font-medium tracking-[0.18em]">
              SMMATICS
            </span>
          </button>

          {/* Zone 2: 4 Clean Single-Line Department Navigation Links */}
          <nav
            aria-label="Departments"
            className="hidden md:flex items-center gap-7 text-[14px] font-medium text-[#0B0D11]/75"
          >
            {DEPARTMENTS.map((dept) => {
              const isActive = activeDepartment === dept.id;
              return (
                <button
                  key={dept.id}
                  type="button"
                  onClick={() => handleNavClick(dept.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-200 cursor-pointer ${
                    isActive
                      ? 'text-[#0B0D11]'
                      : 'text-[#0B0D11]/70 hover:text-[#0B0D11]'
                  }`}
                >
                  <span>{dept.name}</span>
                  <span
                    className={`absolute left-0 right-0 -bottom-0.5 h-[1.5px] bg-[#C8A253] transition-transform duration-200 origin-left ${
                      isActive ? 'scale-x-100' : 'scale-x-0'
                    }`}
                  />
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Compact Search Toggle + Shopping Bag Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label={searchOpen ? 'Close search' : 'Search collection'}
              aria-expanded={searchOpen}
              className={`h-10 w-10 inline-flex items-center justify-center border transition-colors duration-200 cursor-pointer ${
                searchOpen || searchQuery
                  ? 'border-[#C8A253] text-[#0B0D11] bg-[#F1EEE8]'
                  : 'border-transparent text-[#0B0D11]/75 hover:text-[#0B0D11] hover:border-[#E5E1DA]'
              }`}
            >
              <Search className="w-4 h-4" />
            </button>

            {bannerDismissed && (
              <button
                type="button"
                onClick={onOpenAdmin}
                aria-label="Open Admin Console"
                className="h-10 px-3 hidden sm:inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0B0D11]/75 hover:text-[#0B0D11] border border-[#E5E1DA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5 text-[#C8A253]" />
                <span>Console</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenCart}
              className="h-10 px-4 inline-flex items-center gap-2 bg-[#0B0D11] text-[#F9F8F5] text-[13px] font-medium hover:bg-[#1E222B] transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 text-[#DFC48A]" aria-hidden="true" />
              <span>Bag</span>
              <span className="tabular-nums text-[#DFC48A] font-mono text-[12px]">
                ({cartCount})
              </span>
            </button>
          </div>
        </div>

        {/* Collapsible Live Search Bar */}
        {searchOpen && (
          <div className="border-t border-[#E5E1DA] bg-[#F9F8F5]">
            <div className="max-w-[1360px] mx-auto px-4 sm:px-8 py-3 flex items-center gap-3">
              <Search className="w-4 h-4 text-[#6B7280] shrink-0" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  const catalog = document.getElementById('catalog');
                  if (catalog && e.target.value.trim().length === 1) {
                    catalog.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }
                }}
                placeholder="Search by material, piece, or atelier origin (e.g. Calacatta, cashmere, Florence)..."
                autoFocus
                className="w-full bg-transparent text-[14px] text-[#0B0D11] placeholder:text-[#6B7280] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="text-[12px] text-[#6B7280] hover:text-[#0B0D11] whitespace-nowrap cursor-pointer"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search bar"
                className="p-1 text-[#6B7280] hover:text-[#0B0D11] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </header>
    </div>
  );
}
