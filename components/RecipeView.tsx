'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { rpc, type Recipe } from '@/lib/api';
import { fmtMin, fmtQty, ingredientsToText, niceUnit, scaleQty, totalMin } from '@/lib/units';
import { Ceramic } from './Shell';
import { Stars } from './RecipeCard';
import { useStore } from './Store';

export function RecipeView({ r, publicView = false }: { r: Recipe; publicView?: boolean }) {
  const { who, token, favs, toggleFav, categories, refresh } = useStore();
  const [n, setN] = useState(r.servings);
  const [temp, setTemp] = useState<Record<string, number>>({});
  const [editing, setEditing] = useState(false);
  const [msg, setMsg] = useState('');
  const isMaman = who?.role === 'maman' && !publicView;
  const cat = categories.find((c) => c.id === r.category_id);

  useEffect(() => {
    setN(r.servings);
    setTemp({});
  }, [r.id, r.servings]);

  const shown = useMemo(
    () =>
      r.ingredients.map((i) => {
        const base = scaleQty(i.qty, r.servings, n);
        const v = temp[i.id] ?? base;
        return { ...i, value: v, changed: temp[i.id] !== undefined };
      }),
    [r, n, temp],
  );

  function changeN(v: number) {
    setN(Math.max(1, Math.min(50, v)));
    setTemp({});
  }
  function flash(t: string) {
    setMsg(t);
    setTimeout(() => setMsg(''), 2600);
  }

  async function savePermanent() {
    if (!window.confirm(`Enregistrer ces quantités pour ${n} personnes comme nouvelle version de la recette ? L'ancienne version sera gardée dans l'historique.`)) return;
    try {
      await rpc('r_save', {
        p_token: token,
        p: { id: r.id, servings: n, ingredients: shown.map(({ id, name, unit, value }) => ({ id, name, unit, qty: Math.round(value * 100) / 100 })) },
        p_note: `Quantités enregistrées pour ${n} personnes`,
      });
      await refresh();
      setTemp({});
      setEditing(false);
      flash('Quantités enregistrées ✔');
    } catch (e) {
      flash((e as Error).message);
    }
  }

  async function shareWhatsApp() {
    let code = r.share_code;
    if (!r.is_shared) {
      if (!isMaman) return;
      try {
        await rpc('r_save', { p_token: token, p: { id: r.id, is_shared: true }, p_note: 'Recette partagée' });
        await refresh();
      } catch (e) {
        flash((e as Error).message);
        return;
      }
    }
    const link = `${window.location.origin}/p/${code}`;
    const text = `🍲 ${r.title}\n${ingredientsToText(r.ingredients, r.servings, n)}\n\nLa recette complète : ${link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  }

  const canShare = publicView || isMaman || r.is_shared;
  const seed = r.title.length + (r.title.charCodeAt(0) || 0);

  return (
    <article>
      {r.photo_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="hero" src={r.photo_url} alt={r.title} />
      ) : (
        <Ceramic emoji={cat?.emoji || '🍽️'} seed={seed} className="hero-ceramic" />
      )}
      <div className="row between" style={{ marginTop: 14 }}>
        <h1 style={{ margin: 0 }}>{r.title}</h1>
        {!publicView && who && (
          <button className="heart" style={{ position: 'static', background: '#fff', border: '2px solid #ecdcc0' }} onClick={() => toggleFav(r.id)} aria-label="Favori">
            {favs.includes(r.id) ? '❤️' : '🤍'}
          </button>
        )}
      </div>
      <div className="row" style={{ margin: '6px 0 10px' }}>
        <span className={`badge ${r.kosher}`}>{r.kosher}</span>
        {r.origin === 'reference' && !r.validated && <span className="badge ref">Recette de référence, à valider par maman</span>}
        {(r.validated || r.origin === 'maman') && <span className="badge ok">Recette de maman</span>}
        {r.status === 'proposal' && <span className="badge ref">Proposée par {r.proposed_by_name}</span>}
      </div>
      {r.intro && <p className="big">{r.intro}</p>}

      <div className="facts">
        <div className="fact"><b>{fmtMin(r.prep_min)}</b><span>Préparation</span></div>
        <div className="fact"><b>{fmtMin(r.cook_min)}</b><span>Cuisson</span></div>
        <div className="fact"><b>{totalMin(r) || '–'}</b><span>Total</span></div>
        <div className="fact"><b><Stars n={r.difficulty} /></b><span>Niveau</span></div>
      </div>

      <div className="row no-print" style={{ margin: '8px 0 18px' }}>
        <Link className="btn green" href={`/recette/${r.id}/cuisine?n=${n}`} style={{ flex: '1 1 220px' }}>
          👩‍🍳 Cuisiner cette recette
        </Link>
        {canShare && (
          <button className="btn blue" onClick={shareWhatsApp}>
            📲 WhatsApp
          </button>
        )}
        <button className="btn ghost" onClick={() => window.print()}>
          🖨️ PDF
        </button>
        {isMaman && (
          <Link className="btn ghost" href={`/maman/recette/${r.id}`}>
            ✏️ Modifier
          </Link>
        )}
      </div>

      <div className="card">
        <h2>Ingrédients</h2>
        <div className="no-print">
          <p className="muted small" style={{ margin: '0 0 6px' }}>Pour combien de personnes ?</p>
          <div className="stepper">
            <button onClick={() => changeN(n - 1)} aria-label="Moins">−</button>
            <div className="n">{n}</div>
            <button onClick={() => changeN(n + 1)} aria-label="Plus">+</button>
          </div>
          <div style={{ marginTop: 10 }}>
            <select value={n} onChange={(e) => changeN(parseInt(e.target.value, 10))} aria-label="Nombre de personnes">
              {Array.from({ length: 50 }, (_, i) => i + 1).map((k) => (
                <option key={k} value={k}>
                  {k} personne{k > 1 ? 's' : ''}
                  {k === r.servings ? ' (recette de base)' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="print-only">Pour {n} personnes</p>

        <div style={{ marginTop: 10 }}>
          {shown.map((i) => {
            const nu = niceUnit(i.value, i.unit);
            return (
              <div key={i.id} className={`ing ${i.changed ? 'changed' : ''}`}>
                <div className="q">
                  {editing ? (
                    <input
                      type="number"
                      inputMode="decimal"
                      step="any"
                      value={Math.round(i.value * 100) / 100}
                      onChange={(e) => setTemp({ ...temp, [i.id]: Math.max(0, parseFloat(e.target.value) || 0) })}
                    />
                  ) : (
                    fmtQty(nu.qty) || ''
                  )}{' '}
                  {editing ? i.unit : nu.unit}
                </div>
                <div>{i.name}</div>
              </div>
            );
          })}
        </div>

        <div className="no-print" style={{ marginTop: 14 }}>
          {isMaman || who ? (
            <>
              <button className="btn ghost small" onClick={() => setEditing(!editing)}>
                {editing ? 'Terminer' : '✏️ Changer une quantité pour cette fois'}
              </button>
              {editing && <p className="notice" style={{ marginTop: 10 }}>Ces changements ne servent que pour cette cuisine. La recette enregistrée ne change pas.</p>}
              {isMaman && (editing || Object.keys(temp).length > 0 || n !== r.servings) && (
                <div style={{ marginTop: 10 }}>
                  <button className="btn small" onClick={savePermanent}>
                    💾 Garder ces quantités dans la recette
                  </button>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>

      <div className="card">
        <h2>Préparation</h2>
        <ol className="steps">
          {r.steps.map((s, i) => (
            <li key={i}>
              {s.text}
              {s.timer_min ? <span className="muted"> ⏱ {s.timer_min} min</span> : null}
            </li>
          ))}
        </ol>
      </div>

      {r.tips && (
        <div className="tip" style={{ marginTop: 14 }}>
          <b>💡 {r.origin === 'reference' && !r.validated ? 'Astuce' : 'Les astuces de maman'}</b>
          <p style={{ margin: '4px 0 0' }}>{r.tips.replace(/^Astuce de référence : /, '')}</p>
        </div>
      )}
      {r.variants && (
        <div className="card">
          <h3>Variantes</h3>
          <p style={{ margin: 0 }}>{r.variants}</p>
        </div>
      )}
      {r.memory ? (
        <div className="memory" style={{ marginTop: 14 }}>
          <b>💛 Souvenir</b>
          <p style={{ margin: '4px 0 0' }}>{r.memory}</p>
        </div>
      ) : (
        isMaman && (
          <div className="notice no-print" style={{ marginTop: 14 }}>
            Un souvenir attaché à ce plat ? <Link href={`/maman/recette/${r.id}`}>Ajoutez-le ici</Link>.
          </div>
        )
      )}
      {r.audio_url && (
        <div className="card no-print">
          <h3>🎙️ La voix de maman</h3>
          <audio controls src={r.audio_url} />
        </div>
      )}
      {r.video_url && (
        <div className="card no-print">
          <h3>🎬 Vidéo</h3>
          {/\.(mp4|webm|mov)(\?|$)/i.test(r.video_url) ? <video controls src={r.video_url} playsInline /> : <a href={r.video_url}>Voir la vidéo</a>}
        </div>
      )}
      {msg && <div className="toast">{msg}</div>}
    </article>
  );
}
