import { paymentRegistry } from './registry';
import { EasyPayProvider } from '@/lib/easy-pay/provider';
import { EasyPayV2Provider } from '@/lib/easy-pay-v2/provider';
import { StripeProvider } from '@/lib/stripe/provider';
import { AlipayProvider } from '@/lib/alipay/provider';
import { WxpayProvider } from '@/lib/wxpay/provider';
import { getEnv } from '@/lib/config';

export { paymentRegistry } from './registry';
export type {
  PaymentType,
  PaymentProvider,
  CreatePaymentRequest,
  CreatePaymentResponse,
  QueryOrderResponse,
  PaymentNotification,
  RefundRequest,
  RefundResponse,
} from './types';

let initialized = false;

export function initPaymentProviders(): void {
  if (initialized) return;

  const env = getEnv();
  const providers = env.PAYMENT_PROVIDERS;

  if (providers.includes('easypay') && providers.includes('easypay_v2')) {
    throw new Error('PAYMENT_PROVIDERS cannot include both easypay and easypay_v2 at the same time');
  }

  if (providers.includes('easypay')) {
    if (!env.EASY_PAY_PID || !env.EASY_PAY_PKEY) {
      throw new Error('PAYMENT_PROVIDERS contains easypay but EASY_PAY_PID or EASY_PAY_PKEY is missing');
    }
    paymentRegistry.register(new EasyPayProvider());
  }

  if (providers.includes('easypay_v2')) {
    if (
      !env.EASY_PAY_V2_PID ||
      !env.EASY_PAY_V2_API_BASE ||
      !env.EASY_PAY_V2_PRIVATE_KEY ||
      !env.EASY_PAY_V2_PUBLIC_KEY ||
      !env.EASY_PAY_V2_NOTIFY_URL ||
      !env.EASY_PAY_V2_RETURN_URL
    ) {
      throw new Error(
        'PAYMENT_PROVIDERS includes easypay_v2 but required env vars are missing: EASY_PAY_V2_PID, EASY_PAY_V2_API_BASE, EASY_PAY_V2_PRIVATE_KEY, EASY_PAY_V2_PUBLIC_KEY, EASY_PAY_V2_NOTIFY_URL, EASY_PAY_V2_RETURN_URL',
      );
    }
    paymentRegistry.register(new EasyPayV2Provider());
  }

  if (providers.includes('alipay')) {
    if (!env.ALIPAY_APP_ID || !env.ALIPAY_PRIVATE_KEY || !env.ALIPAY_NOTIFY_URL) {
      throw new Error(
        'PAYMENT_PROVIDERS includes alipay but required env vars are missing: ALIPAY_APP_ID, ALIPAY_PRIVATE_KEY, ALIPAY_NOTIFY_URL',
      );
    }
    paymentRegistry.register(new AlipayProvider());
  }

  if (providers.includes('wxpay')) {
    if (
      !env.WXPAY_APP_ID ||
      !env.WXPAY_MCH_ID ||
      !env.WXPAY_PRIVATE_KEY ||
      !env.WXPAY_API_V3_KEY ||
      !env.WXPAY_PUBLIC_KEY ||
      !env.WXPAY_PUBLIC_KEY_ID ||
      !env.WXPAY_CERT_SERIAL ||
      !env.WXPAY_NOTIFY_URL
    ) {
      throw new Error(
        'PAYMENT_PROVIDERS includes wxpay but required env vars are missing: WXPAY_APP_ID, WXPAY_MCH_ID, WXPAY_PRIVATE_KEY, WXPAY_API_V3_KEY, WXPAY_PUBLIC_KEY, WXPAY_PUBLIC_KEY_ID, WXPAY_CERT_SERIAL, WXPAY_NOTIFY_URL',
      );
    }
    paymentRegistry.register(new WxpayProvider());
  }

  if (providers.includes('stripe')) {
    if (!env.STRIPE_SECRET_KEY) {
      throw new Error('PAYMENT_PROVIDERS contains stripe but STRIPE_SECRET_KEY is missing');
    }
    paymentRegistry.register(new StripeProvider());
  }

  initialized = true;
}

paymentRegistry.setInitializer(initPaymentProviders);
