import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import * as apiModule from '@/lib/api';
import { GlobalSearchModal } from './GlobalSearchModal';

describe('GlobalSearchModal', () => {
  it('queries unified /search endpoint and navigates on result click', async () => {
    const spy = vi.spyOn(apiModule, 'apiFetch').mockResolvedValue({
      products: [
        { id: 'prod-1', name: 'Jeera', unit: 'kg', latestPrice: 255, latestUnit: 'kg' },
      ],
      vendors: [{ id: 'ven-1', name: 'Sonu Dry Fruits', phone: '9800000000' }],
      purchases: [],
      orders: [
        {
          id: 'ord-1',
          orderNumber: 'ORD-20261216-001',
          status: 'ORDERED',
          orderDate: '2026-12-16',
          vendor: { id: 'ven-1', name: 'Sonu Dry Fruits' },
        },
      ],
    });

    const onClose = vi.fn();
    const onOpenProduct = vi.fn();
    const onOpenOrder = vi.fn();
    const user = userEvent.setup();

    render(
      <GlobalSearchModal
        open={true}
        onClose={onClose}
        onOpenProduct={onOpenProduct}
        onOpenVendor={vi.fn()}
        onOpenPurchase={vi.fn()}
        onOpenOrder={onOpenOrder}
      />,
    );

    await user.type(screen.getByPlaceholderText(/Search items, vendors/i), '#Jeera');

    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith('/search?q=%23Jeera');
    });

    await user.click(await screen.findByText('Jeera'));
    expect(onOpenProduct).toHaveBeenCalledWith('prod-1');
    expect(onClose).toHaveBeenCalled();
  });
});
