'use client';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Guard } from '@/components/Shell';
import { useStore } from '@/components/Store';
import { fmtIngredient, scaleQty } from '@/lib/units';

interface Timer {
  id: number;
  label: string;
  end: number;
  total: number;
  done: boolean;
}

// Reconnaissance vocale du navigateur (non typée dans TypeScript).
type SR = { start(): void; stop(): void; onresult: ((e: any) => void) | null; onend: (() => void) | null; continuous: boolean; lang: string; interimResults: boolean };

function beep() {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new Ctx();
    [0, 0.35, 0.7, 1.05].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      o.connect(g);
      g.connect(ctx.destination);
      g.gain.setValueAtTime(0.4, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.3);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.3);
    });
  } catch {}
  try {
    navigator.vibrate?.([300, 150, 300, 150, 300]);
  } catch {}
}

function Inner() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const { recipes } = useStore();
  const r = recipes.find((x) => x.id === id);
  const n = Math.max(1, Math.min(50, parseInt(params.get('n') || '', 10) || r?.servings || 4));

  const [idx, setIdx] = useState(-1); // -1 = préparation des ingrédients
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [timers, setTimers] = useState<Timer[]>([]);
  const [now, setNow] = useState(Date.now());
  const [speak, setSpeak] = useState(false);
  const [voice, setVoice] = useState(false);
  const [wake, setWake] = useState(false);
  const wakeRef = useRef<any>(null);
  const recRef = useRef<SR | null>(null);
  const timerId = useRef(1);

  const steps = r?.steps ?? [];
  const last = steps.length - 1;

  // Écran allumé
  useEffect(() => {
    let alive = true;
    async function lock() {
      try {
        const wl = (navigator as any).wakeLock;
        if (!wl) return;
        wakeRef.current = await wl.request('screen');
        if (alive) setWake(true);
      } catch {}
    }
    lock();
    const onVis = () => document.visibilityState === 'visible' && lock();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onVis);
      try {
        wakeRef.current?.release();
      } catch {}
    };
  }, []);

  // Horloge des minuteurs
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    const finished = timers.filter((t) => !t.done && t.end <= now);
    if (finished.length) {
      beep();
      setTimers((ts) => ts.map((t) => (finished.includes(t) ? { ...t, done: true } : t)));
      if (speak) say(`Le minuteur ${finished[0].label} est terminé.`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now]);

  const say = useCallback((text: string) => {
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'fr-FR';
      u.rate = 0.95;
      window.speechSynthesis.speak(u);
    } catch {}
  }, []);

  const textFor = useCallback(
    (i: number) => {
      if (!r) return '';
      if (i < 0) return `Pour ${n} personnes, préparez : ${r.ingredients.map((g) => `${fmtIngredient(scaleQty(g.qty, r.servings, n), g.unit)} ${g.name}`).join(', ')}.`;
      return `Étape ${i + 1} sur ${steps.length}. ${steps[i]?.text ?? ''}`;
    },
    [r, n, steps],
  );

  useEffect(() => {
    if (speak) say(textFor(idx));
    else {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, speak]);
  useEffect(
    () => () => {
      try {
        window.speechSynthesis.cancel();
        recRef.current?.stop();
      } catch {}
    },
    [],
  );

  const next = useCallback(() => setIdx((i) => Math.min(last + 1, i + 1)), [last]);
  const prev = useCallback(() => setIdx((i) => Math.max(-1, i - 1)), []);

  function startTimer(min: number, label: string) {
    setTimers((ts) => [...ts, { id: timerId.current++, label, end: Date.now() + min * 60000, total: min * 60000, done: false }]);
  }

  // Commandes vocales : « suivant », « précédent », « répète », « minuteur »
  const idxRef = useRef(idx);
  idxRef.current = idx;
  useEffect(() => {
    if (!voice) {
      try {
        recRef.current?.stop();
      } catch {}
      recRef.current = null;
      return;
    }
    const Ctor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!Ctor) {
      setVoice(false);
      alert("La commande vocale n'est pas disponible sur ce navigateur. Essayez avec Chrome.");
      return;
    }
    const rec: SR = new Ctor();
    rec.lang = 'fr-FR';
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (e: any) => {
      const t = String(e.results[e.results.length - 1][0].transcript || '').toLowerCase();
      if (/suivant|suite|next|continue/.test(t)) next();
      else if (/précédent|precedent|retour|avant/.test(t)) prev();
      else if (/répète|repete|relis|encore/.test(t)) say(textFor(idxRef.current));
      else if (/minuteur|chrono|lance/.test(t)) {
        const m = steps[idxRef.current]?.timer_min;
        if (m) startTimer(m, `étape ${idxRef.current + 1}`);
      }
    };
    rec.onend = () => {
      try {
        if (recRef.current) rec.start();
      } catch {}
    };
    recRef.current = rec;
    try {
      rec.start();
    } catch {}
    return () => {
      recRef.current = null;
      try {
        rec.stop();
      } catch {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voice]);

  if (!r) return <p className="center big">Recette introuvable.</p>;

  const finished = idx > last;
  const cur = idx >= 0 && idx <= last ? steps[idx] : null;
  const stepTimers = timers.filter((t) => true);
  const fmt = (ms: number) => {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  return (
    <div className="cook">
      <div className="cook-head">
        <button className="btn ghost small" onClick={() => router.push(`/recette/${r.id}`)}>
          ✕ Quitter
        </button>
        <b style={{ textAlign: 'center', flex: 1 }}>{r.title}</b>
        <span title="Écran allumé">{wake ? '☀️' : ''}</span>
      </div>
      <div className="cook-body">
        <div className="row" style={{ marginBottom: 12 }}>
          <button className={`chip ${speak ? 'on' : ''}`} onClick={() => setSpeak(!speak)}>
            🔊 Lecture à voix haute
          </button>
          <button className={`chip ${voice ? 'on' : ''}`} onClick={() => setVoice(!voice)}>
            🎤 Commande vocale
          </button>
        </div>
        {voice && <p className="notice small">Dites « suivant », « précédent », « répète » ou « minuteur ». Les mains restent libres.</p>}

        {idx < 0 && (
          <>
            <div className="cook-count">Préparer · pour {n} personnes</div>
            <h2>Sortez les ingrédients</h2>
            {r.ingredients.map((g) => (
              <label key={g.id} className={`check ${checked[g.id] ? 'done' : ''}`}>
                <input type="checkbox" checked={!!checked[g.id]} onChange={() => setChecked({ ...checked, [g.id]: !checked[g.id] })} />
                <span>
                  <b>{fmtIngredient(scaleQty(g.qty, r.servings, n), g.unit)}</b> {g.name}
                </span>
              </label>
            ))}
          </>
        )}

        {cur && (
          <>
            <div className="cook-count">
              Étape {idx + 1} sur {steps.length}
            </div>
            <p className="cook-step">{cur.text}</p>
            {cur.timer_min ? (
              <button className="btn blue" onClick={() => startTimer(cur.timer_min!, `étape ${idx + 1}`)}>
                ⏱ Lancer le minuteur ({cur.timer_min} min)
              </button>
            ) : null}
          </>
        )}

        {finished && (
          <div className="center">
            <div style={{ fontSize: '4rem' }}>🎉</div>
            <h2>Bonne dégustation !</h2>
            <p className="big">Bétéavon, ou « saha » comme on dit en Tunisie.</p>
            {r.tips && <div className="tip">💡 {r.tips.replace(/^Astuce de référence : /, '')}</div>}
          </div>
        )}

        {stepTimers.map((t) => {
          const left = t.end - now;
          return (
            <div key={t.id} className={`timer ${t.done ? 'done' : ''}`}>
              <div>
                <div className="small muted">Minuteur · {t.label}</div>
                <div className="t">{t.done ? 'Terminé !' : fmt(left)}</div>
              </div>
              <button className="btn small" onClick={() => setTimers((ts) => ts.filter((x) => x.id !== t.id))}>
                {t.done ? 'OK' : 'Arrêter'}
              </button>
            </div>
          );
        })}
      </div>
      <div className="cook-foot">
        <button className="btn ghost" onClick={prev} disabled={idx < 0}>
          ← Précédent
        </button>
        {finished ? (
          <button className="btn green" onClick={() => router.push(`/recette/${r.id}`)}>
            Terminer
          </button>
        ) : (
          <button className="btn" onClick={next}>
            {idx < 0 ? 'Commencer →' : 'Suivant →'}
          </button>
        )}
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <Guard>
      <Suspense fallback={<p className="center">Chargement…</p>}>
        <Inner />
      </Suspense>
    </Guard>
  );
}
