import { useCallback, useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { AdminConsole } from './components/AdminConsole';
import { DepartmentShowcase } from './components/DepartmentShowcase';
import { EditorialHero } from './components/EditorialHero';
import { ProductCatalog, type SortOption } from './components/ProductCatalog';
import { QuickViewModal } from './components/QuickViewModal';
import { ShoppingBagDrawer } from './components/ShoppingBagDrawer';
import { StorefrontHeader } from './components/StorefrontHeader';
import { TrustAndFooter } from './components/TrustAndFooter';
import type {
  CartItem,
  DepartmentId,
  OrderRecord,
  Product,
  ProductVariant,
} from './types';

const BAG_STORAGE_KEY = 'smmatics_acquisition_bag_v1';

function loadSavedBag(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(BAG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as CartItem[]) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [view, setView] = useState<'storefront' | 'admin'>('storefront');
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [activeDepartment, setActiveDepartment] = useState<DepartmentId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>(loadSavedBag);
  const [toast, setToast] = useState<string | null>(null);

  // Admin session token held strictly in React memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Persist customer shopping bag locally across refreshes
  useEffect(() => {
    try {
      window.localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignore storage quota restrictions
    }
  }, [cartItems]);

  const fetchProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const res = await fetch('/api/products');
      if (res.ok) {
        const data = (await res.json()) as { products: Product[] };
        setProducts(data.products);
      }
    } catch {
      // Retain existing state if network temporarily unavailable
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  useEffect(() => {
    void fetchProducts();
  }, [fetchProducts]);

  const handleAddToBag = useCallback(
    (product: Product, variant: ProductVariant, quantity: number) => {
      if (product.stock <= 0) return;

      const unitPrice = product.price + variant.priceDelta;
      const sku = `${product.sku}-${variant.skuSuffix}`;

      setCartItems((prev) => {
        const idx = prev.findIndex(
          (item) => item.productId === product.id && item.variantId === variant.id,
        );
        if (idx >= 0) {
          const updated = [...prev];
          const nextQty = Math.min(product.stock, updated[idx].quantity + quantity);
          updated[idx] = { ...updated[idx], quantity: nextQty, unitPrice };
          return updated;
        }
        return [
          ...prev,
          {
            productId: product.id,
            variantId: variant.id,
            variantLabel: variant.label,
            sku,
            name: product.name,
            department: product.department,
            unitPrice,
            quantity: Math.min(product.stock, quantity),
            imageUrl: product.imageUrl,
            visualTreatment: product.visualTreatment,
          },
        ];
      });

      showToast(`Added ${product.name} to your acquisition bag.`);
    },
    [showToast],
  );

  const handleQuickAdd = useCallback(
    (product: Product) => {
      const defaultVariant = product.variants[0];
      if (!defaultVariant) return;
      handleAddToBag(product, defaultVariant, 1);
    },
    [handleAddToBag],
  );

  const handleUpdateBagQuantity = useCallback(
    (productId: string, variantId: string, delta: number) => {
      const liveProduct = products.find((p) => p.id === productId);
      const maxStock = liveProduct ? liveProduct.stock : 10;

      setCartItems((prev) =>
        prev
          .map((item) => {
            if (item.productId !== productId || item.variantId !== variantId) {
              return item;
            }
            const nextQty = Math.min(maxStock, item.quantity + delta);
            return { ...item, quantity: nextQty };
          })
          .filter((item) => item.quantity > 0),
      );
    },
    [products],
  );

  const handleRemoveBagItem = useCallback((productId: string, variantId: string) => {
    setCartItems((prev) =>
      prev.filter((item) => !(item.productId === productId && item.variantId === variantId)),
    );
  }, []);

  const handleOrderCompleted = useCallback(
    (order: OrderRecord, updatedProducts: Product[]) => {
      if (updatedProducts.length > 0) {
        setProducts(updatedProducts);
      }
      showToast(`Acquisition ${order.id} confirmed and reserved.`);
    },
    [showToast],
  );

  const totalBagCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  if (view === 'admin') {
    return (
      <AdminConsole
        adminToken={adminToken}
        onSetAdminToken={setAdminToken}
        onProductsSynced={setProducts}
        onExitConsole={() => setView('storefront')}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F9F8F5] text-[#0B0D11] flex flex-col">
      <StorefrontHeader
        activeDepartment={activeDepartment}
        onSelectDepartment={setActiveDepartment}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        cartCount={totalBagCount}
        onOpenCart={() => setBagOpen(true)}
        onOpenAdmin={() => setView('admin')}
      />

      <main className="flex-1">
        <EditorialHero
          onExploreCatalog={() => {
            setActiveDepartment('all');
            const catalog = document.getElementById('catalog');
            if (catalog) catalog.scrollIntoView({ behavior: 'smooth' });
          }}
          onExploreSanctuary={() => {
            setActiveDepartment('sanctuary');
            const catalog = document.getElementById('catalog');
            if (catalog) catalog.scrollIntoView({ behavior: 'smooth' });
          }}
        />

        <DepartmentShowcase
          products={products}
          activeDepartment={activeDepartment}
          onSelectDepartment={setActiveDepartment}
        />

        <ProductCatalog
          products={products}
          loading={loadingProducts}
          activeDepartment={activeDepartment}
          onSelectDepartment={setActiveDepartment}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          sortBy={sortBy}
          onSortChange={setSortBy}
          onQuickView={setQuickViewProduct}
          onQuickAdd={handleQuickAdd}
        />

        <TrustAndFooter
          onSelectDepartment={setActiveDepartment}
          onOpenAdmin={() => setView('admin')}
        />
      </main>

      <QuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onAddToBag={handleAddToBag}
      />

      <ShoppingBagDrawer
        open={bagOpen}
        items={cartItems}
        onClose={() => setBagOpen(false)}
        onUpdateQuantity={handleUpdateBagQuantity}
        onRemoveItem={handleRemoveBagItem}
        onClearBag={() => setCartItems([])}
        onOrderCompleted={handleOrderCompleted}
      />

      {/* Subtle Add-to-Bag / Confirmation Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm bg-[#0B0D11] text-[#F9F8F5] border border-[#C8A253]/40 px-4 py-3.5 shadow-lg flex items-center gap-3 text-[13px]"
        >
          <Check className="w-4 h-4 text-[#DFC48A] shrink-0" aria-hidden="true" />
          <span className="flex-1">{toast}</span>
          <button
            type="button"
            onClick={() => {
              setToast(null);
              setBagOpen(true);
            }}
            className="text-[#DFC48A] hover:text-white font-medium whitespace-nowrap cursor-pointer"
          >
            View Bag
          </button>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="text-[#F9F8F5]/60 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
