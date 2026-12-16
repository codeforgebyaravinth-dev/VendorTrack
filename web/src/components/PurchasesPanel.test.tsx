import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import * as apiModule from '@/lib/api';
import { Purchase, User } from '@/lib/types';
import { PurchasesPanel } from './PurchasesPanel';

const adminUser: User = {
  id: 'u1',
  email: 'admin@vendortrack.local',
  fullName: 'Puneet Admin',
  isActive: true,
  isAdmin: true,
  canView: true,
  canCreatePurchase: true,
  canEditPurchase: true,
  canDeletePurchase: true,
  canCreateOrder: true,
  canReceiveOrder: true,
  canManageCatalog: true,
  canExport: true,
  canBulkImport: true,
};

describe('PurchasesPanel', () => {
  it('filters by #billNumber and submits new purchase with GST % and Discount note', async () => {
    const apiSpy = vi
      .spyOn(apiModule, 'apiFetch')
      .mockImplementation(async (path: string) => {
        if (path === '/users') return [];
        if (path === '/purchases') return { id: 'pur-new' };
        return {};
      });

    const purchases: Purchase[] = [
      {
        id: 'pur-1',
        entryMode: 'ITEM_WISE',
        recordType: 'PURCHASE',
        billNumber: 'INV-401',
        vendorId: 'v1',
        vendor: { id: 'v1', name: 'Shree Ram' },
        productId: 'p1',
        product: { id: 'p1', name: 'Cement Bag', unit: 'bag' },
        quantity: 10,
        unit: 'bag',
        unitPrice: 385,
        totalPrice: 3850,
        purchaseDate: '2026-12-10T00:00:00Z',
        attachments: [],
      },
    ];

    const onRefresh = vi.fn();
    const user = userEvent.setup();

    render(
      <PurchasesPanel
        user={adminUser}
        purchases={purchases}
        vendors={[{ id: 'v1', name: 'Shree Ram', isActive: true }]}
        products={[{ id: 'p1', name: 'Cement Bag', unit: 'bag', isActive: true }]}
        selectedPurchaseId={null}
        onSelectPurchase={vi.fn()}
        onOpenVendor={vi.fn()}
        onOpenProduct={vi.fn()}
        onRefresh={onRefresh}
        onPreviewAttachment={vi.fn()}
      />,
    );

    // Search by #INV-401
    const searchInput = screen.getByPlaceholderText(/Search item, vendor, bill #/i);
    await user.type(searchInput, '#INV-401');
    expect(screen.getByText('Cement Bag')).toBeInTheDocument();

    // Open New Bill / Purchase modal
    await user.click(screen.getByRole('button', { name: /New Bill \/ Purchase/i }));

    await user.selectOptions(screen.getByDisplayValue('-- Product * --'), 'p1');
    await user.type(screen.getByPlaceholderText('Qty'), '10');
    await user.type(screen.getByPlaceholderText('Price ₹'), '100');
    await user.type(screen.getByPlaceholderText('e.g. 5 or 18'), '5');
    await user.type(screen.getByPlaceholderText('e.g. 2% CD'), '2% CD');

    // GST total preview: 10 * 100 * 1.05 = 1050.00
    expect(screen.getByText(/Bill Total: ₹1050\.00/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Save Entry/i }));

    await waitFor(() => {
      const purCall = apiSpy.mock.calls.find(([p]) => p === '/purchases');
      expect(purCall).toBeTruthy();
      const body = JSON.parse(String(purCall?.[1]?.body));
      expect(body.gstPercent).toBe(5);
      expect(body.discountNote).toBe('2% CD');
    });
    expect(onRefresh).toHaveBeenCalled();
  });
});
