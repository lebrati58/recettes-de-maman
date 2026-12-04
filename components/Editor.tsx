'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { compressImage, rpc, uploadFile, type Ingredient, type Recipe, type Step, type Version } from '@/lib/api';
import { UNITS } from '@/lib/units';
import { parseDictation } from '@/lib/parse';
import { useStore } from './Store';

type Form = {
  id?: string;
  title: string;
  category_id: string;
  cuisine: string;
  intro: string;
  photo_url: string;
  servings: number;
  prep_min: number;
  cook_min: number;
  difficulty: number;
  kosher: Recipe['kosher'];
  ingredients: Ingredient[];
  steps: Step[];
  tips: string;
  variants: string;
  memory: string;
  audio_url: string;
  video_url: string;
  validated: boolean;
};

function fromRecipe(r?: Recipe | null): Form {
  return {
    id: r?.id,
    title: r?.title ?? '',
    category_id: r?.category_id ?? '',
    cuisine: r?.cuisine ?? 'Judéo-tunisienne',
    intro: (r?.intro ?? '').replace(/^Recette de référence, à valider et personnaliser par maman\. /, ''),
    photo_url: r?.photo_url ?? '',
    servings: r?.servings ?? 4,
    prep_min: r?.prep_min ?? 0,
    cook_min: r?.cook_min ?? 0,
    difficulty: r?.difficulty ?? 2,
    kosher: r?.kosher ?? 'Parvé',
    ingredients: r?.ingredients ?? [{ id: 'i1', name: '', qty: 0, unit: '' }],
    steps: r?.steps ?? [{ text: '', timer_min: null }],
    tips: (r?.tips ?? '').replace(/^Astuce de référence : /, ''),
    variants: r?.variants ?? '',
    memory: r?.memory ?? '',
    audio_url: r?.audio_url ?? '',
    video_url: r?.video_url ?? '',
    validated: r ? r.validated || r.origin === 'maman' : true,
  };
}

export function Editor({ recipe, mode }: { recipe?: Recipe | null; mode: 'maman' | 'proposal' }) {
  const { token, categories, refresh, who } = useStore();
  const router = useRouter();
  const [f, setF] = useState<Form>(() => fromRecipe(recipe));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: string; err?: boolean } | null>(null);
  const [transcript, setTranscript] = useState('');
  const [listening, setListening] = useState(false);
  const [recording, setRecording] = useState(false);
  const [versions, setVersions] = useState<Version[] | null>(null);
  const [newCat, setNewCat] = useState('');
  const recRef = useRef<any>(null);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const isMaman = who?.role === 'maman';

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }));
  const flash = (t: string, err = false) => {
    setMsg({ t, err });
    setTimeout(() => setMsg(null), 3200);
  };

  // ---- Photo
  async function onPhoto(file?: File | null) {
    if (!file) return;
    setBusy(true);
    try {
      const blob = await compressImage(file);
      const url = await uploadFile(token, new File([blob], 'photo.jpg', { type: 'image/jpeg' }), 'photo');
      set('photo_url', url);
      flash('Photo ajoutée ✔');
    } catch (e) {
      flash((e as Error).message, true);
    }
    setBusy(false);
  }

  // ---- Vidéo
  async function onVideo(file?: File | null) {
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) return flash('Vidéo trop lourde (50 Mo maximum). Coupez-la ou collez un lien.', true);
    setBusy(true);
    try {
      set('video_url', await uploadFile(token, file, 'video'));
      flash('Vidéo ajoutée ✔');
    } catch (e) {
      flash((e as Error).message, true);
    }
    setBusy(false);
  }

  // ---- Message audio (astuces)
  async function toggleRecord() {
    if (recording) {
      mediaRef.current?.stop();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const mr = new MediaRecorder(stream, { mimeType: mime });
      chunks.current = [];
      mr.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        const blob = new Blob(chunks.current, { type: mime });
        setBusy(true);
        try {
          set('audio_url', await uploadFile(token, new File([blob], `voix.${mime === 'audio/webm' ? 'webm' : 'm4a'}`, { type: mime }), 'audio'));
          flash('Message enregistré ✔');
        } catch (e) {
          flash((e as Error).message, true);
        }
        setBusy(false);
      };
      mediaRef.current = mr;
      mr.start();
      setRecording(true);
    } catch {
      flash("Le micro n'est pas accessible. Autorisez-le dans le navigateur.", true);
    }
  }

  // ---- Dictée
  function toggleDictation() {
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }
    const Ctor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!Ctor) return flash('La dictée fonctionne avec Chrome (Android) ou Safari récent. Vous pouvez aussi utiliser le micro du clavier.', true);
    const rec = new Ctor();
    rec.lang = 'fr-FR';
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (e: any) => {
      let add = '';
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) add += e.results[i][0].transcript + '. ';
      if (add) setTranscript((t) => (t ? t + ' ' : '') + add.trim());
    };
    rec.onend = () => {
      if (recRef.current === rec) {
        try {
          rec.start();
        } catch {
          setListening(false);
        }
      }
    };
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      flash("La dictée n'a pas pu démarrer.", true);
    }
  }
  function stopDictation() {
    const r = recRef.current;
    recRef.current = null;
    try {
      r?.stop();
    } catch {}
    setListening(false);
  }
  function transform() {
    stopDictation();
    if (transcript.trim().length < 15) return flash("Dictez d'abord votre recette (ou tapez-la ici).", true);
    const p = parseDictation(transcript);
    setF((prev) => ({
      ...prev,
      title: p.title || prev.title,
      servings: p.servings,
      ingredients: p.ingredients.length ? p.ingredients : prev.ingredients,
      steps: p.steps.length ? p.steps : [{ text: transcript.trim(), timer_min: null }],
    }));
    flash('Fiche remplie. Relisez et corrigez avant d\'enregistrer ✔');
    window.scrollTo({ top: document.getElementById('fiche')?.offsetTop ?? 0, behavior: 'smooth' });
  }

  // ---- Catégorie
  async function addCategory() {
    if (!newCat.trim()) return;
    try {
      const c = await rpc<{ id: string }>('r_category_add', { p_token: token, p_name: newCat.trim(), p_cuisine: f.cuisine, p_emoji: '🍽️' });
      await refresh();
      set('category_id', c.id);
      setNewCat('');
      flash('Catégorie créée ✔');
    } catch (e) {
      flash((e as Error).message, true);
    }
  }

  // ---- Enregistrer
  async function save() {
    if (!f.title.trim()) return flash('Donnez un nom à la recette.', true);
    const ings = f.ingredients.filter((i) => i.name.trim()).map((i, k) => ({ id: i.id || `i${k + 1}`, name: i.name.trim(), qty: Number(i.qty) || 0, unit: i.unit || '' }));
    const steps = f.steps.filter((s) => s.text.trim()).map((s) => ({ text: s.text.trim(), timer_min: s.timer_min ? Number(s.timer_min) : null }));
    if (!ings.length || !steps.length) return flash('Ajoutez au moins un ingrédient et une étape.', true);
    const payload: Record<string, unknown> = {
      title: f.title.trim(),
      category_id: f.category_id || null,
      cuisine: f.cuisine,
      intro: f.intro,
      photo_url: f.photo_url || null,
      servings: Math.max(1, Math.min(50, Number(f.servings) || 4)),
      prep_min: Number(f.prep_min) || 0,
      cook_min: Number(f.cook_min) || 0,
      difficulty: f.difficulty,
      kosher: f.kosher,
      ingredients: ings,
      steps,
      tips: f.tips,
      variants: f.variants,
      memory: f.memory,
      audio_url: f.audio_url || null,
      video_url: f.video_url || null,
    };
    setBusy(true);
    try {
      if (mode === 'proposal') {
        await rpc('r_propose', { p_token: token, p: payload });
        await refresh();
        flash('Merci ! Votre proposition est envoyée à maman ✔');
        setTimeout(() => router.push('/propositions'), 900);
      } else {
        if (f.id) payload.id = f.id;
        payload.validated = f.validated;
        payload.origin = f.validated ? 'maman' : recipe?.origin ?? 'maman';
        const saved = await rpc<Recipe>('r_save', { p_token: token, p: payload, p_note: f.id ? 'Modification de maman' : 'Création' });
        await refresh();
        flash('Recette enregistrée ✔');
        setTimeout(() => router.push(`/recette/${saved.id}`), 700);
      }
    } catch (e) {
      flash((e as Error).message, true);
    }
    setBusy(false);
  }

  async function remove() {
    if (!f.id || !window.confirm('Supprimer cette recette ? Elle disparaît de la liste (maman peut me demander de la retrouver).')) return;
    try {
      await rpc('r_delete', { p_token: token, p_id: f.id });
      await refresh();
      router.push('/maman');
    } catch (e) {
      flash((e as Error).message, true);
    }
  }

  async function loadVersions() {
    if (!f.id) return;
    setVersions(await rpc<Version[]>('r_versions', { p_token: token, p_id: f.id }));
  }
  async function restore(v: Version) {
    if (!window.confirm('Revenir à cette ancienne version ? La version actuelle sera elle aussi gardée.')) return;
    try {
      await rpc('r_restore', { p_token: token, p_version: v.id });
      await refresh();
      flash('Ancienne version rétablie ✔');
      router.push(`/recette/${f.id}`);
    } catch (e) {
      flash((e as Error).message, true);
    }
  }

  const upIng = (i: number, p: Partial<Ingredient>) => set('ingredients', f.ingredients.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const upStep = (i: number, p: Partial<Step>) => set('steps', f.steps.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const move = (i: number, d: number) => {
    const a = [...f.steps];
    const j = i + d;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]];
    set('steps', a);
  };

  return (
    <div className="stack">
      <h1>{mode === 'proposal' ? 'Proposer une recette' : recipe ? 'Modifier la recette' : 'Nouvelle recette'}</h1>

      <div className="card" id="dictee">
        <h2>🎤 Raconter la recette</h2>
        <p className="muted">Appuyez sur le micro et racontez comme vous cuisinez : « Recette du couscous, pour 6 personnes. Ingrédients : 500 grammes de semoule, 2 oignons… Préparation : d'abord on fait revenir… ». Puis « Transformer en fiche ».</p>
        <div className="row">
          <button className={`btn ${listening ? '' : 'blue'}`} onClick={toggleDictation}>
            {listening ? '⏹ Arrêter la dictée' : '🎤 Dicter'}
          </button>
          <button className="btn green" onClick={transform}>
            ✨ Transformer en fiche
          </button>
        </div>
        {listening && <p className="notice rec" style={{ marginTop: 10 }}>🔴 Je vous écoute…</p>}
        <textarea style={{ marginTop: 10 }} placeholder="Votre dictée apparaît ici. Vous pouvez la corriger." value={transcript} onChange={(e) => setTranscript(e.target.value)} />
        <p className="small muted">La fiche est remplie automatiquement, mais rien n'est enregistré avant que vous ayez relu et appuyé sur « Enregistrer ».</p>
      </div>

      <div className="card" id="fiche">
        <label className="lbl">Nom de la recette</label>
        <input type="text" value={f.title} onChange={(e) => set('title', e.target.value)} placeholder="Ex. Couscous aux boulettes" />
        <label className="lbl">Une petite phrase pour la présenter</label>
        <textarea value={f.intro} onChange={(e) => set('intro', e.target.value)} style={{ minHeight: 70 }} />

        <label className="lbl">Catégorie</label>
        <select value={f.category_id} onChange={(e) => set('category_id', e.target.value)}>
          <option value="">Choisir…</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.emoji} {c.name}
            </option>
          ))}
        </select>
        {isMaman && (
          <div className="row" style={{ marginTop: 8 }}>
            <input type="text" style={{ flex: 1 }} placeholder="Ou créer une nouvelle catégorie" value={newCat} onChange={(e) => setNewCat(e.target.value)} />
            <button className="btn ghost small" onClick={addCategory}>
              Créer
            </button>
          </div>
        )}

        <label className="lbl">Cuisine</label>
        <select value={f.cuisine} onChange={(e) => set('cuisine', e.target.value)}>
          {['Judéo-tunisienne', 'Israélienne', 'Française', 'Italienne', 'Internationale', 'Autre'].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>

        <label className="lbl">Casher</label>
        <div className="seg">
          {(['Bassari', 'Halavi', 'Parvé'] as const).map((k) => (
            <button key={k} className={f.kosher === k ? 'on' : ''} onClick={() => set('kosher', k)}>
              {k}
            </button>
          ))}
        </div>

        <label className="lbl">Difficulté</label>
        <div className="seg">
          {['Facile', 'Moyen', 'Difficile'].map((k, i) => (
            <button key={k} className={f.difficulty === i + 1 ? 'on' : ''} onClick={() => set('difficulty', i + 1)}>
              {k}
            </button>
          ))}
        </div>

        <div className="row" style={{ marginTop: 6 }}>
          <div style={{ flex: 1, minWidth: 110 }}>
            <label className="lbl">Personnes</label>
            <input type="number" inputMode="numeric" min={1} max={50} value={f.servings} onChange={(e) => set('servings', parseInt(e.target.value, 10) || 1)} />
          </div>
          <div style={{ flex: 1, minWidth: 110 }}>
            <label className="lbl">Préparation (min)</label>
            <input type="number" inputMode="numeric" min={0} value={f.prep_min} onChange={(e) => set('prep_min', parseInt(e.target.value, 10) || 0)} />
          </div>
          <div style={{ flex: 1, minWidth: 110 }}>
            <label className="lbl">Cuisson (min)</label>
            <input type="number" inputMode="numeric" min={0} value={f.cook_min} onChange={(e) => set('cook_min', parseInt(e.target.value, 10) || 0)} />
          </div>
        </div>
      </div>

      <div className="card">
        <h2>📷 Photo du plat</h2>
        {f.photo_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={f.photo_url} alt="" className="hero" style={{ marginBottom: 10 }} />
        )}
        <div className="row">
          <label className="btn">
            📷 Photographier
            <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => onPhoto(e.target.files?.[0])} />
          </label>
          <label className="btn ghost">
            🖼️ Choisir une photo
            <input type="file" accept="image/*" hidden onChange={(e) => onPhoto(e.target.files?.[0])} />
          </label>
          {f.photo_url && (
            <button className="btn danger small" onClick={() => set('photo_url', '')}>
              Retirer
            </button>
          )}
        </div>
      </div>

      <div className="card">
        <h2>🧂 Ingrédients</h2>
        <p className="muted small">Pour {f.servings} personnes. Vous pouvez changer, ajouter ou supprimer chaque ligne.</p>
        {f.ingredients.map((i, k) => (
          <div className="edrow" key={k}>
            <input type="text" placeholder="Ingrédient" value={i.name} onChange={(e) => upIng(k, { name: e.target.value })} />
            <input type="number" inputMode="decimal" step="any" placeholder="Qté" value={i.qty || ''} onChange={(e) => upIng(k, { qty: parseFloat(e.target.value) || 0 })} />
            <select value={i.unit} onChange={(e) => upIng(k, { unit: e.target.value })}>
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u || '(sans unité)'}
                </option>
              ))}
            </select>
            <button className="x" aria-label="Supprimer l'ingrédient" onClick={() => set('ingredients', f.ingredients.filter((_, j) => j !== k))}>
              🗑
            </button>
          </div>
        ))}
        <button className="btn ghost small" onClick={() => set('ingredients', [...f.ingredients, { id: `i${Date.now()}`, name: '', qty: 0, unit: '' }])}>
          ➕ Ajouter un ingrédient
        </button>
      </div>

      <div className="card">
        <h2>👩‍🍳 Étapes</h2>
        {f.steps.map((s, k) => (
          <div key={k} style={{ marginBottom: 14 }}>
            <div className="steprow">
              <textarea value={s.text} placeholder={`Étape ${k + 1}`} onChange={(e) => upStep(k, { text: e.target.value })} style={{ minHeight: 80 }} />
              <div className="stack" style={{ gap: 4 }}>
                <button className="x" aria-label="Monter" onClick={() => move(k, -1)}>↑</button>
                <button className="x" aria-label="Descendre" onClick={() => move(k, 1)}>↓</button>
                <button className="x" aria-label="Supprimer l'étape" onClick={() => set('steps', f.steps.filter((_, j) => j !== k))}>🗑</button>
              </div>
            </div>
            <div className="row">
              <span className="small muted">⏱ Minuteur (min)</span>
              <input type="number" inputMode="numeric" style={{ width: 90 }} value={s.timer_min ?? ''} onChange={(e) => upStep(k, { timer_min: e.target.value ? parseInt(e.target.value, 10) : null })} />
            </div>
          </div>
        ))}
        <button className="btn ghost small" onClick={() => set('steps', [...f.steps, { text: '', timer_min: null }])}>
          ➕ Ajouter une étape
        </button>
      </div>

      <div className="card">
        <h2>💡 Astuces, variantes, souvenirs</h2>
        <label className="lbl">Les astuces de maman</label>
        <textarea value={f.tips} onChange={(e) => set('tips', e.target.value)} />
        <label className="lbl">Variantes possibles</label>
        <textarea value={f.variants} onChange={(e) => set('variants', e.target.value)} style={{ minHeight: 70 }} />
        <label className="lbl">Souvenir ou anecdote familiale</label>
        <textarea value={f.memory} onChange={(e) => set('memory', e.target.value)} placeholder="Ex. Ce plat, c'était le vendredi soir chez ma grand-mère à Tunis…" />
      </div>

      <div className="card">
        <h2>🎙️ Ma voix et ma vidéo</h2>
        <p className="muted small">Un message audio pour expliquer vos astuces, ou une vidéo de la préparation.</p>
        <div className="row">
          <button className={`btn ${recording ? '' : 'blue'}`} onClick={toggleRecord}>
            {recording ? '⏹ Arrêter' : '🎙️ Enregistrer un message'}
          </button>
          {f.audio_url && (
            <button className="btn danger small" onClick={() => set('audio_url', '')}>
              Supprimer l'audio
            </button>
          )}
        </div>
        {recording && <p className="notice rec" style={{ marginTop: 10 }}>🔴 J'enregistre… parlez, puis appuyez sur Arrêter.</p>}
        {f.audio_url && <audio controls src={f.audio_url} />}
        <div className="row" style={{ marginTop: 14 }}>
          <label className="btn ghost">
            🎬 Ajouter une vidéo
            <input type="file" accept="video/*" hidden onChange={(e) => onVideo(e.target.files?.[0])} />
          </label>
          {f.video_url && (
            <button className="btn danger small" onClick={() => set('video_url', '')}>
              Retirer la vidéo
            </button>
          )}
        </div>
        <input type="text" style={{ marginTop: 10 }} placeholder="Ou coller un lien vidéo (YouTube…)" value={f.video_url} onChange={(e) => set('video_url', e.target.value)} />
        {/\.(mp4|webm|mov)(\?|$)/i.test(f.video_url) && <video controls src={f.video_url} playsInline />}
      </div>

      {mode === 'maman' && (
        <div className="card">
          <label className="check" style={{ borderBottom: 0 }}>
            <input type="checkbox" checked={f.validated} onChange={(e) => set('validated', e.target.checked)} />
            <span>✅ C'est bien ma recette (elle rejoint « Les véritables recettes de maman »)</span>
          </label>
        </div>
      )}

      {f.id && mode === 'maman' && (
        <div className="card">
          <h2>🕰️ Anciennes versions</h2>
          {versions === null ? (
            <button className="btn ghost small" onClick={loadVersions}>
              Voir l'historique
            </button>
          ) : versions.length === 0 ? (
            <p className="empty">Aucune ancienne version pour l'instant.</p>
          ) : (
            versions.map((v) => (
              <div key={v.id} className="row between" style={{ padding: '8px 0', borderBottom: '1px dashed #d9c6a4' }}>
                <div>
                  <b>{new Date(v.created_at).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}</b>
                  <div className="small muted">
                    {v.note} · {v.snapshot.servings} pers. · {v.snapshot.ingredients.length} ingrédients
                  </div>
                </div>
                <button className="btn ghost small" onClick={() => restore(v)}>
                  Revenir à celle-ci
                </button>
              </div>
            ))
          )}
        </div>
      )}

      <div className="sticky-save no-print">
        <div className="row">
          <button className="btn green" style={{ flex: 1 }} onClick={save} disabled={busy}>
            {busy ? 'Un instant…' : mode === 'proposal' ? '📨 Envoyer à maman' : '💾 Enregistrer'}
          </button>
          <Link className="btn ghost" href={mode === 'proposal' ? '/propositions' : '/maman'}>
            Annuler
          </Link>
        </div>
      </div>
      {f.id && mode === 'maman' && (
        <button className="btn danger small" onClick={remove}>
          🗑 Supprimer cette recette
        </button>
      )}
      {msg && <div className={`toast ${msg.err ? 'err' : ''}`}>{msg.t}</div>}
    </div>
  );
}
