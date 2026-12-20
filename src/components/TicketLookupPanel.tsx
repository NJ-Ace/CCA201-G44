import { useMemo, useState } from 'react';
import { Search, Check, X, AlertTriangle, Lock } from 'lucide-react';
import { CustomerThread, SimulationState } from '../types/simulation';

interface TicketLookupPanelProps {
  state: SimulationState;
  onSelectTicket: (ticketNumber: number | null) => void;
}

export function TicketLookupPanel({ state, onSelectTicket }: TicketLookupPanelProps) {
  const [query, setQuery] = useState('');

  const matches = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    const list = state.threads.filter((t) => t.phase !== 'pending');
    if (!trimmed) {
      return [...list]
        .sort((a, b) => (b.finishedTick ?? b.arrivalTick) - (a.finishedTick ?? a.arrivalTick))
        .slice(0, 12);
    }

    const numericQuery = trimmed.replace('#', '').replace(/^0+/, '');
    return list.filter((t) => {
      const idMatch = t.id.toLowerCase().includes(trimmed) || t.label.toLowerCase().includes(trimmed);
      const ticketMatch =
        t.assignedTicket !== undefined &&
        (String(t.assignedTicket) === numericQuery ||
          String(t.assignedTicket).padStart(2, '0').includes(trimmed.replace('#', '')));
      return idMatch || ticketMatch;
    });
  }, [query, state.threads]);

  const renderStatus = (thread: CustomerThread) => {
    if (thread.hasCollision) {
      return (
        <span className="inline-flex items-center gap-1 text-red-700 font-medium">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Collision detected
        </span>
      );
    }
    if (thread.phase === 'finished') {
      if (thread.result === 'Booking successful') {
        return (
          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
            <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Booking successful
          </span>
        );
      }
      return (
        <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
          <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Booking unsuccessful
        </span>
      );
    }
    if (thread.phase === 'waiting') {
      return <span className="text-amber-700 font-medium">Waiting for lock</span>;
    }
    return (
      <span className="inline-flex items-center gap-1 text-sky-700 font-medium">
        <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
        In critical section
      </span>
    );
  };

  return (
    <section
      id="lookup"
      aria-label="Ticket Check Lookup"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 scroll-mt-20"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Ticket Check Lookup
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Verify any customer thread or assigned ticket number against the shared inventory.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search C-14, M-01, or #27..."
            aria-label="Search customer thread or ticket number"
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600 transition-colors"
          />
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="border-b border-slate-200 text-slate-500 font-medium">
            <tr>
              <th className="py-2.5 px-3 font-mono">Customer</th>
              <th className="py-2.5 px-3">Booking Result</th>
              <th className="py-2.5 px-3 font-mono">Ticket</th>
              <th className="py-2.5 px-3 font-mono">Read Value</th>
              <th className="py-2.5 px-3 font-mono">Write Value</th>
              <th className="py-2.5 px-3 text-right font-mono">Wait Ticks</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {matches.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-400 text-sm">
                  No matching customer thread or ticket found for &ldquo;{query}&rdquo;.
                </td>
              </tr>
            ) : (
              matches.map((thread) => (
                <tr
                  key={thread.id}
                  onClick={() => {
                    if (thread.assignedTicket !== undefined) {
                      onSelectTicket(thread.assignedTicket);
                    }
                  }}
                  className={`transition-colors ${
                    thread.assignedTicket !== undefined
                      ? 'cursor-pointer hover:bg-slate-50'
                      : 'hover:bg-slate-50/50'
                  }`}
                >
                  <td className="py-2.5 px-3 font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                    {thread.id}
                    {thread.isManual && (
                      <span className="ml-2 font-sans font-normal text-sky-700">manual</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">{renderStatus(thread)}</td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-slate-800 whitespace-nowrap">
                    {thread.assignedTicket !== undefined
                      ? `#${String(thread.assignedTicket).padStart(2, '0')}`
                      : '—'}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {thread.localReadValue ?? '—'}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {thread.localWriteValue ?? '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                    {thread.waitTicks}t
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
