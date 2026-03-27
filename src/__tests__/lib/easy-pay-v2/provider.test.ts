import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import crypto from 'crypto';

const mockCreatePayment = vi.fn();
const mockQueryOrder = vi.fn();
const mockRefund = vi.fn();

const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
});

const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();

vi.mock('@/lib/easy-pay-v2/client', () => ({
  createPayment: (...args: unknown[]) => mockCreatePayment(...args),
  queryOrder: (...args: unknown[]) => mockQueryOrder(...args),
  refundPayment: (...args: unknown[]) => mockRefund(...args),
}));

vi.mock('@/lib/config', () => ({
  getEnv: () => ({
    EASY_PAY_V2_PID: '1001',
    EASY_PAY_V2_PUBLIC_KEY: publicKeyPem,
  }),
}));

import { EasyPayV2Provider } from '@/lib/easy-pay-v2/provider';
import { buildSignContent, signWithPrivateKey } from '@/lib/easy-pay-v2/sign';

function currentTimestamp(): string {
  return String(Math.floor(Date.now() / 1000));
}

describe('EasyPayV2Provider', () => {
  let provider: EasyPayV2Provider;

  beforeEach(() => {
    vi.clearAllMocks();
    provider = new EasyPayV2Provider();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('maps qrcode pay_type to qrCode', async () => {
    mockCreatePayment.mockResolvedValue({
      trade_no: '20260326000001',
      pay_type: 'qrcode',
      pay_info: 'weixin://wxpay/bizpayurl?pr=abc123',
    });

    const result = await provider.createPayment({
      orderId: 'order-001',
      amount: 10,
      paymentType: 'wxpay',
      subject: 'VIP',
      clientIp: '127.0.0.1',
    });

    expect(result.tradeNo).toBe('20260326000001');
    expect(result.qrCode).toBe('weixin://wxpay/bizpayurl?pr=abc123');
    expect(result.payUrl).toBeUndefined();
    expect(mockCreatePayment).toHaveBeenCalledWith(
      expect.objectContaining({
        clientIp: '127.0.0.1',
      }),
    );
  });

  it('maps jump pay_type to payUrl', async () => {
    mockCreatePayment.mockResolvedValue({
      trade_no: '20260326000002',
      pay_type: 'jump',
      pay_info: 'https://vip1.zhunfu.cn/jump/123',
    });

    const result = await provider.createPayment({
      orderId: 'order-002',
      amount: 20,
      paymentType: 'alipay',
      subject: 'VIP',
      clientIp: '127.0.0.1',
    });

    expect(result.payUrl).toBe('https://vip1.zhunfu.cn/jump/123');
  });

  it('maps urlscheme pay_type to payUrl', async () => {
    mockCreatePayment.mockResolvedValue({
      trade_no: '20260326000003',
      pay_type: 'urlscheme',
      pay_info: 'alipays://platformapi/startapp?appId=20000067',
    });

    const result = await provider.createPayment({
      orderId: 'order-003',
      amount: 30,
      paymentType: 'alipay',
      subject: 'VIP',
      clientIp: '127.0.0.1',
    });

    expect(result.payUrl).toContain('alipays://');
  });

  it('rejects unsupported pay_type values', async () => {
    mockCreatePayment.mockResolvedValue({
      trade_no: '20260326000004',
      pay_type: 'html',
      pay_info: '<form>...</form>',
    });

    await expect(
      provider.createPayment({
        orderId: 'order-004',
        amount: 40,
        paymentType: 'alipay',
        subject: 'VIP',
        clientIp: '127.0.0.1',
      }),
    ).rejects.toThrow('Unsupported EasyPay V2 pay_type: html');
  });

  it('parses successful notifications', async () => {
    const params = {
      pid: '1001',
      trade_no: '20260326000005',
      out_trade_no: 'order-005',
      money: '10.00',
      trade_status: 'TRADE_SUCCESS',
      timestamp: currentTimestamp(),
    };
    const sign = signWithPrivateKey(buildSignContent(params), privateKeyPem);
    const notification = await provider.verifyNotification(
      new URLSearchParams({ ...params, sign, sign_type: 'RSA' }).toString(),
      {},
    );

    expect(notification?.tradeNo).toBe('20260326000005');
  });

  it.each([3, 4, 99])('maps query status %s to pending', async (status) => {
    mockQueryOrder.mockResolvedValue({
      trade_no: '20260326000006',
      status,
      money: '10.00',
    });

    const result = await provider.queryOrder('20260326000006');
    expect(result.status).toBe('pending');
  });

  it('rejects notifications with expired timestamps', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-27T12:00:00Z'));

    const params = {
      pid: '1001',
      trade_no: '20260326000007',
      out_trade_no: 'order-007',
      money: '10.00',
      trade_status: 'TRADE_SUCCESS',
      timestamp: String(Math.floor(Date.now() / 1000) - 301),
    };
    const sign = signWithPrivateKey(buildSignContent(params), privateKeyPem);

    await expect(
      provider.verifyNotification(new URLSearchParams({ ...params, sign, sign_type: 'RSA' }).toString(), {}),
    ).rejects.toThrow('timestamp expired');
  });
});
