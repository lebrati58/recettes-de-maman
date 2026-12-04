import type { Ingredient, Step } from './api';

const NUM_WORDS: Record<string, number> = {
  un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, douze: 12,
  demi: 0.5, demie: 0.5, quart: 0.25,
};

const UNIT_MAP: [RegExp, string][] = [
  [/^(kilos?|kg)$/i, 'kg'],
  [/^(grammes?|gr?)$/i, 'g'],
  [/^(litres?|l)$/i, 'l'],
  [/^(millilitres?|ml)$/i, 'ml'],
  [/^(centilitres?|cl)$/i, 'cl'],
  [/^(cuill[eè]res?)$/i, 'c. à soupe'],
  [/^(pinc[ée]es?)$/i, 'pincée'],
  [/^(verres?)$/i, 'verre'],
  [/^(gousses?)$/i, 'gousse'],
  [/^(bottes?|bouquets?)$/i, 'botte'],
  [/^(sachets?)$/i, 'sachet'],
  [/^(t[êe]tes?)$/i, 'tête'],
];

export interface Parsed {
  title: string;
  servings: number;
  ingredients: Ingredient[];
  steps: Step[];
  tips: string;
}

function toNumber(s: string): number | null {
  const t = s.toLowerCase().replace(',', '.');
  if (/^\d+(\.\d+)?$/.test(t)) return parseFloat(t);
  if (t in NUM_WORDS) return NUM_WORDS[t];
  return null;
}

function parseIngredient(chunk: string, i: number): Ingredient | null {
  let t = chunk.trim().replace(/^(et|puis|avec|ensuite)\s+/i, '').replace(/[.;]+$/, '');
  if (t.length < 2) return null;
  const words = t.split(/\s+/);
  let qty = 0;
  let idx = 0;
  const first = toNumber(words[0]);
  if (first !== null) {
    qty = first;
    idx = 1;
    if (words[1] && /^(et)$/i.test(words[1]) && words[2] && /^demi/.test(words[2])) {
      qty += 0.5;
      idx = 3;
    }
  }
  let unit = '';
  if (idx > 0 && words[idx]) {
    let w = words[idx];
    // « 2 cuillères à café »
    if (/^cuill[eè]res?$/i.test(w) && /caf[ée]/i.test(words.slice(idx, idx + 4).join(' '))) {
      unit = 'c. à café';
      idx += words.slice(idx, idx + 4).join(' ').match(/^cuill[eè]res?\s+à\s+caf[ée]/i) ? 4 : 2;
    } else if (/^cuill[eè]res?$/i.test(w)) {
      unit = 'c. à soupe';
      idx += words.slice(idx, idx + 4).join(' ').match(/^cuill[eè]res?\s+à\s+soupe/i) ? 4 : 1;
    } else {
      const hit = UNIT_MAP.find(([re]) => re.test(w));
      if (hit) {
        unit = hit[1];
        idx += 1;
      }
    }
  }
  let name = words.slice(idx).join(' ').replace(/^(de |d'|du |des |de la |de l')/i, '').trim();
  name = name.replace(/^d'/i, '');
  if (!name) return null;
  name = name.charAt(0).toUpperCase() + name.slice(1);
  return { id: `i${i + 1}`, name, qty, unit };
}

/**
 * Transforme une dictée en fiche recette, sans intelligence artificielle.
 * Le résultat est toujours montré à maman pour validation avant enregistrement.
 */
export function parseDictation(raw: string): Parsed {
  const text = raw.replace(/\s+/g, ' ').trim();
  let title = '';
  const mt = text.match(/(?:recette (?:de|du|des|d'|de la|de l')\s*)([^.,]{2,50})/i);
  if (mt) title = mt[1].trim();
  if (!title) title = (text.split(/[.!?]/)[0] || '').split(' ').slice(0, 5).join(' ');
  title = title.charAt(0).toUpperCase() + title.slice(1);

  let servings = 4;
  const ms = text.match(/pour (\d{1,2}) (?:personnes?|couverts?|convives?|gens)/i);
  if (ms) servings = Math.min(50, Math.max(1, parseInt(ms[1], 10)));

  const lower = text.toLowerCase();
  const iStart = lower.search(/ingr[ée]dients?/);
  const prepMarkers = [/pr[ée]paration/, /on commence/, /d'abord/, /pour (?:la |le )?pr[ée]parer/, /alors on/, /[ée]tape/];
  let iEnd = -1;
  for (const m of prepMarkers) {
    const p = lower.slice(iStart >= 0 ? iStart : 0).search(m);
    if (p >= 0) {
      const abs = (iStart >= 0 ? iStart : 0) + p;
      if (abs > (iStart >= 0 ? iStart : 0) + 8 && (iEnd < 0 || abs < iEnd)) iEnd = abs;
    }
  }

  let ingText = '';
  let stepText = text;
  if (iStart >= 0) {
    const after = text.slice(iStart).replace(/^ingr[ée]dients?\s*:?\s*/i, '');
    if (iEnd >= 0) {
      ingText = text.slice(iStart, iEnd).replace(/^ingr[ée]dients?\s*:?\s*/i, '');
      stepText = text.slice(iEnd);
    } else {
      ingText = after;
      stepText = '';
    }
  }
  const ingredients = ingText
    .split(/[,;]|\bpuis\b|\bet (?=\d|un |une |deux |trois |quatre |cinq |demi)/i)
    .map((c, i) => parseIngredient(c, i))
    .filter((x): x is Ingredient => !!x);

  const sentences = stepText
    .replace(/^pr[ée]paration\s*:?\s*/i, '')
    .split(/(?<=[.!?])\s+|\b(?:ensuite|puis|après|enfin|alors)\b[ ,]*/i)
    .map((s) => s.trim().replace(/^[,;:.\s]+/, ''))
    .filter((s) => s.length > 6);
  const steps: Step[] = sentences.map((s) => {
    const tm = s.match(/(\d+)\s*(minutes?|min|heures?|h)\b/i);
    let timer: number | null = null;
    if (tm) {
      const n = parseInt(tm[1], 10);
      timer = /^h/i.test(tm[2]) ? n * 60 : n;
    }
    return { text: s.charAt(0).toUpperCase() + s.slice(1), timer_min: timer };
  });

  return { title, servings, ingredients, steps, tips: '' };
}
