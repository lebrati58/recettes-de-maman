'use client';
import { useEffect, useState } from 'react';
import { Guard, Ceramic } from '@/components/Shell';
import { useStore } from '@/components/Store';
import { fmtIngredient, fmtMin } from '@/lib/units';

export default function Page() {
  return (
    <Guard>
      <Inner />
    </Guard>
  );
}

function Inner() {
  const { recipes, categories } = useStore();
  const [dedic, setDedic] = useState('À mes enfants et petits-enfants,\npour que le goût de chez nous ne se perde jamais.');
  const [author, setAuthor] = useState('Maman');
  const [onlyMaman, setOnlyMaman] = useState(false);

  useEffect(() => {
    try {
      const d = localStorage.getItem('rdm_dedic');
      const a = localStorage.getItem('rdm_author');
      if (d) setDedic(d);
      if (a) setAuthor(a);
    } catch {}
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem('rdm_dedic', dedic);
      localStorage.setItem('rdm_author', author);
    } catch {}
  }, [dedic, author]);

  const list = recipes.filter((r) => r.status === 'published' && (!onlyMaman || r.validated || r.origin !== 'reference'));
  const groups = categories.map((c) => ({ c, items: list.filter((r) => r.category_id === c.id) })).filter((g) => g.items.length);

  return (
    <div className="book">
      <div className="no-print stack" style={{ marginBottom: 20 }}>
        <h1>📕 Le livre de cuisine de la famille</h1>
        <p className="big">Couverture, sommaire, photos et dédicace : tout est prêt à imprimer ou à enregistrer en PDF.</p>
        <div className="card">
          <label className="lbl">Dédicace</label>
          <textarea value={dedic} onChange={(e) => setDedic(e.target.value)} />
          <label className="lbl">Signé</label>
          <input type="text" value={author} onChange={(e) => setAuthor(e.target.value)} />
          <label className="check" style={{ borderBottom: 0 }}>
            <input type="checkbox" checked={onlyMaman} onChange={(e) => setOnlyMaman(e.target.checked)} />
            <span>Seulement les recettes validées par maman</span>
          </label>
        </div>
        <button className="btn" onClick={() => window.print()}>
          🖨️ Imprimer / Enregistrer en PDF ({list.length} recettes)
        </button>
        <p className="muted small">Sur téléphone : choisissez « Enregistrer au format PDF » dans la fenêtre d'impression.</p>
      </div>

      <section className="cover">
        <div style={{ fontSize: '4rem' }}>🍋</div>
        <h1>Les Recettes de Maman</h1>
        <p className="sub">De la Tunisie à notre table</p>
        <p style={{ marginTop: 40 }}>{author}</p>
      </section>

      <section className="dedic toc-page">{dedic}</section>

      <section className="toc-page toc">
        <h1>Sommaire</h1>
        {groups.map(({ c, items }) => (
          <div key={c.id} style={{ marginBottom: 14 }}>
            <h3>
              {c.emoji} {c.name}
            </h3>
            {items.map((r) => (
              <div key={r.id} style={{ display: 'flex', padding: '2px 0', borderBottom: '1px dotted #aaa' }}>
                <span>{r.title}</span>
              </div>
            ))}
          </div>
        ))}
      </section>

      {groups.map(({ c, items }) =>
        items.map((r) => (
          <section key={r.id} className="rec-page">
            <p className="muted small" style={{ margin: 0 }}>
              {c.emoji} {c.name}
            </p>
            <h1>{r.title}</h1>
            {r.photo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={r.photo_url} alt="" />
            ) : (
              <Ceramic emoji={c.emoji} seed={r.title.length} />
            )}
            <p style={{ margin: '8px 0' }}>
              <span className={`badge ${r.kosher}`}>{r.kosher}</span> · {r.servings} personnes · préparation {fmtMin(r.prep_min)} · cuisson {fmtMin(r.cook_min)}
            </p>
            <h3>Ingrédients</h3>
            <ul style={{ columns: 2, margin: 0 }}>
              {r.ingredients.map((i) => (
                <li key={i.id}>
                  {fmtIngredient(i.qty, i.unit)} {i.name}
                </li>
              ))}
            </ul>
            <h3 style={{ marginTop: 10 }}>Préparation</h3>
            <ol style={{ margin: 0, paddingLeft: 22 }}>
              {r.steps.map((s, k) => (
                <li key={k}>{s.text}</li>
              ))}
            </ol>
            {r.tips && (
              <div className="tip" style={{ marginTop: 10 }}>
                💡 {r.tips.replace(/^Astuce de référence : /, '')}
              </div>
            )}
            {r.memory && (
              <div className="memory" style={{ marginTop: 10 }}>
                💛 {r.memory}
              </div>
            )}
          </section>
        )),
      )}
    </div>
  );
}
