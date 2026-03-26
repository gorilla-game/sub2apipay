import { describe, expect, it } from 'vitest';
import { ORDER_STATUS } from '@/lib/constants';
import { deriveOrderState, getOrderDisplayState, resolveOrderResultBackUrl } from '@/lib/order/status';

describe('order status helpers', () => {
  it('derives paid_pending after successful payment but before recharge completion', () => {
    const state = deriveOrderState({
      status: ORDER_STATUS.PAID,
      paidAt: new Date('2026-03-09T10:00:00Z'),
      completedAt: null,
    });

    expect(state).toEqual({
      paymentSuccess: true,
      rechargeSuccess: false,
      rechargeStatus: 'paid_pending',
    });
  });

  it('maps recharge failure after payment to a payment-success display state', () => {
    const display = getOrderDisplayState({
      status: ORDER_STATUS.FAILED,
      paymentSuccess: true,
      rechargeSuccess: false,
      rechargeStatus: 'failed',
    });

    expect(display.label).toBe('支付成功');
    expect(display.message).toContain('自动重试');
  });

  it('maps failed order before payment success to failed display', () => {
    const display = getOrderDisplayState({
      status: ORDER_STATUS.FAILED,
      paymentSuccess: false,
      rechargeSuccess: false,
      rechargeStatus: 'failed',
    });

    expect(display.label).toBe('支付失败');
    expect(display.message).toContain('重新发起支付');
  });

  it('maps completed order to success display', () => {
    const display = getOrderDisplayState({
      status: ORDER_STATUS.COMPLETED,
      paymentSuccess: true,
      rechargeSuccess: true,
      rechargeStatus: 'success',
    });

    expect(display.label).toBe('充值成功');
    expect(display.icon).toBe('✓');
  });

  it('maps pending order to waiting-for-payment display', () => {
    const display = getOrderDisplayState({
      status: ORDER_STATUS.PENDING,
      paymentSuccess: false,
      rechargeSuccess: false,
      rechargeStatus: 'not_paid',
    });

    expect(display.label).toBe('等待支付');
  });
  it('prefers stored source url when resolving the result page back target', () => {
    const target = resolveOrderResultBackUrl({
      order: { srcUrl: 'https://sub2api.example.com/billing?tab=topup' },
      theme: 'light',
      locale: 'zh',
    });

    expect(target).toBe('https://sub2api.example.com/billing?tab=topup');
  });

  it('falls back to the localized pay page when source url is missing', () => {
    const target = resolveOrderResultBackUrl({
      order: null,
      theme: 'dark',
      locale: 'en',
    });

    expect(target).toBe('/pay?theme=dark&lang=en');
  });
});
