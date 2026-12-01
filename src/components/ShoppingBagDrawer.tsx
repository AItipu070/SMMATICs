import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import {
  EXPRESS_SHIPPING_FEE,
  FREE_SHIPPING_THRESHOLD,
  formatCurrency,
} from '../lib/format';
import type { CartItem, OrderRecord, Product } from '../types';
import { AtelierVisual } from './AtelierVisual';

interface ShoppingBagDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQuantity: (productId: string, variantId: string, delta: number) => void;
  onRemoveItem: (productId: string, variantId: string) => void;
  onClearBag: () => void;
  onOrderCompleted: (order: OrderRecord, updatedProducts: Product[]) => void;
}

type DrawerStep = 'bag' | 'checkout' | 'confirmed';

export function ShoppingBagDrawer({
  open,
  items,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onClearBag,
  onOrderCompleted,
}: ShoppingBagDrawerProps) {
  const [step, setStep] = useState<DrawerStep>('bag');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<
    'Private Wire' | 'Card Authorization' | 'Concierge COD'
  >('Card Authorization');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (open && items.length === 0 && step === 'checkout') {
      setStep('bag');
    }
  }, [open, items.length, step]);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const progressPct = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));
  const shippingFee = subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : EXPRESS_SHIPPING_FEE;
  const total = subtotal + shippingFee;

  const handleClose = () => {
    if (step === 'confirmed') {
      setStep('bag');
      setConfirmedOrder(null);
    }
    setError(null);
    onClose();
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          customerEmail,
          shippingAddress,
          city,
          postalCode,
          paymentMethod,
          items: items.map((item) => ({
            productId: item.productId,
            variantId: item.variantId,
            quantity: item.quantity,
          })),
        }),
      });

      const data = (await response.json()) as {
        order?: OrderRecord;
        products?: Product[];
        error?: string;
      };

      if (!response.ok || !data.order) {
        setError(data.error ?? 'Unable to complete your acquisition. Please verify your details.');
        return;
      }

      setConfirmedOrder(data.order);
      setStep('confirmed');
      onClearBag();
      onOrderCompleted(data.order, data.products ?? []);
      setCustomerName('');
      setCustomerEmail('');
      setShippingAddress('');
      setCity('');
      setPostalCode('');
    } catch {
      setError('Network interruption while contacting the atelier server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
      className="fixed inset-0 z-50 flex justify-end bg-[#0B0D11]/60 backdrop-blur-xs"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-[460px] h-full bg-[#F9F8F5] border-l border-[#E5E1DA] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-6 h-16 border-b border-[#E5E1DA] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => {
                  setStep('bag');
                  setError(null);
                }}
                aria-label="Back to shopping bag"
                className="p-1.5 -ml-1.5 text-[#0B0D11] hover:text-[#C8A253] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h2 className="font-serif text-[20px] font-normal text-[#0B0D11]">
              {step === 'bag' && 'Acquisition Bag'}
              {step === 'checkout' && 'Private Dispatch Details'}
              {step === 'confirmed' && 'Acquisition Confirmed'}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close shopping bag"
            className="h-9 w-9 inline-flex items-center justify-center text-[#0B0D11]/75 hover:text-[#0B0D11] border border-transparent hover:border-[#E5E1DA] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Progressive $250 Complimentary Express Shipping Bar */}
        {step !== 'confirmed' && (
          <div className="px-6 py-4 bg-[#F1EEE8] border-b border-[#E5E1DA] shrink-0">
            <div className="flex items-center justify-between text-[12px] mb-2">
              <span className="text-[#0B0D11]">
                {subtotal === 0
                  ? `Complimentary express courier on acquisitions over ${formatCurrency(FREE_SHIPPING_THRESHOLD)}`
                  : remainingForFreeShipping === 0
                    ? 'Complimentary worldwide express courier unlocked'
                    : `Add ${formatCurrency(remainingForFreeShipping)} for complimentary express courier`}
              </span>
              <span className="font-mono text-[#142B24] tabular-nums">{progressPct}%</span>
            </div>
            <div className="h-1.5 w-full bg-[#E5E1DA] overflow-hidden">
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${progressPct}%`,
                  backgroundColor: remainingForFreeShipping === 0 ? '#142B24' : '#C8A253',
                }}
              />
            </div>
          </div>
        )}

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {step === 'bag' && (
            <>
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <ShoppingBag className="w-8 h-8 text-[#6B7280]/50 mb-4" aria-hidden="true" />
                  <p className="font-serif text-[20px] text-[#0B0D11]">
                    Your bag is currently empty
                  </p>
                  <p className="mt-2 text-[13px] text-[#6B7280] max-w-xs">
                    Explore Sanctuary, Companions, Atelier, and Bespoke editions to curate your selection.
                  </p>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="mt-6 h-10 px-5 bg-[#0B0D11] text-[#F9F8F5] text-[13px] font-medium hover:bg-[#1E222B] transition-colors cursor-pointer"
                  >
                    Continue Browsing
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-[#E5E1DA]">
                  {items.map((item) => (
                    <li
                      key={`${item.productId}-${item.variantId}`}
                      className="py-4 first:pt-0 flex gap-4"
                    >
                      <div className="w-20 h-20 shrink-0 border border-[#E5E1DA] overflow-hidden">
                        <AtelierVisual
                          name={item.name}
                          material={item.variantLabel}
                          origin=""
                          sku={item.sku}
                          imageUrl={item.imageUrl}
                          visualTreatment={item.visualTreatment}
                          zoomOnHover={false}
                          className="h-full w-full"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-serif text-[16px] text-[#0B0D11] leading-snug">
                            {item.name}
                          </h3>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.productId, item.variantId)}
                            aria-label={`Remove ${item.name}`}
                            className="p-1 text-[#6B7280] hover:text-[#991B1B] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <p className="mt-0.5 text-[12px] text-[#6B7280] truncate">
                          {item.variantLabel}
                        </p>

                        <div className="mt-3 flex items-center justify-between gap-2">
                          <div className="inline-flex items-center border border-[#E5E1DA] bg-[#FFFFFF]">
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(item.productId, item.variantId, -1)}
                              aria-label="Decrease quantity"
                              className="h-8 w-8 inline-flex items-center justify-center text-[#0B0D11] hover:bg-[#F1EEE8] cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-8 text-center text-[12px] font-mono tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(item.productId, item.variantId, 1)}
                              aria-label="Increase quantity"
                              className="h-8 w-8 inline-flex items-center justify-center text-[#0B0D11] hover:bg-[#F1EEE8] cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          <p className="text-[14px] font-semibold text-[#0B0D11] tabular-nums">
                            {formatCurrency(item.unitPrice * item.quantity)}
                          </p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {step === 'checkout' && (
            <form id="checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-4">
              <p className="text-[13px] text-[#6B7280] leading-relaxed">
                All prices and vault stock levels are verified server-side prior to reservation.
              </p>

              {error && (
                <div className="p-3.5 bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#991B1B]">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-[12px] font-medium text-[#0B0D11] mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Elena Marchetti"
                  className="w-full h-10 px-3.5 bg-[#FFFFFF] border border-[#E5E1DA] text-[14px] focus:outline-none focus:border-[#C8A253]"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#0B0D11] mb-1.5">
                  Client Email
                </label>
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="client@domain.com"
                  className="w-full h-10 px-3.5 bg-[#FFFFFF] border border-[#E5E1DA] text-[14px] focus:outline-none focus:border-[#C8A253]"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#0B0D11] mb-1.5">
                  Street Address
                </label>
                <input
                  type="text"
                  required
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="Via Solferino 18"
                  className="w-full h-10 px-3.5 bg-[#FFFFFF] border border-[#E5E1DA] text-[14px] focus:outline-none focus:border-[#C8A253]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#0B0D11] mb-1.5">
                    City
                  </label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Milan"
                    className="w-full h-10 px-3.5 bg-[#FFFFFF] border border-[#E5E1DA] text-[14px] focus:outline-none focus:border-[#C8A253]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#0B0D11] mb-1.5">
                    Postal Code
                  </label>
                  <input
                    type="text"
                    required
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="20121"
                    className="w-full h-10 px-3.5 bg-[#FFFFFF] border border-[#E5E1DA] text-[14px] focus:outline-none focus:border-[#C8A253]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#0B0D11] mb-1.5">
                  Settlement Method
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Card Authorization', 'Private Wire', 'Concierge COD'] as const).map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`px-2.5 py-2.5 text-[12px] font-medium border text-center transition-colors cursor-pointer ${
                        paymentMethod === method
                          ? 'border-[#0B0D11] bg-[#0B0D11] text-[#F9F8F5]'
                          : 'border-[#E5E1DA] bg-[#FFFFFF] text-[#0B0D11]/80 hover:border-[#0B0D11]/40'
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>
            </form>
          )}

          {step === 'confirmed' && confirmedOrder && (
            <div className="py-4">
              <div className="flex items-center gap-2.5 text-[#142B24] mb-3">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span className="text-[13px] font-medium">
                  Order {confirmedOrder.id} Confirmed — Preparing Shipment
                </span>
              </div>

              <h3 className="font-serif text-[24px] text-[#0B0D11]">
                Thank you, {confirmedOrder.customerName}
              </h3>
              <p className="mt-2 text-[13px] text-[#6B7280] leading-relaxed">
                Your acquisition has been logged in the SMMATICS vault and inventory has been reserved. A provenance dossier will accompany your shipment to {confirmedOrder.city}.
              </p>

              <div className="mt-6 bg-[#FFFFFF] border border-[#E5E1DA] p-5 space-y-3 text-[13px]">
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">Reference</span>
                  <span className="font-mono text-[#0B0D11]">{confirmedOrder.id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">Settlement</span>
                  <span className="text-[#0B0D11]">{confirmedOrder.paymentMethod}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">Destination</span>
                  <span className="text-[#0B0D11] text-right">
                    {confirmedOrder.shippingAddress}, {confirmedOrder.city} {confirmedOrder.postalCode}
                  </span>
                </div>
                <div className="pt-3 border-t border-[#E5E1DA] space-y-1.5">
                  {confirmedOrder.items.map((item) => (
                    <div key={`${item.sku}-${item.name}`} className="flex justify-between gap-2">
                      <span className="text-[#0B0D11] truncate">
                        {item.quantity} × {item.name}
                      </span>
                      <span className="font-mono tabular-nums shrink-0">
                        {formatCurrency(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="pt-3 border-t border-[#E5E1DA] flex justify-between font-semibold text-[#0B0D11]">
                  <span>Total Settled</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrency(confirmedOrder.total)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                className="mt-6 w-full h-11 bg-[#0B0D11] text-[#F9F8F5] text-[13px] font-medium hover:bg-[#1E222B] transition-colors cursor-pointer"
              >
                Return to Atelier
              </button>
            </div>
          )}
        </div>

        {/* Drawer Footer Summary & Checkout Trigger */}
        {step !== 'confirmed' && items.length > 0 && (
          <div className="p-6 border-t border-[#E5E1DA] bg-[#FFFFFF] shrink-0">
            <div className="space-y-2 text-[13px]">
              <div className="flex justify-between text-[#6B7280]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums text-[#0B0D11]">
                  {formatCurrency(subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-[#6B7280]">
                <span>Worldwide Express Courier</span>
                <span className="font-mono tabular-nums text-[#142B24]">
                  {shippingFee === 0 ? 'Complimentary' : formatCurrency(shippingFee)}
                </span>
              </div>
              <div className="pt-2.5 border-t border-[#E5E1DA] flex justify-between text-[15px] font-semibold text-[#0B0D11]">
                <span>Estimated Total</span>
                <span className="font-mono tabular-nums">{formatCurrency(total)}</span>
              </div>
            </div>

            {step === 'bag' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="mt-5 w-full h-12 bg-[#0B0D11] text-[#F9F8F5] text-[14px] font-medium hover:bg-[#142B24] transition-colors cursor-pointer"
              >
                Proceed to Private Checkout
              </button>
            ) : (
              <button
                type="submit"
                form="checkout-form"
                disabled={submitting}
                className="mt-5 w-full h-12 bg-[#0B0D11] text-[#F9F8F5] text-[14px] font-medium hover:bg-[#142B24] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting ? 'Verifying Vault & Confirming...' : `Confirm Acquisition · ${formatCurrency(total)}`}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
