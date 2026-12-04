'use client';
import Link from 'next/link';
import { Guard } from '@/components/Shell';
import { useStore } from '@/components/Store';

export default function Page() {
  return (
    <Guard>
      <Inner />
    </Guard>
  );
}

function Inner() {
  const { recipes, who } = useStore();
  const items = recipes.filter(
    (r) => r.status === 'published' && (r.validated || r.origin !== 'reference') && (r.tips.trim() || r.audio_url || r.memory.trim()),
  );
  return (
    <div className="stack">
      <h1>🤫 Les secrets de maman</h1>
      <p className="big muted">Ses astuces, ses souvenirs et sa voix, plat après plat.</p>
      {items.length === 0 && (
        <div className="notice">
          {who?.role === 'maman' ? (
            <>
              Rien ici pour l'instant. Ouvrez une de vos recettes, appuyez sur « Modifier » puis ajoutez une astuce, un souvenir ou un message audio. <Link href="/maman">Aller à mon espace</Link>
            </>
          ) : (
            "Maman n'a pas encore ajouté ses secrets. Ils apparaîtront ici dès qu'elle aura validé ses recettes."
          )}
        </div>
      )}
      {items.map((r) => (
        <div key={r.id} className="card">
          <h2>
            <Link href={`/recette/${r.id}`} style={{ textDecoration: 'none' }}>
              {r.title}
            </Link>
          </h2>
          {r.tips && <div className="tip">💡 {r.tips}</div>}
          {r.memory && (
            <div className="memory" style={{ marginTop: 10 }}>
              💛 {r.memory}
            </div>
          )}
          {r.audio_url && <audio controls src={r.audio_url} />}
        </div>
      ))}
    </div>
  );
}
