'use client';

import { useCallback, useEffect, useState } from 'react';
import { Centrifuge } from 'centrifuge';
import {
  Archive,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingCart,
  Store,
  UserCircle,
  X,
} from 'lucide-react';
import { AdminPanel } from '@/components/AdminPanel';
import { AttachmentPreviewModal } from '@/components/AttachmentPreviewModal';
import { AuditAndTrashPanel } from '@/components/AuditAndTrashPanel';
import { BackupRestorePanel } from '@/components/BackupRestorePanel';
import { BulkImportPanel } from '@/components/BulkImportPanel';
import { CatalogPanel } from '@/components/CatalogPanel';
import { GlobalSearchModal } from '@/components/GlobalSearchModal';
import { MyProfilePanel } from '@/components/MyProfilePanel';
import { OrderDraft, OrdersPanel } from '@/components/OrdersPanel';
import { OverviewPanel } from '@/components/OverviewPanel';
import { PurchaseDraft, PurchasesPanel } from '@/components/PurchasesPanel';
import { StaffAvatar } from '@/components/StaffAvatar';
import {
  apiFetch,
  clearStoredTokens,
  getStoredTokens,
  setStoredTokens,
} from '@/lib/api';
import { Attachment, Order, Product, Purchase, User, Vendor } from '@/lib/types';

type Tab =
  | 'overview'
  | 'purchases'
  | 'orders'
  | 'catalog'
  | 'import'
  | 'admin'
  | 'audit'
  | 'backup'
  | 'profile';

const VALID_TABS: Tab[] = [
  'overview',
  'purchases',
  'orders',
  'catalog',
  'import',
  'admin',
  'audit',
  'backup',
  'profile',
];

interface NavParams {
  purchaseId?: string | null;
  orderId?: string | null;
  vendorId?: string | null;
  productId?: string | null;
  staffId?: string | null;
}

export default function HomePage() {
  const [user, setUser] = useState<User | null>(null);
  const [centrifugoToken, setCentrifugoToken] = useState<string | null>(null);
  const [realtimeLive, setRealtimeLive] = useState(false);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchModalOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const [email, setEmail] = useState('admin@vendortrack.local');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);

  const [tab, setTab] = useState<Tab>('overview');
  const [selectedPurchaseId, setSelectedPurchaseId] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [selectedVendorId, setSelectedVendorId] = useState<string | null>(null);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);

  const [purchaseDraft, setPurchaseDraft] = useState<PurchaseDraft | null>(null);
  const [orderDraft, setOrderDraft] = useState<OrderDraft | null>(null);

  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [previewAttachment, setPreviewAttachment] = useState<Attachment | null>(
    null,
  );

  // Sync URL query params for deep-linking & browser refresh
  useEffect(() => {
    const syncFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const urlTab = params.get('tab') as Tab | null;
      setTab(urlTab && VALID_TABS.includes(urlTab) ? urlTab : 'overview');
      setSelectedPurchaseId(params.get('purchaseId'));
      setSelectedOrderId(params.get('orderId'));
      setSelectedVendorId(params.get('vendorId'));
      setSelectedProductId(params.get('productId'));
      setSelectedStaffId(params.get('staffId'));
    };
    syncFromUrl();
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, []);

  const navigate = useCallback((nextTab: Tab, extra: NavParams = {}) => {
    const pId = extra.purchaseId ?? null;
    const oId = extra.orderId ?? null;
    const vId = extra.vendorId ?? null;
    const prodId = extra.productId ?? null;
    const sId = extra.staffId ?? null;

    setTab(nextTab);
    setSelectedPurchaseId(pId);
    setSelectedOrderId(oId);
    setSelectedVendorId(vId);
    setSelectedProductId(prodId);
    setSelectedStaffId(sId);

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams();
      if (nextTab !== 'overview') params.set('tab', nextTab);
      if (nextTab === 'purchases' && pId) params.set('purchaseId', pId);
      if (nextTab === 'orders' && oId) params.set('orderId', oId);
      if (nextTab === 'catalog' && vId) params.set('vendorId', vId);
      if (nextTab === 'catalog' && prodId) params.set('productId', prodId);
      if (nextTab === 'admin' && sId) params.set('staffId', sId);
      const qs = params.toString();
      window.history.pushState(null, '', qs ? `?${qs}` : '/');
    }
  }, []);

  const loadData = useCallback(async () => {
    const [v, prod, pur, ord] = await Promise.all([
      apiFetch<Vendor[]>('/vendors'),
      apiFetch<Product[]>('/products'),
      apiFetch<Purchase[]>('/purchases'),
      apiFetch<Order[]>('/orders'),
    ]);
    setVendors(v);
    setProducts(prod);
    setPurchases(pur);
    setOrders(ord);
  }, []);

  useEffect(() => {
    const { accessToken } = getStoredTokens();
    if (!accessToken) {
      setLoadingAuth(false);
      return;
    }
    apiFetch<{ user: User; centrifugoToken: string }>('/auth/me')
      .then((res) => {
        setUser(res.user);
        setCentrifugoToken(res.centrifugoToken);
        return loadData();
      })
      .catch(() => clearStoredTokens())
      .finally(() => setLoadingAuth(false));
  }, [loadData]);

  useEffect(() => {
    if (!centrifugoToken) return;
    let disposed = false;
    let wsConnected = false;
    let sseStarted = false;
    let sseAbort: AbortController | null = null;
    let sseReconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const startSseFallback = () => {
      if (disposed || wsConnected || sseStarted) return;
      sseStarted = true;

      const connectStream = async () => {
        if (disposed || wsConnected) return;
        const { accessToken } = getStoredTokens();
        if (!accessToken) return;

        sseAbort = new AbortController();
        try {
          const res = await fetch('/api/realtime', {
            headers: {
              Authorization: `Bearer ${accessToken}`,
              Accept: 'text/event-stream',
            },
            cache: 'no-store',
            signal: sseAbort.signal,
          });
          if (!res.ok || !res.body) {
            throw new Error(`SSE status ${res.status}`);
          }

          setRealtimeLive(true);
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';

          while (!disposed && !wsConnected) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const frames = buffer.split('\n\n');
            buffer = frames.pop() ?? '';

            for (const frame of frames) {
              for (const line of frame.split('\n')) {
                if (!line.startsWith('data:')) continue;
                try {
                  const evt = JSON.parse(line.slice(5).trim()) as {
                    event?: string;
                  };
                  if (evt.event === 'connected') {
                    setRealtimeLive(true);
                  } else if (evt.event && evt.event !== 'ping') {
                    loadData().catch(() => undefined);
                  }
                } catch {
                  // ignore malformed keepalive frame
                }
              }
            }
          }
        } catch {
          // ignored when aborted or retrying
        }

        if (!disposed && !wsConnected) {
          setRealtimeLive(false);
          sseReconnectTimer = setTimeout(connectStream, 3000);
        }
      };

      void connectStream();
    };

    const configuredWs = process.env.NEXT_PUBLIC_CENTRIFUGO_WS_URL;
    const host = window.location.hostname;
    const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const codespaceMatch = host.match(/^(.*)-3000(\..+)$/);
    const isLocalHost = host === 'localhost' || host === '127.0.0.1';

    const wsUrl = codespaceMatch
      ? `${wsProto}//${codespaceMatch[1]}-8000${codespaceMatch[2]}/connection/websocket`
      : configuredWs &&
          configuredWs !== 'auto' &&
          (!configuredWs.includes('localhost') || isLocalHost)
        ? configuredWs
        : `${wsProto}//${host}:8000/connection/websocket`;

    const client = new Centrifuge(wsUrl, { token: centrifugoToken });
    const sub = client.newSubscription('company:updates');
    sub.on('publication', () => {
      loadData().catch(() => undefined);
    });

    const fallbackTimer = setTimeout(() => {
      if (!wsConnected) {
        startSseFallback();
      }
    }, 1200);

    client.on('connected', () => {
      wsConnected = true;
      sseAbort?.abort();
      if (sseReconnectTimer) clearTimeout(sseReconnectTimer);
      setRealtimeLive(true);
    });
    client.on('disconnected', () => {
      wsConnected = false;
      if (!sseStarted) {
        setRealtimeLive(false);
        startSseFallback();
      }
    });
    client.on('error', () => {
      if (!wsConnected) {
        startSseFallback();
      }
    });

    sub.subscribe();
    client.connect();

    return () => {
      disposed = true;
      clearTimeout(fallbackTimer);
      if (sseReconnectTimer) clearTimeout(sseReconnectTimer);
      sseAbort?.abort();
      setRealtimeLive(false);
      sub.unsubscribe();
      client.disconnect();
    };
  }, [centrifugoToken, loadData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    try {
      const res = await apiFetch<{
        accessToken: string;
        refreshToken: string;
        centrifugoToken: string;
        user: User;
      }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, deviceId: 'web-dashboard' }),
      });
      setStoredTokens(res.accessToken, res.refreshToken);
      setUser(res.user);
      setCentrifugoToken(res.centrifugoToken);
      await loadData();
    } catch (err) {
      setLoginError((err as Error).message);
    }
  };

  const handleLogout = async () => {
    const { refreshToken } = getStoredTokens();
    if (refreshToken) {
      await apiFetch('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      }).catch(() => undefined);
    }
    clearStoredTokens();
    setUser(null);
    setCentrifugoToken(null);
  };

  if (loadingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm font-medium text-slate-600">
        Loading VendorTrack...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#eef2f6] p-4">
        <form
          onSubmit={handleLogin}
          className="vt-card w-full max-w-md space-y-4 p-8"
        >
          <div className="border-b border-slate-200 pb-4">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              VendorTrack
            </h1>
            <p className="mt-1 text-xs uppercase tracking-wider text-slate-500">
              Desktop Operations Dashboard
            </p>
          </div>
          {loginError && (
            <p className="border border-red-300 bg-red-50 p-2.5 text-sm text-red-700">
              {loginError}
            </p>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-indigo-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-700">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-indigo-700 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="w-full bg-indigo-700 py-2.5 text-sm font-semibold uppercase tracking-wide text-white shadow-sm hover:bg-indigo-800"
          >
            Sign In
          </button>
          <div className="border-t border-slate-200 pt-3 text-center">
            <a
              href="/downloads/vendortrack.apk"
              download="VendorTrack.apk"
              className="text-xs font-medium text-indigo-700 hover:underline"
            >
              Download Android App (.apk) for Staff Phones
            </a>
          </div>
        </form>
      </div>
    );
  }

  const navItems: Array<{
    id: Tab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    visible: boolean;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard, visible: true },
    { id: 'purchases', label: 'Purchases', icon: ShoppingCart, visible: true },
    { id: 'orders', label: 'Orders', icon: Package, visible: true },
    { id: 'catalog', label: 'Vendors & Items', icon: Store, visible: true },
    {
      id: 'import',
      label: 'Imports & Exports',
      icon: FileSpreadsheet,
      visible: user.isAdmin || user.canBulkImport || user.canExport,
    },
    {
      id: 'admin',
      label: 'Staff & Admin',
      icon: ShieldCheck,
      visible: user.isAdmin,
    },
    {
      id: 'audit',
      label: 'Activity & Trash',
      icon: History,
      visible: user.isAdmin,
    },
    {
      id: 'backup',
      label: 'Backup & Restore',
      icon: Archive,
      visible: user.isAdmin,
    },
    {
      id: 'profile',
      label: 'My Profile',
      icon: UserCircle,
      visible: true,
    },
  ];

  const activeNav = navItems.find((n) => n.id === tab);

  const renderSidebar = (compact: boolean) => (
    <div className="flex h-full flex-col justify-between bg-slate-900 text-slate-100">
      <div>
        <div
          className={`flex items-center border-b border-slate-800 py-4 ${
            compact ? 'justify-center px-2' : 'justify-between px-5'
          }`}
        >
          {compact ? (
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              title="Expand sidebar"
              className="flex h-9 w-9 items-center justify-center border border-slate-700 bg-slate-800 text-sm font-extrabold tracking-tight text-white hover:bg-slate-700"
            >
              VT
            </button>
          ) : (
            <>
              <div>
                <div className="text-lg font-bold tracking-tight text-white">
                  VendorTrack
                </div>
                <div className="text-[11px] uppercase tracking-widest text-slate-400">
                  {user.isAdmin ? 'Admin Console' : 'Staff Console'}
                </div>
              </div>
              <button
                onClick={() => {
                  setSidebarOpen(false);
                  setMobileMenuOpen(false);
                }}
                className="p-1 text-slate-400 hover:text-white"
                title="Collapse sidebar to icons"
                aria-label="Collapse sidebar"
              >
                <PanelLeftClose className="h-4 w-4 lg:block hidden" />
                <X className="h-5 w-5 lg:hidden" />
              </button>
            </>
          )}
        </div>

        <nav className="mt-2 flex flex-col">
          {navItems
            .filter((n) => n.visible)
            .map((n) => {
              const Icon = n.icon;
              const isActive = tab === n.id;
              return (
                <button
                  key={n.id}
                  title={n.label}
                  onClick={() => {
                    navigate(n.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex items-center border-l-4 py-3 text-left text-sm font-medium transition ${
                    compact ? 'justify-center px-2' : 'gap-3 px-5'
                  } ${
                    isActive
                      ? 'border-indigo-400 bg-slate-800 text-white'
                      : 'border-transparent text-slate-300 hover:bg-slate-800/60 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!compact && <span className="truncate">{n.label}</span>}
                </button>
              );
            })}
        </nav>
      </div>

      <div className={`border-t border-slate-800 ${compact ? 'p-2' : 'p-4'}`}>
        <button
          title={`${user.fullName} (${user.email})`}
          onClick={() => {
            navigate('profile');
            setMobileMenuOpen(false);
          }}
          className={`mb-3 flex w-full items-center hover:opacity-90 ${
            compact ? 'justify-center' : 'gap-2.5 text-left'
          }`}
        >
          <StaffAvatar
            userId={user.id}
            fullName={user.fullName}
            hasPhoto={user.hasPhoto}
            sizeClass="h-9 w-9 text-xs"
          />
          {!compact && (
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-white">
                {user.fullName}
              </div>
              <div className="truncate text-xs text-slate-400">{user.email}</div>
            </div>
          )}
        </button>
        <button
          title="Logout"
          onClick={handleLogout}
          className={`flex w-full items-center justify-center border border-slate-700 bg-slate-800 py-2 text-xs font-semibold uppercase tracking-wide text-slate-200 hover:bg-slate-700 ${
            compact ? 'px-2' : 'gap-2 px-3'
          }`}
        >
          <LogOut className="h-3.5 w-3.5 shrink-0" />
          {!compact && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  const openQuickPurchase = (opts: { vendorId?: string; productId?: string }) => {
    const prod = opts.productId
      ? products.find((p) => p.id === opts.productId)
      : undefined;
    setPurchaseDraft({
      entryMode: 'ITEM_WISE',
      vendorId: opts.vendorId ?? prod?.latestVendor?.id ?? '',
      productId: opts.productId ?? '',
      unit: prod?.latestUnit ?? prod?.unit ?? 'pcs',
      unitPrice:
        prod?.latestPrice !== null && prod?.latestPrice !== undefined
          ? String(Number(prod.latestPrice))
          : '',
    });
    navigate('purchases');
  };

  const openQuickOrder = (opts: { vendorId?: string; productId?: string }) => {
    const prod = opts.productId
      ? products.find((p) => p.id === opts.productId)
      : undefined;
    setOrderDraft({
      entryMode: 'ITEM_WISE',
      vendorId: opts.vendorId ?? prod?.latestVendor?.id ?? '',
      items: opts.productId
        ? [
            {
              productId: opts.productId,
              orderedQty: '10',
              unit: prod?.latestUnit ?? prod?.unit ?? 'pcs',
              expectedPrice:
                prod?.latestPrice !== null && prod?.latestPrice !== undefined
                  ? String(Number(prod.latestPrice))
                  : '',
            },
          ]
        : undefined,
    });
    navigate('orders');
  };

  return (
    <div className="flex min-h-screen bg-[#eef2f6]">
      <aside
        className={`hidden shrink-0 border-r border-slate-300 transition-all duration-200 lg:block ${
          sidebarOpen ? 'w-64' : 'w-16'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderSidebar(!sidebarOpen)}</div>
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 shrink-0">{renderSidebar(false)}</div>
          <div
            className="flex-1 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-300 bg-white px-5 py-3 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="border border-slate-300 p-1.5 text-slate-700 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              onClick={() => setSidebarOpen((prev) => !prev)}
              className="hidden border border-slate-300 p-1.5 text-slate-700 hover:bg-slate-100 lg:inline-flex"
              title={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
              aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
            >
              {sidebarOpen ? (
                <PanelLeftClose className="h-4 w-4" />
              ) : (
                <PanelLeftOpen className="h-4 w-4" />
              )}
            </button>
            <h1 className="text-base font-bold uppercase tracking-wide text-slate-900">
              {activeNav?.label ?? 'Dashboard'}
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setSearchModalOpen(true)}
              className="hidden items-center gap-1.5 border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 md:inline-flex"
              title="Global Search (Ctrl+K)"
            >
              <Search className="h-3.5 w-3.5 text-indigo-700" />
              <span>Quick Find</span>
              <kbd className="border border-slate-300 bg-white px-1 text-[10px]">Ctrl+K</kbd>
            </button>
            <button
              onClick={() => setSearchModalOpen(true)}
              className="inline-flex border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-50 md:hidden"
              aria-label="Global Search"
            >
              <Search className="h-4 w-4 text-indigo-700" />
            </button>
            <span
              className={`inline-flex items-center gap-1.5 border px-2.5 py-1 text-[11px] font-bold uppercase ${
                realtimeLive
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-slate-300 bg-slate-100 text-slate-600'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  realtimeLive ? 'bg-emerald-600' : 'bg-slate-400'
                }`}
              />
              {realtimeLive ? 'Live Sync' : 'Connecting'}
            </span>
            <button
              onClick={() => loadData()}
              className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-slate-700 shadow-xs hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Sync
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-5">
          {tab === 'overview' && (
            <OverviewPanel
              user={user}
              orders={orders}
              onNavigate={(next) => navigate(next)}
              onOpenOrder={(oId) => navigate('orders', { orderId: oId })}
              onOpenProduct={(pId) => navigate('catalog', { productId: pId })}
            />
          )}
          {tab === 'purchases' && (
            <PurchasesPanel
              user={user}
              purchases={purchases}
              vendors={vendors}
              products={products}
              selectedPurchaseId={selectedPurchaseId}
              initialDraft={purchaseDraft}
              onClearDraft={() => setPurchaseDraft(null)}
              onSelectPurchase={(id) =>
                navigate('purchases', { purchaseId: id })
              }
              onOpenVendor={(vId) => navigate('catalog', { vendorId: vId })}
              onOpenProduct={(pId) => navigate('catalog', { productId: pId })}
              onRefresh={loadData}
              onPreviewAttachment={setPreviewAttachment}
            />
          )}
          {tab === 'orders' && (
            <OrdersPanel
              user={user}
              orders={orders}
              vendors={vendors}
              products={products}
              selectedOrderId={selectedOrderId}
              initialDraft={orderDraft}
              onClearDraft={() => setOrderDraft(null)}
              onSelectOrder={(id) => navigate('orders', { orderId: id })}
              onOpenVendor={(vId) => navigate('catalog', { vendorId: vId })}
              onOpenProduct={(pId) => navigate('catalog', { productId: pId })}
              onRefresh={loadData}
              onPreviewAttachment={setPreviewAttachment}
            />
          )}
          {tab === 'catalog' && (
            <CatalogPanel
              user={user}
              vendors={vendors}
              products={products}
              selectedVendorId={selectedVendorId}
              selectedProductId={selectedProductId}
              onSelectVendor={(vId) => navigate('catalog', { vendorId: vId })}
              onSelectProduct={(pId) =>
                navigate('catalog', { productId: pId })
              }
              onOpenPurchase={(purId) =>
                navigate('purchases', { purchaseId: purId })
              }
              onOpenOrder={(ordId) => navigate('orders', { orderId: ordId })}
              onNewPurchase={openQuickPurchase}
              onNewOrder={openQuickOrder}
              onRefresh={loadData}
            />
          )}
          {tab === 'import' && (
            <BulkImportPanel
              user={user}
              vendors={vendors}
              onImported={loadData}
            />
          )}
          {tab === 'admin' && user.isAdmin && (
            <AdminPanel
              currentUserId={user.id}
              selectedStaffId={selectedStaffId}
              onSelectStaff={(id) => navigate('admin', { staffId: id })}
            />
          )}
          {tab === 'audit' && user.isAdmin && (
            <AuditAndTrashPanel onRestored={loadData} />
          )}
          {tab === 'backup' && user.isAdmin && (
            <BackupRestorePanel
              onRestored={async (session) => {
                setUser(session.user);
                setCentrifugoToken(session.centrifugoToken);
                await loadData();
              }}
            />
          )}
          {tab === 'profile' && (
            <MyProfilePanel user={user} onUserUpdated={setUser} />
          )}
        </main>
      </div>

      <AttachmentPreviewModal
        attachment={previewAttachment}
        onClose={() => setPreviewAttachment(null)}
      />

      <GlobalSearchModal
        open={searchModalOpen}
        onClose={() => setSearchModalOpen(false)}
        onOpenProduct={(id) => navigate('catalog', { productId: id })}
        onOpenVendor={(id) => navigate('catalog', { vendorId: id })}
        onOpenPurchase={(id) => navigate('purchases', { purchaseId: id })}
        onOpenOrder={(id) => navigate('orders', { orderId: id })}
      />
    </div>
  );
}
