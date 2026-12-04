'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Guard } from '@/components/Shell';
import { RecipeCard } from '@/components/RecipeCard';
import { useStore } from '@/components/Store';
import { strip } from '@/lib/units';

const CUISINES = ['Toutes', 'Judéo-tunisienne', 'Israélienne', 'Française', 'Italienne', 'Internationale'];

export default function Home() {
  return (
    <Guard>
      <HomeInner />
    </Guard>
  );
}

function HomeInner() {
  const { recipes, categories, favs, who } = useStore();
  const [q, setQ] = useState('');
  const [cuisine, setCuisine] = useState('Toutes');
  const [onlyFav, setOnlyFav] = useState(false);
  const [onlyMaman, setOnlyMaman] = useState(false);

  const published = recipes.filter((r) => r.status === 'published');
  const proposals = recipes.filter((r) => r.status === 'proposal').length;
  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const list = published.filter((r) => {
    if (onlyFav && !favs.includes(r.id)) return false;
    if (onlyMaman && !(r.validated || r.origin === 'maman')) return false;
    if (cuisine !== 'Toutes' && r.cuisine !== cuisine) return false;
    if (q) {
      const hay = strip(`${r.title} ${r.ingredients.map((i) => i.name).join(' ')}`);
      return strip(q)
        .split(' ')
        .every((w) => hay.includes(w));
    }
    return true;
  });

  const groups = categories
    .map((c) => ({ c, items: list.filter((r) => r.category_id === c.id) }))
    .filter((g) => g.items.length);
  const orphan = list.filter((r) => !r.category_id || !catById.has(r.category_id));

  return (
    <div>
      <h1>Bonjour{who && who.role !== 'invite' ? ` ${who.name}` : ''} 👋</h1>
      <p className="muted">Que voulez-vous cuisiner aujourd'hui ?</p>

      {who?.role === 'maman' && (
        <div className="row" style={{ margin: '10px 0 14px' }}>
          <Link className="btn" href="/maman/recette/nouvelle">
            ➕ Ajouter une recette
          </Link>
          {proposals > 0 && (
            <Link className="btn blue" href="/maman">
              💡 {proposals} proposition{proposals > 1 ? 's' : ''} à regarder
            </Link>
          )}
        </div>
      )}

      <input type="search" placeholder="🔍 Chercher une recette ou un ingrédient" value={q} onChange={(e) => setQ(e.target.value)} />

      <div className="chips">
        {CUISINES.map((c) => (
          <button key={c} className={`chip ${cuisine === c ? 'on' : ''}`} onClick={() => setCuisine(c)}>
            {c}
          </button>
        ))}
      </div>
      <div className="chips">
        <button className={`chip ${onlyFav ? 'on' : ''}`} onClick={() => setOnlyFav(!onlyFav)}>
          ❤️ Mes favoris
        </button>
        <button className={`chip ${onlyMaman ? 'on' : ''}`} onClick={() => setOnlyMaman(!onlyMaman)}>
          ⭐ Les véritables recettes de maman
        </button>
      </div>

      {onlyMaman && list.length === 0 && (
        <div className="notice">
          Cette collection se remplira au fur et à mesure que maman validera ou ajoutera ses recettes.
        </div>
      )}

      {groups.map(({ c, items }) => (
        <section key={c.id}>
          <div className="cat-title">
            <span style={{ fontSize: '1.6rem' }}>{c.emoji}</span>
            <h2 style={{ margin: 0 }}>{c.name}</h2>
          </div>
          <div className="grid">
            {items.map((r) => (
              <RecipeCard key={r.id} r={r} cat={c} />
            ))}
          </div>
        </section>
      ))}
      {orphan.length > 0 && (
        <section>
          <div className="cat-title">
            <h2 style={{ margin: 0 }}>Autres recettes</h2>
          </div>
          <div className="grid">
            {orphan.map((r) => (
              <RecipeCard key={r.id} r={r} />
            ))}
          </div>
        </section>
      )}
      {list.length === 0 && !onlyMaman && <p className="center muted big">Aucune recette trouvée.</p>}
    </div>
  );
}
