import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminToken, unauthorizedResponse } from '@/lib/admin-auth';
import { getMerchantInfo } from '@/lib/easy-pay-v2/client';
import { getEnv } from '@/lib/config';

function ensureEasyPayV2Enabled() {
  const env = getEnv();
  if (!env.PAYMENT_PROVIDERS.includes('easypay_v2')) {
    throw new Error('EasyPay V2 is not enabled');
  }
}

export async function GET(request: NextRequest) {
  if (!(await verifyAdminToken(request))) return unauthorizedResponse(request);

  try {
    ensureEasyPayV2Enabled();
    return NextResponse.json(await getMerchantInfo());
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load EasyPay V2 merchant info';
    return NextResponse.json({ error: message }, { status: message === 'EasyPay V2 is not enabled' ? 400 : 500 });
  }
}
