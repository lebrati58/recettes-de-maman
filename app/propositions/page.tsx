'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Guard } from '@/components/Shell';
import { Editor } from '@/components/Editor';
import { useStore } from '@/components/Store';

export default function Page() {
  return (
    <Guard role="famille">
      <Inner />
    </Guard>
  );
}

function Inner() {
  const { recipes, who } = useStore();
  const [adding, setAdding] = useState(false);
  const mine = recipes.filter((r) => r.status === 'proposal');
  if (adding) return <Editor mode="proposal" />;
  return (
    <div className="stack">
      <h1>💡 Proposer une recette</h1>
      <p className="big">Vous avez une recette de famille, un plat que vous aimez ? Envoyez-la à maman : elle la relira avant de l'ajouter au livre.</p>
      <button className="btn" onClick={() => setAdding(true)}>
        ➕ Proposer une recette
      </button>
      <div className="card">
        <h2>{who?.role === 'maman' ? 'Propositions reçues' : 'Mes propositions en attente'}</h2>
        {mine.length === 0 ? (
          <p className="empty">Aucune proposition pour l'instant.</p>
        ) : (
          mine.map((r) => (
            <p key={r.id}>
              <Link href={`/recette/${r.id}`}>{r.title}</Link> <span className="muted small">· en attente de maman</span>
            </p>
          ))
        )}
      </div>
    </div>
  );
}
