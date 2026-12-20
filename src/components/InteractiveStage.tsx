import { Lock, LockOpen, ShieldAlert, Check, X, Clock, ArrowRight } from 'lucide-react';
import { CustomerThread, SimulationState, TicketSlot } from '../types/simulation';

interface InteractiveStageProps {
  state: SimulationState;
  selectedTicket: number | null;
  onSelectTicket: (ticketNumber: number | null) => void;
}

function getPhaseLabel(thread: CustomerThread): string {
  switch (thread.phase) {
    case 'waiting':
      return 'Waiting';
    case 'acquired':
      return 'Acquired lock';
    case 'checking':
      return `Checking (${thread.localReadValue ?? '?'})`;
    case 'decrementing':
      return `Writing ${thread.localWriteValue ?? '?'}`;
    case 'setting_success':
      return 'Booking successful';
    case 'setting_fail':
      return 'Booking unsuccessful';
    case 'releasing':
      return 'Releasing lock';
    case 'finished':
      return thread.result ?? 'Done';
    default:
      return thread.phase;
  }
}

export function InteractiveStage({
  state,
  selectedTicket,
  onSelectTicket,
}: InteractiveStageProps) {
  const isMutex = state.mode === 'mutex';
  const isLocked = Boolean(state.mutexOwner);
  const queuedThreads = state.queue
    .map((id) => state.threads.find((t) => t.id === id))
    .filter((t): t is CustomerThread => Boolean(t));
  const activeThreads = state.activeCriticalIds
    .map((id) => state.threads.find((t) => t.id === id))
    .filter((t): t is CustomerThread => Boolean(t));
  const recentFinished = state.threads
    .filter((t) => t.phase === 'finished')
    .sort((a, b) => (b.finishedTick ?? 0) - (a.finishedTick ?? 0))
    .slice(0, 6);

  const selectedSlot: TicketSlot | undefined =
    selectedTicket !== null
      ? state.ticketSlots.find((s) => s.number === selectedTicket)
      : undefined;

  const hasOverlapInCritical = activeThreads.length > 1;
  const maxTimelineTick = Math.max(
    18,
    state.tick,
    ...state.timeline.map((s) => s.endCriticalTick + 1),
  );
  const minTimelineTick = Math.max(0, maxTimelineTick - 28);
  const spanWidth = Math.max(1, maxTimelineTick - minTimelineTick);

  return (
    <div className="space-y-6">
      {/* Concurrency Pipeline Stage */}
      <section
        aria-label="Concurrency Execution Stage"
        className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-100">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            01. Thread Flow &amp; Critical Section
          </h2>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            Tick {state.tick}
            <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
            {isMutex ? 'Mutual exclusion active' : 'Mutex bypassed (unsafe)'}
            <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
            {state.queue.length} queued
          </p>
        </div>

        {/* 4-Stage Pipeline */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
          {/* Entry Section / Waiting Queue */}
          <div className="md:col-span-3 flex flex-col bg-slate-50/80 border border-slate-200 rounded-lg p-3.5 min-h-[210px]">
            <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-slate-200/80">
              <span className="text-xs font-semibold text-slate-700">
                Entry Section
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {queuedThreads.length} waiting
              </span>
            </div>

            {queuedThreads.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-400 text-center px-2">
                {state.isComplete ? 'All threads processed' : 'Queue empty'}
              </div>
            ) : (
              <ul className="space-y-1.5 flex-1">
                {queuedThreads.slice(0, 6).map((t, idx) => (
                  <li
                    key={t.id}
                    className={`thread-bar-enter flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs font-mono border ${
                      idx === 0 && isMutex && !isLocked
                        ? 'bg-sky-50 border-sky-200 text-sky-900'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <span className="font-medium tabular-nums flex items-center gap-1.5">
                      <Clock className="w-3 h-3 text-amber-600 shrink-0" aria-hidden="true" />
                      {t.id}
                      {t.isManual && (
                        <span className="text-[11px] font-sans text-sky-700">manual</span>
                      )}
                    </span>
                    <span className="text-slate-400 tabular-nums">{t.waitTicks}t</span>
                  </li>
                ))}
                {queuedThreads.length > 6 && (
                  <li className="text-xs text-slate-500 font-mono text-center pt-1 tabular-nums">
                    +{queuedThreads.length - 6} more waiting
                  </li>
                )}
              </ul>
            )}
          </div>

          {/* Mutex Gate */}
          <div className="md:col-span-2 flex flex-col items-center justify-center bg-slate-50/80 border border-slate-200 rounded-lg p-3.5 text-center min-h-[140px]">
            <div className="text-xs font-semibold text-slate-700 mb-3">
              Mutex Gate
            </div>

            <div
              className={`w-14 h-14 rounded-full flex items-center justify-center border transition-colors duration-150 ${
                !isMutex
                  ? 'bg-red-50 border-red-300 text-red-700'
                  : isLocked
                    ? 'bg-sky-700 border-sky-800 text-white'
                    : 'bg-emerald-50 border-emerald-300 text-emerald-700'
              }`}
            >
              {!isMutex ? (
                <ShieldAlert className="w-6 h-6" aria-hidden="true" />
              ) : isLocked ? (
                <Lock className="w-6 h-6" aria-hidden="true" />
              ) : (
                <LockOpen className="w-6 h-6" aria-hidden="true" />
              )}
            </div>

            <div className="mt-3 text-xs font-semibold text-slate-900">
              {!isMutex ? 'Bypassed' : isLocked ? 'Locked' : 'Unlocked'}
            </div>
            <div className="mt-0.5 text-xs font-mono tabular-nums text-slate-500">
              {!isMutex
                ? 'No guard'
                : state.mutexOwner
                  ? `Owner: ${state.mutexOwner}`
                  : 'Ready'}
            </div>

            <div className="hidden md:flex items-center gap-1 mt-3 text-[11px] text-slate-400">
              <span>Acquire</span>
              <ArrowRight className="w-3 h-3" aria-hidden="true" />
              <span>Release</span>
            </div>
          </div>

          {/* Critical Section */}
          <div
            className={`md:col-span-4 flex flex-col rounded-lg p-3.5 min-h-[210px] border transition-colors duration-150 ${
              hasOverlapInCritical
                ? 'bg-red-50/70 border-red-300'
                : activeThreads.length === 1
                  ? 'bg-sky-50/60 border-sky-300'
                  : 'bg-slate-50/80 border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-slate-200/80">
              <span className="text-xs font-semibold text-slate-800">
                Critical Section
              </span>
              <span
                className={`text-xs font-mono tabular-nums ${
                  hasOverlapInCritical ? 'text-red-700 font-semibold' : 'text-slate-500'
                }`}
              >
                {activeThreads.length} inside
                {hasOverlapInCritical ? ' (collision)' : ''}
              </span>
            </div>

            <div className="mb-3 px-2.5 py-2 rounded-md bg-white border border-slate-200 flex items-center justify-between text-xs font-mono">
              <span className="text-slate-500">available_tickets</span>
              <span
                className={`text-base font-semibold tabular-nums ${
                  state.availableTickets < 0
                    ? 'text-red-700'
                    : state.availableTickets === 0
                      ? 'text-amber-700'
                      : 'text-slate-900'
                }`}
              >
                {state.availableTickets}
              </span>
            </div>

            {activeThreads.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-400 text-center px-2">
                No thread executing inside critical section
              </div>
            ) : (
              <ul className="space-y-2 flex-1">
                {activeThreads.map((t) => (
                  <li
                    key={t.id}
                    className={`thread-bar-enter px-3 py-2 rounded-md border text-xs ${
                      t.hasCollision
                        ? 'bg-white border-red-300 text-red-900'
                        : 'bg-white border-sky-200 text-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono font-semibold tabular-nums">
                      <span>{t.id}</span>
                      <span className={t.hasCollision ? 'text-red-700' : 'text-sky-700'}>
                        {getPhaseLabel(t)}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                      <span>
                        read: {t.localReadValue ?? '—'}
                        {t.localWriteValue !== undefined ? ` → write: ${t.localWriteValue}` : ''}
                      </span>
                      {t.assignedTicket !== undefined && (
                        <span>Ticket #{String(t.assignedTicket).padStart(2, '0')}</span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {hasOverlapInCritical && (
              <p className="mt-2 text-xs text-red-700 font-medium">
                Multiple threads entered simultaneously and read stale inventory.
              </p>
            )}
          </div>

          {/* Remainder Section */}
          <div className="md:col-span-3 flex flex-col bg-slate-50/80 border border-slate-200 rounded-lg p-3.5 min-h-[210px]">
            <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-slate-200/80">
              <span className="text-xs font-semibold text-slate-700">
                Remainder Output
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {state.successCount + state.failCount} done
              </span>
            </div>

            {recentFinished.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-400 text-center px-2">
                Completed results appear here
              </div>
            ) : (
              <ul className="space-y-1.5 flex-1">
                {recentFinished.map((t) => {
                  const ok = t.result === 'Booking successful';
                  return (
                    <li
                      key={t.id}
                      className="thread-bar-enter flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-white border border-slate-200 text-xs"
                    >
                      <span className="font-mono font-medium text-slate-800 tabular-nums flex items-center gap-1.5 shrink-0">
                        {ok ? (
                          <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                        ) : (
                          <X className="w-3.5 h-3.5 text-red-700 shrink-0" aria-hidden="true" />
                        )}
                        {t.id}
                      </span>
                      <span
                        className={`truncate text-right font-medium ${
                          t.hasCollision
                            ? 'text-red-700'
                            : ok
                              ? 'text-emerald-700'
                              : 'text-slate-600'
                        }`}
                      >
                        {ok
                          ? `#${String(t.assignedTicket ?? 0).padStart(2, '0')}${t.hasCollision ? '!' : ' ok'}`
                          : 'Sold out'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Execution Gantt Strip proving mutual exclusion vs overlap */}
        <div className="mt-5 pt-4 border-t border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <h3 className="text-xs font-semibold text-slate-700">
              Recent Critical Section Overlap Check
            </h3>
            <div className="flex items-center gap-4 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-sky-600 inline-block" aria-hidden="true" />
                Guarded
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-red-600 inline-block" aria-hidden="true" />
                Race overlap
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-200 inline-block" aria-hidden="true" />
                Waiting
              </span>
            </div>
          </div>

          {state.timeline.length === 0 ? (
            <p className="text-xs text-slate-400 py-3">
              Start or step threads to inspect whether critical section bars execute sequentially or overlap.
            </p>
          ) : (
            <div className="space-y-1 max-h-[156px] overflow-y-auto pr-1">
              {state.timeline.slice(-8).map((span) => {
                const waitStart = Math.max(minTimelineTick, span.startWaitTick);
                const critStart = Math.max(minTimelineTick, span.startCriticalTick);
                const critEnd = Math.max(critStart + 0.6, span.endCriticalTick);

                const waitLeft = ((waitStart - minTimelineTick) / spanWidth) * 100;
                const waitWidth = Math.max(0, ((critStart - waitStart) / spanWidth) * 100);
                const critLeft = ((critStart - minTimelineTick) / spanWidth) * 100;
                const critWidth = Math.max(2.2, ((critEnd - critStart) / spanWidth) * 100);

                return (
                  <div key={`${span.threadId}-${span.startCriticalTick}`} className="flex items-center gap-2.5">
                    <span className="w-11 text-[11px] font-mono text-slate-500 tabular-nums shrink-0">
                      {span.threadId}
                    </span>
                    <div className="relative flex-1 h-4 bg-slate-100 rounded-sm overflow-hidden">
                      {waitWidth > 0 && (
                        <div
                          className="absolute top-1 bottom-1 bg-slate-300/80 rounded-xs"
                          style={{
                            left: `${Math.min(100, waitLeft)}%`,
                            width: `${Math.min(100 - waitLeft, waitWidth)}%`,
                          }}
                          title={`${span.threadId} waited`}
                        />
                      )}
                      <div
                        className={`absolute top-0.5 bottom-0.5 rounded-xs ${
                          span.hasCollision
                            ? 'bg-red-600'
                            : span.result === 'Booking successful'
                              ? 'bg-sky-600'
                              : 'bg-slate-500'
                        }`}
                        style={{
                          left: `${Math.min(98, critLeft)}%`,
                          width: `${Math.min(100 - critLeft, critWidth)}%`,
                        }}
                        title={`${span.threadId}: ticks ${span.startCriticalTick}–${span.endCriticalTick}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Live 50-Ticket Inventory Grid */}
      <section
        aria-label="Live Ticket Inventory"
        className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-100">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            02. Ticket Inventory Board
          </h2>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            {state.availableTickets} remaining of {state.initialTickets}
            <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
            Click any ticket to inspect owner
          </p>
        </div>

        <div className="mt-4 grid grid-cols-5 sm:grid-cols-10 gap-1.5">
          {state.ticketSlots.map((slot) => {
            const isClaimed = slot.claimedBy.length > 0;
            const isSelected = selectedTicket === slot.number;
            return (
              <button
                key={slot.number}
                type="button"
                onClick={() => onSelectTicket(isSelected ? null : slot.number)}
                aria-label={`Ticket ${slot.number}: ${
                  slot.isDoubleBooked
                    ? `Double-booked by ${slot.claimedBy.join(', ')}`
                    : isClaimed
                      ? `Booked by ${slot.claimedBy[0]}`
                      : 'Available'
                }`}
                className={`h-10 rounded-md border text-xs font-mono tabular-nums flex flex-col items-center justify-center transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-1 ${
                  slot.isDoubleBooked
                    ? 'bg-red-600 border-red-700 text-white font-semibold'
                    : isClaimed
                      ? 'bg-sky-700 border-sky-800 text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-100'
                } ${isSelected ? 'ring-2 ring-slate-900 ring-offset-1' : ''}`}
              >
                <span className="leading-none">{String(slot.number).padStart(2, '0')}</span>
                <span className="text-[11px] leading-none mt-0.5 opacity-85">
                  {slot.isDoubleBooked ? `×${slot.claimedBy.length}` : isClaimed ? slot.claimedBy[0].replace('C-', '') : 'open'}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4 text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-slate-100 border border-slate-300 inline-block" aria-hidden="true" />
              Available
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-sky-700 inline-block" aria-hidden="true" />
              Booked once
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-red-600 inline-block" aria-hidden="true" />
              Double-booked (race)
            </span>
          </div>

          {selectedSlot ? (
            <div className="font-mono text-slate-800 tabular-nums">
              Ticket #{String(selectedSlot.number).padStart(2, '0')}:{' '}
              {selectedSlot.claimedBy.length === 0 ? (
                <span className="text-slate-500">Available</span>
              ) : (
                <span className={selectedSlot.isDoubleBooked ? 'text-red-700 font-semibold' : 'text-sky-800 font-medium'}>
                  Claimed by {selectedSlot.claimedBy.join(', ')}
                </span>
              )}
            </div>
          ) : (
            <span className="text-slate-400">No ticket selected</span>
          )}
        </div>
      </section>
    </div>
  );
}
