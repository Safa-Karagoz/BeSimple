import Head from 'next/head';
import NavHeader from '@/components/shared/NavHeader';
import UploadZone from '@/components/queues/UploadZone';
import QueueTable from '@/components/queues/QueueTable';

export default function Dashboard() {
  return (
    <div className="min-h-screen bg-warm-50">
      <Head><title>Queues</title></Head>
      <NavHeader />
      <main className="mx-auto max-w-5xl space-y-10 px-6 py-10">
        <UploadZone />
        <section>
          <h2 className="mb-5 font-serif text-2xl text-warm-800">
            Queues
          </h2>
          <QueueTable />
        </section>
      </main>
    </div>
  );
}
