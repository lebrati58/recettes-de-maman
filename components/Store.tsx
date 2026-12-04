'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { rpc, type Category, type Recipe, type Who } from '@/lib/api';

interface StoreValue {
  ready: boolean;
  token: string;
  who: Who | null;
  recipes: Recipe[];
  categories: Category[];
  favs: string[];
  offline: boolean;
  login: (t: string) => Promise<boolean>;
  logout: () => void;
  refresh: () => Promise<void>;
  toggleFav: (id: string) => Promise<void>;
}

const Ctx = createContext<StoreValue>(null as unknown as StoreValue);
export const useStore = () => useContext(Ctx);

const LS = 'rdm_token';
const CACHE = 'rdm_cache_v1';

export function StoreProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState('');
  const [ready, setReady] = useState(false);
  const [who, setWho] = useState<Who | null>(null);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [favs, setFavs] = useState<string[]>([]);
  const [offline, setOffline] = useState(false);

  const load = useCallback(async (t: string) => {
    if (!t) {
      setWho(null);
      setRecipes([]);
      setReady(true);
      return;
    }
    try {
      const w = await rpc<Who | null>('r_whoami', { p_token: t });
      if (!w) {
        localStorage.removeItem(LS);
        setToken('');
        setWho(null);
        setRecipes([]);
        setReady(true);
        return;
      }
      const [r, c, f] = await Promise.all([
        rpc<Recipe[]>('r_list', { p_token: t }),
        rpc<Category[]>('r_categories', { p_token: t }),
        rpc<string[]>('r_fav_list', { p_token: t }),
      ]);
      setWho(w);
      setRecipes(r);
      setCategories(c);
      setFavs(f);
      setOffline(false);
      try {
        localStorage.setItem(CACHE, JSON.stringify({ w, r, c, f }));
      } catch {}
    } catch {
      // Hors connexion : on affiche la dernière version enregistrée sur le téléphone.
      try {
        const raw = localStorage.getItem(CACHE);
        if (raw) {
          const j = JSON.parse(raw);
          setWho(j.w);
          setRecipes(j.r);
          setCategories(j.c);
          setFavs(j.f);
          setOffline(true);
        }
      } catch {}
    }
    setReady(true);
  }, []);

  useEffect(() => {
    let t = '';
    try {
      t = localStorage.getItem(LS) || '';
    } catch {}
    setToken(t);
    load(t);
  }, [load]);

  const login = useCallback(
    async (t: string) => {
      const clean = t.trim();
      const w = await rpc<Who | null>('r_whoami', { p_token: clean }).catch(() => null);
      if (!w) return false;
      try {
        localStorage.setItem(LS, clean);
      } catch {}
      setToken(clean);
      await load(clean);
      return true;
    },
    [load],
  );

  const logout = useCallback(() => {
    try {
      localStorage.removeItem(LS);
      localStorage.removeItem(CACHE);
    } catch {}
    setToken('');
    setWho(null);
    setRecipes([]);
  }, []);

  const refresh = useCallback(() => load(token), [load, token]);

  const toggleFav = useCallback(
    async (id: string) => {
      setFavs((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));
      try {
        await rpc('r_fav_toggle', { p_token: token, p_recipe: id });
      } catch {
        const f = await rpc<string[]>('r_fav_list', { p_token: token }).catch(() => null);
        if (f) setFavs(f);
      }
    },
    [token],
  );

  const value = useMemo(
    () => ({ ready, token, who, recipes, categories, favs, offline, login, logout, refresh, toggleFav }),
    [ready, token, who, recipes, categories, favs, offline, login, logout, refresh, toggleFav],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
