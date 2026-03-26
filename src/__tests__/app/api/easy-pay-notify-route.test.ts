import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mockGetProvider = vi.fn();
const mockVerifyNotification = vi.fn();
const mockHandlePaymentNotify = vi.fn();

vi.mock('@/lib/payment', () => ({
  paymentRegistry: {
    hasProvider: vi.fn(() => true),
    getProvider: (...args: unknown[]) => mockGetProvider(...args),
  },
}));

vi.mock('@/lib/order/service', () => ({
  handlePaymentNotify: (...args: unknown[]) => mockHandlePaymentNotify(...args),
}));

vi.mock('@/lib/utils/api', () => ({
  extractHeaders: () => ({}),
}));

import { GET } from '@/app/api/easy-pay/notify/route';

describe('GET /api/easy-pay/notify', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetProvider.mockReturnValue({
      name: 'easy-pay-v2',
      verifyNotification: (...args: unknown[]) => mockVerifyNotification(...args),
    });
  });

  it('returns success when notification is valid and handled', async () => {
    mockVerifyNotification.mockResolvedValue({
      tradeNo: '20260326000001',
      orderId: 'order-001',
      amount: 10,
      status: 'success',
      rawData: {},
    });
    mockHandlePaymentNotify.mockResolvedValue(true);

    const response = await GET(
      new NextRequest(
        'https://pay.example.com/api/easy-pay/notify?pid=1001&trade_no=20260326000001&out_trade_no=order-001',
      ),
    );

    expect(await response.text()).toBe('success');
  });

  it('returns fail when provider verification throws', async () => {
    mockVerifyNotification.mockRejectedValue(new Error('invalid sign'));

    const response = await GET(new NextRequest('https://pay.example.com/api/easy-pay/notify?pid=1001'));

    expect(await response.text()).toBe('fail');
  });
});
