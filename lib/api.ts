// Accès à Supabase : toutes les opérations passent par des fonctions SQL sécurisées
// qui vérifient le lien personnel (jeton) de la personne. Aucune table n'est lisible directement.

export type Role = 'maman' | 'famille' | 'invite';

export interface Ingredient {
  id: string;
  name: string;
  qty: number;
  unit: string;
}
export interface Step {
  text: string;
  timer_min: number | null;
}
export interface Recipe {
  id: string;
  title: string;
  category_id: string | null;
  cuisine: string;
  intro: string;
  photo_url: string | null;
  servings: number;
  prep_min: number;
  cook_min: number;
  difficulty: number;
  kosher: 'Bassari' | 'Halavi' | 'Parvé';
  ingredients: Ingredient[];
  steps: Step[];
  tips: string;
  variants: string;
  memory: string;
  audio_url: string | null;
  video_url: string | null;
  origin: 'reference' | 'maman' | 'famille';
  validated: boolean;
  is_shared: boolean;
  share_code: string;
  status: 'published' | 'proposal' | 'archived';
  proposed_by_name: string | null;
  updated_at: string;
}
export interface Category {
  id: string;
  slug: string;
  name: string;
  cuisine: string;
  emoji: string;
  sort: number;
}
export interface Who {
  role: Role;
  name: string;
  id: string;
}
export interface Menu {
  id: string;
  name: string;
  occasion: string;
  guests: number;
  items: { recipe_id: string }[];
}
export interface Version {
  id: string;
  note: string | null;
  created_at: string;
  snapshot: Recipe;
}
export interface AccessRow {
  id: string;
  role: Role;
  name: string;
  revoked: boolean;
  created_at: string;
}

const BASE = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://evvutvnfmbhdxeyzmknv.supabase.co';
// Clé publique (anon) : elle ne donne accès à rien sans jeton valide.
const KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV2dnV0dm5mbWJoZHhleXpta252Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIyNjU0OTcsImV4cCI6MjEwNzg0MTQ5N30.zXLJy0oBmpUMSgKAQOqScdLwFl36vkxSxtJTZ6vmrBQ';

export async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const r = await fetch(`${BASE}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    throw new Error(e.message || 'Une erreur est survenue');
  }
  return r.json();
}

export async function uploadFile(token: string, file: Blob, kind: 'photo' | 'audio' | 'video'): Promise<string> {
  const fd = new FormData();
  const name = (file as File).name || 'fichier';
  fd.append('file', file, name);
  fd.append('kind', kind);
  const r = await fetch(`${BASE}/functions/v1/recettes-upload`, {
    method: 'POST',
    headers: { 'x-recettes-token': token },
    body: fd,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Le fichier n'a pas pu être envoyé");
  return j.url as string;
}

/** Réduit une photo de téléphone (souvent 5 à 10 Mo) avant de l'envoyer. */
export async function compressImage(file: File, maxSide = 1600, quality = 0.85): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('x'))), 'image/jpeg', quality));
  } catch {
    return file;
  }
}
