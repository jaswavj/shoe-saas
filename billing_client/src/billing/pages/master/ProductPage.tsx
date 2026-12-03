import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { masterApi, masterData, masterError, masterPage } from '../../../api/master/master-api-service';
import ListPagination, { DEFAULT_PAGE_SIZE } from '../../components/ListPagination';
import { useHeadings } from './useHeadings';
import {
  FOOTWEAR_COLORS,
  FOOTWEAR_SIZES,
  ProductVariant,
  variantText,
} from './productVariant';
import './Master.css';

type Named = { id: number; name: string };
type Unit = { id: number; name: string; convertionUnit?: string; convertionCalculation?: number };
type Product = {
  id: number;
  name: string;
  code: string;
  categoryName: string;
  brandName: string;
  mrp: number;
  stock: number;
  cost: number;
  discType: number;
  discount: number;
  gst: number;
  unitId: number;
  hsn: string;
  unitName: string;
  commission: number;
  categoryId: number;
  brandId: number;
  variantCount?: number;
};

type VariantRow = { key: number; id: number; size: string; color: string; stock: string };

const emptyForm = {
  id: 0,
  categoryId: '',
  brandId: '',
  name: '',
  code: '',
  hsn: '',
  unitId: '',
  stock: '0',
  cost: '',
  mrp: '',
  commission: '0.00',
  discType: '0',
  discount: '0.00',
  gst: '0',
  blockIt: false,
};

const defaultBrandId = (brands: Named[]) => {
  const other = brands.find((b) => /other/i.test(b.name));
  return other ? String(other.id) : '';
};

const defaultUnitId = (units: Unit[]) => {
  const nos = units.find((u) => /^(nos|pcs)$/i.test(u.name));
  return nos ? String(nos.id) : '';
};

const blankForm = (lookups: { brands: Named[]; units: Unit[] }) => ({
  ...emptyForm,
  brandId: defaultBrandId(lookups.brands),
  unitId: defaultUnitId(lookups.units),
});

const ProductPage: React.FC = () => {
  const heads = useHeadings();
  const [lookups, setLookups] = useState<{ categories: Named[]; brands: Named[]; units: Unit[] }>({
    categories: [],
    brands: [],
    units: [],
  });
  const [rows, setRows] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [otherOpen, setOtherOpen] = useState(false);
  const [sizePick, setSizePick] = useState<string[]>([]);
  const [colorPick, setColorPick] = useState<string[]>([]);
  const [customSize, setCustomSize] = useState('');
  const [customColor, setCustomColor] = useState('');
  const [variants, setVariants] = useState<VariantRow[]>([]);
  const [variantKey, setVariantKey] = useState(1);
  const [customOpen, setCustomOpen] = useState<'size' | 'color' | null>(null);
  const pairKey = (size: string, color: string) => `${size}|${color}`;
  const extraSizes = useMemo(
    () => Array.from(new Set([...sizePick, ...variants.map((v) => v.size)].filter((size) => size && !FOOTWEAR_SIZES.includes(size)))),
    [sizePick, variants]
  );
  const extraColors = useMemo(
    () => Array.from(new Set([...colorPick, ...variants.map((v) => v.color)].filter((color) => color && !FOOTWEAR_COLORS.includes(color)))),
    [colorPick, variants]
  );

  const loadLookups = async () => {
    try {
      const lookup = masterData<any>(await masterApi.lookups());
      const nextLookups = {
        categories: lookup.categories || [],
        brands: lookup.brands || [],
        units: lookup.units || [],
      };
      setLookups(nextLookups);
      setForm((prev) => {
        if (prev.id) return prev;
        return {
          ...prev,
          brandId: prev.brandId || defaultBrandId(nextLookups.brands),
          unitId: prev.unitId || defaultUnitId(nextLookups.units),
        };
      });
    } catch (err) {
      toast.error(masterError(err, 'Could not load lookups'));
    }
  };

  const refreshProducts = async (p = page) => {
    try {
      const pg = masterPage<Product>(await masterApi.products(p, DEFAULT_PAGE_SIZE, search.trim() || undefined));
      setRows(pg.items);
      setTotal(pg.total);
    } catch (err) {
      toast.error(masterError(err, 'Could not load products'));
    }
  };

  useEffect(() => {
    loadLookups();
  }, []);

  useEffect(() => {
    setPage(0);
  }, [search]);

  useEffect(() => {
    refreshProducts(page);
  }, [page, search]);

  const selectedUnit = useMemo(
    () => lookups.units.find((u) => String(u.id) === form.unitId),
    [lookups.units, form.unitId]
  );

  const convFactor = useMemo(() => {
    if (!selectedUnit?.convertionUnit?.trim()) return 0;
    const n = Number(selectedUnit.convertionCalculation);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [selectedUnit]);

  const convUnitName = selectedUnit?.convertionUnit?.trim() || '';

  const unitConvFactor = (unitId: number) => {
    const unit = lookups.units.find((u) => u.id === unitId);
    if (!unit?.convertionUnit?.trim()) return 0;
    const f = Number(unit.convertionCalculation);
    return Number.isFinite(f) && f > 0 ? f : 0;
  };

  /** DB stores cost / mrp / commission per conversion unit; form uses base unit (same as add). */
  const storedToFormAmount = (stored: number, unitId: number) => {
    const f = unitConvFactor(unitId);
    if (!f) return stored;
    return Number((stored * f).toFixed(4));
  };

  const formAmountText = (n: number) => {
    if (!Number.isFinite(n)) return '';
    if (Number.isInteger(n)) return String(n);
    return n.toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
  };

  const convHint = (baseVal: string, skip = false) => {
    if (!convFactor || skip) return null;
    const n = Number(baseVal);
    if (!Number.isFinite(n)) return null;
    const per = n / convFactor;
    const text = Number.isInteger(per) ? String(per) : per.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
    return <span className="mst-conv-hint">{text} / {convUnitName}</span>;
  };

  const toggleChip = (value: string, list: string[], setList: (next: string[]) => void) => {
    setList(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  };

  const addCustomSize = () => {
    const value = customSize.trim();
    if (!value) {
      toast.warning('Enter a size');
      return;
    }
    if (!sizePick.includes(value)) setSizePick([...sizePick, value]);
    setCustomSize('');
    setCustomOpen(null);
  };

  const addCustomColor = () => {
    const value = customColor.trim();
    if (!value) {
      toast.warning('Enter a colour');
      return;
    }
    if (!colorPick.includes(value)) setColorPick([...colorPick, value]);
    setCustomColor('');
    setCustomOpen(null);
  };

  const addPickedVariants = () => {
    if (sizePick.length === 0 || colorPick.length === 0) {
      toast.warning('Select at least one size and one colour');
      return;
    }
    const existing = new Set(variants.map((row) => pairKey(row.size, row.color)));
    const fresh: VariantRow[] = [];
    let key = variantKey;
    sizePick.forEach((size) => {
      colorPick.forEach((color) => {
        if (existing.has(pairKey(size, color))) return;
        fresh.push({ key, id: 0, size, color, stock: '0' });
        key += 1;
      });
    });
    if (fresh.length === 0) {
      toast.info('Those sizes and colours are already added');
    } else {
      setVariants((prev) => [...prev, ...fresh]);
      setVariantKey(key);
    }
    setSizePick([]);
    setColorPick([]);
  };

  const resetVariants = () => {
    setVariants([]);
    setSizePick([]);
    setColorPick([]);
    setCustomSize('');
    setCustomColor('');
    setCustomOpen(null);
  };

  const loadVariants = (rows: ProductVariant[]) => {
    const next = (rows || [])
      .filter((v) => (v.size || '').trim() || (v.color || '').trim())
      .map((v, i) => ({
        key: i + 1,
        id: Number(v.id || 0),
        size: (v.size || '').trim(),
        color: (v.color || '').trim(),
        stock: String(v.stock ?? 0),
      }));
    setVariants(next);
    setVariantKey(next.length + 1);
    setSizePick([]);
    setColorPick([]);
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.categoryId || !form.brandId || !form.name.trim() || !form.unitId || form.cost === '' || form.mrp === '') {
      toast.warning('Please fill the required product fields');
      return;
    }
    const cleaned = variants.filter((v) => v.size.trim() || v.color.trim());
    const seen = new Set<string>();
    for (const v of cleaned) {
      if (!v.size.trim() || !v.color.trim()) {
        toast.warning('Each variant needs both size and color');
        return;
      }
      const key = `${v.size.trim().toLowerCase()}|${v.color.trim().toLowerCase()}`;
      if (seen.has(key)) {
        toast.warning(`Duplicate size/color: ${variantText(v.size, v.color)}`);
        return;
      }
      seen.add(key);
    }
    setBusy(true);
    try {
      if (form.id && form.blockIt) {
        await masterApi.blockProduct(form.id);
        toast.info(`${heads.head3} blocked successfully`);
      } else {
        await masterApi.saveProduct({
          id: form.id || undefined,
          name: form.name.trim(),
          code: form.code,
          categoryId: Number(form.categoryId),
          brandId: Number(form.brandId),
          unitId: Number(form.unitId),
          hsn: form.hsn,
          stock: Number(form.stock || 0),
          cost: Number(form.cost),
          mrp: Number(form.mrp),
          commission: Number(form.commission || 0),
          discType: Number(form.discType),
          discount: Number(form.discount || 0),
          gst: Number(form.gst),
          variants: cleaned.map((v) => ({
            id: v.id || undefined,
            size: v.size.trim(),
            color: v.color.trim(),
            stock: Number(v.stock || 0),
          })),
        });
        toast.success(form.id ? `${heads.head3} updated` : `${heads.head3} added`);
      }
      setForm(blankForm(lookups));
      setOtherOpen(false);
      resetVariants();
      await refreshProducts();
    } catch (err) {
      toast.error(masterError(err, 'Save failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mst-page">
      <h2 className="mst-title">
        <i className="fas fa-cube" /> {heads.head3}
      </h2>
      <div className="mst-grid mst-grid-wide mst-grid-footwear">
        <div className="mst-card">
          <div className="mst-card-h">
            {form.id ? `Edit ${heads.head3}` : `Add New ${heads.head3}`}
          </div>
          <form className="mst-card-b mst-form" onSubmit={onSubmit}>
            <div className="mst-fg">
              <label>{heads.head1} <span className="req">*</span></label>
              <select className="mst-sel" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                <option value="">Select {heads.head1}</option>
                {lookups.categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="mst-fg">
              <label>{heads.head2} <span className="req">*</span></label>
              <select className="mst-sel" value={form.brandId} onChange={(e) => setForm({ ...form, brandId: e.target.value })}>
                <option value="">Select {heads.head2}</option>
                {lookups.brands.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div className="mst-fg span-2">
              <label>{heads.head3} Name <span className="req">*</span></label>
              <input className="mst-inp" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="mst-fg">
              <label>Article no/code</label>
              <input className="mst-inp" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
            </div>
            <div className="mst-fg">
              <label>GST %</label>
              <select className="mst-sel" value={form.gst} onChange={(e) => setForm({ ...form, gst: e.target.value })}>
                <option value="0">0%</option>
                <option value="5">5%</option>
                <option value="12">12%</option>
                <option value="18">18%</option>
                <option value="28">28%</option>
              </select>
            </div>
            <div className="mst-fg">
              <label>Cost Price <span className="req">*</span></label>
              <input className="mst-inp" type="number" step="0.001" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} />
              {convHint(form.cost)}
            </div>
            <div className="mst-fg">
              <label>MRP <span className="req">*</span></label>
              <input className="mst-inp" type="number" step="0.001" value={form.mrp} onChange={(e) => setForm({ ...form, mrp: e.target.value })} />
              {convHint(form.mrp)}
            </div>
            <div className="mst-other">
              <button className="mst-other-btn" type="button" onClick={() => setOtherOpen((open) => !open)}>
                <span>Other details</span>
                <i className={`fas fa-chevron-${otherOpen ? 'up' : 'down'}`} />
              </button>
              {otherOpen && (
                <div className="mst-other-body">
                  <div className="mst-fg">
                    <label>HSN Code</label>
                    <input className="mst-inp" value={form.hsn} onChange={(e) => setForm({ ...form, hsn: e.target.value })} />
                  </div>
                  <div className="mst-fg">
                    <label>Unit/Size <span className="req">*</span></label>
                    <select className="mst-sel" value={form.unitId} onChange={(e) => setForm({ ...form, unitId: e.target.value })}>
                      <option value="">Select Unit/Size</option>
                      {lookups.units.map((u) => (
                        <option key={u.id} value={u.id}>{u.name}</option>
                      ))}
                    </select>
                    {convFactor > 0 && (
                      <span className="mst-note">Conversion: {convUnitName} ({convFactor} per {selectedUnit?.name})</span>
                    )}
                  </div>
                  <div className="mst-fg">
                    <label>Commission (Rs)</label>
                    <input className="mst-inp" type="number" step="0.01" value={form.commission} onChange={(e) => setForm({ ...form, commission: e.target.value })} />
                    {convHint(form.commission)}
                  </div>
                  <div className="mst-fg">
                    <label>Discount Type</label>
                    <select
                      className="mst-sel"
                      value={form.discType}
                      onChange={(e) => setForm({ ...form, discType: e.target.value, discount: e.target.value === '0' ? '0.00' : form.discount })}
                    >
                      <option value="0">Select Type</option>
                      <option value="1">Rs</option>
                      <option value="2">%</option>
                    </select>
                  </div>
                  <div className="mst-fg">
                    <label>Discount</label>
                    <input
                      className="mst-inp"
                      type="number"
                      step="0.01"
                      readOnly={form.discType === '0'}
                      value={form.discount}
                      onChange={(e) => setForm({ ...form, discount: e.target.value })}
                    />
                    {convHint(form.discount, form.discType !== '1')}
                  </div>
                </div>
              )}
            </div>
            <div className="mst-fg span-2 mst-variant-box">
              <div className="mst-variant-head">
                <strong>Size &amp; colour stock</strong>
                <span className="mst-note">
                  {form.id > 0
                    ? 'Opening stock cannot be changed here. Use Stock Management or Purchase to adjust stock.'
                    : 'Enter opening stock for each size + colour. After save, change stock from Stock Management or Purchase.'}
                </span>
              </div>
              <div className="mst-chip-block">
                <label>Sizes</label>
                <div className="mst-chip-row">
                  {[...FOOTWEAR_SIZES, ...extraSizes].map((size) => (
                    <button
                      key={size}
                      type="button"
                      className={`mst-chip${sizePick.includes(size) ? ' on' : ''}`}
                      onClick={() => toggleChip(size, sizePick, setSizePick)}
                    >
                      {size}
                    </button>
                  ))}
                  <button className="mst-chip mst-chip-custom" type="button" onClick={() => { setCustomSize(''); setCustomOpen('size'); }}>
                    Custom size
                  </button>
                </div>
              </div>
              <div className="mst-chip-block">
                <label>Colours</label>
                <div className="mst-chip-row">
                  {[...FOOTWEAR_COLORS, ...extraColors].map((color) => (
                    <button
                      key={color}
                      type="button"
                      className={`mst-chip${colorPick.includes(color) ? ' on' : ''}`}
                      onClick={() => toggleChip(color, colorPick, setColorPick)}
                    >
                      {color}
                    </button>
                  ))}
                  <button className="mst-chip mst-chip-custom" type="button" onClick={() => { setCustomColor(''); setCustomOpen('color'); }}>
                    Custom colour
                  </button>
                </div>
              </div>
              <div className="mst-chip-add">
                <button className="mst-btn mst-btn-primary" type="button" onClick={addPickedVariants}>
                  Add
                </button>
                {(sizePick.length > 0 || colorPick.length > 0) && (
                  <span className="mst-note">
                    {sizePick.length} size{sizePick.length === 1 ? '' : 's'} × {colorPick.length} colour{colorPick.length === 1 ? '' : 's'}
                    {sizePick.length > 0 && colorPick.length > 0 ? ` = ${sizePick.length * colorPick.length} row${sizePick.length * colorPick.length === 1 ? '' : 's'}` : ''}
                  </span>
                )}
              </div>
              {variants.length > 0 && (
                <div className="mst-table-wrap" style={{ maxHeight: 260 }}>
                  <table className="mst-table">
                    <thead>
                      <tr>
                        <th>Size</th>
                        <th>Colour</th>
                        <th className="num">{form.id > 0 ? 'Stock' : 'Opening stock'}</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {variants.map((row) => (
                        <tr key={row.key}>
                          <td>{row.size}</td>
                          <td>{row.color}</td>
                          <td className="num">
                            {row.id > 0 ? (
                              <span>{Number(row.stock || 0)}</span>
                            ) : (
                              <input
                                className="mst-inp"
                                type="number"
                                min="0"
                                step="1"
                                value={row.stock}
                                onChange={(e) => setVariants((prev) => prev.map((v) => (v.key === row.key ? { ...v, stock: e.target.value } : v)))}
                              />
                            )}
                          </td>
                          <td>
                            <button
                              className="mst-icon-btn danger"
                              type="button"
                              onClick={() => setVariants((prev) => prev.filter((v) => v.key !== row.key))}
                            >
                              <i className="fas fa-trash" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="mst-note" style={{ padding: '6px 0 0' }}>
                    {variants.length} combination{variants.length === 1 ? '' : 's'} · total stock {variants.reduce((s, v) => s + (Number(v.stock) || 0), 0)}
                    {form.id > 0 ? ' · Opening stock is locked on edit' : ''}
                  </div>
                </div>
              )}
            </div>
            {form.id > 0 && (
              <label className="mst-block mst-check span-2">
                <input type="checkbox" checked={form.blockIt} onChange={(e) => setForm({ ...form, blockIt: e.target.checked })} />
                Block this {heads.head3.toLowerCase()}
              </label>
            )}
            <div className="mst-actions">
              <button className="mst-btn mst-btn-primary" disabled={busy} type="submit">
                {form.id ? 'Update' : `Add ${heads.head3}`}
              </button>
              {form.id > 0 && (
                <button className="mst-btn mst-btn-outline" type="button" onClick={() => { setForm(blankForm(lookups)); setOtherOpen(false); resetVariants(); }}>
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
        <div className="mst-card">
          <div className="mst-card-h">
            <span>{heads.head3} List</span>
            <div className="mst-search">
              <i className="fas fa-search" />
              <input className="mst-inp" placeholder="Search products..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>
          <div className="mst-table-wrap">
            <table className="mst-table">
              <thead>
                <tr>
                  <th style={{ width: '8%' }}>#</th>
                  <th style={{ width: '10%' }}>Action</th>
                  <th>Name</th>
                  <th style={{ width: '14%' }}>Article no/code</th>
                  <th style={{ width: '16%' }}>{heads.head1}</th>
                  <th className="num" style={{ width: '12%' }}>MRP</th>
                  <th className="num" style={{ width: '12%' }}>Stock</th>
                  <th style={{ width: '12%' }}>Variants</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={row.id}>
                    <td>{page * DEFAULT_PAGE_SIZE + i + 1}</td>
                    <td>
                      <button
                        className="mst-icon-btn"
                        type="button"
                        onClick={async () => {
                          const uid = Number(row.unitId) || 0;
                          setOtherOpen(true);
                          setForm({
                            id: row.id,
                            categoryId: String(row.categoryId || ''),
                            brandId: String(row.brandId || ''),
                            name: row.name,
                            code: row.code || '',
                            hsn: row.hsn || '',
                            unitId: String(row.unitId || ''),
                            stock: String(row.stock ?? 0),
                            cost: formAmountText(storedToFormAmount(Number(row.cost ?? 0), uid)),
                            mrp: formAmountText(storedToFormAmount(Number(row.mrp ?? 0), uid)),
                            commission: formAmountText(storedToFormAmount(Number(row.commission ?? 0), uid)),
                            discType: String(row.discType ?? 0),
                            discount: String(row.discount ?? 0),
                            gst: String(row.gst ?? 0),
                            blockIt: false,
                          });
                          try {
                            const full = masterData<Product & { variants?: ProductVariant[] }>(await masterApi.product(row.id));
                            loadVariants(full.variants || []);
                          } catch {
                            loadVariants([]);
                          }
                        }}
                      >
                        <i className="fas fa-edit" />
                      </button>
                    </td>
                    <td>{row.name}</td>
                    <td>{row.code}</td>
                    <td>{row.categoryName}</td>
                    <td className="num">{Number(row.mrp || 0).toFixed(2)}</td>
                    <td className="num">{Number(row.stock || 0).toFixed(3)}</td>
                    <td>{Number(row.variantCount || 1) > 1 ? `${row.variantCount} sizes/colours` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ListPagination page={page} size={DEFAULT_PAGE_SIZE} total={total} onChange={setPage} />
        </div>
      </div>
      {customOpen && (
        <div className="mst-modal" onClick={() => setCustomOpen(null)}>
          <div className="mst-modal-box mst-custom-modal" onClick={(e) => e.stopPropagation()}>
            <div className="mst-modal-h">
              <strong>{customOpen === 'size' ? 'Custom size' : 'Custom colour'}</strong>
              <button className="mst-icon-btn" type="button" onClick={() => setCustomOpen(null)}>
                <i className="fas fa-times" />
              </button>
            </div>
            <div className="mst-modal-body">
              <label className="mst-fg">
                {customOpen === 'size' ? 'Size' : 'Colour'}
                <input
                  className="mst-inp"
                  autoFocus
                  placeholder={customOpen === 'size' ? 'e.g. 8.5 UK' : 'e.g. Maroon'}
                  value={customOpen === 'size' ? customSize : customColor}
                  onChange={(e) => (customOpen === 'size' ? setCustomSize(e.target.value) : setCustomColor(e.target.value))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      customOpen === 'size' ? addCustomSize() : addCustomColor();
                    }
                  }}
                />
              </label>
            </div>
            <div className="mst-modal-foot">
              <button className="mst-btn mst-btn-outline" type="button" onClick={() => setCustomOpen(null)}>Cancel</button>
              <button className="mst-btn mst-btn-primary" type="button" onClick={customOpen === 'size' ? addCustomSize : addCustomColor}>
                Add
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductPage;
