import NavHeader from '@/components/NavHeader';

export default function Judges() {
  return (
    <div className="min-h-screen bg-warm-50">
      <NavHeader />
      <main className="mx-auto max-w-5xl px-6 py-10">
        <h2 className="mb-5 font-serif text-2xl text-warm-800">AI Judges</h2>
        <p className="text-base text-warm-500">
          Judge management page.
        </p>
      </main>
    </div>
  );
}
