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

function parseIntegerParam(value: string | null, name: string): number | undefined {
  if (value === null || value.trim() === '') return undefined;
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) {
    throw new Error(`${name} must be an integer`);
  }
  return parsed;
}

export async function GET(request: NextRequest) {
  if (!(await verifyAdminToken(request))) return unauthorizedResponse(request);

  const params = request.nextUrl.searchParams;
  let offset = 0;
  let limit = 20;
  let status: 0 | 1 | undefined;

  try {
    offset = parseIntegerParam(params.get('offset'), 'offset') ?? 0;
    limit = parseIntegerParam(params.get('limit'), 'limit') ?? 20;
    const parsedStatus = parseIntegerParam(params.get('status'), 'status');

    if (offset < 0) {
      return NextResponse.json({ error: 'offset must be greater than or equal to 0' }, { status: 400 });
    }
    if (limit < 1 || limit > 50) {
      return NextResponse.json({ error: 'limit must be between 1 and 50' }, { status: 400 });
    }
    if (parsedStatus !== undefined && parsedStatus !== 0 && parsedStatus !== 1) {
      return NextResponse.json({ error: 'status must be 0 or 1' }, { status: 400 });
    }

    status = parsedStatus as 0 | 1 | undefined;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'invalid query parameters';
    return NextResponse.json({ error: message }, { status: 400 });
  }

  try {
    ensureEasyPayV2Enabled();
    return NextResponse.json(await listMerchantOrders({ offset, limit, status }));
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load EasyPay V2 orders';
    return NextResponse.json({ error: message }, { status: message === 'EasyPay V2 is not enabled' ? 400 : 500 });
  }
}
