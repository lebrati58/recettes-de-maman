'use client';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { rpc, type Recipe } from '@/lib/api';
import { RecipeView } from '@/components/RecipeView';

// Page publique d'une recette que maman a choisi de partager (aucun code nécessaire).
export default function Shared() {
  const { code } = useParams<{ code: string }>();
  const [r, setR] = useState<Recipe | null | undefined>(undefined);
  useEffect(() => {
    rpc<Recipe | null>('r_get_shared', { p_code: code })
      .then(setR)
      .catch(() => setR(null));
  }, [code]);
  if (r === undefined) return <p className="center big muted">Chargement…</p>;
  if (!r)
    return (
      <div className="card center">
        <p className="big">Cette recette n'est plus partagée.</p>
        <Link className="btn" href="/">
          Ouvrir Les Recettes de Maman
        </Link>
      </div>
    );
  return (
    <>
      <RecipeView r={r} publicView />
      <p className="center no-print" style={{ marginTop: 20 }}>
        <Link href="/">Les Recettes de Maman</Link>
      </p>
    </>
  );
}
