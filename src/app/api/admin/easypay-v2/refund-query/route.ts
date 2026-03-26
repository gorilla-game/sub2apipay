import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminToken, unauthorizedResponse } from '@/lib/admin-auth';
import { queryRefund } from '@/lib/easy-pay-v2/client';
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
  const refundNo = params.get('refund_no')?.trim();
  const orderId = params.get('order_id')?.trim();
  const outRefundNo = params.get('out_refund_no')?.trim() || (orderId ? `refund-${orderId}` : undefined);

  if (!refundNo && !outRefundNo) {
    return NextResponse.json({ error: 'refund_no or out_refund_no is required' }, { status: 400 });
  }

  try {
    ensureEasyPayV2Enabled();
    return NextResponse.json(await queryRefund({ refundNo, outRefundNo }));
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to query EasyPay V2 refund';
    return NextResponse.json({ error: message }, { status: message === 'EasyPay V2 is not enabled' ? 400 : 500 });
  }
}
