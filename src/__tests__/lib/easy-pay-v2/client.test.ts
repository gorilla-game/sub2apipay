import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import crypto from 'crypto';

const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
});

const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();

function buildEnv() {
  return {
    EASY_PAY_V2_PID: '1001',
    EASY_PAY_V2_API_BASE: 'https://vip1.zhunfu.cn',
    EASY_PAY_V2_PRIVATE_KEY: privateKeyPem,
    EASY_PAY_V2_PUBLIC_KEY: publicKeyPem,
    EASY_PAY_V2_NOTIFY_URL: 'https://pay.example.com/api/easy-pay/notify',
    EASY_PAY_V2_RETURN_URL: 'https://pay.example.com/pay/result',
    EASY_PAY_V2_ORDER_MODE: 'create' as const,
    EASY_PAY_V2_CREATE_METHOD: 'web' as const,
    EASY_PAY_V2_DEVICE_PC: 'pc',
    EASY_PAY_V2_DEVICE_MOBILE: 'mobile',
    EASY_PAY_V2_CHANNEL_ID_ALIPAY: undefined as string | undefined,
    EASY_PAY_V2_CHANNEL_ID_WXPAY: undefined as string | undefined,
  };
}

const { mockGetEnv } = vi.hoisted(() => ({
  mockGetEnv: vi.fn(),
}));

vi.mock('@/lib/config', () => ({
  getEnv: mockGetEnv,
}));

import {
  buildSubmitPaymentUrl,
  createPayment,
  getMerchantInfo,
  listMerchantOrders,
  queryOrder,
  queryRefund,
} from '@/lib/easy-pay-v2/client';
import { buildSignContent, signWithPrivateKey } from '@/lib/easy-pay-v2/sign';

function signResponse(payload: Record<string, unknown>) {
  const sign = signWithPrivateKey(buildSignContent(payload), privateKeyPem);
  return { ...payload, sign, sign_type: 'RSA' };
}

function currentTimestamp(): string {
  return String(Math.floor(Date.now() / 1000));
}

describe('EasyPay V2 client', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetEnv.mockReturnValue(buildEnv());
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('creates payment through /api/pay/create and verifies response signature', async () => {
    global.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify(
          signResponse({
            code: 0,
            msg: 'success',
            trade_no: '20260326000001',
            pay_type: 'qrcode',
            pay_info: 'weixin://wxpay/bizpayurl?pr=abc123',
            timestamp: currentTimestamp(),
          }),
        ),
        { headers: { 'content-type': 'application/json' } },
      ),
    ) as typeof fetch;

    const result = await createPayment({
      outTradeNo: 'order-001',
      amount: '10.00',
      paymentType: 'wxpay',
      productName: 'Test Product',
      notifyUrl: 'https://pay.example.com/api/easy-pay/notify',
      returnUrl: 'https://pay.example.com/pay/result',
      clientIp: '127.0.0.1',
      isMobile: false,
    });

    expect(result.trade_no).toBe('20260326000001');
    expect(result.pay_type).toBe('qrcode');

    const [url, init] = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toBe('https://vip1.zhunfu.cn/api/pay/create');
    expect(init.method).toBe('POST');

    const body = new URLSearchParams(init.body as string);
    expect(body.get('pid')).toBe('1001');
    expect(body.get('method')).toBe('web');
    expect(body.get('device')).toBe('pc');
    expect(body.get('type')).toBe('wxpay');
    expect(body.get('clientip')).toBe('127.0.0.1');
  });

  it('builds signed submit URL for submit mode', () => {
    mockGetEnv.mockReturnValue({
      EASY_PAY_V2_PID: '1001',
      EASY_PAY_V2_API_BASE: 'https://vip1.zhunfu.cn',
      EASY_PAY_V2_PRIVATE_KEY: privateKeyPem,
      EASY_PAY_V2_PUBLIC_KEY: publicKeyPem,
      EASY_PAY_V2_NOTIFY_URL: 'https://pay.example.com/api/easy-pay/notify',
      EASY_PAY_V2_RETURN_URL: 'https://pay.example.com/pay/result',
      EASY_PAY_V2_ORDER_MODE: 'submit',
      EASY_PAY_V2_CREATE_METHOD: 'web',
      EASY_PAY_V2_DEVICE_PC: 'pc',
      EASY_PAY_V2_DEVICE_MOBILE: 'mobile',
      EASY_PAY_V2_CHANNEL_ID_ALIPAY: undefined,
      EASY_PAY_V2_CHANNEL_ID_WXPAY: undefined,
    });

    const url = buildSubmitPaymentUrl({
      outTradeNo: 'order-002',
      amount: '20.00',
      paymentType: 'alipay',
      productName: 'VIP',
      notifyUrl: 'https://pay.example.com/api/easy-pay/notify',
      returnUrl: 'https://pay.example.com/pay/result',
    });

    expect(url).toContain('/api/pay/submit?');
    const search = new URL(url).searchParams;
    expect(search.get('pid')).toBe('1001');
    expect(search.get('type')).toBe('alipay');
    expect(search.get('sign')).toBeTruthy();
  });

  it('queries order and maps lookup param by merchant order id', async () => {
    global.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify(
          signResponse({
            code: 0,
            trade_no: '20260326000003',
            out_trade_no: 'cm8order123',
            api_trade_no: '420000123',
            type: 'alipay',
            status: 1,
            pid: '1001',
            addtime: '2026-03-26 18:00:00',
            endtime: '2026-03-26 18:01:00',
            name: 'VIP',
            money: '30.00',
            timestamp: currentTimestamp(),
          }),
        ),
        { headers: { 'content-type': 'application/json' } },
      ),
    ) as typeof fetch;

    const result = await queryOrder('cm8order123');
    expect(result.status).toBe(1);

    const [, init] = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    const body = new URLSearchParams(init.body as string);
    expect(body.get('out_trade_no')).toBe('cm8order123');
    expect(body.get('trade_no')).toBeNull();
  });

  it('throws when response signature is invalid', async () => {
    global.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          code: 0,
          msg: 'success',
          trade_no: '20260326000001',
          pay_type: 'jump',
          pay_info: 'https://pay.example.com/jump',
          timestamp: currentTimestamp(),
          sign: 'invalid-signature',
          sign_type: 'RSA',
        }),
        { headers: { 'content-type': 'application/json' } },
      ),
    ) as typeof fetch;

    await expect(
      createPayment({
        outTradeNo: 'order-004',
        amount: '10.00',
        paymentType: 'alipay',
        productName: 'Product',
        notifyUrl: 'https://pay.example.com/api/easy-pay/notify',
        returnUrl: 'https://pay.example.com/pay/result',
        clientIp: '127.0.0.1',
      }),
    ).rejects.toThrow('EasyPay V2 response signature verification failed');
  });

  it('queries merchant info and refund status through signed endpoints', async () => {
    global.fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify(
            signResponse({
              code: 0,
              msg: 'success',
              pid: '1001',
              status: 1,
              pay_status: 1,
              settle_status: 1,
              money: '50.00',
              order_num_today: 3,
              order_money_today: '12.00',
              timestamp: currentTimestamp(),
            }),
          ),
          { headers: { 'content-type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify(
            signResponse({
              code: 0,
              msg: 'success',
              refund_no: 'rf-001',
              out_refund_no: 'refund-order-001',
              trade_no: '20260326000001',
              out_trade_no: 'order-001',
              money: '10.00',
              reducemoney: '10.00',
              status: 1,
              addtime: '2026-03-26 18:00:00',
              timestamp: currentTimestamp(),
            }),
          ),
          { headers: { 'content-type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify(
            signResponse({
              code: 0,
              msg: 'success',
              data: [
                {
                  trade_no: '20260326000001',
                  out_trade_no: 'order-001',
                  type: 'alipay',
                  status: 1,
                  money: '10.00',
                },
              ],
              timestamp: currentTimestamp(),
            }),
          ),
          { headers: { 'content-type': 'application/json' } },
        ),
      ) as typeof fetch;

    const merchant = await getMerchantInfo();
    const refund = await queryRefund({ outRefundNo: 'refund-order-001' });
    const orders = await listMerchantOrders({ offset: 0, limit: 10, status: 1 });

    expect(merchant.pid).toBe('1001');
    expect(refund.out_refund_no).toBe('refund-order-001');
    expect(orders.data).toHaveLength(1);
  });

  it('rejects responses without timestamp', async () => {
    global.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify(
          signResponse({
            code: 0,
            msg: 'success',
            trade_no: '20260326000008',
            pay_type: 'jump',
            pay_info: 'https://pay.example.com/jump',
          }),
        ),
        { headers: { 'content-type': 'application/json' } },
      ),
    ) as typeof fetch;

    await expect(
      createPayment({
        outTradeNo: 'order-008',
        amount: '10.00',
        paymentType: 'alipay',
        productName: 'Product',
        notifyUrl: 'https://pay.example.com/api/easy-pay/notify',
        returnUrl: 'https://pay.example.com/pay/result',
        clientIp: '127.0.0.1',
      }),
    ).rejects.toThrow('response missing timestamp');
  });

  it('rejects responses with expired timestamps', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-27T12:00:00Z'));

    global.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify(
          signResponse({
            code: 0,
            msg: 'success',
            trade_no: '20260326000009',
            pay_type: 'jump',
            pay_info: 'https://pay.example.com/jump',
            timestamp: String(Math.floor(Date.now() / 1000) - 301),
          }),
        ),
        { headers: { 'content-type': 'application/json' } },
      ),
    ) as typeof fetch;

    await expect(
      createPayment({
        outTradeNo: 'order-009',
        amount: '10.00',
        paymentType: 'alipay',
        productName: 'Product',
        notifyUrl: 'https://pay.example.com/api/easy-pay/notify',
        returnUrl: 'https://pay.example.com/pay/result',
        clientIp: '127.0.0.1',
      }),
    ).rejects.toThrow('response timestamp expired');
  });
});
