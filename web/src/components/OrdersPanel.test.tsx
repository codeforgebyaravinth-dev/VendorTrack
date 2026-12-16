import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Order, User } from '@/lib/types';
import { OrdersPanel } from './OrdersPanel';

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

describe('OrdersPanel', () => {
  it('filters orders by Overdue chip and #orderNumber search', async () => {
    const orders: Order[] = [
      {
        id: 'ord-overdue',
        orderNumber: 'ORD-20261201-001',
        entryMode: 'ITEM_WISE',
        vendorId: 'v1',
        vendor: { id: 'v1', name: 'Shree Ram' },
        orderDate: '2026-12-01T00:00:00Z',
        expectedDate: '2020-01-01T00:00:00Z',
        status: 'ORDERED',
        items: [],
        attachments: [],
        receipts: [],
      },
      {
        id: 'ord-done',
        orderNumber: 'ORD-20261215-002',
        entryMode: 'ITEM_WISE',
        vendorId: 'v2',
        vendor: { id: 'v2', name: 'Sonu' },
        orderDate: '2026-12-15T00:00:00Z',
        expectedDate: '2026-12-15T00:00:00Z',
        status: 'RECEIVED',
        items: [],
        attachments: [],
        receipts: [],
      },
    ];

    const user = userEvent.setup();
    render(
      <OrdersPanel
        user={adminUser}
        orders={orders}
        vendors={[
          { id: 'v1', name: 'Shree Ram', isActive: true },
          { id: 'v2', name: 'Sonu', isActive: true },
        ]}
        products={[]}
        selectedOrderId={null}
        onSelectOrder={vi.fn()}
        onOpenVendor={vi.fn()}
        onOpenProduct={vi.fn()}
        onRefresh={vi.fn()}
        onPreviewAttachment={vi.fn()}
      />,
    );

    expect(screen.getByText(/ORD-20261201-001/)).toBeInTheDocument();
    expect(screen.getByText(/ORD-20261215-002/)).toBeInTheDocument();

    // Filter by Overdue chip
    await user.click(screen.getByRole('button', { name: /Overdue \(1\)/i }));
    expect(screen.getByText(/ORD-20261201-001/)).toBeInTheDocument();
    expect(screen.queryByText(/ORD-20261215-002/)).not.toBeInTheDocument();

    // Search with '#' prefix still matches
    await user.type(
      screen.getByPlaceholderText(/Search order #, vendor/i),
      '#ORD-20261201',
    );
    expect(screen.getByText(/ORD-20261201-001/)).toBeInTheDocument();
  });
});
