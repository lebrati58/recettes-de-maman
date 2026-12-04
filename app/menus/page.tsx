'use client';
import { useEffect, useMemo, useState } from 'react';
import { Guard } from '@/components/Shell';
import { useStore } from '@/components/Store';
import { rpc, type Menu } from '@/lib/api';
import { consolidate, fmtIngredient, niceUnit, strip } from '@/lib/units';

const OCCASIONS = ['Shabbat', 'Pessah', 'Roch Hachana', 'Pourim', 'Hanouka', 'Repas de famille', 'Anniversaire', 'Repas du quotidien'];
const ICONS: Record<string, string> = {
  Shabbat: '🕯️', Pessah: '🍷', 'Roch Hachana': '🍎', Pourim: '🎭', Hanouka: '🕎', 'Repas de famille': '👨‍👩‍👧‍👦', Anniversaire: '🎂', 'Repas du quotidien': '🍽️',
};

export default function Page() {
  return (
    <Guard role="famille">
      <Inner />
    </Guard>
  );
}

function Inner() {
  const { recipes, token } = useStore();
  const [menus, setMenus] = useState<Menu[]>([]);
  const [id, setId] = useState<string | undefined>();
  const [name, setName] = useState('');
  const [occasion, setOccasion] = useState('Shabbat');
  const [guests, setGuests] = useState(8);
  const [sel, setSel] = useState<string[]>([]);
  const [q, setQ] = useState('');
  const [bought, setBought] = useState<Record<string, boolean>>({});
  const [msg, setMsg] = useState('');

  const published = recipes.filter((r) => r.status === 'published');

  async function load() {
    try {
      setMenus(await rpc<Menu[]>('r_menus', { p_token: token }));
    } catch {}
  }
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function flash(t: string) {
    setMsg(t);
    setTimeout(() => setMsg(''), 2600);
  }
  function open(m: Menu) {
    setId(m.id);
    setName(m.name);
    setOccasion(m.occasion);
    setGuests(m.guests);
    setSel(m.items.map((i) => i.recipe_id));
    setBought({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function reset() {
    setId(undefined);
    setName('');
    setSel([]);
    setBought({});
  }
  async function save() {
    try {
      const saved = await rpc<Menu>('r_menu_save', {
        p_token: token,
        p: { id, name: name.trim() || `${occasion}`, occasion, guests, items: sel.map((recipe_id) => ({ recipe_id })) },
      });
      setId(saved.id);
      await load();
      flash('Menu enregistré ✔');
    } catch (e) {
      flash((e as Error).message);
    }
  }
  async function del(m: Menu) {
    if (!window.confirm(`Supprimer le menu « ${m.name} » ?`)) return;
    await rpc('r_menu_delete', { p_token: token, p_id: m.id });
    if (id === m.id) reset();
    load();
  }

  const chosen = sel.map((s) => published.find((r) => r.id === s)).filter((r): r is NonNullable<typeof r> => !!r);
  const lines = useMemo(() => consolidate(chosen.map((recipe) => ({ recipe, guests }))), [chosen, guests]);
  const shown = published.filter((r) => !q || strip(r.title).includes(strip(q)));

  function listText() {
    return `🛒 Courses pour ${guests} personnes (${name || occasion})\n` + lines.map((l) => `• ${fmtIngredient(l.qty, l.unit)} ${l.name}`.replace('•  ', '• ')).join('\n');
  }

  return (
    <div className="stack">
      <h1>🍽️ Organiser un repas</h1>

      {menus.length > 0 && (
        <div className="card">
          <h2>Mes menus</h2>
          {menus.map((m) => (
            <div key={m.id} className="row between" style={{ padding: '8px 0', borderBottom: '1px dashed #d9c6a4' }}>
              <button className="chip" onClick={() => open(m)}>
                {ICONS[m.occasion] || '🍽️'} {m.name} · {m.guests} pers.
              </button>
              <button className="btn danger small" onClick={() => del(m)}>
                Supprimer
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <h2>{id ? 'Modifier le menu' : 'Nouveau menu'}</h2>
        <label className="lbl">Occasion</label>
        <div className="chips" style={{ flexWrap: 'wrap' }}>
          {OCCASIONS.map((o) => (
            <button key={o} className={`chip ${occasion === o ? 'on' : ''}`} onClick={() => setOccasion(o)}>
              {ICONS[o]} {o}
            </button>
          ))}
        </div>
        <label className="lbl">Nom du menu</label>
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder={`Ex. ${occasion} chez maman`} />
        <label className="lbl">Nombre d'invités</label>
        <div className="stepper">
          <button onClick={() => setGuests(Math.max(1, guests - 1))}>−</button>
          <div className="n">{guests}</div>
          <button onClick={() => setGuests(Math.min(50, guests + 1))}>+</button>
        </div>
      </div>

      <div className="card">
        <h2>Choisir les plats ({sel.length})</h2>
        <input type="search" placeholder="🔍 Chercher un plat" value={q} onChange={(e) => setQ(e.target.value)} />
        <div style={{ maxHeight: 340, overflowY: 'auto', marginTop: 8 }}>
          {shown.map((r) => (
            <label key={r.id} className={`check ${sel.includes(r.id) ? '' : ''}`} style={{ fontSize: '1.05rem' }}>
              <input type="checkbox" checked={sel.includes(r.id)} onChange={() => setSel(sel.includes(r.id) ? sel.filter((x) => x !== r.id) : [...sel, r.id])} />
              <span>
                {r.title} <span className="muted small">· {r.kosher}</span>
              </span>
            </label>
          ))}
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn green" onClick={save} disabled={sel.length === 0}>
            💾 Enregistrer le menu
          </button>
          {id && (
            <button className="btn ghost" onClick={reset}>
              Nouveau menu
            </button>
          )}
        </div>
      </div>

      {lines.length > 0 && (
        <div className="card">
          <h2>🛒 Liste de courses</h2>
          <p className="muted small">Pour {guests} personnes, ingrédients identiques regroupés.</p>
          {lines.map((l, i) => {
            const key = `${l.name}|${l.unit}`;
            const nu = niceUnit(l.qty, l.unit);
            return (
              <label key={key + i} className={`check ${bought[key] ? 'done' : ''}`} style={{ fontSize: '1.05rem' }}>
                <input type="checkbox" checked={!!bought[key]} onChange={() => setBought({ ...bought, [key]: !bought[key] })} />
                <span>
                  <b>{fmtIngredient(nu.qty, nu.unit)}</b> {l.name}
                  {l.from.length > 1 && <span className="muted small"> · {l.from.length} plats</span>}
                </span>
              </label>
            );
          })}
          <div className="row" style={{ marginTop: 14 }}>
            <a className="btn blue" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(listText())}`}>
              📲 Envoyer par WhatsApp
            </a>
            <button className="btn ghost" onClick={() => navigator.clipboard?.writeText(listText()).then(() => flash('Liste copiée ✔'))}>
              Copier
            </button>
          </div>
        </div>
      )}
      {msg && <div className="toast">{msg}</div>}
    </div>
  );
}
