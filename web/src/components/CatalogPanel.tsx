'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  ChevronRight,
  Download,
  Phone,
  Plus,
  Search,
} from 'lucide-react';
import { ProductDetailPage } from '@/components/ProductDetailPage';
import { VendorDetailPage } from '@/components/VendorDetailPage';
import { apiFetch, downloadProtectedFile } from '@/lib/api';
import { Product, User, Vendor } from '@/lib/types';

export function CatalogPanel({
  user,
  vendors,
  products,
  selectedVendorId,
  selectedProductId,
  onSelectVendor,
  onSelectProduct,
  onOpenPurchase,
  onOpenOrder,
  onNewPurchase,
  onNewOrder,
  onRefresh,
}: {
  user: User;
  vendors: Vendor[];
  products: Product[];
  selectedVendorId: string | null;
  selectedProductId: string | null;
  onSelectVendor: (id: string | null) => void;
  onSelectProduct: (id: string | null) => void;
  onOpenPurchase: (purchaseId: string) => void;
  onOpenOrder: (orderId: string) => void;
  onNewPurchase: (opts: { vendorId?: string; productId?: string }) => void;
  onNewOrder: (opts: { vendorId?: string; productId?: string }) => void;
  onRefresh: () => void;
}) {
  const [vendorSearch, setVendorSearch] = useState('');
  const [vendorLetter, setVendorLetter] = useState<string>('');
  const [productSearch, setProductSearch] = useState('');
  const [brandFilter, setBrandFilter] = useState('');
  const [rateFilter, setRateFilter] = useState<'ALL' | 'WITH_RATE' | 'NO_RATE'>(
    'ALL',
  );

  const [vendorName, setVendorName] = useState('');
  const [vendorPhone, setVendorPhone] = useState('');
  const [vendorError, setVendorError] = useState<string | null>(null);

  const [productName, setProductName] = useState('');
  const [productUnit, setProductUnit] = useState('kg');
  const [brandName, setBrandName] = useState('');
  const [productError, setProductError] = useState<string | null>(null);

  if (selectedVendorId) {
    return (
      <VendorDetailPage
        vendorId={selectedVendorId}
        user={user}
        onBack={() => onSelectVendor(null)}
        onOpenPurchase={onOpenPurchase}
        onOpenOrder={onOpenOrder}
        onNewPurchaseForVendor={(vId) => onNewPurchase({ vendorId: vId })}
        onNewOrderForVendor={(vId) => onNewOrder({ vendorId: vId })}
        onUpdated={onRefresh}
      />
    );
  }

  if (selectedProductId) {
    return (
      <ProductDetailPage
        productId={selectedProductId}
        user={user}
        onBack={() => onSelectProduct(null)}
        onOpenVendor={(vId) => onSelectVendor(vId)}
        onOpenPurchase={onOpenPurchase}
        onNewPurchaseForProduct={(pId) => onNewPurchase({ productId: pId })}
        onNewOrderForProduct={(pId) => onNewOrder({ productId: pId })}
        onUpdated={onRefresh}
      />
    );
  }

  const allVendorsAlpha = [...vendors].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
  );

  const availableLetters = Array.from(
    new Set(
      allVendorsAlpha
        .map((v) => v.name.trim().charAt(0).toUpperCase())
        .filter((ch) => /[A-Z0-9]/.test(ch)),
    ),
  );

  const sortedVendors = allVendorsAlpha.filter((v) => {
    if (
      vendorLetter &&
      v.name.trim().charAt(0).toUpperCase() !== vendorLetter
    ) {
      return false;
    }
    const rawQ = vendorSearch.trim().toLowerCase();
    const q = rawQ.replace(/^#+/, '').trim();
    if (!q) return true;
    return [v.name, v.phone, v.address, v.gstNumber]
      .filter(Boolean)
      .some((field) => field!.toLowerCase().includes(q));
  });

  const brandOptions = Array.from(
    new Set(products.map((p) => p.brand?.name).filter(Boolean) as string[]),
  ).sort((a, b) => a.localeCompare(b));

  const filteredProducts = products
    .filter((p) => {
      if (brandFilter && (p.brand?.name || '') !== brandFilter) return false;
      const hasRate = p.latestPrice !== null && p.latestPrice !== undefined;
      if (rateFilter === 'WITH_RATE' && !hasRate) return false;
      if (rateFilter === 'NO_RATE' && hasRate) return false;
      const rawQ = productSearch.trim().toLowerCase();
      const q = rawQ.replace(/^#+/, '').trim();
      if (!q) return true;
      return [p.name, p.brand?.name, p.sku, p.latestVendor?.name]
        .filter(Boolean)
        .some((field) => field!.toLowerCase().includes(q));
    })
    .sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
    );

  const duplicateVendor =
    vendorName.trim().length > 0 &&
    vendors.some(
      (v) => v.name.trim().toLowerCase() === vendorName.trim().toLowerCase(),
    );

  const duplicateProduct =
    productName.trim().length > 0 &&
    products.some(
      (p) => p.name.trim().toLowerCase() === productName.trim().toLowerCase(),
    );

  const handleAddVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorName.trim()) return;
    setVendorError(null);
    try {
      await apiFetch('/vendors', {
        method: 'POST',
        body: JSON.stringify({
          name: vendorName.trim(),
          phone: vendorPhone.trim() || undefined,
        }),
      });
      setVendorName('');
      setVendorPhone('');
      onRefresh();
    } catch (err) {
      setVendorError((err as Error).message);
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productName.trim()) return;
    setProductError(null);
    try {
      await apiFetch('/products', {
        method: 'POST',
        body: JSON.stringify({
          name: productName.trim(),
          unit: productUnit.trim() || 'pcs',
          brandName: brandName.trim() || undefined,
        }),
      });
      setProductName('');
      setBrandName('');
      onRefresh();
    } catch (err) {
      setProductError((err as Error).message);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* Vendors (Alphabetical A-Z + Letter Jump Strip) */}
      <div className="vt-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h3 className="text-base font-bold text-slate-900">
            Vendors ({sortedVendors.length}) · A–Z
          </h3>
          {(user.isAdmin || user.canExport) && (
            <div className="flex gap-1.5">
              <button
                onClick={() =>
                  downloadProtectedFile(
                    `/reports/vendors/excel${
                      vendorSearch.trim()
                        ? `?search=${encodeURIComponent(vendorSearch.trim())}`
                        : ''
                    }`,
                    'vendortrack-vendors.xlsx',
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                <Download className="h-3 w-3" /> Excel
              </button>
              <button
                onClick={() =>
                  downloadProtectedFile(
                    `/reports/vendors/pdf${
                      vendorSearch.trim()
                        ? `?search=${encodeURIComponent(vendorSearch.trim())}`
                        : ''
                    }`,
                    'vendortrack-vendors.pdf',
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                <Download className="h-3 w-3" /> PDF
              </button>
            </div>
          )}
        </div>

        <div className="relative mt-3">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={vendorSearch}
            onChange={(e) => setVendorSearch(e.target.value)}
            placeholder="Search vendor name, phone, city, GST #..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50/60 py-1.5 pl-8 pr-3 text-sm focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </div>

        {/* A-Z Quick Jump Strip */}
        {availableLetters.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setVendorLetter('')}
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                vendorLetter === ''
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              All
            </button>
            {availableLetters.map((letter) => (
              <button
                key={letter}
                type="button"
                onClick={() =>
                  setVendorLetter(vendorLetter === letter ? '' : letter)
                }
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold transition ${
                  vendorLetter === letter
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                }`}
              >
                {letter}
              </button>
            ))}
          </div>
        )}

        {(user.isAdmin || user.canManageCatalog) && (
          <form onSubmit={handleAddVendor} className="mt-3 space-y-1.5">
            <div className="flex gap-2">
              <input
                type="text"
                required
                placeholder="New vendor name"
                value={vendorName}
                onChange={(e) => {
                  setVendorName(e.target.value);
                  setVendorError(null);
                }}
                className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
              />
              <input
                type="text"
                placeholder="Phone"
                value={vendorPhone}
                onChange={(e) => setVendorPhone(e.target.value)}
                className="w-32 rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={duplicateVendor}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" /> Add
              </button>
            </div>
            {duplicateVendor && (
              <p className="flex items-center gap-1 text-xs font-medium text-amber-700">
                <AlertTriangle className="h-3.5 w-3.5" /> Vendor already exists — click below to open.
              </p>
            )}
            {vendorError && (
              <p className="text-xs font-medium text-red-700">{vendorError}</p>
            )}
          </form>
        )}

        <div className="mt-4 max-h-[28rem] divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
          {sortedVendors.map((v) => (
            <div
              key={v.id}
              onClick={() => onSelectVendor(v.id)}
              className="flex cursor-pointer items-center justify-between px-3.5 py-2.5 text-sm transition hover:bg-blue-50/40"
            >
              <div className="min-w-0 flex-1 pr-2">
                <div className="truncate font-semibold text-blue-700">
                  {v.name}
                </div>
                <div className="flex flex-wrap gap-x-2 text-xs text-slate-500">
                  {v.phone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3 w-3" /> {v.phone}
                    </span>
                  )}
                  {v.address && <span className="truncate">{v.address}</span>}
                  {v._count && (
                    <span>
                      · {v._count.purchases} buys · {v._count.orders} orders
                    </span>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {(user.isAdmin || user.canCreatePurchase) && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onNewPurchase({ vendorId: v.id });
                    }}
                    className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-blue-600 hover:bg-blue-50"
                  >
                    + Buy
                  </button>
                )}
                {(user.isAdmin || user.canCreateOrder) && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onNewOrder({ vendorId: v.id });
                    }}
                    className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                  >
                    + Order
                  </button>
                )}
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </div>
            </div>
          ))}
          {sortedVendors.length === 0 && (
            <p className="py-8 text-center text-xs text-slate-500">
              No matching vendors found.
            </p>
          )}
        </div>
      </div>

      {/* Products & Latest Rates */}
      <div className="vt-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h3 className="text-base font-bold text-slate-900">
            Items ({filteredProducts.length}) · Price Book
          </h3>
          {(user.isAdmin || user.canExport) && (
            <div className="flex gap-1.5">
              <button
                onClick={() =>
                  downloadProtectedFile(
                    `/reports/products/excel${
                      productSearch.trim()
                        ? `?search=${encodeURIComponent(productSearch.trim())}`
                        : ''
                    }`,
                    'vendortrack-products-prices.xlsx',
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                <Download className="h-3 w-3" /> Excel
              </button>
              <button
                onClick={() =>
                  downloadProtectedFile(
                    `/reports/products/pdf${
                      productSearch.trim()
                        ? `?search=${encodeURIComponent(productSearch.trim())}`
                        : ''
                    }`,
                    'vendortrack-products-prices.pdf',
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                <Download className="h-3 w-3" /> PDF
              </button>
            </div>
          )}
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              placeholder="Search item, brand, SKU #, vendor..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50/60 py-1.5 pl-8 pr-3 text-sm focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
          >
            <option value="">All Brands ({brandOptions.length})</option>
            {brandOptions.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {([
            ['ALL', 'All Items'],
            ['WITH_RATE', 'Has Rate'],
            ['NO_RATE', 'Needs Rate'],
          ] as const).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setRateFilter(val)}
              className={`rounded-full px-3 py-0.5 text-[11px] font-semibold transition ${
                rateFilter === val
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {(user.isAdmin || user.canManageCatalog) && (
          <form onSubmit={handleAddProduct} className="mt-3 space-y-1.5">
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                required
                placeholder="New item name"
                value={productName}
                onChange={(e) => {
                  setProductName(e.target.value);
                  setProductError(null);
                }}
                className="min-w-[150px] flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
              />
              <input
                type="text"
                list="vt-brand-list"
                placeholder="Brand"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                className="w-28 rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
              />
              <datalist id="vt-brand-list">
                {brandOptions.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
              <input
                type="text"
                placeholder="Unit"
                value={productUnit}
                onChange={(e) => setProductUnit(e.target.value)}
                className="w-20 rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={duplicateProduct}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" /> Add
              </button>
            </div>
            {duplicateProduct && (
              <p className="flex items-center gap-1 text-xs font-medium text-amber-700">
                <AlertTriangle className="h-3.5 w-3.5" /> Item already exists — click below to open.
              </p>
            )}
            {productError && (
              <p className="text-xs font-medium text-red-700">{productError}</p>
            )}
          </form>
        )}

        <div className="mt-4 max-h-[28rem] divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
          {filteredProducts.map((p) => (
            <div
              key={p.id}
              onClick={() => onSelectProduct(p.id)}
              className="flex cursor-pointer items-center justify-between px-3.5 py-2.5 text-sm transition hover:bg-blue-50/40"
            >
              <div className="min-w-0 flex-1 pr-2">
                <div className="truncate font-semibold text-blue-700">
                  {p.name}
                </div>
                <div className="text-xs text-slate-500">
                  {p.brand?.name || 'No Brand'} · {p.unit}
                  {p.latestVendor ? ` · Last: ${p.latestVendor.name}` : ''}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {p.latestPrice ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    ₹{Number(p.latestPrice).toFixed(2)}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-500">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                    No rate
                  </span>
                )}
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </div>
            </div>
          ))}
          {filteredProducts.length === 0 && (
            <p className="py-8 text-center text-xs text-slate-500">
              No matching items found.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
