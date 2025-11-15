import { Bot } from 'lucide-react';

export function Header() {
  return (
    <header className="absolute top-0 left-0 right-0 p-4 flex items-center justify-center border-b border-b-border/10">
      <div className="flex items-center gap-3 text-2xl font-bold text-primary">
        <Bot className="h-7 w-7" />
        <h1 className="font-headline tracking-wide">AutoPilot</h1>
      </div>
    </header>
  );
}
