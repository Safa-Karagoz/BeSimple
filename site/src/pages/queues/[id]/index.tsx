import { useRouter } from 'next/router';
import NavHeader from '@/components/shared/NavHeader';

export default function QueueDetail() {
  const router = useRouter();
  const { id } = router.query;

  return (
    <div className="min-h-screen bg-warm-50">
      <NavHeader />
      <main className="mx-auto max-w-5xl px-6 py-10">
        <h2 className="mb-5 font-serif text-2xl text-warm-800">
          Queue: {id}
        </h2>
        <p className="text-base text-warm-500">
          Queue detail page.
        </p>
      </main>
    </div>
  );
}
