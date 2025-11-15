import { Header } from '@/components/header';
import { Workflow } from '@/components/workflow';

export default function Home() {
  return (
    <div className="relative min-h-screen w-full bg-background font-body">
      <Header />
      <main className="flex min-h-screen flex-col items-center justify-center p-4 pt-24 sm:pt-28">
        <Workflow />
      </main>
    </div>
  );
}
