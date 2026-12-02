import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { accountApi, accountData, accountError } from '../../../api/account-reports/account-report-api-service';
import { adminApi, adminData } from '../../../api/admin/admin-api-service';
import { masterApi, masterData } from '../../../api/master/master-api-service';
import CollectionCards from '../../components/CollectionCards';
import ListPagination, { DEFAULT_PAGE_SIZE, normalizePage } from '../../components/ListPagination';
import { useHeadings } from '../master/useHeadings';
import '../master/Master.css';
import '../credit/Credit.css';
import { n3, sum, today } from './reportHelpers';
import { useBillDetail } from './BillDetailModal';
import ReportActions from './ReportActions';

type Named = { id: number; name: string; code?: string };
type User = { id: number; name: string };
type Bill = {
  billNo: string; customer: string; total: number; payable: number; paid: number;
  cash: number; bank: number; balance: number; pendingBalance: number;
  exchPoint?: number; date: string; time: string; biller: string;
  payMode?: string; payType?: string;
};
type Due = {
  customer: string; balance: number; cashPaid: number; bankPaid: number; mode: string;
  bankOption: string; date: string; time: string; biller: string;
};
type Summary = {
  saleTotal: number; saleCash: number; saleBank: number;
  dueTotal: number; dueCash: number; dueBank: number;
  totalCash: number; totalBank: number; grandTotal: number;
};

const emptySummary: Summary = {
  saleTotal: 0, saleCash: 0, saleBank: 0,
  dueTotal: 0, dueCash: 0, dueBank: 0,
  totalCash: 0, totalBank: 0, grandTotal: 0,
};

type SalesData = {
  bills: Bill[] | ReturnType<typeof normalizePage<Bill>>;
  dues: Due[] | ReturnType<typeof normalizePage<Due>>;
  summary?: Summary;
};

const MODES = [
  { id: '0', name: 'All', icon: 'fas fa-layer-group' },
  { id: '1', name: 'Cash', icon: 'fas fa-money-bill-wave' },
  { id: '2', name: 'Bank', icon: 'fas fa-university' },
  { id: '3', name: 'Mixed', icon: 'fas fa-random' },
  { id: '4', name: 'Credit', icon: 'fas fa-hand-holding-usd' },
];

const BANK_TYPES: Named[] = [
  { id: 1, name: 'UPI' },
  { id: 2, name: 'Debit' },
  { id: 3, name: 'Credit' },
  { id: 4, name: 'NEFT' },
  { id: 5, name: 'Wallet' },
];

const GST_OPTIONS: Named[] = [
  { id: 1, name: 'GST' },
  { id: 2, name: 'Non GST' },
];

const FilterSearch: React.FC<{
  label: string;
  placeholder: string;
  options: Named[];
  value: Named | null;
  onChange: (next: Named | null) => void;
}> = ({ label, placeholder, options, value, onChange }) => {
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(false);
  const q = term.trim().toLowerCase();
  const hits = !open || value || q.length < 1
    ? []
    : options
      .filter((o) => o.name.toLowerCase().includes(q) || (o.code || '').toLowerCase().includes(q))
      .slice(0, 12);

  const pick = (item: Named) => {
    onChange(item);
    setTerm('');
    setOpen(false);
  };

  return (
    <div className="mst-fg crd-search-wrap">
      <label>{label}</label>
      <input
        className="mst-inp"
        autoComplete="off"
        value={value ? value.name : term}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onChange={(e) => {
          setTerm(e.target.value);
          setOpen(true);
          if (value) onChange(null);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && hits[0]) {
            e.preventDefault();
            pick(hits[0]);
          }
          if (e.key === 'Escape') setOpen(false);
        }}
      />
      {value && (
        <button
          className="sr-clear"
          type="button"
          title="Clear"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => { onChange(null); setTerm(''); setOpen(true); }}
        >
          <i className="fas fa-times" />
        </button>
      )}
      {open && !value && q.length > 0 && (
        <ul className="crd-dropdown">
          {hits.length === 0 && <li className="muted">No match</li>}
          {hits.map((item) => (
            <li
              key={item.id}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(item)}
            >
              {item.code ? `${item.code} — ${item.name}` : item.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const payModeClass = (mode?: string) => {
  const v = (mode || '').toLowerCase();
  if (v === 'cash') return 'cash';
  if (v === 'bank') return 'bank';
  if (v === 'mixed') return 'mixed';
  return '';
};

const SalesReportPage: React.FC = () => {
  const heads = useHeadings();
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(today());
  const [mode, setMode] = useState('0');
  const [bankType, setBankType] = useState('1');
  const [user, setUser] = useState<Named | null>(null);
  const [gst, setGst] = useState<Named | null>(null);
  const [category, setCategory] = useState<Named | null>(null);
  const [brand, setBrand] = useState<Named | null>(null);
  const [product, setProduct] = useState<Named | null>(null);
  const [customer, setCustomer] = useState<Named | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [categories, setCategories] = useState<Named[]>([]);
  const [brands, setBrands] = useState<Named[]>([]);
  const [products, setProducts] = useState<Named[]>([]);
  const [customers, setCustomers] = useState<Named[]>([]);
  const [bills, setBills] = useState<Bill[] | null>(null);
  const [dues, setDues] = useState<Due[]>([]);
  const [billTotal, setBillTotal] = useState(0);
  const [dueTotal, setDueTotal] = useState(0);
  const [billPage, setBillPage] = useState(0);
  const [duePage, setDuePage] = useState(0);
  const [summary, setSummary] = useState<Summary>(emptySummary);
  const { openBill, billModal } = useBillDetail();

  const readSummary = (data: { summary?: Summary }) => setSummary({ ...emptySummary, ...(data.summary || {}) });
  const showBankType = mode === '2' || mode === '3';
  const showDues = mode !== '3' && mode !== '4';

  useEffect(() => {
    adminApi.users().then((res) => setUsers(adminData<User[]>(res) || [])).catch(() => undefined);
    masterApi.categoriesAll().then((res) => setCategories(masterData<Named[]>(res) || [])).catch(() => undefined);
    masterApi.brandsAll().then((res) => setBrands(masterData<Named[]>(res) || [])).catch(() => undefined);
    masterApi.productOptions().then((res) => setProducts(masterData<Named[]>(res) || [])).catch(() => undefined);
    masterApi.customersAll().then((res) => setCustomers(masterData<Named[]>(res) || [])).catch(() => undefined);
  }, []);

  const fetchSales = async (billP: number, dueP: number, resetDues = false) => {
    const modeN = Number(mode);
    const typeN = showBankType ? Number(bankType) || 0 : 0;
    const userN = user?.id || 0;
    const taxN = gst?.id || 0;
    const catN = category?.id || 0;
    const brandN = brand?.id || 0;
    const prodN = product?.id || 0;
    const custN = customer?.id || 0;
    try {
      if (resetDues) {
        const data = accountData<SalesData>(
          await accountApi.sales(from, to, modeN, typeN, userN, taxN, 0, DEFAULT_PAGE_SIZE, catN, brandN, prodN, custN),
        );
        const billsPg = normalizePage(data.bills);
        const duesPg = normalizePage(data.dues);
        setBills(billsPg.items);
        setBillTotal(billsPg.total);
        setBillPage(0);
        setDues(duesPg.items);
        setDueTotal(duesPg.total);
        setDuePage(0);
        readSummary(data);
        return;
      }
      const [billRes, dueRes] = await Promise.all([
        accountApi.sales(from, to, modeN, typeN, userN, taxN, billP, DEFAULT_PAGE_SIZE, catN, brandN, prodN, custN),
        accountApi.sales(from, to, modeN, typeN, userN, taxN, dueP, DEFAULT_PAGE_SIZE, catN, brandN, prodN, custN),
      ]);
      const billData = accountData<SalesData>(billRes);
      const dueData = accountData<SalesData>(dueRes);
      const billsPg = normalizePage(billData.bills);
      const duesPg = normalizePage(dueData.dues);
      setBills(billsPg.items);
      setBillTotal(billsPg.total);
      setBillPage(billP);
      setDues(duesPg.items);
      setDueTotal(duesPg.total);
      setDuePage(dueP);
      readSummary(billData.summary ? billData : dueData);
    } catch (err) {
      toast.error(accountError(err, 'Could not load sales report'));
    }
  };

  const search = () => fetchSales(0, 0, true);
  const loadBills = (p: number) => fetchSales(p, duePage, false);
  const loadDues = (p: number) => fetchSales(billPage, p, false);

  const showCash = mode !== '2';
  const showBank = mode !== '1';
  const colSpan = 12 + (showCash ? 1 : 0) + (showBank ? 1 : 0);

  const onMode = (next: string) => {
    setMode(next);
    if (next === '2' || next === '3') setBankType('1');
  };

  return (
    <div className="mst-page">
      <h2 className="mst-title no-print"><i className="fas fa-file-invoice" /> Sales Report</h2>
      <div className="mst-card no-print" style={{ marginBottom: 12 }}>
        <div className="mst-card-b sr-filters">
          <div className="sr-filter-grid">
            <div className="mst-fg">
              <label>From</label>
              <input className="mst-inp" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div className="mst-fg">
              <label>To</label>
              <input className="mst-inp" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
            <div className="mst-fg">
              <label>Mode</label>
              <select className="mst-sel" value={mode} onChange={(e) => onMode(e.target.value)}>
                {MODES.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </div>
            {showBankType && (
              <div className="mst-fg">
                <label>Bank type</label>
                <select className="mst-sel" value={bankType} onChange={(e) => setBankType(e.target.value)}>
                  {BANK_TYPES.map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
              </div>
            )}
            <FilterSearch
              label={heads.head1}
              placeholder={`All ${heads.head1}`}
              options={categories}
              value={category}
              onChange={setCategory}
            />
            <FilterSearch
              label={heads.head2}
              placeholder={`All ${heads.head2}`}
              options={brands}
              value={brand}
              onChange={setBrand}
            />
            <FilterSearch
              label={heads.head3}
              placeholder={`All ${heads.head3} — type name or article no/code`}
              options={products}
              value={product}
              onChange={setProduct}
            />
            <FilterSearch
              label="Customer"
              placeholder="All customers — type name"
              options={customers}
              value={customer}
              onChange={setCustomer}
            />
            <FilterSearch
              label="User"
              placeholder="All users"
              options={users}
              value={user}
              onChange={setUser}
            />
            <FilterSearch
              label="GST"
              placeholder="All"
              options={GST_OPTIONS}
              value={gst}
              onChange={setGst}
            />
            <div className="mst-actions">
              <button className="mst-btn mst-btn-primary" type="button" onClick={() => search()}>Generate Report</button>
              <ReportActions
                disabled={!bills}
                filename={`Sales_Report_${from}_${to}`}
                sheets={[
                  {
                    name: 'Sales',
                    columns: [
                      { key: 'billNo', label: 'Bill No' }, { key: 'customer', label: 'Customer' },
                      { key: 'payMode', label: 'Mode' }, { key: 'payType', label: 'Bank type' },
                      { key: 'total', label: 'Total', num: true }, { key: 'exchPoint', label: 'Exch. Point', num: true },
                      { key: 'payable', label: 'Payable', num: true },
                      { key: 'paid', label: 'Paid', num: true }, { key: 'cash', label: 'Cash', num: true },
                      { key: 'bank', label: 'Bank', num: true }, { key: 'balance', label: 'Balance', num: true },
                      { key: 'pendingBalance', label: 'Pending', num: true }, { key: 'date', label: 'Date' },
                      { key: 'time', label: 'Time' }, { key: 'biller', label: 'Biller' },
                    ],
                    rows: bills || [],
                  },
                  {
                    name: 'Due Collection',
                    columns: [
                      { key: 'customer', label: 'Customer' }, { key: 'balance', label: 'Balance', num: true },
                      { key: 'cashPaid', label: 'Cash Paid', num: true }, { key: 'bankPaid', label: 'Bank Paid', num: true },
                      { key: 'mode', label: 'Mode' }, { key: 'bankOption', label: 'Bank Option' },
                      { key: 'date', label: 'Date' }, { key: 'time', label: 'Time' }, { key: 'biller', label: 'Biller' },
                    ],
                    rows: dues,
                  },
                ]}
              />
            </div>
          </div>
        </div>
      </div>
      {bills && (
        <>
          <div style={{ marginBottom: 12 }}>
            <CollectionCards data={summary} />
          </div>
          <div className="mst-card" style={{ marginBottom: 12 }}>
            <div className="mst-card-h">Sales {from} — {to}</div>
            <div className="mst-table-wrap">
              <table className="mst-table">
                <thead>
                  <tr>
                    <th>#</th><th>Bill No</th><th>Customer</th><th>Mode</th>
                    <th className="num">Total</th><th className="num">Exch. Point</th><th className="num">Payable</th><th className="num">Paid</th>
                    {showCash && <th className="num">Cash</th>}
                    {showBank && <th className="num">Bank</th>}
                    <th className="num">Balance</th><th className="num">Pending</th><th>Date</th><th>Time</th><th>Biller</th>
                  </tr>
                </thead>
                <tbody>
                  {bills.length === 0 && <tr><td colSpan={colSpan} className="mst-empty">No sales found.</td></tr>}
                  {bills.map((row, i) => (
                    <tr key={`${row.billNo}-${i}`} className="mst-click-row" onClick={() => openBill(row.billNo)}>
                      <td>{billPage * DEFAULT_PAGE_SIZE + i + 1}</td>
                      <td>{row.billNo}</td>
                      <td className="mst-col-name">{row.customer}</td>
                      <td>
                        <span className="sr-pay">
                          <span className={`sr-pay-mode ${payModeClass(row.payMode)}`}>{row.payMode || '—'}</span>
                          {row.payType && row.payMode !== 'Cash' ? <span className="sr-pay-type">{row.payType}</span> : null}
                        </span>
                      </td>
                      <td className="num">{n3(row.total)}</td>
                      <td className="num">{n3(row.exchPoint)}</td>
                      <td className="num">{n3(row.payable)}</td>
                      <td className="num">{n3(row.paid)}</td>
                      {showCash && <td className="num">{n3(row.cash)}</td>}
                      {showBank && <td className="num">{n3(row.bank)}</td>}
                      <td className="num">{n3(row.balance)}</td>
                      <td className="num">{n3(row.pendingBalance)}</td>
                      <td>{row.date}</td>
                      <td>{row.time}</td>
                      <td>{row.biller}</td>
                    </tr>
                  ))}
                  {bills.length > 0 && (
                    <tr>
                      <td colSpan={4}><strong>Page total</strong></td>
                      <td className="num"><strong>{n3(sum(bills, 'total'))}</strong></td>
                      <td className="num"><strong>{n3(sum(bills, 'exchPoint'))}</strong></td>
                      <td className="num"><strong>{n3(sum(bills, 'payable'))}</strong></td>
                      <td className="num"><strong>{n3(sum(bills, 'paid'))}</strong></td>
                      {showCash && <td className="num"><strong>{n3(sum(bills, 'cash'))}</strong></td>}
                      {showBank && <td className="num"><strong>{n3(sum(bills, 'bank'))}</strong></td>}
                      <td className="num"><strong>{n3(sum(bills, 'balance'))}</strong></td>
                      <td className="num"><strong>{n3(sum(bills, 'pendingBalance'))}</strong></td>
                      <td colSpan={3} />
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <ListPagination page={billPage} size={DEFAULT_PAGE_SIZE} total={billTotal} onChange={(p) => loadBills(p)} />
          </div>
          {showDues && (
            <div className="mst-card">
              <div className="mst-card-h">Due Collection {from} — {to}</div>
              <div className="mst-table-wrap">
                <table className="mst-table">
                  <thead>
                    <tr>
                      <th>#</th><th>Customer</th><th className="num">Balance</th><th className="num">Cash Paid</th>
                      <th className="num">Bank Paid</th><th>Mode</th><th>Bank Option</th><th>Date</th><th>Time</th><th>Biller</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dues.length === 0 && <tr><td colSpan={10} className="mst-empty">No due collections.</td></tr>}
                    {dues.map((row, i) => (
                      <tr key={`${row.customer}-${i}`}>
                        <td>{duePage * DEFAULT_PAGE_SIZE + i + 1}</td>
                        <td>{row.customer}</td>
                        <td className="num">{n3(row.balance)}</td>
                        <td className="num">{n3(row.cashPaid)}</td>
                        <td className="num">{n3(row.bankPaid)}</td>
                        <td>{row.mode}</td>
                        <td>{row.bankOption}</td>
                        <td>{row.date}</td>
                        <td>{row.time}</td>
                        <td>{row.biller}</td>
                      </tr>
                    ))}
                    {dues.length > 0 && (
                      <tr>
                        <td colSpan={3}><strong>Page total</strong></td>
                        <td className="num"><strong>{n3(sum(dues, 'cashPaid'))}</strong></td>
                        <td className="num"><strong>{n3(sum(dues, 'bankPaid'))}</strong></td>
                        <td colSpan={5} />
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <ListPagination page={duePage} size={DEFAULT_PAGE_SIZE} total={dueTotal} onChange={(p) => loadDues(p)} />
            </div>
          )}
        </>
      )}
      {billModal}
    </div>
  );
};

export default SalesReportPage;
