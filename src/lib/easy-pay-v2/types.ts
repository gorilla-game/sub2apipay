export interface EasyPayV2SignedPayload {
  sign?: string;
  sign_type?: string;
  timestamp?: string;
}

export interface EasyPayV2CreatePaymentOptions {
  outTradeNo: string;
  amount: string;
  paymentType: 'alipay' | 'wxpay';
  productName: string;
  notifyUrl: string;
  returnUrl: string;
  clientIp?: string;
  isMobile?: boolean;
}

export interface EasyPayV2CreateResponse extends EasyPayV2SignedPayload {
  code: number;
  msg?: string;
  trade_no: string;
  pay_type: string;
  pay_info: string;
}

export interface EasyPayV2QueryResponse extends EasyPayV2SignedPayload {
  code: number;
  msg?: string;
  trade_no: string;
  out_trade_no: string;
  api_trade_no?: string;
  type: string;
  status: number;
  pid: string;
  addtime?: string;
  endtime?: string;
  name?: string;
  money: string;
  refundmoney?: string;
  param?: string;
  buyer?: string;
  clientip?: string;
}

export interface EasyPayV2RefundResponse extends EasyPayV2SignedPayload {
  code: number;
  msg?: string;
  refund_no?: string;
  out_refund_no?: string;
  trade_no?: string;
  money?: string;
  reducemoney?: string;
}

export interface EasyPayV2RefundQueryResponse extends EasyPayV2SignedPayload {
  code: number;
  msg?: string;
  refund_no: string;
  out_refund_no: string;
  trade_no: string;
  out_trade_no?: string;
  money?: string;
  reducemoney?: string;
  status: number;
  addtime?: string;
}

export interface EasyPayV2CloseResponse extends EasyPayV2SignedPayload {
  code: number;
  msg?: string;
}

export interface EasyPayV2MerchantInfoResponse extends EasyPayV2SignedPayload {
  code: number;
  msg?: string;
  pid: string;
  status: number;
  pay_status?: number;
  settle_status?: number;
  money?: string;
  settle_type?: number;
  settle_account?: string;
  settle_name?: string;
  order_num?: number;
  order_num_today?: number;
  order_num_lastday?: number;
  order_money_today?: string;
  order_money_lastday?: string;
}

export interface EasyPayV2MerchantOrderItem {
  trade_no: string;
  out_trade_no: string;
  api_trade_no?: string;
  type: string;
  status: number;
  pid?: string;
  addtime?: string;
  endtime?: string;
  name?: string;
  money: string;
  refundmoney?: string;
  param?: string;
  buyer?: string;
  clientip?: string;
}

export interface EasyPayV2MerchantOrdersResponse extends EasyPayV2SignedPayload {
  code: number;
  msg?: string;
  data: EasyPayV2MerchantOrderItem[];
}
