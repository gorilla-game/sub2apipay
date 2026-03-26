import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminToken, unauthorizedResponse } from '@/lib/admin-auth';
import { listMerchantOrders } from '@/lib/easy-pay-v2/client';
import { getEnv } from '@/lib/config';

function ensureEasyPayV2Enabled() {
  const env = getEnv();
  if (!env.PAYMENT_PROVIDERS.includes('easypay_v2')) {
    throw new Error('EasyPay V2 is not enabled');
  }
}

export async function GET(request: NextRequest) {
  if (!(await verifyAdminToken(request))) return unauthorizedResponse(request);

  const params = request.nextUrl.searchParams;
  const offset = Math.max(0, Number(params.get('offset') || '0'));
  const limit = Math.min(50, Math.max(1, Number(params.get('limit') || '20')));
  const statusParam = params.get('status');
  const status = statusParam === null || statusParam === '' ? undefined : Number(statusParam);

  if (status !== undefined && !Number.isInteger(status)) {
    return NextResponse.json({ error: 'status must be an integer' }, { status: 400 });
  }

  try {
    ensureEasyPayV2Enabled();
    return NextResponse.json(await listMerchantOrders({ offset, limit, status }));
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load EasyPay V2 orders';
    return NextResponse.json({ error: message }, { status: message === 'EasyPay V2 is not enabled' ? 400 : 500 });
  }
}
