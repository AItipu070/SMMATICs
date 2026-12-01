import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Clock,
  FileText,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Package,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  ShoppingBag,
  X,
} from 'lucide-react';
import {
  DEPARTMENT_MAP,
  DEPARTMENTS,
  formatCountdown,
  formatCurrency,
  formatTimestamp,
} from '../lib/format';
import type {
  AdminAuthStatus,
  AdminOverviewData,
  AdminSessionInfo,
  AuditCategory,
  AuditLogEntry,
  DepartmentId,
  OrderRecord,
  OrderStatus,
  Product,
} from '../types';

interface AdminConsoleProps {
  adminToken: string | null;
  onSetAdminToken: (token: string | null) => void;
  onProductsSynced: (products: Product[]) => void;
  onExitConsole: () => void;
}

type AdminTab = 'overview' | 'inventory' | 'orders' | 'security';

interface DraftEdit {
  price: number;
  stock: number;
  department: DepartmentId;
}

export function AdminConsole({
  adminToken,
  onSetAdminToken,
  onProductsSynced,
  onExitConsole,
}: AdminConsoleProps) {
  // Auth barrier state
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [session, setSession] = useState<AdminSessionInfo | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [setupEnable2FA, setSetupEnable2FA] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);
  const [sessionRemaining, setSessionRemaining] = useState(0);
  const [totpNotice, setTotpNotice] = useState<string | null>(null);

  // Dashboard workspace state
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [chainValid, setChainValid] = useState(true);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Inventory editing & filters
  const [invSearch, setInvSearch] = useState('');
  const [invDeptFilter, setInvDeptFilter] = useState<DepartmentId | 'all'>('all');
  const [invLowStockOnly, setInvLowStockOnly] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, DraftEdit>>({});
  const [savingProductId, setSavingProductId] = useState<string | null>(null);
  const [showAddPieceModal, setShowAddPieceModal] = useState(false);

  // New piece modal form
  const [newPieceName, setNewPieceName] = useState('');
  const [newPieceDept, setNewPieceDept] = useState<DepartmentId>('sanctuary');
  const [newPieceMaterial, setNewPieceMaterial] = useState('');
  const [newPieceOrigin, setNewPieceOrigin] = useState('Milan, Italy');
  const [newPiecePrice, setNewPiecePrice] = useState('850');
  const [newPieceStock, setNewPieceStock] = useState('8');
  const [newPieceEdition, setNewPieceEdition] = useState('');
  const [creatingPiece, setCreatingPiece] = useState(false);

  // Audit filter
  const [auditFilter, setAuditFilter] = useState<AuditCategory | 'all'>('all');

  const adminHeaders = useCallback(
    (includeJson = false): HeadersInit => {
      const headers: Record<string, string> = {
        'X-Requested-With': 'SMMATICS-Console',
      };
      if (includeJson) {
        headers['Content-Type'] = 'application/json';
      }
      if (adminToken) {
        headers.Authorization = `Bearer ${adminToken}`;
      }
      return headers;
    },
    [adminToken],
  );

  const fetchAuthStatus = useCallback(async () => {
    try {
      const res = await fetch('/admin/api/auth/status', { credentials: 'include' });
      if (res.ok) {
        const data = (await res.json()) as AdminAuthStatus;
        setAuthStatus(data);
        setLockoutSeconds(data.lockout.retryAfterSeconds);
      }
    } catch {
      // Ignore transient network errors on poll
    }
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    setWorkspaceLoading(true);
    setActionError(null);
    try {
      const headers = adminHeaders(false);
      const [overviewRes, productsRes, ordersRes, logsRes] = await Promise.all([
        fetch('/admin/api/overview', { headers, credentials: 'include' }),
        fetch('/admin/api/products', { headers, credentials: 'include' }),
        fetch('/admin/api/orders', { headers, credentials: 'include' }),
        fetch('/admin/api/audit-logs', { headers, credentials: 'include' }),
      ]);

      if (overviewRes.status === 401 || productsRes.status === 401) {
        onSetAdminToken(null);
        setSession(null);
        setAuthError('Your admin session expired. Please authenticate again.');
        await fetchAuthStatus();
        return;
      }

      if (overviewRes.ok) {
        setOverview((await overviewRes.json()) as AdminOverviewData);
      }
      if (productsRes.ok) {
        const pData = (await productsRes.json()) as { products: Product[] };
        setProducts(pData.products);
        onProductsSynced(pData.products);
      }
      if (ordersRes.ok) {
        const oData = (await ordersRes.json()) as { orders: OrderRecord[] };
        setOrders(oData.orders);
      }
      if (logsRes.ok) {
        const lData = (await logsRes.json()) as {
          logs: AuditLogEntry[];
          chainIntegrityValid: boolean;
        };
        setAuditLogs(lData.logs);
        setChainValid(lData.chainIntegrityValid);
      }
    } catch {
      setActionError('Unable to refresh atelier console data.');
    } finally {
      setWorkspaceLoading(false);
    }
  }, [adminHeaders, fetchAuthStatus, onProductsSynced, onSetAdminToken]);

  // Initial session & status verification
  useEffect(() => {
    let active = true;
    const init = async () => {
      setStatusLoading(true);
      try {
        const sessionRes = await fetch('/admin/api/session', {
          headers: adminHeaders(false),
          credentials: 'include',
        });
        if (active && sessionRes.ok) {
          const sData = (await sessionRes.json()) as AdminSessionInfo;
          setSession(sData);
          setSessionRemaining(sData.remainingSeconds);
        } else if (active) {
          setSession(null);
          await fetchAuthStatus();
        }
      } catch {
        if (active) {
          await fetchAuthStatus();
        }
      } finally {
        if (active) setStatusLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [adminHeaders, fetchAuthStatus]);

  // Load admin data once authenticated
  useEffect(() => {
    if (session?.authenticated) {
      void loadWorkspaceData();
    }
  }, [session?.authenticated, loadWorkspaceData]);

  // Live lockout countdown timer
  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockoutSeconds((prev) => {
        if (prev <= 1) {
          void fetchAuthStatus();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutSeconds, fetchAuthStatus]);

  // Live session expiry countdown timer
  useEffect(() => {
    if (!session?.authenticated) return;
    const timer = window.setInterval(() => {
      setSessionRemaining((prev) => {
        if (prev <= 1) {
          onSetAdminToken(null);
          setSession(null);
          setAuthError('Session timed out after 15 minutes of inactivity. Please re-authenticate.');
          void fetchAuthStatus();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [session?.authenticated, fetchAuthStatus, onSetAdminToken]);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passcode.length < 8) {
      setAuthError('Master passcode must be at least 8 characters.');
      return;
    }
    if (passcode !== confirmPasscode) {
      setAuthError('Passcode confirmation does not match.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const res = await fetch('/admin/api/auth/bootstrap', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SMMATICS-Console',
        },
        credentials: 'include',
        body: JSON.stringify({ passcode, enableTwoFactor: setupEnable2FA }),
      });

      const data = (await res.json()) as {
        token?: string;
        session?: AdminSessionInfo;
        provisioningTotpCode?: string;
        error?: string;
      };

      if (!res.ok || !data.session || !data.token) {
        setAuthError(data.error ?? 'Unable to initialize security vault.');
        await fetchAuthStatus();
        return;
      }

      onSetAdminToken(data.token);
      setSession(data.session);
      setSessionRemaining(data.session.remainingSeconds);
      setPasscode('');
      setConfirmPasscode('');
      if (data.provisioningTotpCode) {
        setTotpNotice(`2FA active. Current 30s TOTP verification code: ${data.provisioningTotpCode}`);
      }
    } catch {
      setAuthError('Network error while initializing security vault.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const res = await fetch('/admin/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SMMATICS-Console',
        },
        credentials: 'include',
        body: JSON.stringify({ passcode, totpCode }),
      });

      const data = (await res.json()) as {
        token?: string;
        session?: AdminSessionInfo;
        lockout?: AdminAuthStatus['lockout'];
        error?: string;
      };

      if (!res.ok || !data.session || !data.token) {
        setAuthError(data.error ?? 'Authentication rejected.');
        if (data.lockout) {
          setAuthStatus((prev) => (prev ? { ...prev, lockout: data.lockout! } : prev));
          setLockoutSeconds(data.lockout.retryAfterSeconds);
        }
        return;
      }

      onSetAdminToken(data.token);
      setSession(data.session);
      setSessionRemaining(data.session.remainingSeconds);
      setPasscode('');
      setTotpCode('');
    } catch {
      setAuthError('Network error while contacting authentication server.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/admin/api/auth/logout', {
        method: 'POST',
        headers: adminHeaders(false),
        credentials: 'include',
      });
    } catch {
      // Proceed with local teardown
    }
    onSetAdminToken(null);
    setSession(null);
    setSessionRemaining(0);
    setTotpNotice(null);
    await fetchAuthStatus();
  };

  const updateDraft = (product: Product, patch: Partial<DraftEdit>) => {
    setDrafts((prev) => {
      const current: DraftEdit = prev[product.id] ?? {
        price: product.price,
        stock: product.stock,
        department: product.department,
      };
      return {
        ...prev,
        [product.id]: { ...current, ...patch },
      };
    });
  };

  const handleSaveProduct = async (product: Product) => {
    const draft = drafts[product.id];
    if (!draft) return;
    setSavingProductId(product.id);
    setActionError(null);
    setActionMessage(null);

    try {
      const res = await fetch(`/admin/api/products/${encodeURIComponent(product.id)}`, {
        method: 'PATCH',
        headers: adminHeaders(true),
        credentials: 'include',
        body: JSON.stringify({
          price: Number(draft.price),
          stock: Number(draft.stock),
          department: draft.department,
        }),
      });

      const data = (await res.json()) as { products?: Product[]; error?: string };
      if (!res.ok) {
        setActionError(data.error ?? 'Failed to update inventory item.');
        return;
      }

      setDrafts((prev) => {
        const next = { ...prev };
        delete next[product.id];
        return next;
      });
      setActionMessage(`Saved changes for ${product.name} (${product.sku}) and appended audit record.`);
      await loadWorkspaceData();
    } catch {
      setActionError('Network error while saving inventory update.');
    } finally {
      setSavingProductId(null);
    }
  };

  const handleCreatePiece = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingPiece(true);
    setActionError(null);
    setActionMessage(null);

    try {
      const res = await fetch('/admin/api/products', {
        method: 'POST',
        headers: adminHeaders(true),
        credentials: 'include',
        body: JSON.stringify({
          name: newPieceName,
          department: newPieceDept,
          material: newPieceMaterial,
          origin: newPieceOrigin,
          price: Number(newPiecePrice),
          stock: Number(newPieceStock),
          editionNote: newPieceEdition || undefined,
        }),
      });

      const data = (await res.json()) as { product?: Product; error?: string };
      if (!res.ok || !data.product) {
        setActionError(data.error ?? 'Unable to create piece.');
        return;
      }

      setShowAddPieceModal(false);
      setNewPieceName('');
      setNewPieceMaterial('');
      setNewPieceEdition('');
      setActionMessage(`Added "${data.product.name}" (${data.product.sku}) to live storefront catalog.`);
      await loadWorkspaceData();
    } catch {
      setActionError('Network error while creating piece.');
    } finally {
      setCreatingPiece(false);
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    setActionError(null);
    setActionMessage(null);
    try {
      const res = await fetch(`/admin/api/orders/${encodeURIComponent(orderId)}`, {
        method: 'PATCH',
        headers: adminHeaders(true),
        credentials: 'include',
        body: JSON.stringify({ status }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setActionError(data.error ?? 'Unable to update order status.');
        return;
      }

      setActionMessage(`Order ${orderId} updated to ${status}.`);
      await loadWorkspaceData();
    } catch {
      setActionError('Network error while updating order status.');
    }
  };

  const handleToggle2FA = async (nextEnabled: boolean) => {
    setActionError(null);
    setActionMessage(null);
    setTotpNotice(null);
    try {
      const res = await fetch('/admin/api/security/2fa', {
        method: 'POST',
        headers: adminHeaders(true),
        credentials: 'include',
        body: JSON.stringify({ enabled: nextEnabled }),
      });

      const data = (await res.json()) as {
        twoFactorEnabled?: boolean;
        currentTotpPreview?: string;
        error?: string;
      };

      if (!res.ok) {
        setActionError(data.error ?? 'Unable to update 2FA setting.');
        return;
      }

      if (data.currentTotpPreview) {
        setTotpNotice(
          `TOTP 2FA enabled. Active 30-second verification code: ${data.currentTotpPreview}`,
        );
      } else {
        setActionMessage('TOTP two-factor requirement disabled for claimed vault logins.');
      }
      await loadWorkspaceData();
    } catch {
      setActionError('Network error updating security policy.');
    }
  };

  const filteredInventory = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (invDeptFilter !== 'all' && p.department !== invDeptFilter) return false;
      if (invLowStockOnly && p.stock > 4) return false;
      if (!q) return true;
      return `${p.name} ${p.sku} ${p.material} ${p.origin}`.toLowerCase().includes(q);
    });
  }, [products, invSearch, invDeptFilter, invLowStockOnly]);

  const filteredLogs = useMemo(() => {
    if (auditFilter === 'all') return auditLogs;
    return auditLogs.filter((entry) => entry.category === auditFilter);
  }, [auditLogs, auditFilter]);

  // ============================================================================
  // UNAUTHENTICATED RBAC SECURITY BARRIER VIEW
  // ============================================================================
  if (statusLoading) {
    return (
      <div className="min-h-screen bg-[#0B0D11] text-[#F9F8F5] flex items-center justify-center p-6">
        <div className="text-center">
          <p className="font-serif text-[22px] tracking-[0.14em] text-[#DFC48A]">SMMATICS</p>
          <p className="mt-2 text-[13px] text-[#F9F8F5]/60">
            Verifying ROLE_ADMIN security barrier...
          </p>
        </div>
      </div>
    );
  }

  if (!session?.authenticated) {
    const isSetup = Boolean(authStatus?.setupRequired);
    const isLocked = lockoutSeconds > 0 || Boolean(authStatus?.lockout.locked);

    return (
      <div className="min-h-screen bg-[#0B0D11] text-[#F9F8F5] flex flex-col">
        {/* Top return bar */}
        <div className="px-6 sm:px-10 h-16 border-b border-white/10 flex items-center justify-between">
          <button
            type="button"
            onClick={onExitConsole}
            className="inline-flex items-center gap-2 text-[13px] text-[#F9F8F5]/75 hover:text-[#DFC48A] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Storefront</span>
          </button>
          <span className="font-mono text-[12px] text-[#F9F8F5]/55 tabular-nums">
            Client IP · {authStatus?.clientIp ?? '—'}
          </span>
        </div>

        <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
          <div className="w-full max-w-[460px] bg-[#F9F8F5] text-[#0B0D11] border border-[#E5E1DA] p-8 sm:p-10">
            <div className="flex items-center justify-between pb-6 border-b border-[#E5E1DA]">
              <div>
                <p className="text-[12px] font-mono text-[#6B7280]">
                  ROLE_ADMIN · VAULT GATEWAY
                </p>
                <h1 className="mt-1 font-serif text-[26px] font-normal text-[#0B0D11]">
                  {isSetup ? 'Initialize Admin Vault' : 'Admin Security Console'}
                </h1>
              </div>
              <div className="h-11 w-11 bg-[#0B0D11] text-[#DFC48A] flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" aria-hidden="true" />
              </div>
            </div>

            {isLocked ? (
              <div className="mt-6 p-5 bg-[#FEF2F2] border border-[#FECACA]">
                <div className="flex items-center gap-2 text-[#991B1B] font-medium text-[14px]">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Brute-Force Lockout Active</span>
                </div>
                <p className="mt-2 text-[13px] text-[#7F1D1D] leading-relaxed">
                  Five failed authentication attempts were recorded from this IP address within a 15-minute window. This event has been recorded in the immutable security audit log.
                </p>
                <p className="mt-4 font-mono text-[22px] font-medium text-[#991B1B] tabular-nums">
                  {formatCountdown(lockoutSeconds)} remaining
                </p>
              </div>
            ) : isSetup ? (
              <form onSubmit={handleBootstrap} className="mt-6 space-y-4">
                <p className="text-[13px] text-[#6B7280] leading-relaxed">
                  No server-side master passcode is configured yet. Claim this console once by setting a strong passcode—it is salted and hashed on the server using <span className="font-mono text-[#0B0D11]">scrypt</span>, and this setup screen locks permanently after completion.
                </p>

                {authError && (
                  <div className="p-3.5 bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#991B1B]">
                    {authError}
                  </div>
                )}

                <div>
                  <label className="block text-[12px] font-medium text-[#0B0D11] mb-1.5">
                    Create Master Passcode (min. 8 characters)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Enter master passcode"
                    className="w-full h-11 px-3.5 bg-[#FFFFFF] border border-[#E5E1DA] text-[14px] focus:outline-none focus:border-[#C8A253]"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-[#0B0D11] mb-1.5">
                    Confirm Master Passcode
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmPasscode}
                    onChange={(e) => setConfirmPasscode(e.target.value)}
                    placeholder="Re-enter master passcode"
                    className="w-full h-11 px-3.5 bg-[#FFFFFF] border border-[#E5E1DA] text-[14px] focus:outline-none focus:border-[#C8A253]"
                  />
                </div>

                <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={setupEnable2FA}
                    onChange={(e) => setSetupEnable2FA(e.target.checked)}
                    className="mt-1 accent-[#0B0D11]"
                  />
                  <span className="text-[12px] text-[#6B7280] leading-relaxed">
                    Enable RFC 6238 TOTP 2FA verification (can also be toggled inside the Security tab).
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full h-12 bg-[#0B0D11] text-[#F9F8F5] text-[14px] font-medium hover:bg-[#142B24] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {authSubmitting ? 'Securing Vault...' : 'Claim Vault & Enter Console'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                <p className="text-[13px] text-[#6B7280] leading-relaxed">
                  Authenticate to manage SMMATICS inventory, client acquisitions, and security audit logs. Sessions expire automatically after 15 minutes.
                </p>

                {authError && (
                  <div className="p-3.5 bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#991B1B]">
                    {authError}
                  </div>
                )}

                <div>
                  <label className="block text-[12px] font-medium text-[#0B0D11] mb-1.5">
                    Admin Passcode
                  </label>
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Enter administrator passcode"
                    className="w-full h-11 px-3.5 bg-[#FFFFFF] border border-[#E5E1DA] text-[14px] focus:outline-none focus:border-[#C8A253]"
                  />
                </div>

                {authStatus?.twoFactorEnabled && (
                  <div>
                    <label className="block text-[12px] font-medium text-[#0B0D11] mb-1.5">
                      6-Digit TOTP Verification Code
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      required
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      className="w-full h-11 px-3.5 bg-[#FFFFFF] border border-[#E5E1DA] font-mono tracking-[0.25em] text-[15px] focus:outline-none focus:border-[#C8A253]"
                    />
                  </div>
                )}

                <div className="flex items-center justify-between text-[12px] text-[#6B7280] pt-1">
                  <span className="tabular-nums">
                    Attempts remaining:{' '}
                    <strong className="text-[#0B0D11]">
                      {authStatus?.lockout.remainingAttempts ?? 5} / {authStatus?.lockout.maxAttempts ?? 5}
                    </strong>
                  </span>
                  <span>
                    {authStatus?.envConfigured ? 'Env Secret Active' : 'scrypt Vault Active'}
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full h-12 bg-[#0B0D11] text-[#F9F8F5] text-[14px] font-medium hover:bg-[#142B24] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {authSubmitting ? 'Verifying Credentials...' : 'Authenticate & Enter Console'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // AUTHENTICATED ADMIN MANAGEMENT WORKSPACE
  // ============================================================================
  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview & KPIs', icon: LayoutDashboard },
    { id: 'inventory', label: 'Inventory Vault', icon: Package },
    { id: 'orders', label: 'Client Orders', icon: ShoppingBag },
    { id: 'security', label: 'Security & Audit', icon: Shield },
  ];

  const tabTitles: Record<AdminTab, string> = {
    overview: 'Overview & KPIs',
    inventory: 'Inventory Management',
    orders: 'Client Acquisitions',
    security: 'Security Posture & Audit Log',
  };

  return (
    <div className="min-h-screen bg-[#F9F8F5] text-[#0B0D11] flex flex-col lg:flex-row">
      {/* Left Architectural Obsidian Sidebar (260px) */}
      <aside className="w-full lg:w-[264px] bg-[#0B0D11] text-[#F9F8F5] border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col shrink-0">
        <div className="px-6 h-16 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
              <rect x="2.5" y="2.5" width="19" height="19" fill="none" stroke="#C8A253" strokeWidth="1.6" />
              <path d="M7.5 16.5 L12 6.5 L16.5 16.5" fill="none" stroke="#F9F8F5" strokeWidth="1.6" />
            </svg>
            <span className="font-serif text-[17px] tracking-[0.16em]">SMMATICS</span>
          </div>
          <span className="font-mono text-[11px] text-[#DFC48A]">ADMIN</span>
        </div>

        {/* Navigation Links */}
        <nav className="p-4 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3.5 py-2.5 text-[13px] font-medium flex items-center gap-3 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white/10 text-[#DFC48A]'
                    : 'text-[#F9F8F5]/70 hover:text-[#F9F8F5] hover:bg-white/5'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Session & Return Controls */}
        <div className="p-4 border-t border-white/10 space-y-3 text-[12px]">
          <div className="px-3 py-2.5 bg-white/[0.04] border border-white/10">
            <div className="flex items-center justify-between text-[#F9F8F5]/65">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#DFC48A]" aria-hidden="true" />
                <span>Session TTL</span>
              </span>
              <span className="font-mono tabular-nums text-[#DFC48A]">
                {formatCountdown(sessionRemaining)}
              </span>
            </div>
            <p className="mt-1.5 font-mono text-[11px] text-[#F9F8F5]/50 truncate">
              {session.role} · {session.ip}
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-1 gap-2">
            <button
              type="button"
              onClick={onExitConsole}
              className="h-9 px-3 border border-white/15 text-[#F9F8F5]/80 hover:text-white hover:border-white/30 inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Storefront</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="h-9 px-3 bg-white/10 text-[#F9F8F5] hover:bg-[#991B1B] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Right Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Breadcrumb Top Bar */}
        <header className="h-16 px-6 sm:px-8 bg-[#FFFFFF] border-b border-[#E5E1DA] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2 text-[13px] min-w-0">
            <span className="text-[#6B7280] hidden sm:inline">SMMATICS Console</span>
            <span className="text-[#6B7280] hidden sm:inline">/</span>
            <span className="font-medium text-[#0B0D11] truncate">{tabTitles[activeTab]}</span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void loadWorkspaceData()}
              disabled={workspaceLoading}
              className="h-9 px-3.5 border border-[#E5E1DA] bg-[#F9F8F5] text-[12px] font-medium text-[#0B0D11] hover:border-[#0B0D11]/40 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${workspaceLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('inventory');
                setShowAddPieceModal(true);
              }}
              className="h-9 px-4 bg-[#0B0D11] text-[#F9F8F5] text-[12px] font-medium hover:bg-[#142B24] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#DFC48A]" aria-hidden="true" />
              <span>Add Piece</span>
            </button>
          </div>
        </header>

        {/* Main Scrollable Canvas */}
        <main className="flex-1 p-6 sm:p-8 max-w-[1280px] w-full mx-auto space-y-6">
          {/* Action Feedback Banners */}
          {actionMessage && (
            <div className="px-4 py-3 bg-[#ECFDF5] border border-[#A7F3D0] text-[#142B24] text-[13px] flex items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>{actionMessage}</span>
              </span>
              <button
                type="button"
                onClick={() => setActionMessage(null)}
                aria-label="Dismiss notification"
                className="p-1 hover:opacity-70 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {totpNotice && (
            <div className="px-4 py-3 bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-[13px] flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 font-mono">
                <KeyRound className="w-4 h-4 shrink-0" />
                <span>{totpNotice}</span>
              </span>
              <button
                type="button"
                onClick={() => setTotpNotice(null)}
                aria-label="Dismiss 2FA code notice"
                className="p-1 hover:opacity-70 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {actionError && (
            <div className="px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[13px] flex items-center justify-between gap-3">
              <span>{actionError}</span>
              <button
                type="button"
                onClick={() => setActionError(null)}
                aria-label="Dismiss error"
                className="p-1 hover:opacity-70 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && overview && (
            <>
              {/* 4-Column Flat Hairline KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-[#FFFFFF] border border-[#E5E1DA] divide-y sm:divide-y-0 sm:divide-x divide-[#E5E1DA]">
                <div className="p-6">
                  <p className="text-[12px] text-[#6B7280]">Gross Merchandise Value</p>
                  <p className="mt-2 font-mono text-[28px] font-medium text-[#0B0D11] tabular-nums">
                    {formatCurrency(overview.kpis.gmv)}
                  </p>
                  <p className="mt-1.5 text-[12px] text-[#142B24] tabular-nums">
                    Avg. order {formatCurrency(overview.kpis.averageOrderValue)}
                  </p>
                </div>

                <div className="p-6">
                  <p className="text-[12px] text-[#6B7280]">Active Orders</p>
                  <p className="mt-2 font-mono text-[28px] font-medium text-[#0B0D11] tabular-nums">
                    {overview.kpis.activeOrders}
                  </p>
                  <p className="mt-1.5 text-[12px] text-[#6B7280] tabular-nums">
                    {overview.kpis.totalOrders} total recorded acquisitions
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setInvLowStockOnly(true);
                    setActiveTab('inventory');
                  }}
                  className="p-6 text-left hover:bg-[#F9F8F5] transition-colors cursor-pointer"
                >
                  <p className="text-[12px] text-[#6B7280]">Stock Alerts (≤ 4 units)</p>
                  <p
                    className={`mt-2 font-mono text-[28px] font-medium tabular-nums ${
                      overview.kpis.stockAlerts > 0 ? 'text-[#B45309]' : 'text-[#142B24]'
                    }`}
                  >
                    {overview.kpis.stockAlerts}
                  </p>
                  <p className="mt-1.5 text-[12px] text-[#6B7280] tabular-nums">
                    {overview.kpis.totalUnitsInVault} total units across vault
                  </p>
                </button>

                <div className="p-6">
                  <p className="text-[12px] text-[#6B7280]">Storefront Conversion</p>
                  <p className="mt-2 font-mono text-[28px] font-medium text-[#0B0D11] tabular-nums">
                    {overview.kpis.conversionRate.toFixed(2)}%
                  </p>
                  <p className="mt-1.5 text-[12px] text-[#142B24]">
                    Verified checkout · 30-day rolling
                  </p>
                </div>
              </div>

              {/* Department Valuation + Recent Audit Activity */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <section className="xl:col-span-6 bg-[#FFFFFF] border border-[#E5E1DA]">
                  <div className="px-6 py-4 border-b border-[#E5E1DA] flex items-center justify-between">
                    <h2 className="font-serif text-[18px] text-[#0B0D11]">
                      Department Vault Allocation
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('inventory')}
                      className="text-[12px] text-[#8E6D28] hover:text-[#0B0D11] cursor-pointer"
                    >
                      Manage Inventory
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[13px]">
                      <thead>
                        <tr className="border-b border-[#E5E1DA] text-[12px] text-[#6B7280]">
                          <th className="py-3 px-6 font-medium">Department</th>
                          <th className="py-3 px-4 font-medium text-right">Pieces</th>
                          <th className="py-3 px-4 font-medium text-right">Alerts</th>
                          <th className="py-3 px-6 font-medium text-right">Vault Value</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E1DA]">
                        {overview.departmentBreakdown.map((row) => (
                          <tr key={row.department} className="hover:bg-[#F9F8F5]">
                            <td className="py-3.5 px-6 font-medium text-[#0B0D11]">
                              {row.label}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#6B7280]">
                              {row.pieceCount}
                            </td>
                            <td
                              className={`py-3.5 px-4 text-right font-mono tabular-nums ${
                                row.lowStockCount > 0 ? 'text-[#B45309] font-medium' : 'text-[#142B24]'
                              }`}
                            >
                              {row.lowStockCount}
                            </td>
                            <td className="py-3.5 px-6 text-right font-mono tabular-nums text-[#0B0D11]">
                              {formatCurrency(row.inventoryValue)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="xl:col-span-6 bg-[#FFFFFF] border border-[#E5E1DA]">
                  <div className="px-6 py-4 border-b border-[#E5E1DA] flex items-center justify-between">
                    <h2 className="font-serif text-[18px] text-[#0B0D11]">
                      Recent Immutable Audit Activity
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('security')}
                      className="text-[12px] text-[#8E6D28] hover:text-[#0B0D11] cursor-pointer"
                    >
                      Full Security Log
                    </button>
                  </div>
                  <ul className="divide-y divide-[#E5E1DA]">
                    {auditLogs.slice(0, 5).map((log) => (
                      <li key={log.id} className="px-6 py-3.5 flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-[13px] text-[#0B0D11] truncate">{log.summary}</p>
                          <p className="mt-0.5 text-[11px] font-mono text-[#6B7280]">
                            {log.action} · {log.actor} · {log.ip}
                          </p>
                        </div>
                        <span className="font-mono text-[11px] text-[#6B7280] whitespace-nowrap shrink-0 tabular-nums">
                          {formatTimestamp(log.timestamp)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            </>
          )}

          {/* INVENTORY MANAGEMENT TAB */}
          {activeTab === 'inventory' && (
            <section className="bg-[#FFFFFF] border border-[#E5E1DA]">
              <div className="p-5 border-b border-[#E5E1DA] flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search
                    className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={invSearch}
                    onChange={(e) => setInvSearch(e.target.value)}
                    placeholder="Search SKU, piece name, or origin..."
                    className="w-full h-9 pl-9 pr-3 bg-[#F9F8F5] border border-[#E5E1DA] text-[13px] focus:outline-none focus:border-[#C8A253]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    value={invDeptFilter}
                    onChange={(e) => setInvDeptFilter(e.target.value as DepartmentId | 'all')}
                    aria-label="Filter inventory by department"
                    className="h-9 px-3 bg-[#F9F8F5] border border-[#E5E1DA] text-[12px] focus:outline-none focus:border-[#C8A253] cursor-pointer"
                  >
                    <option value="all">All Departments</option>
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => setInvLowStockOnly((v) => !v)}
                    className={`h-9 px-3 text-[12px] font-medium border transition-colors cursor-pointer ${
                      invLowStockOnly
                        ? 'border-[#B45309] bg-[#FFFBEB] text-[#92400E]'
                        : 'border-[#E5E1DA] bg-[#F9F8F5] text-[#0B0D11]/75 hover:border-[#0B0D11]/40'
                    }`}
                  >
                    Low Stock Only
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-[#E5E1DA] bg-[#F9F8F5] text-[12px] text-[#6B7280]">
                      <th className="py-3 px-5 font-medium">SKU</th>
                      <th className="py-3 px-4 font-medium">Curated Piece</th>
                      <th className="py-3 px-4 font-medium">Department</th>
                      <th className="py-3 px-4 font-medium text-right">Price (USD)</th>
                      <th className="py-3 px-4 font-medium text-right">Stock</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-5 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E1DA]">
                    {filteredInventory.map((product) => {
                      const draft = drafts[product.id];
                      const currentPrice = draft ? draft.price : product.price;
                      const currentStock = draft ? draft.stock : product.stock;
                      const currentDept = draft ? draft.department : product.department;
                      const isDirty =
                        Boolean(draft) &&
                        (draft.price !== product.price ||
                          draft.stock !== product.stock ||
                          draft.department !== product.department);

                      const statusText =
                        currentStock === 0
                          ? 'Out of Stock'
                          : currentStock <= 4
                            ? 'Low Stock'
                            : 'Optimal';
                      const statusColor =
                        currentStock === 0
                          ? 'text-[#991B1B]'
                          : currentStock <= 4
                            ? 'text-[#B45309]'
                            : 'text-[#142B24]';

                      return (
                        <tr key={product.id} className="hover:bg-[#F9F8F5]/70">
                          <td className="py-3 px-5 font-mono text-[12px] text-[#6B7280] whitespace-nowrap">
                            {product.sku}
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-medium text-[#0B0D11]">{product.name}</p>
                            <p className="text-[11px] text-[#6B7280]">{product.origin}</p>
                          </td>
                          <td className="py-3 px-4">
                            <select
                              value={currentDept}
                              onChange={(e) =>
                                updateDraft(product, {
                                  department: e.target.value as DepartmentId,
                                })
                              }
                              aria-label={`Department for ${product.name}`}
                              className="h-8 px-2 bg-[#F9F8F5] border border-[#E5E1DA] text-[12px] focus:outline-none focus:border-[#C8A253]"
                            >
                              {DEPARTMENTS.map((d) => (
                                <option key={d.id} value={d.id}>
                                  {d.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <input
                              type="number"
                              min={10}
                              max={250000}
                              value={currentPrice}
                              onChange={(e) =>
                                updateDraft(product, {
                                  price: Math.max(0, Number(e.target.value)),
                                })
                              }
                              aria-label={`Price for ${product.name}`}
                              className="w-24 h-8 px-2 text-right font-mono tabular-nums bg-[#F9F8F5] border border-[#E5E1DA] focus:outline-none focus:border-[#C8A253]"
                            />
                          </td>
                          <td className="py-3 px-4 text-right">
                            <input
                              type="number"
                              min={0}
                              max={10000}
                              value={currentStock}
                              onChange={(e) =>
                                updateDraft(product, {
                                  stock: Math.max(0, Math.floor(Number(e.target.value))),
                                })
                              }
                              aria-label={`Stock for ${product.name}`}
                              className="w-18 h-8 px-2 text-right font-mono tabular-nums bg-[#F9F8F5] border border-[#E5E1DA] focus:outline-none focus:border-[#C8A253]"
                            />
                          </td>
                          <td className={`py-3 px-4 text-[12px] font-medium whitespace-nowrap ${statusColor}`}>
                            {statusText}
                          </td>
                          <td className="py-3 px-5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              disabled={!isDirty || savingProductId === product.id}
                              onClick={() => void handleSaveProduct(product)}
                              className={`h-8 px-3.5 text-[12px] font-medium transition-colors ${
                                isDirty
                                  ? 'bg-[#0B0D11] text-[#F9F8F5] hover:bg-[#142B24] cursor-pointer'
                                  : 'bg-[#F1EEE8] text-[#6B7280] cursor-not-allowed'
                              }`}
                            >
                              {savingProductId === product.id ? 'Saving...' : 'Save'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* CLIENT ORDERS TAB */}
          {activeTab === 'orders' && (
            <section className="bg-[#FFFFFF] border border-[#E5E1DA]">
              <div className="px-6 py-4 border-b border-[#E5E1DA] flex items-center justify-between">
                <h2 className="font-serif text-[18px] text-[#0B0D11]">
                  Recorded Client Acquisitions
                </h2>
                <span className="font-mono text-[12px] text-[#6B7280] tabular-nums">
                  {orders.length} total orders
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-[#E5E1DA] bg-[#F9F8F5] text-[12px] text-[#6B7280]">
                      <th className="py-3 px-5 font-medium">Reference</th>
                      <th className="py-3 px-4 font-medium">Client</th>
                      <th className="py-3 px-4 font-medium">Pieces</th>
                      <th className="py-3 px-4 font-medium">Settlement</th>
                      <th className="py-3 px-4 font-medium text-right">Total</th>
                      <th className="py-3 px-5 font-medium text-right">Fulfillment Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E1DA]">
                    {orders.map((order) => (
                      <tr key={order.id} className="hover:bg-[#F9F8F5]/70">
                        <td className="py-3.5 px-5 font-mono text-[12px] text-[#0B0D11] whitespace-nowrap">
                          <div>{order.id}</div>
                          <div className="text-[11px] text-[#6B7280]">
                            {formatTimestamp(order.createdAt)}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-[#0B0D11]">{order.customerName}</p>
                          <p className="text-[11px] text-[#6B7280]">
                            {order.city} · {order.customerEmail}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-[#0B0D11]/85 max-w-xs">
                          {order.items.map((it) => `${it.quantity}× ${it.name}`).join(', ')}
                        </td>
                        <td className="py-3.5 px-4 text-[12px] text-[#6B7280] whitespace-nowrap">
                          {order.paymentMethod}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-[#0B0D11] whitespace-nowrap">
                          {formatCurrency(order.total)}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <select
                            value={order.status}
                            onChange={(e) =>
                              void handleUpdateOrderStatus(order.id, e.target.value as OrderStatus)
                            }
                            aria-label={`Fulfillment status for order ${order.id}`}
                            className="h-8 px-2.5 bg-[#F9F8F5] border border-[#E5E1DA] text-[12px] text-[#0B0D11] focus:outline-none focus:border-[#C8A253] cursor-pointer"
                          >
                            <option value="Confirmed">Confirmed</option>
                            <option value="Atelier Inspection">Atelier Inspection</option>
                            <option value="Dispatched">Dispatched</option>
                            <option value="Delivered">Delivered</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* SECURITY & IMMUTABLE AUDIT LOG TAB */}
          {activeTab === 'security' && overview && (
            <>
              {/* Security Posture Grid */}
              <div className="bg-[#FFFFFF] border border-[#E5E1DA] p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E5E1DA]">
                  <div>
                    <h2 className="font-serif text-[20px] text-[#0B0D11]">
                      Administrative Security Controls
                    </h2>
                    <p className="mt-1 text-[13px] text-[#6B7280]">
                      Enforced server-side on all /admin/api/* endpoints with cryptographic audit hash chaining.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-[13px] font-medium text-[#142B24]">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>
                      {chainValid ? 'Audit Hash Chain Verified' : 'Audit Chain Mismatch Detected'}
                    </span>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 text-[13px]">
                  <div className="p-4 bg-[#F9F8F5] border border-[#E5E1DA]">
                    <p className="text-[11px] font-mono text-[#6B7280]">ACCESS CONTROL &amp; KDF</p>
                    <p className="mt-1.5 font-medium text-[#0B0D11]">
                      {overview.security.rbacRole} · {overview.security.hashAlgorithm}
                    </p>
                  </div>

                  <div className="p-4 bg-[#F9F8F5] border border-[#E5E1DA]">
                    <p className="text-[11px] font-mono text-[#6B7280]">SESSION &amp; RATE LIMITING</p>
                    <p className="mt-1.5 font-medium text-[#0B0D11]">
                      {overview.security.tokenSigning} · {overview.security.rateLimitPolicy}
                    </p>
                  </div>

                  <div className="p-4 bg-[#F9F8F5] border border-[#E5E1DA] flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-mono text-[#6B7280]">2FA (RFC 6238 TOTP)</p>
                      <p className="mt-1.5 font-medium text-[#0B0D11]">
                        {overview.security.twoFactorEnabled ? 'Enabled (Required on Login)' : 'Optional (Disabled)'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleToggle2FA(!overview.security.twoFactorEnabled)}
                      className="h-8 px-3 border border-[#0B0D11] text-[12px] font-medium text-[#0B0D11] hover:bg-[#0B0D11] hover:text-[#F9F8F5] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {overview.security.twoFactorEnabled ? 'Disable' : 'Enable 2FA'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Immutable Audit Log Table */}
              <section className="bg-[#FFFFFF] border border-[#E5E1DA]">
                <div className="p-5 border-b border-[#E5E1DA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#C8A253]" aria-hidden="true" />
                    <h2 className="font-serif text-[18px] text-[#0B0D11]">
                      Immutable Security Audit Log
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-1 bg-[#F1EEE8] p-1 border border-[#E5E1DA]">
                    {(['all', 'auth', 'inventory', 'orders', 'security'] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setAuditFilter(cat)}
                        className={`px-3 py-1 text-[12px] font-medium capitalize transition-colors cursor-pointer ${
                          auditFilter === cat
                            ? 'bg-[#0B0D11] text-[#F9F8F5]'
                            : 'text-[#0B0D11]/70 hover:text-[#0B0D11]'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[12px]">
                    <thead>
                      <tr className="border-b border-[#E5E1DA] bg-[#F9F8F5] text-[#6B7280]">
                        <th className="py-3 px-5 font-medium">Timestamp</th>
                        <th className="py-3 px-4 font-medium">Action</th>
                        <th className="py-3 px-4 font-medium">Actor · IP</th>
                        <th className="py-3 px-4 font-medium">Details</th>
                        <th className="py-3 px-5 font-medium text-right">SHA-256 Chain</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E1DA]">
                      {filteredLogs.map((entry) => {
                        const sevClass =
                          entry.severity === 'critical'
                            ? 'text-[#991B1B] font-semibold'
                            : entry.severity === 'warning'
                              ? 'text-[#B45309] font-medium'
                              : 'text-[#142B24] font-medium';
                        return (
                          <tr key={entry.id} className="hover:bg-[#F9F8F5]/70">
                            <td className="py-3 px-5 font-mono tabular-nums text-[#6B7280] whitespace-nowrap">
                              {formatTimestamp(entry.timestamp)}
                            </td>
                            <td className={`py-3 px-4 font-mono whitespace-nowrap ${sevClass}`}>
                              {entry.action}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span className="text-[#0B0D11]">{entry.actor}</span>
                              <span className="text-[#6B7280] font-mono"> · {entry.ip}</span>
                            </td>
                            <td className="py-3 px-4 text-[#0B0D11]/85 max-w-md">
                              {entry.summary}
                            </td>
                            <td className="py-3 px-5 text-right font-mono text-[#6B7280] whitespace-nowrap">
                              {entry.entryHash.slice(0, 12)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </main>
      </div>

      {/* Add New Curated Piece Modal */}
      {showAddPieceModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add new curated piece"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B0D11]/70 backdrop-blur-xs"
          onClick={() => setShowAddPieceModal(false)}
        >
          <div
            className="w-full max-w-lg bg-[#F9F8F5] border border-[#E5E1DA] p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-[#E5E1DA]">
              <h2 className="font-serif text-[22px] text-[#0B0D11]">Add Curated Piece to Vault</h2>
              <button
                type="button"
                onClick={() => setShowAddPieceModal(false)}
                aria-label="Close modal"
                className="p-1.5 text-[#6B7280] hover:text-[#0B0D11] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreatePiece} className="mt-5 space-y-4 text-[13px]">
              <div>
                <label className="block text-[12px] font-medium text-[#0B0D11] mb-1">
                  Piece Name
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={newPieceName}
                  onChange={(e) => setNewPieceName(e.target.value)}
                  placeholder="e.g. Honed Nero Marquina Bookends"
                  className="w-full h-10 px-3 bg-[#FFFFFF] border border-[#E5E1DA] focus:outline-none focus:border-[#C8A253]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#0B0D11] mb-1">
                    Department
                  </label>
                  <select
                    value={newPieceDept}
                    onChange={(e) => setNewPieceDept(e.target.value as DepartmentId)}
                    className="w-full h-10 px-3 bg-[#FFFFFF] border border-[#E5E1DA] focus:outline-none focus:border-[#C8A253]"
                  >
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name} ({DEPARTMENT_MAP[dept.id].categoryLabel})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-[#0B0D11] mb-1">
                    Atelier Origin
                  </label>
                  <input
                    type="text"
                    required
                    value={newPieceOrigin}
                    onChange={(e) => setNewPieceOrigin(e.target.value)}
                    placeholder="Milan, Italy"
                    className="w-full h-10 px-3 bg-[#FFFFFF] border border-[#E5E1DA] focus:outline-none focus:border-[#C8A253]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#0B0D11] mb-1">
                  Primary Material
                </label>
                <input
                  type="text"
                  required
                  value={newPieceMaterial}
                  onChange={(e) => setNewPieceMaterial(e.target.value)}
                  placeholder="Honed Nero Marquina Marble & Brass"
                  className="w-full h-10 px-3 bg-[#FFFFFF] border border-[#E5E1DA] focus:outline-none focus:border-[#C8A253]"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#0B0D11] mb-1">
                    Price (USD)
                  </label>
                  <input
                    type="number"
                    required
                    min={10}
                    max={250000}
                    value={newPiecePrice}
                    onChange={(e) => setNewPiecePrice(e.target.value)}
                    className="w-full h-10 px-3 font-mono bg-[#FFFFFF] border border-[#E5E1DA] focus:outline-none focus:border-[#C8A253]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#0B0D11] mb-1">
                    Initial Stock
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={10000}
                    value={newPieceStock}
                    onChange={(e) => setNewPieceStock(e.target.value)}
                    className="w-full h-10 px-3 font-mono bg-[#FFFFFF] border border-[#E5E1DA] focus:outline-none focus:border-[#C8A253]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#0B0D11] mb-1">
                    Edition Note
                  </label>
                  <input
                    type="text"
                    value={newPieceEdition}
                    onChange={(e) => setNewPieceEdition(e.target.value)}
                    placeholder="Edition of 15"
                    className="w-full h-10 px-3 bg-[#FFFFFF] border border-[#E5E1DA] focus:outline-none focus:border-[#C8A253]"
                  />
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddPieceModal(false)}
                  className="h-10 px-4 border border-[#E5E1DA] text-[#0B0D11] hover:border-[#0B0D11]/40 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingPiece}
                  className="h-10 px-5 bg-[#0B0D11] text-[#F9F8F5] font-medium hover:bg-[#142B24] disabled:opacity-60 cursor-pointer"
                >
                  {creatingPiece ? 'Publishing...' : 'Publish to Storefront'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
