import { beforeAll, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

import { AdminOverviewView } from '@/features/admin/overview/admin-overview-view';
import { AdminProductsView } from '@/features/admin/products/admin-products-view';
import { AdminReviewsView } from '@/features/admin/reviews/admin-reviews-view';
import { AdminUsersView } from '@/features/admin/users/users-view';
import {
  adminProductSchema,
  adminReviewSchema,
  adminUserSchema,
  adminVendorSchema,
  type AdminProduct,
  type AdminReview,
  type AdminUser,
} from '@/features/admin/types';
import { ProductForm } from '@/features/erp/catalog/product-form';

const refreshMock = vi.fn();
const pushMock = vi.fn();

const updateProductStatusMock = vi.fn<(...args: unknown[]) => Promise<unknown>>(
  async () => ({
    ok: true as const,
    data: { id: 'prod-1', status: 'suspended' as const },
  })
);
const deleteProductMock = vi.fn<(...args: unknown[]) => Promise<unknown>>(
  async () => ({
    ok: true as const,
    data: { id: 'prod-2' },
  })
);
const updateUserMock = vi.fn<(...args: unknown[]) => Promise<unknown>>(
  async () => ({
    ok: true as const,
    data: { id: 'u-1' },
  })
);
const deleteUserMock = vi.fn<(...args: unknown[]) => Promise<unknown>>(
  async () => ({
    ok: true as const,
    data: { id: 'u-1' },
  })
);
const updateReviewStatusMock = vi.fn<(...args: unknown[]) => Promise<unknown>>(
  async () => ({
    ok: true as const,
    data: { id: 'rev-1', status: 'removed' as const },
  })
);

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, refresh: refreshMock }),
}));

vi.mock('@/features/admin/products.actions', () => ({
  updateAdminProductStatusAction: (...args: unknown[]) =>
    updateProductStatusMock(...args),
  deleteAdminProductAction: (...args: unknown[]) => deleteProductMock(...args),
}));

vi.mock('@/features/admin/users.actions', () => ({
  createUserAction: vi.fn(),
  updateUserAction: (...args: unknown[]) => updateUserMock(...args),
  resetUserPasswordAction: vi.fn(),
  deleteUserAction: (...args: unknown[]) => deleteUserMock(...args),
}));

vi.mock('@/features/admin/reviews.actions', () => ({
  updateAdminReviewStatusAction: (...args: unknown[]) =>
    updateReviewStatusMock(...args),
}));

vi.mock('@/features/admin/vendors.actions', () => ({
  updateVendorStatusAction: vi.fn(),
}));

vi.mock('@/features/erp/catalog/actions', () => ({
  createProductAction: vi.fn(),
  updateProductAction: vi.fn(),
}));

vi.mock('@/features/erp/upload-action', () => ({
  uploadImageAction: vi.fn(),
}));

const sampleProducts: readonly AdminProduct[] = [
  {
    id: 'prod-1',
    vendorId: 'v-1',
    categoryId: 'cat-1',
    title: 'Counterfeit Sneakers',
    description: 'Detailed listing text',
    specifications: 'Material: Synthetic',
    status: 'published',
    moderationReason: null,
    moderatedAt: null,
    basePrice: '49.99',
    createdAt: '2026-12-01T00:00:00.000Z',
    vendor: {
      id: 'v-1',
      name: 'Acme Store',
      slug: 'acme-store',
      status: 'active',
    },
    category: { id: 'cat-1', name: 'Footwear', slug: 'footwear' },
    images: [],
    variants: [
      {
        id: 'var-1',
        sku: 'SKU-1',
        price: '49.99',
        stock: 12,
      },
    ],
  },
  {
    id: 'prod-2',
    vendorId: 'v-1',
    categoryId: 'cat-1',
    title: 'Suspended Listing',
    description: 'Locked listing',
    status: 'suspended',
    moderationReason: 'Counterfeit or IP violation',
    moderatedAt: '2026-12-10T00:00:00.000Z',
    basePrice: '19.00',
    createdAt: '2026-12-01T00:00:00.000Z',
    vendor: {
      id: 'v-1',
      name: 'Acme Store',
      slug: 'acme-store',
      status: 'active',
    },
    category: { id: 'cat-1', name: 'Footwear', slug: 'footwear' },
    images: [],
    variants: [{ id: 'var-2', sku: 'SKU-2', price: '19.00', stock: 0 }],
  },
];

describe('Admin moderation schemas and UI', () => {
  it('parses deleted users, removed reviews, suspended products, and vendor inFlightOrdersCount', () => {
    expect(
      adminUserSchema.parse({
        id: 'u-del',
        email: 'deleted_u-del@anonymized.local',
        name: 'Deleted User',
        platformRole: 'buyer',
        status: 'deleted',
        deletedAt: '2026-12-14T00:00:00.000Z',
        createdAt: '2026-12-01T00:00:00.000Z',
      }).status
    ).toBe('deleted');

    expect(
      adminReviewSchema.parse({
        id: 'rev-1',
        rating: 1,
        status: 'removed',
        moderatedByPlatform: true,
        moderationReason: 'Spam',
        createdAt: '2026-12-01T00:00:00.000Z',
      }).status
    ).toBe('removed');

    expect(
      adminVendorSchema.parse({
        id: 'v-1',
        name: 'Acme',
        slug: 'acme',
        status: 'suspended',
        suspensionReason: 'Fraud',
        inFlightOrdersCount: 4,
        createdAt: '2026-12-01T00:00:00.000Z',
      }).inFlightOrdersCount
    ).toBe(4);

    expect(adminProductSchema.parse(sampleProducts[1]).status).toBe('suspended');
  });

  it('requires a reason to suspend a product and hides delete button from platform_ops', async () => {
    const user = userEvent.setup();

    const { rerender } = render(
      <AdminProductsView
        products={sampleProducts}
        meta={{ total: 2, page: 1, limit: 20, totalPages: 1 }}
        role="platform_ops"
        initialSearch=""
        initialStatus="all"
      />
    );

    expect(screen.queryByLabelText('Delete Suspended Listing')).toBeNull();

    rerender(
      <AdminProductsView
        products={sampleProducts}
        meta={{ total: 2, page: 1, limit: 20, totalPages: 1 }}
        role="platform_admin"
        initialSearch=""
        initialStatus="all"
      />
    );

    expect(
      screen.getByLabelText('Delete Suspended Listing')
    ).toBeInTheDocument();

    const suspendButtons = screen.getAllByRole('button', { name: /Suspend$/i });
    const firstSuspend = suspendButtons[0];
    if (!firstSuspend) throw new Error('Expected suspend button');
    await user.click(firstSuspend);

    await user.click(screen.getByRole('button', { name: 'Suspend Product' }));
    expect(
      screen.getByText('Please provide a reason before continuing.')
    ).toBeInTheDocument();
    expect(updateProductStatusMock).not.toHaveBeenCalled();

    await user.click(
      screen.getByRole('button', { name: 'Counterfeit or IP violation' })
    );
    await user.click(screen.getByRole('button', { name: 'Suspend Product' }));

    await waitFor(() => {
      expect(updateProductStatusMock).toHaveBeenCalledWith(
        'prod-1',
        'suspended',
        'Counterfeit or IP violation'
      );
    });
  });

  it('hides actions for deleted users and confirms soft-delete for active users', async () => {
    const user = userEvent.setup();
    const users: readonly AdminUser[] = [
      {
        id: 'u-1',
        email: 'buyer@example.com',
        name: 'Buyer One',
        platformRole: 'buyer',
        status: 'active',
        createdAt: '2026-12-01T00:00:00.000Z',
      },
      {
        id: 'u-del',
        email: 'deleted_u-del@anonymized.local',
        name: 'Deleted User',
        platformRole: 'buyer',
        status: 'deleted',
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    ];

    render(
      <AdminUsersView
        users={users}
        meta={{ total: 2, page: 1, limit: 20, totalPages: 1 }}
        initialSearch=""
        initialStatus="all"
        initialRole="all"
        role="platform_admin"
        currentUserId="admin-1"
      />
    );

    expect(screen.getByText('Anonymized')).toBeInTheDocument();
    await user.click(screen.getByLabelText('Delete buyer@example.com'));
    await user.click(
      screen.getByRole('button', { name: 'Delete & Anonymize' })
    );

    await waitFor(() => {
      expect(deleteUserMock).toHaveBeenCalledWith('u-1');
    });
  });

  it('shows Platform Locked badge and triggers reason dialog when removing a review', async () => {
    const user = userEvent.setup();
    const reviews: readonly AdminReview[] = [
      {
        id: 'rev-1',
        rating: 2,
        title: 'Bad link',
        body: 'Visit spam.example',
        status: 'published',
        moderatedByPlatform: false,
        createdAt: '2026-12-01T00:00:00.000Z',
      },
      {
        id: 'rev-2',
        rating: 1,
        title: 'Removed review',
        status: 'removed',
        moderatedByPlatform: true,
        moderationReason: 'Spam or promotional links',
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    ];

    render(
      <AdminReviewsView
        reviews={reviews}
        meta={{ total: 2, page: 1, limit: 20, totalPages: 1 }}
        initialSearch=""
        initialStatus="all"
      />
    );

    expect(screen.getByText('Platform Locked')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Remove review/i }));
    await user.click(
      screen.getByRole('button', { name: 'Spam or promotional links' })
    );
    await user.click(screen.getByRole('button', { name: 'Remove Review' }));

    await waitFor(() => {
      expect(updateReviewStatusMock).toHaveBeenCalledWith(
        'rev-1',
        'removed',
        'Spam or promotional links'
      );
    });
  });

  it('locks ERP ProductForm when initialProduct is suspended instead of coercing to draft', () => {
    render(
      <ProductForm
        vendorId="v-1"
        categories={[{ id: 'cat-1', name: 'Footwear', slug: 'footwear' }]}
        initialProduct={{
          id: 'prod-2',
          vendorId: 'v-1',
          categoryId: 'cat-1',
          title: 'Suspended Listing',
          description: 'Desc',
          status: 'suspended',
          moderationReason: 'Counterfeit policy violation',
          createdAt: '2026-12-01T00:00:00.000Z',
          variants: [
            {
              id: 'var-2',
              sku: 'SKU-2',
              price: '19.00',
              stock: 0,
              isDefault: true,
            },
          ],
          images: [],
        }}
      />
    );

    expect(
      screen.getByText('Suspended by Platform Moderation')
    ).toBeInTheDocument();
    expect(
      screen.getByText('Counterfeit policy violation')
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Locked by Moderation/i })
    ).toBeDisabled();
    expect(screen.getByLabelText('Product Title')).toBeDisabled();
  });

  it('preserves typed reason when ModerationReasonDialog action fails and hides unauthorized links for platform_ops', async () => {
    const user = userEvent.setup();
    updateProductStatusMock.mockResolvedValueOnce({
      ok: false,
      error: 'Failed',
    });

    render(
      <AdminProductsView
        products={sampleProducts}
        meta={{ total: 2, page: 1, limit: 20, totalPages: 1 }}
        role="platform_ops"
        initialSearch=""
        initialStatus="all"
      />
    );

    const suspendButtons = screen.getAllByRole('button', { name: /Suspend$/i });
    const firstSuspend = suspendButtons[0];
    if (!firstSuspend) throw new Error('Expected suspend button');
    await user.click(firstSuspend);

    const textarea = screen.getByLabelText(/Moderation Reason/i);
    await user.type(textarea, 'Keep this reason on error');
    await user.click(screen.getByRole('button', { name: 'Suspend Product' }));

    await waitFor(() => {
      expect(updateProductStatusMock).toHaveBeenCalled();
    });
    expect(screen.getByLabelText(/Moderation Reason/i)).toHaveValue(
      'Keep this reason on error'
    );

    render(
      <AdminOverviewView
        overview={null}
        vendors={[]}
        role="platform_support"
      />
    );
    expect(screen.queryByText('0 active')).toBeNull();
  });
});
