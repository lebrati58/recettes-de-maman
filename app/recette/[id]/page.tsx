'use client';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Guard } from '@/components/Shell';
import { RecipeView } from '@/components/RecipeView';
import { useStore } from '@/components/Store';

export default function Page() {
  return (
    <Guard>
      <Inner />
    </Guard>
  );
}

function Inner() {
  const { id } = useParams<{ id: string }>();
  const { recipes } = useStore();
  const r = recipes.find((x) => x.id === id);
  if (!r)
    return (
      <div className="card center">
        <p className="big">Recette introuvable.</p>
        <Link className="btn" href="/">
          Retour aux recettes
        </Link>
      </div>
    );
  return (
    <>
      <p className="no-print">
        <Link href="/">← Toutes les recettes</Link>
      </p>
      <RecipeView r={r} />
    </>
  );
}
