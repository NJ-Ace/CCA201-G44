import { Play, Pause, RotateCcw } from 'lucide-react';

interface TopBarProps {
  isRunning: boolean;
  isComplete: boolean;
  onPrimaryAction: () => void;
}

export function TopBar({ isRunning, isComplete, onPrimaryAction }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        <a
          href="#simulator"
          className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 rounded-sm"
        >
          TicketGate
        </a>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <a
            href="#simulator"
            className="hover:text-slate-900 hover:underline underline-offset-4 decoration-slate-300 transition-colors whitespace-nowrap shrink-0"
          >
            Simulator
          </a>
          <a
            href="#mutex-log"
            className="hover:text-slate-900 hover:underline underline-offset-4 decoration-slate-300 transition-colors whitespace-nowrap shrink-0"
          >
            Mutex Log
          </a>
          <a
            href="#compare"
            className="hover:text-slate-900 hover:underline underline-offset-4 decoration-slate-300 transition-colors whitespace-nowrap shrink-0"
          >
            Race Compare
          </a>
          <a
            href="#lookup"
            className="hover:text-slate-900 hover:underline underline-offset-4 decoration-slate-300 transition-colors whitespace-nowrap shrink-0"
          >
            Ticket Lookup
          </a>
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onPrimaryAction}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 active:scale-[0.99] rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
          >
            {isComplete ? (
              <>
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Run Again
              </>
            ) : isRunning ? (
              <>
                <Pause className="w-4 h-4" aria-hidden="true" />
                Pause Threads
              </>
            ) : (
              <>
                <Play className="w-4 h-4" aria-hidden="true" />
                Simulate Threads
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
