import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { masterApi, masterData, masterError } from '../../../api/master/master-api-service';
import { inventoryApi, invData, invError } from '../../../api/inventory/inventory-api-service';
import { FOOTWEAR_COLORS, FOOTWEAR_SIZES, variantText } from '../master/productVariant';
import { useHeadings } from '../master/useHeadings';

type Named = { id: number; name: string };
type Unit = { id: number; name: string };
type VariantRow = { key: number; size: string; color: string };

export type PurchaseProduct = {
  id: number;
  name: string;
  code?: string;
  cost: number;
  mrp: number;
  gst: number;
  unitName?: string;
  convertionUnit?: string;
  convertionCalculation?: number;
  batchId?: number;
  size?: string;
  color?: string;
  variants?: { id?: number; size?: string; color?: string; stock?: number; mrp?: number; cost?: number }[];
};

type Props = {
  initialName?: string;
  onClose: () => void;
  onCreated: (product: PurchaseProduct) => void;
};

const defaultBrandId = (brands: Named[]) => {
  const other = brands.find((b) => /other/i.test(b.name));
  return other ? String(other.id) : '';
};

const defaultUnitId = (units: Unit[]) => {
  const nos = units.find((u) => /^(nos|pcs)$/i.test(u.name));
  return nos ? String(nos.id) : '';
};

const PurchaseNewProductModal: React.FC<Props> = ({ initialName, onClose, onCreated }) => {
  const heads = useHeadings();
  const [lookups, setLookups] = useState<{ categories: Named[]; brands: Named[]; units: Unit[] }>({
    categories: [],
    brands: [],
    units: [],
  });
  const [categoryId, setCategoryId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [unitId, setUnitId] = useState('');
  const [name, setName] = useState(initialName?.trim() || '');
  const [code, setCode] = useState('');
  const [gst, setGst] = useState('0');
  const [cost, setCost] = useState('');
  const [mrp, setMrp] = useState('');
  const [sizePick, setSizePick] = useState<string[]>([]);
  const [colorPick, setColorPick] = useState<string[]>([]);
  const [variants, setVariants] = useState<VariantRow[]>([]);
  const [variantKey, setVariantKey] = useState(1);
  const [customOpen, setCustomOpen] = useState<'size' | 'color' | null>(null);
  const [customValue, setCustomValue] = useState('');
  const [busy, setBusy] = useState(false);

  const extraSizes = useMemo(
    () => Array.from(new Set([...sizePick, ...variants.map((v) => v.size)].filter((size) => size && !FOOTWEAR_SIZES.includes(size)))),
    [sizePick, variants]
  );
  const extraColors = useMemo(
    () => Array.from(new Set([...colorPick, ...variants.map((v) => v.color)].filter((color) => color && !FOOTWEAR_COLORS.includes(color)))),
    [colorPick, variants]
  );

  useEffect(() => {
    masterApi.lookups().then((res) => {
      const data = masterData<any>(res);
      const next = {
        categories: data.categories || [],
        brands: data.brands || [],
        units: data.units || [],
      };
      setLookups(next);
      setBrandId((prev) => prev || defaultBrandId(next.brands));
      setUnitId((prev) => prev || defaultUnitId(next.units));
    }).catch((err) => toast.error(masterError(err, 'Could not load lookups')));
  }, []);

  const toggleChip = (value: string, list: string[], setList: (next: string[]) => void) => {
    setList(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  };

  const addCustom = () => {
    const value = customValue.trim();
    if (!value) {
      toast.warning(customOpen === 'color' ? 'Enter a colour' : 'Enter a size');
      return;
    }
    if (customOpen === 'size' && !sizePick.includes(value)) setSizePick([...sizePick, value]);
    if (customOpen === 'color' && !colorPick.includes(value)) setColorPick([...colorPick, value]);
    setCustomValue('');
    setCustomOpen(null);
  };

  const addPickedVariants = () => {
    if (sizePick.length === 0 || colorPick.length === 0) {
      toast.warning('Select at least one size and one colour');
      return;
    }
    const existing = new Set(variants.map((row) => `${row.size}|${row.color}`));
    const fresh: VariantRow[] = [];
    let key = variantKey;
    sizePick.forEach((size) => {
      colorPick.forEach((color) => {
        if (existing.has(`${size}|${color}`)) return;
        fresh.push({ key, size, color });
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

  const save = async () => {
    if (!categoryId || !brandId || !name.trim() || !unitId || cost === '' || mrp === '') {
      toast.warning('Please fill the required product fields');
      return;
    }
    const cleaned = variants.filter((v) => v.size.trim() || v.color.trim());
    const seen = new Set<string>();
    for (const v of cleaned) {
      if (!v.size.trim() || !v.color.trim()) {
        toast.warning('Each variant needs both size and colour');
        return;
      }
      const key = `${v.size.trim().toLowerCase()}|${v.color.trim().toLowerCase()}`;
      if (seen.has(key)) {
        toast.warning(`Duplicate size/colour: ${variantText(v.size, v.color)}`);
        return;
      }
      seen.add(key);
    }
    setBusy(true);
    try {
      const saved = masterData<number | boolean>(await masterApi.saveProduct({
        name: name.trim(),
        code,
        categoryId: Number(categoryId),
        brandId: Number(brandId),
        unitId: Number(unitId),
        cost: Number(cost),
        mrp: Number(mrp),
        gst: Number(gst),
        stock: 0,
        commission: 0,
        discType: 0,
        discount: 0,
        variants: cleaned.map((v) => ({
          size: v.size.trim(),
          color: v.color.trim(),
          stock: 0,
        })),
      }));
      let product: PurchaseProduct | null = null;
      if (typeof saved === 'number' && saved > 0) {
        product = invData<PurchaseProduct | null>(await inventoryApi.productById(saved));
      }
      if (!product?.id) {
        product = invData<PurchaseProduct | null>(await inventoryApi.productByName(name.trim()));
      }
      if (!product?.id) {
        toast.error('Product saved, but could not load it');
        return;
      }
      toast.success('Product added');
      onCreated(product);
    } catch (err) {
      toast.error(masterError(err, invError(err, 'Could not add product')));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pos-modal-back" onClick={onClose}>
      <div className="pos-modal pos-save-modal pos-purchase-new-modal" onClick={(e) => e.stopPropagation()}>
        <div className="pos-save-head">
          <h4>New product</h4>
          <button className="pos-btn pos-btn-outline" type="button" onClick={onClose}>Close</button>
        </div>
        <div className="pos-save-body">
          <div className="mst-form">
            <div className="mst-fg">
              <label>{heads.head1} <span className="req">*</span></label>
              <select className="mst-sel" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                <option value="">Select {heads.head1}</option>
                {lookups.categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="mst-fg">
              <label>{heads.head2} <span className="req">*</span></label>
              <select className="mst-sel" value={brandId} onChange={(e) => setBrandId(e.target.value)}>
                <option value="">Select {heads.head2}</option>
                {lookups.brands.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div className="mst-fg span-2">
              <label>{heads.head3} Name <span className="req">*</span></label>
              <input className="mst-inp" autoFocus value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="mst-fg">
              <label>Article no/code</label>
              <input className="mst-inp" value={code} onChange={(e) => setCode(e.target.value)} />
            </div>
            <div className="mst-fg">
              <label>Unit <span className="req">*</span></label>
              <select className="mst-sel" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
                <option value="">Select unit</option>
                {lookups.units.map((u) => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            </div>
            <div className="mst-fg">
              <label>Cost <span className="req">*</span></label>
              <input className="mst-inp" type="number" min="0" step="0.001" value={cost} onChange={(e) => setCost(e.target.value)} />
            </div>
            <div className="mst-fg">
              <label>MRP <span className="req">*</span></label>
              <input className="mst-inp" type="number" min="0" step="0.001" value={mrp} onChange={(e) => setMrp(e.target.value)} />
            </div>
            <div className="mst-fg">
              <label>GST %</label>
              <select className="mst-sel" value={gst} onChange={(e) => setGst(e.target.value)}>
                <option value="0">0%</option>
                <option value="5">5%</option>
                <option value="12">12%</option>
                <option value="18">18%</option>
                <option value="28">28%</option>
              </select>
            </div>
          </div>
          <div className="mst-variant-box">
            <div className="mst-variant-head">
              <strong>Size &amp; colour</strong>
              <span className="mst-note">Add combinations here. Purchase quantity becomes stock.</span>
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
                <button className="mst-chip mst-chip-custom" type="button" onClick={() => { setCustomValue(''); setCustomOpen('size'); }}>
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
                <button className="mst-chip mst-chip-custom" type="button" onClick={() => { setCustomValue(''); setCustomOpen('color'); }}>
                  Custom colour
                </button>
              </div>
            </div>
            {customOpen && (
              <div className="mst-chip-add">
                <input
                  className="mst-inp"
                  autoFocus
                  placeholder={customOpen === 'size' ? 'e.g. 8.5 UK' : 'e.g. Maroon'}
                  value={customValue}
                  onChange={(e) => setCustomValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustom();
                    }
                    if (e.key === 'Escape') setCustomOpen(null);
                  }}
                />
                <button className="mst-btn mst-btn-primary" type="button" onClick={addCustom}>Add</button>
                <button className="mst-btn mst-btn-outline" type="button" onClick={() => setCustomOpen(null)}>Cancel</button>
              </div>
            )}
            <div className="mst-chip-add">
              <button className="mst-btn mst-btn-primary" type="button" onClick={addPickedVariants}>
                Add sizes × colours
              </button>
              {(sizePick.length > 0 || colorPick.length > 0) && (
                <span className="mst-note">
                  {sizePick.length} size{sizePick.length === 1 ? '' : 's'} × {colorPick.length} colour{colorPick.length === 1 ? '' : 's'}
                  {sizePick.length > 0 && colorPick.length > 0 ? ` = ${sizePick.length * colorPick.length}` : ''}
                </span>
              )}
            </div>
            {variants.length > 0 && (
              <div className="mst-table-wrap" style={{ maxHeight: 180 }}>
                <table className="mst-table">
                  <thead>
                    <tr>
                      <th>Size</th>
                      <th>Colour</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {variants.map((row) => (
                      <tr key={row.key}>
                        <td>{row.size}</td>
                        <td>{row.color}</td>
                        <td>
                          <button className="mst-icon-btn danger" type="button" onClick={() => setVariants((prev) => prev.filter((v) => v.key !== row.key))}>
                            <i className="fas fa-trash" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
        <div className="pos-save-footer">
          <span className="mst-note">Opens Add Item after save so you can enter purchase qty.</span>
          <div className="pos-acts pos-acts-end">
            <button className="pos-btn pos-btn-outline" type="button" disabled={busy} onClick={onClose}>Cancel</button>
            <button className="pos-btn" type="button" disabled={busy} onClick={() => void save()}>
              <i className="fas fa-plus" /> Save product
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PurchaseNewProductModal;
