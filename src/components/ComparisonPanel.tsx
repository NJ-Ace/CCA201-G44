import { useState } from 'react';
import { Check, AlertTriangle, Play } from 'lucide-react';
import { runComparisonBurst } from '../simulation/engine';
import { ComparisonResult } from '../types/simulation';

interface ComparisonPanelProps {
  initialTickets: number;
  totalThreads: number;
}

export function ComparisonPanel({ initialTickets, totalThreads }: ComparisonPanelProps) {
  const [results, setResults] = useState<{
    mutex: ComparisonResult;
    unsafe: ComparisonResult;
  } | null>(() => runComparisonBurst(initialTickets, totalThreads));

  const handleRunBoth = () => {
    setResults(runComparisonBurst(initialTickets, totalThreads));
  };

  const renderColumn = (data: ComparisonResult) => {
    const isSafe = data.mode === 'mutex';
    return (
      <div
        className={`rounded-lg border p-5 ${
          data.invariantPassed
            ? 'bg-slate-50/70 border-slate-200'
            : 'bg-red-50/50 border-red-200'
        }`}
      >
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200/80">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              {isSafe ? 'With Mutex Lock' : 'Without Mutex Lock'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {isSafe
                ? 'ACQUIRE and RELEASE guard the critical section.'
                : 'Concurrent threads interleave stale reads and writes.'}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0 ${
              data.invariantPassed ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {data.invariantPassed ? (
              <>
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                Passed
              </>
            ) : (
              <>
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                Violated
              </>
            )}
          </span>
        </div>

        <dl className="mt-4 divide-y divide-slate-200/70 text-xs">
          <div className="py-2 flex items-center justify-between gap-4">
            <dt className="text-slate-600">Booking successful</dt>
            <dd className="font-mono font-semibold text-slate-900 tabular-nums">
              {data.successCount} / {data.initialTickets}
            </dd>
          </div>
          <div className="py-2 flex items-center justify-between gap-4">
            <dt className="text-slate-600">Booking unsuccessful</dt>
            <dd className="font-mono font-semibold text-slate-900 tabular-nums">
              {data.failCount}
            </dd>
          </div>
          <div className="py-2 flex items-center justify-between gap-4">
            <dt className="text-slate-600">Final available_tickets</dt>
            <dd
              className={`font-mono font-semibold tabular-nums ${
                data.finalAvailableTickets !== data.expectedFinalTickets
                  ? 'text-red-700'
                  : 'text-emerald-700'
              }`}
            >
              {data.finalAvailableTickets}
              {data.finalAvailableTickets !== data.expectedFinalTickets && (
                <span className="font-sans font-normal text-red-600 ml-1">
                  (expected {data.expectedFinalTickets})
                </span>
              )}
            </dd>
          </div>
          <div className="py-2 flex items-center justify-between gap-4">
            <dt className="text-slate-600">Duplicate ticket claims</dt>
            <dd
              className={`font-mono font-semibold tabular-nums ${
                data.duplicateClaims > 0 ? 'text-red-700' : 'text-slate-900'
              }`}
            >
              {data.duplicateClaims}
            </dd>
          </div>
          <div className="py-2 flex items-center justify-between gap-4">
            <dt className="text-slate-600">Oversold beyond inventory</dt>
            <dd
              className={`font-mono font-semibold tabular-nums ${
                data.oversoldCount > 0 ? 'text-red-700' : 'text-slate-900'
              }`}
            >
              {data.oversoldCount}
            </dd>
          </div>
          <div className="py-2 flex items-center justify-between gap-4">
            <dt className="text-slate-600">Max threads in critical section</dt>
            <dd
              className={`font-mono font-semibold tabular-nums ${
                data.maxConcurrentInCritical > 1 ? 'text-red-700' : 'text-emerald-700'
              }`}
            >
              {data.maxConcurrentInCritical}
            </dd>
          </div>
        </dl>
      </div>
    );
  };

  return (
    <section
      id="compare"
      aria-label="Mutex vs Race Condition Comparison"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 scroll-mt-20"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Side-by-Side Comparison
          </h2>
          <p className="text-sm text-slate-500 mt-0.5 font-mono tabular-nums">
            {totalThreads} concurrent threads competing for {initialTickets} tickets
          </p>
        </div>

        <button
          type="button"
          onClick={handleRunBoth}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
        >
          <Play className="w-3.5 h-3.5" aria-hidden="true" />
          Run Both Scenarios
        </button>
      </div>

      {results && (
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
          {renderColumn(results.mutex)}
          {renderColumn(results.unsafe)}
        </div>
      )}
    </section>
  );
}
