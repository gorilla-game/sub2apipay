import { getEnv } from '@/lib/config';
import { assertTimestampValid, buildSignContent, signWithPrivateKey, verifyWithPublicKey } from './sign';
import type {
  EasyPayV2CloseResponse,
  EasyPayV2CreatePaymentOptions,
  EasyPayV2CreateResponse,
  EasyPayV2MerchantInfoResponse,
  EasyPayV2MerchantOrdersResponse,
  EasyPayV2QueryResponse,
  EasyPayV2RefundQueryResponse,
  EasyPayV2RefundResponse,
  EasyPayV2SignedPayload,
} from './types';

interface EasyPayV2Env {
  EASY_PAY_V2_PID: string;
  EASY_PAY_V2_API_BASE: string;
  EASY_PAY_V2_PRIVATE_KEY: string;
  EASY_PAY_V2_PUBLIC_KEY: string;
  EASY_PAY_V2_NOTIFY_URL?: string;
  EASY_PAY_V2_RETURN_URL?: string;
  EASY_PAY_V2_ORDER_MODE: 'create' | 'submit';
  EASY_PAY_V2_CREATE_METHOD: 'web' | 'jump';
  EASY_PAY_V2_DEVICE_PC: string;
  EASY_PAY_V2_DEVICE_MOBILE: string;
  EASY_PAY_V2_CHANNEL_ID_ALIPAY?: string;
  EASY_PAY_V2_CHANNEL_ID_WXPAY?: string;
}

const REQUEST_TIMEOUT_MS = 10_000;

function assertEasyPayV2Env(requireUrls = false): EasyPayV2Env {
  const env = getEnv();
  if (
    !env.EASY_PAY_V2_PID ||
    !env.EASY_PAY_V2_API_BASE ||
    !env.EASY_PAY_V2_PRIVATE_KEY ||
    !env.EASY_PAY_V2_PUBLIC_KEY
  ) {
    throw new Error(
      'EasyPay V2 environment variables (EASY_PAY_V2_PID, EASY_PAY_V2_API_BASE, EASY_PAY_V2_PRIVATE_KEY, EASY_PAY_V2_PUBLIC_KEY) are required',
    );
  }
  if (requireUrls && (!env.EASY_PAY_V2_NOTIFY_URL || !env.EASY_PAY_V2_RETURN_URL)) {
    throw new Error('EasyPay V2 notify and return URLs are required');
  }

  return {
    EASY_PAY_V2_PID: env.EASY_PAY_V2_PID,
    EASY_PAY_V2_API_BASE: env.EASY_PAY_V2_API_BASE,
    EASY_PAY_V2_PRIVATE_KEY: env.EASY_PAY_V2_PRIVATE_KEY,
    EASY_PAY_V2_PUBLIC_KEY: env.EASY_PAY_V2_PUBLIC_KEY,
    EASY_PAY_V2_NOTIFY_URL: env.EASY_PAY_V2_NOTIFY_URL,
    EASY_PAY_V2_RETURN_URL: env.EASY_PAY_V2_RETURN_URL,
    EASY_PAY_V2_ORDER_MODE: env.EASY_PAY_V2_ORDER_MODE,
    EASY_PAY_V2_CREATE_METHOD: env.EASY_PAY_V2_CREATE_METHOD,
    EASY_PAY_V2_DEVICE_PC: env.EASY_PAY_V2_DEVICE_PC,
    EASY_PAY_V2_DEVICE_MOBILE: env.EASY_PAY_V2_DEVICE_MOBILE,
    EASY_PAY_V2_CHANNEL_ID_ALIPAY: env.EASY_PAY_V2_CHANNEL_ID_ALIPAY,
    EASY_PAY_V2_CHANNEL_ID_WXPAY: env.EASY_PAY_V2_CHANNEL_ID_WXPAY,
  };
}

function buildTimestamp(): string {
  return String(Math.floor(Date.now() / 1000));
}

function buildChannelId(paymentType: 'alipay' | 'wxpay', env: EasyPayV2Env): string | undefined {
  return paymentType === 'alipay' ? env.EASY_PAY_V2_CHANNEL_ID_ALIPAY : env.EASY_PAY_V2_CHANNEL_ID_WXPAY;
}

function buildSignedParams(params: Record<string, string | number | undefined>, env: EasyPayV2Env): URLSearchParams {
  const payload: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === '') continue;
    payload[key] = String(value);
  }
  payload.timestamp = payload.timestamp || buildTimestamp();
  payload.sign_type = 'RSA';
  payload.sign = signWithPrivateKey(buildSignContent(payload), env.EASY_PAY_V2_PRIVATE_KEY);
  return new URLSearchParams(payload);
}

function verifySignedResponse<T extends EasyPayV2SignedPayload>(data: T, env: EasyPayV2Env): T {
  if (!data.sign) {
    throw new Error('EasyPay V2 response missing signature');
  }
  if (!verifyWithPublicKey(buildSignContent(data as Record<string, unknown>), data.sign, env.EASY_PAY_V2_PUBLIC_KEY)) {
    throw new Error('EasyPay V2 response signature verification failed');
  }
  assertTimestampValid(data.timestamp, 'EasyPay V2 response');
  return data;
}

async function postSigned<T extends EasyPayV2SignedPayload & { code: number; msg?: string }>(
  path: string,
  params: Record<string, string | number | undefined>,
): Promise<T> {
  const env = assertEasyPayV2Env();
  const response = await fetch(new URL(path, env.EASY_PAY_V2_API_BASE).toString(), {
    method: 'POST',
    body: buildSignedParams(params, env),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const data = verifySignedResponse((await response.json()) as T, env);
  if (data.code !== 0) {
    throw new Error(`EasyPay V2 request failed: ${data.msg || 'unknown error'}`);
  }
  return data;
}

function getLookupParams(identifier: string): { trade_no?: string; out_trade_no?: string } {
  if (/^\d+$/.test(identifier)) {
    return { trade_no: identifier };
  }
  return { out_trade_no: identifier };
}

export function buildSubmitPaymentUrl(options: EasyPayV2CreatePaymentOptions): string {
  const env = assertEasyPayV2Env(true);
  const params = buildSignedParams(
    {
      pid: env.EASY_PAY_V2_PID,
      type: options.paymentType,
      out_trade_no: options.outTradeNo,
      notify_url: options.notifyUrl || env.EASY_PAY_V2_NOTIFY_URL,
      return_url: options.returnUrl || env.EASY_PAY_V2_RETURN_URL,
      name: options.productName,
      money: options.amount,
      channel_id: buildChannelId(options.paymentType, env),
    },
    env,
  );
  return `${new URL('/api/pay/submit', env.EASY_PAY_V2_API_BASE).toString()}?${params.toString()}`;
}

export async function createPayment(options: EasyPayV2CreatePaymentOptions): Promise<EasyPayV2CreateResponse> {
  const env = assertEasyPayV2Env(true);
  if (env.EASY_PAY_V2_ORDER_MODE === 'submit') {
    return {
      code: 0,
      trade_no: options.outTradeNo,
      pay_type: 'jump',
      pay_info: buildSubmitPaymentUrl(options),
      timestamp: buildTimestamp(),
    };
  }

  return postSigned<EasyPayV2CreateResponse>('/api/pay/create', {
    pid: env.EASY_PAY_V2_PID,
    method: env.EASY_PAY_V2_CREATE_METHOD,
    device:
      env.EASY_PAY_V2_CREATE_METHOD === 'web'
        ? options.isMobile
          ? env.EASY_PAY_V2_DEVICE_MOBILE
          : env.EASY_PAY_V2_DEVICE_PC
        : undefined,
    type: options.paymentType,
    out_trade_no: options.outTradeNo,
    notify_url: options.notifyUrl,
    return_url: options.returnUrl,
    clientip: options.clientIp || '127.0.0.1',
    name: options.productName,
    money: options.amount,
    channel_id: buildChannelId(options.paymentType, env),
  });
}

export async function queryOrder(identifier: string): Promise<EasyPayV2QueryResponse> {
  const env = assertEasyPayV2Env();
  return postSigned<EasyPayV2QueryResponse>('/api/pay/query', {
    pid: env.EASY_PAY_V2_PID,
    ...getLookupParams(identifier),
  });
}

export async function refundPayment(input: {
  tradeNo?: string;
  outTradeNo?: string;
  amount: string;
  outRefundNo?: string;
}): Promise<EasyPayV2RefundResponse> {
  const env = assertEasyPayV2Env();
  return postSigned<EasyPayV2RefundResponse>('/api/pay/refund', {
    pid: env.EASY_PAY_V2_PID,
    trade_no: input.tradeNo && /^\d+$/.test(input.tradeNo) ? input.tradeNo : undefined,
    out_trade_no: input.outTradeNo || (input.tradeNo && !/^\d+$/.test(input.tradeNo) ? input.tradeNo : undefined),
    money: input.amount,
    out_refund_no: input.outRefundNo,
  });
}

export async function queryRefund(input: {
  refundNo?: string;
  outRefundNo?: string;
}): Promise<EasyPayV2RefundQueryResponse> {
  const env = assertEasyPayV2Env();
  return postSigned<EasyPayV2RefundQueryResponse>('/api/pay/refundquery', {
    pid: env.EASY_PAY_V2_PID,
    refund_no: input.refundNo,
    out_refund_no: input.outRefundNo,
  });
}

export async function closePayment(identifier: string): Promise<EasyPayV2CloseResponse> {
  const env = assertEasyPayV2Env();
  return postSigned<EasyPayV2CloseResponse>('/api/pay/close', {
    pid: env.EASY_PAY_V2_PID,
    ...getLookupParams(identifier),
  });
}

export async function getMerchantInfo(): Promise<EasyPayV2MerchantInfoResponse> {
  const env = assertEasyPayV2Env();
  return postSigned<EasyPayV2MerchantInfoResponse>('/api/merchant/info', {
    pid: env.EASY_PAY_V2_PID,
  });
}

export async function listMerchantOrders(input: {
  offset: number;
  limit: number;
  status?: number;
}): Promise<EasyPayV2MerchantOrdersResponse> {
  const env = assertEasyPayV2Env();
  return postSigned<EasyPayV2MerchantOrdersResponse>('/api/merchant/orders', {
    pid: env.EASY_PAY_V2_PID,
    offset: input.offset,
    limit: input.limit,
    status: input.status,
  });
}
