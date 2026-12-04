'use client';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useStore } from '@/components/Store';

function Inner() {
  const params = useSearchParams();
  const router = useRouter();
  const { login, ready, who } = useStore();
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const t = params.get('t');

  useEffect(() => {
    if (!t || !ready) return;
    (async () => {
      setBusy(true);
      const ok = await login(t);
      if (ok) router.replace('/');
      else {
        setErr("Ce lien n'est plus valable. Demandez-en un nouveau.");
        setBusy(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, ready]);

  async function submit() {
    setBusy(true);
    setErr('');
    const ok = await login(code);
    if (ok) router.replace('/');
    else {
      setErr('Code inconnu. Vérifiez le message reçu.');
      setBusy(false);
    }
  }

  if (t && !err) return <p className="center big">Ouverture de votre livre de recettes…</p>;
  return (
    <div className="card stack">
      <h1>Bienvenue 🌿</h1>
      {who ? (
        <p className="big">Vous êtes déjà connecté·e.</p>
      ) : (
        <>
          <p className="big">Le plus simple : ouvrez le lien personnel reçu sur WhatsApp. Sinon, collez ici votre code.</p>
          <input type="text" placeholder="Votre code personnel" value={code} onChange={(e) => setCode(e.target.value)} autoCapitalize="off" autoCorrect="off" />
          <button className="btn" onClick={submit} disabled={busy || code.trim().length < 8}>
            Entrer
          </button>
        </>
      )}
      {err && <p style={{ color: '#a32', fontWeight: 700 }}>{err}</p>}
    </div>
  );
}

export default function Entrer() {
  return (
    <Suspense fallback={<p className="center">Chargement…</p>}>
      <Inner />
    </Suspense>
  );
}
