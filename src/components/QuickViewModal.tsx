import { useEffect, useState } from 'react';
import { Check, Minus, Plus, ShieldCheck, Star, X } from 'lucide-react';
import { DEPARTMENT_MAP, formatCurrency } from '../lib/format';
import type { Product, ProductVariant } from '../types';
import { AtelierVisual } from './AtelierVisual';

interface QuickViewModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToBag: (product: Product, variant: ProductVariant, quantity: number) => void;
}

export function QuickViewModal({
  product,
  onClose,
  onAddToBag,
}: QuickViewModalProps) {
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);

  useEffect(() => {
    if (product) {
      setSelectedVariantId(product.variants[0]?.id ?? '');
      setQuantity(1);
    }
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [product, onClose]);

  if (!product) return null;

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0];
  const unitPrice = product.price + (selectedVariant ? selectedVariant.priceDelta : 0);
  const fullSku = selectedVariant ? `${product.sku}-${selectedVariant.skuSuffix}` : product.sku;
  const maxOrderQty = Math.min(10, product.stock);
  const outOfStock = product.stock === 0;
  const dept = DEPARTMENT_MAP[product.department];

  const handleSubmit = () => {
    if (outOfStock || !selectedVariant) return;
    onAddToBag(product, selectedVariant, quantity);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-view-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#0B0D11]/70 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-[#F9F8F5] border border-[#E5E1DA] grid grid-cols-1 lg:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick view"
          className="absolute top-4 right-4 z-20 h-10 w-10 bg-[#F9F8F5]/90 border border-[#E5E1DA] inline-flex items-center justify-center text-[#0B0D11] hover:border-[#0B0D11] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Left Column: Studio Visual & Technical Provenance */}
        <div className="lg:col-span-6 bg-[#EFECE5] flex flex-col">
          <div className="aspect-[4/3] lg:flex-1 lg:min-h-[380px]">
            <AtelierVisual
              name={product.name}
              material={product.material}
              origin={product.origin}
              sku={fullSku}
              imageUrl={product.imageUrl}
              visualTreatment={product.visualTreatment}
              zoomOnHover={false}
              className="h-full w-full"
            />
          </div>
          <div className="p-5 bg-[#F1EEE8] border-t border-[#E5E1DA] grid grid-cols-2 gap-4 text-[12px]">
            <div>
              <p className="text-[#6B7280]">Provenance</p>
              <p className="mt-0.5 text-[#0B0D11] font-medium">{product.origin}</p>
            </div>
            <div>
              <p className="text-[#6B7280]">Specifications</p>
              <p className="mt-0.5 text-[#0B0D11] font-medium">{product.dimensions}</p>
            </div>
          </div>
        </div>

        {/* Right Column: Contiguous Purchase Module */}
        <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col">
          <div className="flex items-center gap-2 text-[12px] text-[#6B7280]">
            <span>{dept.name}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{fullSku}</span>
          </div>

          <h2
            id="quick-view-title"
            className="mt-2 font-serif text-[26px] sm:text-[30px] font-normal text-[#0B0D11] leading-tight pr-8"
          >
            {product.name}
          </h2>

          <div className="mt-3 flex items-center justify-between gap-4 pb-5 border-b border-[#E5E1DA]">
            <p className="text-[22px] font-semibold text-[#0B0D11] tabular-nums">
              {formatCurrency(unitPrice)}
            </p>
            <div className="flex items-center gap-1.5 text-[13px] text-[#6B7280] tabular-nums">
              <Star className="w-3.5 h-3.5 fill-[#C8A253] text-[#C8A253]" aria-hidden="true" />
              <span className="text-[#0B0D11] font-medium">{product.rating.toFixed(1)}</span>
              <span>({product.reviewCount} client reviews)</span>
            </div>
          </div>

          <p className="mt-5 text-[14px] leading-[1.65] text-[#0B0D11]/80">
            {product.description}
          </p>

          {/* Dynamic Variant Selection */}
          <div className="mt-6">
            <div className="flex items-center justify-between text-[12px] mb-2.5">
              <span className="font-medium text-[#0B0D11]">Select Finish / Proportion</span>
              <span className="text-[#6B7280]">{selectedVariant?.finishOrSize}</span>
            </div>
            <div className="space-y-2">
              {product.variants.map((variant) => {
                const active = variant.id === selectedVariant?.id;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => setSelectedVariantId(variant.id)}
                    className={`w-full px-4 py-3 border text-left flex items-center justify-between gap-3 transition-colors duration-200 cursor-pointer ${
                      active
                        ? 'border-[#0B0D11] bg-[#FFFFFF]'
                        : 'border-[#E5E1DA] bg-transparent hover:border-[#0B0D11]/40'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 text-[13px] text-[#0B0D11]">
                      <span
                        className={`w-4 h-4 border flex items-center justify-center shrink-0 ${
                          active ? 'border-[#0B0D11] bg-[#0B0D11] text-[#DFC48A]' : 'border-[#6B7280]/40'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" />}
                      </span>
                      <span>{variant.label}</span>
                    </span>
                    <span className="text-[12px] font-mono text-[#6B7280] tabular-nums shrink-0">
                      {variant.priceDelta > 0 ? `+${formatCurrency(variant.priceDelta)}` : 'Included'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity Stepper & Stock Availability */}
          <div className="mt-6 flex items-center justify-between gap-4">
            <div className="inline-flex items-center border border-[#E5E1DA] bg-[#FFFFFF]">
              <button
                type="button"
                disabled={quantity <= 1 || outOfStock}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="h-11 w-11 inline-flex items-center justify-center text-[#0B0D11] hover:bg-[#F1EEE8] disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-11 text-center text-[14px] font-mono tabular-nums text-[#0B0D11]">
                {quantity}
              </span>
              <button
                type="button"
                disabled={quantity >= maxOrderQty || outOfStock}
                onClick={() => setQuantity((q) => Math.min(maxOrderQty, q + 1))}
                aria-label="Increase quantity"
                className="h-11 w-11 inline-flex items-center justify-center text-[#0B0D11] hover:bg-[#F1EEE8] disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <p
              className={`text-[13px] font-medium tabular-nums ${
                outOfStock
                  ? 'text-[#991B1B]'
                  : product.stock <= 4
                    ? 'text-[#9A6B19]'
                    : 'text-[#142B24]'
              }`}
            >
              {outOfStock
                ? 'Currently unavailable in vault'
                : `${product.stock} unit${product.stock === 1 ? '' : 's'} available for immediate dispatch`}
            </p>
          </div>

          {/* Primary Purchase CTA */}
          <button
            type="button"
            disabled={outOfStock}
            onClick={handleSubmit}
            className={`mt-6 w-full h-12 px-6 text-[14px] font-medium transition-colors duration-200 flex items-center justify-between ${
              outOfStock
                ? 'bg-[#6B7280] text-[#F9F8F5] cursor-not-allowed'
                : 'bg-[#0B0D11] text-[#F9F8F5] hover:bg-[#142B24] cursor-pointer'
            }`}
          >
            <span>{outOfStock ? 'Vault Depleted' : 'Add Acquisition to Bag'}</span>
            <span className="font-mono tabular-nums text-[#DFC48A]">
              {formatCurrency(unitPrice * quantity)}
            </span>
          </button>

          <p className="mt-4 flex items-center gap-2 text-[12px] text-[#6B7280]">
            <ShieldCheck className="w-4 h-4 text-[#142B24] shrink-0" aria-hidden="true" />
            <span>
              Numbered provenance certificate and linen keepsake presentation included.
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
