import Link from 'next/link';
import { useRouter } from 'next/router';

const tabs = [
  { label: 'Queues', href: '/' },
  { label: 'Judges', href: '/judges' },
  { label: 'Results', href: '/results' },
];

export default function NavHeader() {
  const router = useRouter();

  return (
    <header className="border-b border-warm-200 bg-white">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-10 px-6">
        <Link href="/" className="font-serif text-2xl text-warm-900">
          AI Judge
        </Link>
        <nav className="flex h-14 items-center gap-8">
          {tabs.map((tab) => {
            const active = router.pathname === tab.href;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`flex h-full items-center border-b-2 text-base font-medium transition-colors ${
                  active
                    ? 'border-warm-800 text-warm-800'
                    : 'border-transparent text-warm-500 hover:text-warm-700'
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
