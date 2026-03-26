import { describe, expect, it } from 'vitest';
import crypto from 'crypto';

import { buildSignContent, signWithPrivateKey, verifyWithPublicKey } from '@/lib/easy-pay-v2/sign';

const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
});

describe('EasyPay V2 sign', () => {
  const params = {
    pid: '1001',
    type: 'alipay',
    out_trade_no: 'order-001',
    notify_url: 'https://pay.example.com/api/easy-pay/notify',
    return_url: 'https://pay.example.com/pay/result',
    money: '10.00',
    name: 'Test Product',
    timestamp: '1721206072',
    sign: 'ignored',
    sign_type: 'RSA',
    empty: '',
  };

  it('builds sign content with ASCII-sorted non-empty params', () => {
    expect(buildSignContent(params)).toBe(
      'money=10.00&name=Test Product&notify_url=https://pay.example.com/api/easy-pay/notify&out_trade_no=order-001&pid=1001&return_url=https://pay.example.com/pay/result&timestamp=1721206072&type=alipay',
    );
  });

  it('ignores array values when building sign content', () => {
    const content = buildSignContent({
      ...params,
      data: ['a', 'b'],
    });

    expect(content).not.toContain('data=');
  });

  it('creates a verifiable RSA-SHA256 signature', () => {
    const content = buildSignContent(params);
    const sign = signWithPrivateKey(content, privateKey.export({ type: 'pkcs8', format: 'pem' }).toString());

    expect(sign).toBeTruthy();
    expect(verifyWithPublicKey(content, sign, publicKey.export({ type: 'spki', format: 'pem' }).toString())).toBe(
      true,
    );
  });

  it('fails verification after content tampering', () => {
    const content = buildSignContent(params);
    const sign = signWithPrivateKey(content, privateKey.export({ type: 'pkcs8', format: 'pem' }).toString());

    expect(
      verifyWithPublicKey(
        `${content}&extra=1`,
        sign,
        publicKey.export({ type: 'spki', format: 'pem' }).toString(),
      ),
    ).toBe(false);
  });
});
