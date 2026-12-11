'use client';

import { useState } from 'react';
import { ChevronRight, Download, Plus, Search } from 'lucide-react';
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
  const [productSearch, setProductSearch] = useState('');

  const [vendorName, setVendorName] = useState('');
  const [vendorPhone, setVendorPhone] = useState('');
  const [productName, setProductName] = useState('');
  const [productUnit, setProductUnit] = useState('pcs');
  const [brandName, setBrandName] = useState('');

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

  const sortedVendors = [...vendors]
    .sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
    )
    .filter((v) => {
      if (!vendorSearch.trim()) return true;
      const q = vendorSearch.trim().toLowerCase();
      return (
        v.name.toLowerCase().includes(q) ||
        (v.phone || '').toLowerCase().includes(q)
      );
    });

  const filteredProducts = products.filter((p) => {
    if (!productSearch.trim()) return true;
    const q = productSearch.trim().toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      (p.brand?.name || '').toLowerCase().includes(q) ||
      (p.sku || '').toLowerCase().includes(q)
    );
  });

  const handleAddVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorName.trim()) return;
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
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productName.trim()) return;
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
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* Vendors (Alphabetical) */}
      <div className="vt-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
          <h3 className="text-base font-bold uppercase tracking-wide text-slate-900">
            Vendors ({sortedVendors.length}) · A-Z
          </h3>
          {(user.isAdmin || user.canExport) && (
            <div className="flex gap-1.5">
              <button
                onClick={() =>
                  downloadProtectedFile(
                    '/reports/vendors/excel',
                    'vendortrack-vendors.xlsx',
                  )
                }
                className="inline-flex items-center gap-1 border border-slate-300 bg-slate-50 px-2 py-1 text-[11px] font-semibold uppercase text-slate-700 hover:bg-slate-100"
              >
                <Download className="h-3 w-3" /> Excel
              </button>
              <button
                onClick={() =>
                  downloadProtectedFile(
                    '/reports/vendors/pdf',
                    'vendortrack-vendors.pdf',
                  )
                }
                className="inline-flex items-center gap-1 border border-slate-300 bg-slate-50 px-2 py-1 text-[11px] font-semibold uppercase text-slate-700 hover:bg-slate-100"
              >
                <Download className="h-3 w-3" /> PDF
              </button>
            </div>
          )}
        </div>

        <div className="relative mt-3">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={vendorSearch}
            onChange={(e) => setVendorSearch(e.target.value)}
            placeholder="Filter vendors..."
            className="w-full border border-slate-300 py-1.5 pl-8 pr-3 text-sm"
          />
        </div>

        {(user.isAdmin || user.canManageCatalog) && (
          <form onSubmit={handleAddVendor} className="mt-3 flex gap-2">
            <input
              type="text"
              required
              placeholder="Vendor name"
              value={vendorName}
              onChange={(e) => setVendorName(e.target.value)}
              className="flex-1 border border-slate-300 px-3 py-1.5 text-sm focus:border-indigo-700 focus:outline-none"
            />
            <input
              type="text"
              placeholder="Phone"
              value={vendorPhone}
              onChange={(e) => setVendorPhone(e.target.value)}
              className="w-32 border border-slate-300 px-3 py-1.5 text-sm focus:border-indigo-700 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 bg-indigo-700 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-white hover:bg-indigo-800"
            >
              <Plus className="h-4 w-4" /> Add
            </button>
          </form>
        )}

        <div className="mt-4 max-h-[28rem] divide-y divide-slate-200 overflow-y-auto border border-slate-200">
          {sortedVendors.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => onSelectVendor(v.id)}
              className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-indigo-50/40"
            >
              <div>
                <div className="font-semibold text-indigo-700">{v.name}</div>
                {v.address && (
                  <div className="text-xs text-slate-500">{v.address}</div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">{v.phone || '-'}</span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Products & Price Trends */}
      <div className="vt-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
          <h3 className="text-base font-bold uppercase tracking-wide text-slate-900">
            Products ({filteredProducts.length})
          </h3>
          {(user.isAdmin || user.canExport) && (
            <div className="flex gap-1.5">
              <button
                onClick={() =>
                  downloadProtectedFile(
                    '/reports/products/excel',
                    'vendortrack-products-prices.xlsx',
                  )
                }
                className="inline-flex items-center gap-1 border border-slate-300 bg-slate-50 px-2 py-1 text-[11px] font-semibold uppercase text-slate-700 hover:bg-slate-100"
              >
                <Download className="h-3 w-3" /> Excel
              </button>
              <button
                onClick={() =>
                  downloadProtectedFile(
                    '/reports/products/pdf',
                    'vendortrack-products-prices.pdf',
                  )
                }
                className="inline-flex items-center gap-1 border border-slate-300 bg-slate-50 px-2 py-1 text-[11px] font-semibold uppercase text-slate-700 hover:bg-slate-100"
              >
                <Download className="h-3 w-3" /> PDF
              </button>
            </div>
          )}
        </div>

        <div className="relative mt-3">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={productSearch}
            onChange={(e) => setProductSearch(e.target.value)}
            placeholder="Filter products or brands..."
            className="w-full border border-slate-300 py-1.5 pl-8 pr-3 text-sm"
          />
        </div>

        {(user.isAdmin || user.canManageCatalog) && (
          <form onSubmit={handleAddProduct} className="mt-3 flex flex-wrap gap-2">
            <input
              type="text"
              required
              placeholder="Product name"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              className="min-w-[160px] flex-1 border border-slate-300 px-3 py-1.5 text-sm focus:border-indigo-700 focus:outline-none"
            />
            <input
              type="text"
              placeholder="Brand"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="w-28 border border-slate-300 px-3 py-1.5 text-sm focus:border-indigo-700 focus:outline-none"
            />
            <input
              type="text"
              placeholder="Unit"
              value={productUnit}
              onChange={(e) => setProductUnit(e.target.value)}
              className="w-20 border border-slate-300 px-3 py-1.5 text-sm focus:border-indigo-700 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 bg-indigo-700 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-white hover:bg-indigo-800"
            >
              <Plus className="h-4 w-4" /> Add
            </button>
          </form>
        )}

        <div className="mt-4 max-h-[28rem] divide-y divide-slate-200 overflow-y-auto border border-slate-200">
          {filteredProducts.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectProduct(p.id)}
              className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-indigo-50/40"
            >
              <div>
                <div className="font-semibold text-indigo-700">{p.name}</div>
                <div className="text-xs text-slate-500">
                  {p.brand?.name || 'No Brand'} · Unit: {p.unit}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900">
                  {p.latestPrice ? `₹${Number(p.latestPrice).toFixed(2)}` : '-'}
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
