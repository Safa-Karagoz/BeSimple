import { useState, useRef, useEffect } from 'react';
import Head from 'next/head';
import NavHeader from '@/components/shared/NavHeader';
import JudgeForm from '@/components/judges/JudgeForm';
import JudgeTable from '@/components/judges/JudgeTable';
import type { Judge } from '@lib/types';

export default function Judges() {
  const [editingJudge, setEditingJudge] = useState<Judge | null>(null);
  const formRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (editingJudge && formRef.current) {
      formRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [editingJudge]);

  return (
    <div className="min-h-screen bg-warm-50">
      <Head><title>Judges</title></Head>
      <NavHeader />
      <main className="mx-auto max-w-5xl space-y-10 px-6 py-10">
        <section ref={formRef} className="scroll-mt-20">
          <h2 className="mb-5 font-serif text-2xl text-warm-800">
            {editingJudge ? 'Edit Judge' : 'Create Judge'}
          </h2>
          <JudgeForm
            editingJudge={editingJudge}
            onCancel={() => setEditingJudge(null)}
          />
        </section>
        <section>
          <h2 className="mb-5 font-serif text-2xl text-warm-800">Judges</h2>
          <JudgeTable
            onEdit={setEditingJudge}
            onCancelEdit={() => setEditingJudge(null)}
            editingJudgeId={editingJudge?.id ?? null}
          />
        </section>
      </main>
    </div>
  );
}
