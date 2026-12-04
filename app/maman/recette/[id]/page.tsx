'use client';
import { useParams } from 'next/navigation';
import { Guard } from '@/components/Shell';
import { Editor } from '@/components/Editor';
import { useStore } from '@/components/Store';

export default function Page() {
  return (
    <Guard role="maman">
      <Inner />
    </Guard>
  );
}

function Inner() {
  const { id } = useParams<{ id: string }>();
  const { recipes } = useStore();
  const r = id === 'nouvelle' ? null : recipes.find((x) => x.id === id);
  if (id !== 'nouvelle' && !r) return <p className="center big">Recette introuvable.</p>;
  return <Editor key={id} recipe={r} mode="maman" />;
}
