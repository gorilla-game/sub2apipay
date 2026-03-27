import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mockVerifyAdminToken = vi.fn();
const mockUnauthorizedResponse = vi.fn(() => new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 }));
const mockGetMerchantInfo = vi.fn();
const mockListMerchantOrders = vi.fn();
const mockQueryRefund = vi.fn();

vi.mock('@/lib/admin-auth', () => ({
  verifyAdminToken: (request: unknown) => mockVerifyAdminToken(request),
  unauthorizedResponse: () => mockUnauthorizedResponse(),
}));

vi.mock('@/lib/easy-pay-v2/client', () => ({
  getMerchantInfo: () => mockGetMerchantInfo(),
  listMerchantOrders: (input: unknown) => mockListMerchantOrders(input),
  queryRefund: (input: unknown) => mockQueryRefund(input),
}));

vi.mock('@/lib/config', () => ({
  getEnv: () => ({
    PAYMENT_PROVIDERS: ['easypay_v2'],
  }),
}));

import { GET as getMerchant } from '@/app/api/admin/easypay-v2/merchant/route';
import { GET as getOrders } from '@/app/api/admin/easypay-v2/orders/route';
import { GET as getRefundQuery } from '@/app/api/admin/easypay-v2/refund-query/route';

describe('admin easy-pay-v2 routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockVerifyAdminToken.mockResolvedValue(true);
  });

  it('returns merchant info for authorized requests', async () => {
    mockGetMerchantInfo.mockResolvedValue({ pid: '1001', status: 1 });

    const response = await getMerchant(new NextRequest('https://pay.example.com/api/admin/easypay-v2/merchant'));
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.pid).toBe('1001');
  });

  it('returns paginated upstream orders', async () => {
    mockListMerchantOrders.mockResolvedValue({ code: 0, data: [{ out_trade_no: 'order-001' }] });

    const response = await getOrders(
      new NextRequest('https://pay.example.com/api/admin/easypay-v2/orders?offset=0&limit=20&status=1'),
    );
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.data[0].out_trade_no).toBe('order-001');
  });

  it('rejects non-integer offset values', async () => {
    const response = await getOrders(
      new NextRequest('https://pay.example.com/api/admin/easypay-v2/orders?offset=abc&limit=20'),
    );

    expect(response.status).toBe(400);
  });

  it('rejects unsupported status filters', async () => {
    const response = await getOrders(
      new NextRequest('https://pay.example.com/api/admin/easypay-v2/orders?offset=0&limit=20&status=2'),
    );

    expect(response.status).toBe(400);
  });

  it('validates refund query parameters', async () => {
    const response = await getRefundQuery(new NextRequest('https://pay.example.com/api/admin/easypay-v2/refund-query'));
    expect(response.status).toBe(400);
  });

  it('returns refund query result when out_refund_no is provided', async () => {
    mockQueryRefund.mockResolvedValue({ out_refund_no: 'refund-order-001', status: 1 });

    const response = await getRefundQuery(
      new NextRequest('https://pay.example.com/api/admin/easypay-v2/refund-query?out_refund_no=refund-order-001'),
    );
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.out_refund_no).toBe('refund-order-001');
  });

  it('rejects unauthorized requests', async () => {
    mockVerifyAdminToken.mockResolvedValue(false);

    const response = await getMerchant(new NextRequest('https://pay.example.com/api/admin/easypay-v2/merchant'));
    expect(response.status).toBe(401);
  });
});
