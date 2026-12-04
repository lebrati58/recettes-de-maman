import type { Ingredient, Recipe } from './api';

export const UNITS = ['', 'g', 'kg', 'ml', 'cl', 'l', 'c. à soupe', 'c. à café', 'pincée', 'verre', 'gousse', 'botte', 'tête', 'sachet', 'pièce'];

const FRAC: Record<number, string> = { 0.25: '¼', 0.5: '½', 0.75: '¾', 0.33: '⅓', 0.67: '⅔' };

export function fmtQty(q: number): string {
  if (!isFinite(q) || q <= 0) return '';
  if (q >= 20) return String(Math.round(q));
  if (q >= 3) {
    const r = Math.round(q * 2) / 2;
    return r % 1 ? `${Math.floor(r)} ½` : String(r);
  }
  const r = Math.round(q * 4) / 4;
  if (r <= 0) return String(Math.round(q * 10) / 10);
  const whole = Math.floor(r);
  const frac = Math.round((r - whole) * 100) / 100;
  const f = FRAC[frac];
  if (!frac) return String(whole);
  return whole ? `${whole} ${f}` : f;
}

/** Convertit g en kg et ml en l quand c'est plus lisible. */
export function niceUnit(qty: number, unit: string): { qty: number; unit: string } {
  if (unit === 'g' && qty >= 1000) return { qty: qty / 1000, unit: 'kg' };
  if (unit === 'kg' && qty < 1) return { qty: qty * 1000, unit: 'g' };
  if (unit === 'ml' && qty >= 1000) return { qty: qty / 1000, unit: 'l' };
  if (unit === 'l' && qty < 1) return { qty: qty * 1000, unit: 'ml' };
  if (unit === 'cl' && qty >= 100) return { qty: qty / 100, unit: 'l' };
  return { qty, unit };
}

export function fmtIngredient(qty: number, unit: string): string {
  const n = niceUnit(qty, unit);
  const q = fmtQty(n.qty);
  const u = n.unit;
  if (!q) return u;
  if (!u) return q;
  return `${q} ${u}`;
}

/** Quantité pour un nombre de personnes donné (règle de trois). */
export function scaleQty(qty: number, baseServings: number, target: number): number {
  return (qty * target) / Math.max(1, baseServings);
}

export function strip(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function singular(s: string): string {
  return s
    .split(' ')
    .map((w) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w))
    .join(' ');
}

export interface ShopLine {
  name: string;
  qty: number;
  unit: string;
  from: string[];
}

/** Liste de courses consolidée : ingrédients identiques regroupés, unités compatibles additionnées (g/kg, ml/cl/l). */
export function consolidate(items: { recipe: Recipe; guests: number }[]): ShopLine[] {
  const map = new Map<string, ShopLine>();
  for (const { recipe, guests } of items) {
    for (const ing of recipe.ingredients) {
      let qty = scaleQty(ing.qty, recipe.servings, guests);
      let unit = ing.unit || '';
      if (unit === 'kg') { qty *= 1000; unit = 'g'; }
      if (unit === 'l') { qty *= 1000; unit = 'ml'; }
      if (unit === 'cl') { qty *= 10; unit = 'ml'; }
      const key = `${singular(strip(ing.name))}|${unit}`;
      const cur = map.get(key);
      if (cur) {
        cur.qty += qty;
        if (!cur.from.includes(recipe.title)) cur.from.push(recipe.title);
      } else {
        map.set(key, { name: ing.name, qty, unit, from: [recipe.title] });
      }
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

export function ingredientsToText(ings: Ingredient[], base: number, target: number): string {
  return ings.map((i) => `• ${fmtIngredient(scaleQty(i.qty, base, target), i.unit)} ${i.name}`.replace('•  ', '• ')).join('\n');
}

export function totalMin(r: Pick<Recipe, 'prep_min' | 'cook_min'>): string {
  const t = (r.prep_min || 0) + (r.cook_min || 0);
  if (!t) return '';
  if (t < 60) return `${t} min`;
  const h = Math.floor(t / 60);
  const m = t % 60;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}
export function fmtMin(m: number): string {
  if (!m) return '–';
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`;
}
