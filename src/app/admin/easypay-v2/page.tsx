'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import PayPageLayout from '@/components/PayPageLayout';
import { resolveLocale, type Locale } from '@/lib/locale';

interface MerchantInfo {
  pid: string;
  status: number;
  pay_status?: number;
  settle_status?: number;
  money?: string;
  order_num_today?: number;
  order_num_lastday?: number;
  order_money_today?: string;
  order_money_lastday?: string;
}

interface MerchantOrder {
  trade_no: string;
  out_trade_no: string;
  type: string;
  status: number;
  money: string;
  addtime?: string;
}

interface OrdersResponse {
  data: MerchantOrder[];
  error?: string;
}

function getTexts(locale: Locale) {
  return locale === 'en'
    ? {
        title: 'EasyPay V2',
        subtitle: 'Monitor upstream merchant status, orders, and refund queries',
        refresh: 'Refresh',
        loading: 'Loading...',
        missingToken: 'Missing admin token',
        loadFailed: 'Failed to load EasyPay V2 data',
        merchant: 'Merchant Overview',
        orders: 'Upstream Orders',
        refund: 'Refund Query',
        merchantId: 'Merchant ID',
        merchantStatus: 'Merchant Status',
        payStatus: 'Payment Status',
        settleStatus: 'Settlement Status',
        balance: 'Balance',
        todayOrders: 'Today Orders',
        yesterdayOrders: 'Yesterday Orders',
        todayIncome: 'Today Income',
        yesterdayIncome: 'Yesterday Income',
        offset: 'Offset',
        limit: 'Limit',
        status: 'Status',
        search: 'Search',
        refundNo: 'Refund No.',
        outRefundNo: 'Out Refund No.',
        orderId: 'Order ID',
        queryRefund: 'Query Refund',
        noData: 'No data',
      }
    : {
        title: '易支付 V2',
        subtitle: '查看上游商户状态、订单列表和退款查询结果',
        refresh: '刷新',
        loading: '加载中...',
        missingToken: '缺少管理员凭证',
        loadFailed: '加载易支付 V2 数据失败',
        merchant: '商户概览',
        orders: '上游订单',
        refund: '退款查询',
        merchantId: '商户号',
        merchantStatus: '商户状态',
        payStatus: '支付状态',
        settleStatus: '结算状态',
        balance: '商户余额',
        todayOrders: '今日订单',
        yesterdayOrders: '昨日订单',
        todayIncome: '今日收入',
        yesterdayIncome: '昨日收入',
        offset: '偏移',
        limit: '每页',
        status: '状态',
        search: '查询',
        refundNo: '平台退款单号',
        outRefundNo: '商户退款单号',
        orderId: '本地订单号',
        queryRefund: '查询退款',
        noData: '暂无数据',
      };
}

function EasyPayV2Content() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const theme = searchParams.get('theme') === 'dark' ? 'dark' : 'light';
  const uiMode = searchParams.get('ui_mode') || 'standalone';
  const locale = resolveLocale(searchParams.get('lang'));
  const isDark = theme === 'dark';
  const isEmbedded = uiMode === 'embedded';
  const t = getTexts(locale);

  const [merchant, setMerchant] = useState<MerchantInfo | null>(null);
  const [orders, setOrders] = useState<MerchantOrder[]>([]);
  const [refundResult, setRefundResult] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [offset, setOffset] = useState('0');
  const [limit, setLimit] = useState('20');
  const [status, setStatus] = useState('');
  const [refundNo, setRefundNo] = useState('');
  const [outRefundNo, setOutRefundNo] = useState('');
  const [orderId, setOrderId] = useState('');

  const headers = useMemo(
    () => ({
      Authorization: `Bearer ${token}`,
    }),
    [token],
  );

  const loadMerchant = useCallback(async () => {
    const response = await fetch('/api/admin/easypay-v2/merchant', { headers });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || t.loadFailed);
    setMerchant(data);
  }, [headers, t.loadFailed]);

  const loadOrders = useCallback(async () => {
    const params = new URLSearchParams({ offset, limit });
    if (status) params.set('status', status);
    const response = await fetch(`/api/admin/easypay-v2/orders?${params.toString()}`, { headers });
    const data = (await response.json()) as OrdersResponse;
    if (!response.ok) throw new Error(data.error || t.loadFailed);
    setOrders(data.data || []);
  }, [headers, limit, offset, status, t.loadFailed]);

  const handleOrderSearch = useCallback(async () => {
    setError('');
    setOrders([]);
    try {
      await loadOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.loadFailed);
    }
  }, [loadOrders, t.loadFailed]);

  const refresh = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      await Promise.all([loadMerchant(), loadOrders()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.loadFailed);
    } finally {
      setLoading(false);
    }
  }, [loadMerchant, loadOrders, t.loadFailed, token]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleRefundQuery = async () => {
    setError('');
    const params = new URLSearchParams();
    if (refundNo.trim()) params.set('refund_no', refundNo.trim());
    if (outRefundNo.trim()) params.set('out_refund_no', outRefundNo.trim());
    if (orderId.trim()) params.set('order_id', orderId.trim());

    try {
      const response = await fetch(`/api/admin/easypay-v2/refund-query?${params.toString()}`, { headers });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || t.loadFailed);
      setRefundResult(data);
    } catch (err) {
      setRefundResult(null);
      setError(err instanceof Error ? err.message : t.loadFailed);
    }
  };

  if (!token) {
    return (
      <div className={`flex min-h-screen items-center justify-center p-4 ${isDark ? 'bg-slate-950' : 'bg-slate-50'}`}>
        <div className="text-center text-red-500">{t.missingToken}</div>
      </div>
    );
  }

  const cardClass = ['rounded-xl border p-4', isDark ? 'border-slate-700 bg-slate-800/70' : 'border-slate-200 bg-white'].join(
    ' ',
  );
  const inputClass = [
    'rounded-lg border px-3 py-2 text-sm',
    isDark ? 'border-slate-600 bg-slate-900 text-slate-100' : 'border-slate-300 bg-white text-slate-900',
  ].join(' ');
  const buttonClass = [
    'rounded-lg border px-3 py-2 text-sm font-medium',
    isDark ? 'border-slate-600 text-slate-100 hover:bg-slate-700' : 'border-slate-300 text-slate-700 hover:bg-slate-50',
  ].join(' ');

  return (
    <PayPageLayout
      isDark={isDark}
      isEmbedded={isEmbedded}
      maxWidth="full"
      title={t.title}
      subtitle={t.subtitle}
      locale={locale}
      actions={
        <button type="button" onClick={refresh} className={buttonClass}>
          {t.refresh}
        </button>
      }
    >
      {error && (
        <div className={`mb-4 rounded-lg border p-3 text-sm ${isDark ? 'border-red-800 bg-red-950/50 text-red-300' : 'border-red-200 bg-red-50 text-red-600'}`}>
          {error}
        </div>
      )}

      {loading ? (
        <div className={`py-24 text-center ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{t.loading}</div>
      ) : (
        <div className="space-y-6">
          <section className={cardClass}>
            <h3 className="mb-4 text-base font-semibold">{t.merchant}</h3>
            <div className="grid gap-3 md:grid-cols-4">
              <div><div className="text-xs opacity-70">{t.merchantId}</div><div className="mt-1 text-sm font-medium">{merchant?.pid || '-'}</div></div>
              <div><div className="text-xs opacity-70">{t.merchantStatus}</div><div className="mt-1 text-sm font-medium">{merchant?.status ?? '-'}</div></div>
              <div><div className="text-xs opacity-70">{t.payStatus}</div><div className="mt-1 text-sm font-medium">{merchant?.pay_status ?? '-'}</div></div>
              <div><div className="text-xs opacity-70">{t.settleStatus}</div><div className="mt-1 text-sm font-medium">{merchant?.settle_status ?? '-'}</div></div>
              <div><div className="text-xs opacity-70">{t.balance}</div><div className="mt-1 text-sm font-medium">{merchant?.money || '-'}</div></div>
              <div><div className="text-xs opacity-70">{t.todayOrders}</div><div className="mt-1 text-sm font-medium">{merchant?.order_num_today ?? '-'}</div></div>
              <div><div className="text-xs opacity-70">{t.yesterdayOrders}</div><div className="mt-1 text-sm font-medium">{merchant?.order_num_lastday ?? '-'}</div></div>
              <div><div className="text-xs opacity-70">{t.todayIncome}</div><div className="mt-1 text-sm font-medium">{merchant?.order_money_today || '-'}</div></div>
              <div><div className="text-xs opacity-70">{t.yesterdayIncome}</div><div className="mt-1 text-sm font-medium">{merchant?.order_money_lastday || '-'}</div></div>
            </div>
          </section>

          <section className={cardClass}>
            <div className="mb-4 flex flex-wrap items-end gap-3">
              <div>
                <div className="mb-1 text-xs opacity-70">{t.offset}</div>
                <input className={inputClass} value={offset} onChange={(e) => setOffset(e.target.value)} />
              </div>
              <div>
                <div className="mb-1 text-xs opacity-70">{t.limit}</div>
                <input className={inputClass} value={limit} onChange={(e) => setLimit(e.target.value)} />
              </div>
              <div>
                <div className="mb-1 text-xs opacity-70">{t.status}</div>
                <input className={inputClass} value={status} onChange={(e) => setStatus(e.target.value)} />
              </div>
              <button type="button" onClick={handleOrderSearch} className={buttonClass}>
                {t.search}
              </button>
            </div>

            <h3 className="mb-4 text-base font-semibold">{t.orders}</h3>
            {orders.length === 0 ? (
              <div className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{t.noData}</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className={isDark ? 'text-slate-400' : 'text-slate-500'}>
                    <tr>
                      <th className="pb-2 pr-4">trade_no</th>
                      <th className="pb-2 pr-4">out_trade_no</th>
                      <th className="pb-2 pr-4">type</th>
                      <th className="pb-2 pr-4">status</th>
                      <th className="pb-2 pr-4">money</th>
                      <th className="pb-2 pr-4">addtime</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((item) => (
                      <tr key={`${item.trade_no}-${item.out_trade_no}`} className={isDark ? 'border-t border-slate-700' : 'border-t border-slate-100'}>
                        <td className="py-2 pr-4">{item.trade_no}</td>
                        <td className="py-2 pr-4">{item.out_trade_no}</td>
                        <td className="py-2 pr-4">{item.type}</td>
                        <td className="py-2 pr-4">{item.status}</td>
                        <td className="py-2 pr-4">{item.money}</td>
                        <td className="py-2 pr-4">{item.addtime || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className={cardClass}>
            <h3 className="mb-4 text-base font-semibold">{t.refund}</h3>
            <div className="grid gap-3 md:grid-cols-4">
              <input className={inputClass} placeholder={t.refundNo} value={refundNo} onChange={(e) => setRefundNo(e.target.value)} />
              <input className={inputClass} placeholder={t.outRefundNo} value={outRefundNo} onChange={(e) => setOutRefundNo(e.target.value)} />
              <input className={inputClass} placeholder={t.orderId} value={orderId} onChange={(e) => setOrderId(e.target.value)} />
              <button type="button" onClick={handleRefundQuery} className={buttonClass}>
                {t.queryRefund}
              </button>
            </div>

            <pre className={`mt-4 overflow-x-auto rounded-lg p-3 text-xs ${isDark ? 'bg-slate-900 text-slate-200' : 'bg-slate-50 text-slate-700'}`}>
              {refundResult ? JSON.stringify(refundResult, null, 2) : t.noData}
            </pre>
          </section>
        </div>
      )}
    </PayPageLayout>
  );
}

export default function EasyPayV2Page() {
  return (
    <Suspense>
      <EasyPayV2Content />
    </Suspense>
  );
}
