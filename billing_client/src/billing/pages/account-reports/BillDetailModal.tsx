import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { billingApi } from '../../../api/billing/billing-api-service';
import '../master/Master.css';
import { n2 } from './reportHelpers';
import { TxnDetailBack, TxnDetailSheet, TxnFacts, TxnSection, TxnTotals } from './TxnDetail';

type Line = {
  code?: string; name: string; categoryName?: string; hsn?: string; unitName?: string;
  qty: number; price: number; discount: number; total: number; gst: number;
  isExchanged?: number; size?: string; color?: string;
};
type Pay = { date: string; mode: string; method: string; paid: number; balance: number };
type Bill = {
  billDisplay: string; customerName?: string; customerPhone?: string; customerAddress?: string; customerGstin?: string;
  date: string; time: string; priceTotal: number; productDiscount: number; extraDiscount: number;
  exchangePointUsed?: number;
  payable: number; paid: number; balance: number; cashPaid?: number; bankPaid?: number;
  exchanged?: boolean; returned?: boolean;
  items: Line[]; payments: Pay[];
};

const lineStatus = (v?: number) => (v === 1 ? 'Exchanged' : v === 2 ? 'Returned' : 'Sale');
const linePill = (v?: number) => (v === 1 ? 'exch' : v === 2 ? 'ret' : 'sale');
const billStatus = (bill: Bill) => {
  if (bill.exchanged && bill.returned) return 'Exchanged / Returned';
  if (bill.exchanged) return 'Exchanged';
  if (bill.returned) return 'Returned';
  return 'Settled';
};
const inr = (n?: number | null) =>
  `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

type Props = { billNo: string; onClose: () => void };

const BillDetailModal: React.FC<Props> = ({ billNo, onClose }) => {
  const [bill, setBill] = useState<Bill | null>(null);

  useEffect(() => {
    let live = true;
    billingApi.printBill(billNo).then((res: any) => {
      if (!live) return;
      if (res?.success && res.data) setBill(res.data);
      else {
        toast.error('Bill not found');
        onClose();
      }
    }).catch(() => {
      if (!live) return;
      toast.error('Could not load bill details');
      onClose();
    });
    return () => { live = false; };
  }, [billNo]);

  const due = (bill?.balance || 0) > 0.005;
  const disc = (bill?.productDiscount || 0) + (bill?.extraDiscount || 0);

  return (
    <TxnDetailBack onClose={onClose}>
      <TxnDetailSheet
        wide
        kicker="Sales bill"
        title={bill?.billDisplay || billNo}
        subtitle={bill ? [bill.customerName, bill.customerPhone, `${bill.date || ''} ${bill.time || ''}`.trim()].filter(Boolean).join('  ·  ') : 'Loading bill…'}
        badge={bill ? (due ? 'Due' : billStatus(bill)) : undefined}
        badgeClass={bill ? (due ? 'due' : 'ok') : undefined}
        onClose={onClose}
      >
        {!bill ? (
          <div className="txd-loading">Loading bill…</div>
        ) : (
          <>
            <TxnFacts items={[
              { label: 'Customer', value: bill.customerName },
              { label: 'Phone', value: bill.customerPhone },
              { label: 'GSTIN', value: bill.customerGstin },
              { label: 'Address', value: bill.customerAddress },
              { label: 'Date', value: `${bill.date || ''} ${bill.time || ''}`.trim() },
              { label: 'Exchange', value: billStatus(bill) },
            ]} />
            <TxnSection title="Items">
              <div className="mst-table-wrap">
                <table className="mst-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Product</th>
                      <th>Size</th>
                      <th>Colour</th>
                      <th>Status</th>
                      <th className="num">Qty</th>
                      <th className="num">Price</th>
                      <th className="num">Disc</th>
                      <th className="num">GST%</th>
                      <th className="num">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(bill.items || []).length === 0 && <tr><td colSpan={10} className="mst-empty">No line items.</td></tr>}
                    {(bill.items || []).map((line, i) => (
                      <tr key={`${line.name}-${i}`}>
                        <td>{i + 1}</td>
                        <td>
                          <div className="txd-prod">{line.name}</div>
                          {line.code || line.hsn ? (
                            <div className="txd-prod-meta">{[line.code, line.hsn ? `HSN ${line.hsn}` : ''].filter(Boolean).join(' · ')}</div>
                          ) : null}
                        </td>
                        <td>{line.size || '—'}</td>
                        <td>{line.color || '—'}</td>
                        <td><span className={`txd-pill ${linePill(line.isExchanged)}`}>{lineStatus(line.isExchanged)}</span></td>
                        <td className="num">{n2(line.qty)}</td>
                        <td className="num">{n2(line.price)}</td>
                        <td className="num">{n2(line.discount)}</td>
                        <td className="num">{n2(line.gst)}</td>
                        <td className="num">{n2(line.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </TxnSection>
            <TxnTotals items={[
              { label: 'Item total', value: inr(bill.priceTotal) },
              { label: 'Discount', value: inr(disc) },
              { label: 'Payable', value: inr(bill.payable), tone: 'pay' },
              { label: 'Paid', value: inr(bill.paid), tone: 'ok' },
              { label: 'Balance', value: inr(bill.balance), tone: due ? 'due' : 'ok' },
            ]} />
            <TxnFacts items={[
              { label: 'Cash', value: inr(bill.cashPaid), hide: !(bill.cashPaid) },
              { label: 'Bank', value: inr(bill.bankPaid), hide: !(bill.bankPaid) },
              { label: 'Bill disc', value: inr(bill.extraDiscount), hide: !(bill.extraDiscount) },
              { label: 'Product disc', value: inr(bill.productDiscount), hide: !(bill.productDiscount) },
              { label: 'Exch. point', value: inr(bill.exchangePointUsed), hide: !(bill.exchangePointUsed) },
            ]} />
            {(bill.payments || []).length > 0 && (
              <TxnSection title="Payments">
                <div className="mst-table-wrap">
                  <table className="mst-table">
                    <thead>
                      <tr><th>Date</th><th>Mode</th><th>Method</th><th className="num">Paid</th><th className="num">Balance</th></tr>
                    </thead>
                    <tbody>
                      {bill.payments.map((p, i) => (
                        <tr key={`${p.date}-${i}`}>
                          <td>{p.date}</td>
                          <td>{p.mode}</td>
                          <td>{p.method}</td>
                          <td className="num">{n2(p.paid)}</td>
                          <td className="num">{n2(p.balance)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </TxnSection>
            )}
          </>
        )}
      </TxnDetailSheet>
    </TxnDetailBack>
  );
};

export const useBillDetail = () => {
  const [billNo, setBillNo] = useState<string | null>(null);
  return {
    openBill: (no?: string | null) => {
      const value = (no || '').trim();
      if (value) setBillNo(value);
    },
    billModal: billNo ? <BillDetailModal billNo={billNo} onClose={() => setBillNo(null)} /> : null,
  };
};

export default BillDetailModal;
