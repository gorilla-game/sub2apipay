import { getEnv } from '@/lib/config';
import type {
  CreatePaymentRequest,
  CreatePaymentResponse,
  PaymentNotification,
  PaymentProvider,
  PaymentType,
  QueryOrderResponse,
  RefundRequest,
  RefundResponse,
} from '@/lib/payment/types';
import { getBasePaymentType } from '@/lib/payment/types';
import { assertTimestampValid, buildSignContent, verifyWithPublicKey } from './sign';
import { closePayment, createPayment, queryOrder, refundPayment } from './client';

function mapPayTypeToResponse(tradeNo: string, payType: string, payInfo: string): CreatePaymentResponse {
  switch (payType) {
    case 'jump':
    case 'urlscheme':
      return { tradeNo, payUrl: payInfo };
    case 'qrcode':
      return { tradeNo, qrCode: payInfo };
    default:
      throw new Error(`Unsupported EasyPay V2 pay_type: ${payType}`);
  }
}

function mapQueryStatus(status: number): QueryOrderResponse['status'] {
  switch (status) {
    case 1:
      return 'paid';
    case 2:
      return 'refunded';
    default:
      return 'pending';
  }
}

export class EasyPayV2Provider implements PaymentProvider {
  readonly name = 'easy-pay-v2';
  readonly providerKey = 'easypay_v2';
  readonly supportedTypes: PaymentType[] = ['alipay', 'wxpay'];
  readonly defaultLimits = {
    alipay: { singleMax: 1000, dailyMax: 10000 },
    wxpay: { singleMax: 1000, dailyMax: 10000 },
  };

  async createPayment(request: CreatePaymentRequest): Promise<CreatePaymentResponse> {
    const paymentType = getBasePaymentType(request.paymentType);
    if (paymentType !== 'alipay' && paymentType !== 'wxpay') {
      throw new Error(`Unsupported EasyPay V2 payment type: ${request.paymentType}`);
    }

    const env = getEnv();
    const result = await createPayment({
      outTradeNo: request.orderId,
      amount: request.amount.toFixed(2),
      paymentType,
      productName: request.subject,
      notifyUrl: request.notifyUrl || env.EASY_PAY_V2_NOTIFY_URL || '',
      returnUrl: request.returnUrl || env.EASY_PAY_V2_RETURN_URL || '',
      clientIp: request.clientIp || '127.0.0.1',
      isMobile: request.isMobile,
    });

    return mapPayTypeToResponse(result.trade_no, result.pay_type, result.pay_info);
  }

  async queryOrder(tradeNo: string): Promise<QueryOrderResponse> {
    const result = await queryOrder(tradeNo);
    return {
      tradeNo: result.trade_no,
      status: mapQueryStatus(result.status),
      amount: Number.parseFloat(result.money),
      paidAt: result.endtime ? new Date(result.endtime) : undefined,
    };
  }

  async verifyNotification(rawBody: string | Buffer, headers: Record<string, string>): Promise<PaymentNotification | null> {
    const env = getEnv();
    void headers;
    const body = typeof rawBody === 'string' ? rawBody : rawBody.toString('utf-8');
    const params = Object.fromEntries(new URLSearchParams(body).entries());

    if (!params.sign) {
      throw new Error('EasyPay V2 notification missing signature');
    }
    if (!env.EASY_PAY_V2_PUBLIC_KEY) {
      throw new Error('EasyPay V2 public key is required');
    }
    if (!verifyWithPublicKey(buildSignContent(params), params.sign, env.EASY_PAY_V2_PUBLIC_KEY)) {
      throw new Error('EasyPay V2 notification signature verification failed');
    }
    if (params.pid && env.EASY_PAY_V2_PID && params.pid !== env.EASY_PAY_V2_PID) {
      throw new Error(`EasyPay V2 notification pid mismatch: expected ${env.EASY_PAY_V2_PID}, got ${params.pid}`);
    }
    assertTimestampValid(params.timestamp, 'EasyPay V2 notification');

    const amount = Number.parseFloat(params.money || '0');
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error(`EasyPay V2 notification invalid amount: ${params.money}`);
    }

    return {
      tradeNo: params.trade_no || '',
      orderId: params.out_trade_no || '',
      amount,
      status: params.trade_status === 'TRADE_SUCCESS' ? 'success' : 'failed',
      rawData: params,
    };
  }

  async refund(request: RefundRequest): Promise<RefundResponse> {
    const outRefundNo = `refund-${request.orderId}`;
    const result = await refundPayment({
      tradeNo: request.tradeNo,
      outTradeNo: request.orderId,
      amount: request.amount.toFixed(2),
      outRefundNo,
    });

    return {
      refundId: result.refund_no || outRefundNo,
      status: 'success',
    };
  }

  async cancelPayment(tradeNo: string): Promise<void> {
    await closePayment(tradeNo);
  }
}
