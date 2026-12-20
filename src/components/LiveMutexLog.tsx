import { useMemo, useState } from 'react';
import { Download, Lock, Check, X, AlertTriangle, Info } from 'lucide-react';
import { LogCategory, LogEntry } from '../types/simulation';

interface LiveMutexLogProps {
  logs: LogEntry[];
  mutexOwner: string | null;
  isMutexMode: boolean;
}

type FilterOption = 'all' | LogCategory;

const FILTER_OPTIONS: { value: FilterOption; label: string }[] = [
  { value: 'all', label: 'All Events' },
  { value: 'lock', label: 'Lock / Release' },
  { value: 'success', label: 'Successful' },
  { value: 'fail', label: 'Unsuccessful' },
  { value: 'collision', label: 'Collisions' },
];

function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function LiveMutexLog({ logs, mutexOwner, isMutexMode }: LiveMutexLogProps) {
  const [filter, setFilter] = useState<FilterOption>('all');

  const filteredLogs = useMemo(() => {
    if (filter === 'all') return logs;
    return logs.filter((entry) => entry.category === filter);
  }, [logs, filter]);

  const handleDownloadCsv = () => {
    const headers = ['Tick', 'Thread', 'Action', 'Detail', 'TicketNumber', 'TicketsAfter', 'Category'];
    const rows = [...logs]
      .reverse()
      .map((l) =>
        [
          l.tick,
          l.threadId,
          l.action,
          l.detail,
          l.ticketNumber ?? '',
          l.ticketsAfter,
          l.category,
        ]
          .map(escapeCsvCell)
          .join(','),
      );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ticketgate-mutex-log.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const renderIcon = (category: LogCategory) => {
    switch (category) {
      case 'lock':
        return <Lock className="w-3.5 h-3.5 text-sky-700 shrink-0" aria-hidden="true" />;
      case 'success':
        return <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />;
      case 'fail':
        return <X className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />;
      case 'collision':
        return <AlertTriangle className="w-3.5 h-3.5 text-red-700 shrink-0" aria-hidden="true" />;
      default:
        return <Info className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />;
    }
  };

  return (
    <section
      id="mutex-log"
      aria-label="Real-time Mutex Lock Log"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 scroll-mt-20"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Real-Time Mutex Lock Output Log
          </h2>
          <p className="text-sm text-slate-500 mt-0.5 font-mono tabular-nums">
            Lock state:{' '}
            <span className="text-slate-900 font-medium">
              {!isMutexMode ? 'Bypassed (no lock)' : mutexOwner ? `Locked by ${mutexOwner}` : 'Unlocked'}
            </span>
            <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
            {logs.length} events recorded
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadCsv}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Export CSV
        </button>
      </div>

      {/* Filter Segmented Controls */}
      <div className="mt-4 flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setFilter(opt.value)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
              filter === opt.value
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Monospace Stream Table */}
      <div className="mt-4 border border-slate-200 rounded-lg overflow-hidden">
        <div className="max-h-[340px] overflow-y-auto overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600 font-medium">
              <tr>
                <th className="py-2.5 px-3.5 w-16 font-mono">Tick</th>
                <th className="py-2.5 px-3.5 w-24 font-mono">Thread</th>
                <th className="py-2.5 px-3.5 w-40">Event</th>
                <th className="py-2.5 px-3.5">Mutex / Booking Detail</th>
                <th className="py-2.5 px-3.5 w-28 text-right font-mono">Tickets Left</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400 font-sans text-sm">
                    No events match the selected filter yet.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((entry) => (
                  <tr
                    key={entry.id}
                    className={`transition-colors ${
                      entry.category === 'collision'
                        ? 'bg-red-50/70 text-red-950'
                        : 'hover:bg-slate-50/80 text-slate-800'
                    }`}
                  >
                    <td className="py-2 px-3.5 text-slate-500 tabular-nums whitespace-nowrap">
                      t={String(entry.tick).padStart(3, '0')}
                    </td>
                    <td className="py-2 px-3.5 font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {entry.threadId}
                    </td>
                    <td className="py-2 px-3.5 font-sans font-medium whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        {renderIcon(entry.category)}
                        <span
                          className={
                            entry.category === 'collision'
                              ? 'text-red-700'
                              : entry.category === 'success'
                                ? 'text-emerald-800'
                                : entry.category === 'lock'
                                  ? 'text-sky-800'
                                  : 'text-slate-700'
                          }
                        >
                          {entry.action}
                        </span>
                      </span>
                    </td>
                    <td className="py-2 px-3.5 font-sans text-slate-600 min-w-[240px]">
                      {entry.detail}
                    </td>
                    <td
                      className={`py-2 px-3.5 text-right font-semibold tabular-nums whitespace-nowrap ${
                        entry.ticketsAfter < 0
                          ? 'text-red-700'
                          : entry.ticketsAfter === 0
                            ? 'text-amber-700'
                            : 'text-slate-900'
                      }`}
                    >
                      {entry.ticketsAfter}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
