import { useRouter } from 'next/router';

export default function Results() {
  const router = useRouter();
  const { id } = router.query;

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex h-14 max-w-5xl items-center px-6">
          <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
            Results: {id}
          </h1>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-8">
        <p className="text-zinc-500 dark:text-zinc-400">
          Evaluation results page.
        </p>
      </main>
    </div>
  );
}
