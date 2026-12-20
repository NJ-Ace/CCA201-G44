import { useEffect, useState, useCallback } from 'react';
import { Lock, LockOpen, ShieldAlert, Check, X, AlertTriangle } from 'lucide-react';
import { TopBar } from './components/TopBar';
import { InteractiveStage } from './components/InteractiveStage';
import { ControlDeck } from './components/ControlDeck';
import { LiveMutexLog } from './components/LiveMutexLog';
import { ComparisonPanel } from './components/ComparisonPanel';
import { TicketLookupPanel } from './components/TicketLookupPanel';
import {
  createInitialState,
  enqueueManualCustomer,
  stepSimulation,
} from './simulation/engine';
import { SimulationConfig, SimulationMode, SimulationState } from './types/simulation';

const INITIAL_CONFIG: SimulationConfig = {
  mode: 'mutex',
  initialTickets: 50,
  totalThreads: 60,
  speed: 2,
};

export default function App() {
  const [config, setConfig] = useState<SimulationConfig>(INITIAL_CONFIG);
  const [simState, setSimState] = useState<SimulationState>(() =>
    createInitialState(
      INITIAL_CONFIG.mode,
      INITIAL_CONFIG.initialTickets,
      INITIAL_CONFIG.totalThreads,
    ),
  );
  const [isRunning, setIsRunning] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<number | null>(null);

  // Stop simulation cleanly once all threads finish
  useEffect(() => {
    if (simState.isComplete && isRunning) {
      setIsRunning(false);
    }
  }, [simState.isComplete, isRunning]);

  // Simulation discrete-event clock driven by speed slider
  useEffect(() => {
    if (!isRunning) return;
    const intervalMs = Math.max(85, Math.round(460 / config.speed));
    const timer = window.setInterval(() => {
      setSimState((prev) => stepSimulation(prev));
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isRunning, config.speed]);

  const handleReset = useCallback(
    (override?: Partial<SimulationConfig>) => {
      const next = { ...config, ...override };
      setIsRunning(false);
      setSelectedTicket(null);
      setConfig(next);
      setSimState(createInitialState(next.mode, next.initialTickets, next.totalThreads));
    },
    [config],
  );

  const handleModeChange = (mode: SimulationMode) => {
    if (mode === config.mode) return;
    handleReset({ mode });
  };

  const handleConfigChange = (partial: Partial<SimulationConfig>) => {
    // Adjusting speed updates immediately without resetting live progress
    if (
      partial.speed !== undefined &&
      partial.initialTickets === undefined &&
      partial.totalThreads === undefined
    ) {
      setConfig((prev) => ({ ...prev, speed: partial.speed! }));
      return;
    }
    handleReset(partial);
  };

  const handleToggleRun = () => {
    if (simState.isComplete) {
      handleReset();
      setIsRunning(true);
      return;
    }
    setIsRunning((prev) => !prev);
  };

  const handleStep = () => {
    setIsRunning(false);
    setSimState((prev) => stepSimulation(prev));
  };

  const handleManualBook = () => {
    setSimState((prev) => {
      const queued = enqueueManualCustomer(prev);
      // If simulation is paused or already finished, advance one tick right away for feedback
      return isRunning ? queued : stepSimulation(queued);
    });
  };

  const isMutex = simState.mode === 'mutex';
  const progressPct = Math.min(
    100,
    Math.round(
      ((simState.successCount + simState.failCount) /
        Math.max(1, simState.totalThreadsTarget + simState.manualCounter)) *
        100,
    ),
  );
  const ticketFillPct = Math.max(
    0,
    Math.min(100, Math.round((Math.max(0, simState.availableTickets) / simState.initialTickets) * 100)),
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        isRunning={isRunning}
        isComplete={simState.isComplete}
        onPrimaryAction={handleToggleRun}
      />

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-5 sm:px-8 py-8 sm:py-10 space-y-8">
        {/* Intro Heading */}
        <section id="simulator" className="scroll-mt-20">
          <div className="max-w-3xl">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
              Ticket Check &amp; Mutex Lock Simulator
            </h1>
            <p className="mt-2.5 text-[15px] sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              Watch concurrent customer threads call <code className="font-mono text-[14px] text-slate-800">BookTicket(customer)</code> against a shared pool of {simState.initialTickets} tickets. Compare protected mutual exclusion against an unguarded race condition.
            </p>
          </div>

          {/* Full-Width Live Dashboard KPI Strip */}
          <div
            aria-label="Live Ticket Dashboard Summary"
            className="mt-6 bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200"
          >
            {/* Metric 1: Live Ticket Count */}
            <div className="p-5">
              <div className="text-xs font-medium text-slate-500">Live Available Tickets</div>
              <div className="mt-1.5 flex items-baseline gap-2 font-mono tabular-nums">
                <span
                  className={`text-3xl font-semibold tracking-tight ${
                    simState.availableTickets < 0
                      ? 'text-red-700'
                      : simState.availableTickets === 0
                        ? 'text-amber-700'
                        : 'text-slate-900'
                  }`}
                >
                  {simState.availableTickets}
                </span>
                <span className="text-sm text-slate-400">/ {simState.initialTickets}</span>
              </div>
              <div className="mt-3 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-150 ${
                    simState.availableTickets < 0 ? 'bg-red-600' : 'bg-sky-700'
                  }`}
                  style={{ width: `${simState.availableTickets < 0 ? 100 : ticketFillPct}%` }}
                />
              </div>
            </div>

            {/* Metric 2: Mutex Lock State */}
            <div className="p-5 border-l border-slate-200 lg:border-l-0">
              <div className="text-xs font-medium text-slate-500">Mutex Lock State</div>
              <div className="mt-1.5 flex items-center gap-2">
                {!isMutex ? (
                  <ShieldAlert className="w-5 h-5 text-red-700 shrink-0" aria-hidden="true" />
                ) : simState.mutexOwner ? (
                  <Lock className="w-5 h-5 text-sky-700 shrink-0" aria-hidden="true" />
                ) : (
                  <LockOpen className="w-5 h-5 text-emerald-700 shrink-0" aria-hidden="true" />
                )}
                <span
                  className={`text-xl font-semibold ${
                    !isMutex
                      ? 'text-red-700'
                      : simState.mutexOwner
                        ? 'text-sky-800'
                        : 'text-emerald-800'
                  }`}
                >
                  {!isMutex ? 'Bypassed' : simState.mutexOwner ? 'Locked' : 'Unlocked'}
                </span>
              </div>
              <div className="mt-2.5 text-xs font-mono tabular-nums text-slate-500">
                {!isMutex
                  ? `${simState.activeCriticalIds.length} active in critical section`
                  : simState.mutexOwner
                    ? `Held by ${simState.mutexOwner} · ${simState.queue.length} waiting`
                    : `Queue: ${simState.queue.length} waiting`}
              </div>
            </div>

            {/* Metric 3: Successful Bookings */}
            <div className="p-5">
              <div className="text-xs font-medium text-slate-500">Booking Successful</div>
              <div className="mt-1.5 flex items-baseline gap-2 font-mono tabular-nums">
                <span className="text-3xl font-semibold tracking-tight text-emerald-700">
                  {simState.successCount}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-sans text-emerald-700 font-medium">
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  Confirmed
                </span>
              </div>
              <div className="mt-2.5 text-xs font-mono tabular-nums text-slate-500">
                Progress: {progressPct}% ({simState.successCount + simState.failCount} /{' '}
                {simState.totalThreadsTarget + simState.manualCounter})
              </div>
            </div>

            {/* Metric 4: Unsuccessful / Race Collisions */}
            <div className="p-5 border-l border-slate-200 lg:border-l-0">
              <div className="text-xs font-medium text-slate-500">
                {simState.oversoldCount > 0 || simState.lostUpdateCount > 0
                  ? 'Unsuccessful / Race Errors'
                  : 'Booking Unsuccessful'}
              </div>
              <div className="mt-1.5 flex items-baseline gap-2 font-mono tabular-nums">
                <span
                  className={`text-3xl font-semibold tracking-tight ${
                    simState.oversoldCount > 0 || simState.collisionCount > 0
                      ? 'text-red-700'
                      : 'text-slate-900'
                  }`}
                >
                  {simState.failCount}
                </span>
                {simState.collisionCount > 0 ? (
                  <span className="inline-flex items-center gap-1 text-xs font-sans text-red-700 font-medium">
                    <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                    {simState.collisionCount} collisions
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-sans text-slate-500 font-medium">
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    Sold out
                  </span>
                )}
              </div>
              <div className="mt-2.5 text-xs font-mono tabular-nums text-slate-500">
                {simState.oversoldCount > 0 || simState.lostUpdateCount > 0
                  ? `Oversold: ${simState.oversoldCount} · Lost updates: ${simState.lostUpdateCount}`
                  : '0 duplicate ticket claims'}
              </div>
            </div>
          </div>

          {/* Two-Zone Interactive Sandbox */}
          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8">
              <InteractiveStage
                state={simState}
                selectedTicket={selectedTicket}
                onSelectTicket={setSelectedTicket}
              />
            </div>

            <div className="lg:col-span-4">
              <ControlDeck
                config={config}
                state={simState}
                isRunning={isRunning}
                onModeChange={handleModeChange}
                onConfigChange={handleConfigChange}
                onToggleRun={handleToggleRun}
                onStep={handleStep}
                onReset={() => handleReset()}
                onManualBook={handleManualBook}
              />
            </div>
          </div>
        </section>

        {/* Real-Time Mutex Lock Output Log */}
        <LiveMutexLog
          logs={simState.logs}
          mutexOwner={simState.mutexOwner}
          isMutexMode={isMutex}
        />

        {/* Side-by-Side Race Comparison */}
        <ComparisonPanel
          initialTickets={config.initialTickets}
          totalThreads={config.totalThreads}
        />

        {/* Ticket Check Lookup */}
        <TicketLookupPanel
          state={simState}
          onSelectTicket={(ticketNum) => {
            setSelectedTicket(ticketNum);
            document.getElementById('simulator')?.scrollIntoView({ behavior: 'smooth' });
          }}
        />
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>TicketGate · Interactive Mutex Lock &amp; Concurrency Sandbox</span>
          <a
            href="#simulator"
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors"
          >
            Back to top
          </a>
        </div>
      </footer>
    </div>
  );
}
