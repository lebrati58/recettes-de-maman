'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Guard } from '@/components/Shell';
import { useStore } from '@/components/Store';
import { rpc, type AccessRow } from '@/lib/api';

export default function Page() {
  return (
    <Guard role="maman">
      <Inner />
    </Guard>
  );
}

function Inner() {
  const { recipes, token, refresh, logout, categories } = useStore();
  const [access, setAccess] = useState<AccessRow[]>([]);
  const [name, setName] = useState('');
  const [role, setRole] = useState<'famille' | 'invite'>('famille');
  const [link, setLink] = useState('');
  const [msg, setMsg] = useState('');
  const [catName, setCatName] = useState('');

  const proposals = recipes.filter((r) => r.status === 'proposal');
  const toValidate = recipes.filter((r) => r.status === 'published' && r.origin === 'reference' && !r.validated);
  const mine = recipes.filter((r) => r.status === 'published' && (r.validated || r.origin !== 'reference'));

  async function loadAccess() {
    try {
      setAccess(await rpc<AccessRow[]>('r_access_list', { p_token: token }));
    } catch {}
  }
  useEffect(() => {
    loadAccess();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function flash(t: string) {
    setMsg(t);
    setTimeout(() => setMsg(''), 2600);
  }

  async function approve(id: string) {
    await rpc('r_approve', { p_token: token, p_id: id });
    await refresh();
    flash('Recette ajoutée au livre ✔');
  }
  async function createAccess() {
    try {
      const t = await rpc<string>('r_access_create', { p_token: token, p_role: role, p_name: name || (role === 'famille' ? 'Famille' : 'Invité') });
      setLink(`${window.location.origin}/entrer?t=${t}`);
      setName('');
      loadAccess();
    } catch (e) {
      flash((e as Error).message);
    }
  }
  async function revoke(id: string) {
    if (!window.confirm('Désactiver ce lien ? La personne ne pourra plus entrer.')) return;
    await rpc('r_access_revoke', { p_token: token, p_id: id });
    loadAccess();
  }
  async function addCat() {
    if (!catName.trim()) return;
    await rpc('r_category_add', { p_token: token, p_name: catName.trim(), p_cuisine: 'Autre', p_emoji: '🍽️' });
    setCatName('');
    await refresh();
    flash('Catégorie créée ✔');
  }

  const wa = `https://wa.me/?text=${encodeURIComponent(`Voici le livre de recettes de la famille 🍲 Ouvre ce lien : ${link}`)}`;

  return (
    <div className="stack">
      <h1>Mon espace 👩‍🍳</h1>
      <div className="row">
        <Link className="btn" href="/maman/recette/nouvelle" style={{ flex: '1 1 240px' }}>
          ➕ Ajouter une recette
        </Link>
        <Link className="btn blue" href="/maman/recette/nouvelle#dictee" style={{ flex: '1 1 240px' }}>
          🎤 Dicter une recette
        </Link>
      </div>

      {proposals.length > 0 && (
        <div className="card">
          <h2>💡 Propositions de la famille</h2>
          {proposals.map((r) => (
            <div key={r.id} className="row between" style={{ padding: '10px 0', borderBottom: '1px dashed #d9c6a4' }}>
              <div>
                <b>{r.title}</b>
                <div className="small muted">proposée par {r.proposed_by_name}</div>
              </div>
              <div className="row">
                <Link className="btn ghost small" href={`/recette/${r.id}`}>
                  Voir
                </Link>
                <Link className="btn ghost small" href={`/maman/recette/${r.id}`}>
                  Corriger
                </Link>
                <button className="btn green small" onClick={() => approve(r.id)}>
                  ✅ Ajouter au livre
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <h2>📖 Mes recettes</h2>
        <p className="muted small">
          {mine.length} recette{mine.length > 1 ? 's' : ''} validée{mine.length > 1 ? 's' : ''}, {toValidate.length} recette{toValidate.length > 1 ? 's' : ''} de référence à valider.
        </p>
        {[...mine, ...toValidate].map((r) => (
          <div key={r.id} className="row between" style={{ padding: '8px 0', borderBottom: '1px dashed #d9c6a4' }}>
            <Link href={`/recette/${r.id}`} style={{ fontWeight: 700, textDecoration: 'none' }}>
              {r.title}
            </Link>
            <div className="row">
              {r.origin === 'reference' && !r.validated && <span className="badge ref">À valider</span>}
              <Link className="btn ghost small" href={`/maman/recette/${r.id}`}>
                ✏️ Modifier
              </Link>
            </div>
          </div>
        ))}
      </div>

      <div className="card">
        <h2>👨‍👩‍👧 Inviter la famille</h2>
        <p className="muted">Créez un lien personnel et envoyez-le par WhatsApp. « Famille » peut consulter et proposer des recettes. « Invité » ne voit que les recettes partagées.</p>
        <div className="seg" style={{ marginBottom: 10 }}>
          <button className={role === 'famille' ? 'on' : ''} onClick={() => setRole('famille')}>Famille</button>
          <button className={role === 'invite' ? 'on' : ''} onClick={() => setRole('invite')}>Invité</button>
        </div>
        <input type="text" placeholder="Prénom (ex. Sarah)" value={name} onChange={(e) => setName(e.target.value)} />
        <div style={{ marginTop: 10 }}>
          <button className="btn" onClick={createAccess}>
            Créer le lien
          </button>
        </div>
        {link && (
          <div className="notice" style={{ marginTop: 12 }}>
            <p style={{ margin: '0 0 8px', wordBreak: 'break-all' }}>{link}</p>
            <div className="row">
              <a className="btn green small" href={wa} target="_blank" rel="noreferrer">
                📲 Envoyer par WhatsApp
              </a>
              <button className="btn ghost small" onClick={() => navigator.clipboard?.writeText(link).then(() => flash('Lien copié ✔'))}>
                Copier
              </button>
            </div>
            <p className="small muted" style={{ marginBottom: 0 }}>Ce lien ne sera plus affiché ensuite : envoyez-le maintenant.</p>
          </div>
        )}
        <h3 style={{ marginTop: 18 }}>Personnes ayant accès</h3>
        {access.map((a) => (
          <div key={a.id} className="row between" style={{ padding: '6px 0' }}>
            <span>
              {a.name} · <span className="muted">{a.role === 'maman' ? 'maman' : a.role === 'famille' ? 'famille' : 'invité'}</span>
              {a.revoked ? ' · désactivé' : ''}
            </span>
            {a.role !== 'maman' && !a.revoked && (
              <button className="btn danger small" onClick={() => revoke(a.id)}>
                Désactiver
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="card">
        <h2>🗂️ Catégories</h2>
        <p className="muted small">{categories.map((c) => `${c.emoji} ${c.name}`).join(' · ')}</p>
        <div className="row">
          <input type="text" style={{ flex: 1 }} placeholder="Nouvelle catégorie (ex. Soupes)" value={catName} onChange={(e) => setCatName(e.target.value)} />
          <button className="btn ghost small" onClick={addCat}>
            Créer
          </button>
        </div>
      </div>

      <button className="btn ghost small" onClick={logout}>
        Me déconnecter de ce téléphone
      </button>
      {msg && <div className="toast">{msg}</div>}
    </div>
  );
}
