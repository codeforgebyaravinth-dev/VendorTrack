import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import * as apiModule from '@/lib/api';
import { AuditAndTrashPanel } from './AuditAndTrashPanel';

describe('AuditAndTrashPanel', () => {
  it('renders audit logs and restores deleted purchases from recycle bin', async () => {
    const apiSpy = vi
      .spyOn(apiModule, 'apiFetch')
      .mockImplementation(async (path: string) => {
        if (path.startsWith('/audit-logs')) {
          return [
            {
              id: 'aud-1',
              action: 'CREATE',
              entityType: 'PURCHASE',
              entityId: 'p1',
              summary: 'Recorded purchase #INV-1',
              createdAt: '2026-12-16T09:00:00Z',
              actor: { id: 'u1', fullName: 'Puneet Admin', email: 'a@b.com' },
            },
          ];
        }
        if (path === '/trash') {
          return {
            purchases: [
              {
                id: 'p-del-1',
                billNumber: 'INV-99',
                purchaseDate: '2026-12-10',
                deletedAt: '2026-12-15T00:00:00Z',
                product: { id: 'prod-1', name: 'Badam Giri' },
                vendor: { id: 'ven-1', name: 'Shree Ram' },
              },
            ],
            orders: [],
            vendors: [],
            products: [],
          };
        }
        return { restored: true };
      });

    const onRestored = vi.fn();
    const user = userEvent.setup();
    render(<AuditAndTrashPanel onRestored={onRestored} />);

    expect(await screen.findByText('Recorded purchase #INV-1')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Recycle Bin/i }));
    expect(await screen.findByText(/Badam Giri/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Restore/i }));

    await waitFor(() => {
      expect(apiSpy).toHaveBeenCalledWith('/trash/PURCHASE/p-del-1/restore', {
        method: 'POST',
      });
    });
    expect(onRestored).toHaveBeenCalled();
  });
});
