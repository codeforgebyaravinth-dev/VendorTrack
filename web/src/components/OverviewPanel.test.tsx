import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import * as apiModule from '@/lib/api';
import { User } from '@/lib/types';
import { OverviewPanel } from './OverviewPanel';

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

describe('OverviewPanel', () => {
  it('searches latest price using # browse shortcut and shows overdue/slip alert badges', async () => {
    const apiSpy = vi
      .spyOn(apiModule, 'apiFetch')
      .mockImplementation(async (path: string) => {
        if (path === '/orders/summary') {
          return {
            openCount: 3,
            overdueCount: 2,
            partialCount: 1,
            receivedTodayCount: 0,
            untaggedSlipsCount: 1,
          };
        }
        if (path.startsWith('/products/overview-search')) {
          return [
            { id: 'prod-1', name: 'Badam Giri', latestPrice: 1035, unit: 'kg' },
          ];
        }
        return [];
      });

    const onOpenProduct = vi.fn();
    const onNavigate = vi.fn();
    const user = userEvent.setup();

    render(
      <OverviewPanel
        user={adminUser}
        orders={[]}
        onNavigate={onNavigate}
        onOpenOrder={vi.fn()}
        onOpenProduct={onOpenProduct}
      />,
    );

    expect(
      await screen.findByText(/2 Overdue Orders Need Follow-up/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/1 Photo Slip Pending Details/i),
    ).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText(/Search product/i);
    await user.type(searchInput, '#');

    await waitFor(() => {
      expect(apiSpy).toHaveBeenCalledWith('/products/overview-search?q=%23');
    });

    const itemBtn = await screen.findByText('Badam Giri');
    expect(screen.getByText('₹1035.00 / kg')).toBeInTheDocument();

    await user.click(itemBtn);
    expect(onOpenProduct).toHaveBeenCalledWith('prod-1');
  });
});
