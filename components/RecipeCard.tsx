'use client';
import Link from 'next/link';
import type { Recipe, Category } from '@/lib/api';
import { totalMin } from '@/lib/units';
import { Ceramic } from './Shell';
import { useStore } from './Store';

export function RecipeCard({ r, cat, href }: { r: Recipe; cat?: Category; href?: string }) {
  const { favs, toggleFav } = useStore();
  const fav = favs.includes(r.id);
  const seed = r.title.length + (r.title.charCodeAt(0) || 0);
  return (
    <div className="rcard">
      <Link href={href || `/recette/${r.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
        {r.photo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="img" src={r.photo_url} alt={r.title} loading="lazy" />
        ) : (
          <Ceramic emoji={cat?.emoji || '🍽️'} seed={seed} />
        )}
        <div className="body">
          <div className="t">{r.title}</div>
          <div className="m">
            {totalMin(r) ? `${totalMin(r)} · ` : ''}
            {r.kosher}
            {r.status === 'proposal' ? ' · proposition' : ''}
          </div>
          {r.origin === 'reference' && !r.validated && <span className="badge ref">À valider</span>}
        </div>
      </Link>
      <button className="heart" aria-label={fav ? 'Retirer des favoris' : 'Ajouter aux favoris'} onClick={() => toggleFav(r.id)}>
        {fav ? '❤️' : '🤍'}
      </button>
    </div>
  );
}

export function Stars({ n }: { n: number }) {
  return <span aria-label={`Difficulté ${n} sur 3`}>{['Facile', 'Moyen', 'Difficile'][Math.max(0, Math.min(2, n - 1))]}</span>;
}
