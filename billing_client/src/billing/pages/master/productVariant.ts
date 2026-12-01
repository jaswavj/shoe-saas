export type ProductVariant = {
  id?: number;
  size?: string;
  color?: string;
  stock?: number;
  mrp?: number;
  cost?: number;
};

export const FOOTWEAR_SIZES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13'];
export const FOOTWEAR_COLORS = ['Black', 'White', 'Brown', 'Tan', 'Red', 'Blue', 'Navy', 'Grey', 'Beige', 'Green', 'Gold', 'Silver', 'Multi'];

export const variantText = (size?: string, color?: string) => {
  const s = (size || '').trim();
  const c = (color || '').trim();
  if (s && c) return `${s} / ${c}`;
  return s || c;
};

export const productLabel = (name: string, size?: string, color?: string) => {
  const v = variantText(size, color);
  return v ? `${name} (${v})` : name;
};

export const hasSizedVariants = (variants?: ProductVariant[] | null) =>
  (variants || []).some((v) => (v.size || '').trim() || (v.color || '').trim());

export const uniqueSizes = (variants?: ProductVariant[] | null) =>
  Array.from(new Set((variants || []).map((v) => (v.size || '').trim()).filter(Boolean)));

export const uniqueColors = (variants?: ProductVariant[] | null) =>
  Array.from(new Set((variants || []).map((v) => (v.color || '').trim()).filter(Boolean)));

export const colorsForSize = (variants: ProductVariant[] | undefined, size: string) =>
  (variants || []).filter((v) => (v.size || '').trim() === size);

export const findVariant = (variants: ProductVariant[] | undefined, size: string, color: string) =>
  (variants || []).find((v) => (v.size || '').trim() === size && (v.color || '').trim() === color);
