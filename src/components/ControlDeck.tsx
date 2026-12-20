import { Play, Pause, SkipForward, RotateCcw, TicketPlus } from 'lucide-react';
import { SimulationConfig, SimulationMode, SimulationState } from '../types/simulation';
import { PSEUDOCODE_LINES } from '../simulation/pseudocode';

interface ControlDeckProps {
  config: SimulationConfig;
  state: SimulationState;
  isRunning: boolean;
  onModeChange: (mode: SimulationMode) => void;
  onConfigChange: (partial: Partial<SimulationConfig>) => void;
  onToggleRun: () => void;
  onStep: () => void;
  onReset: () => void;
  onManualBook: () => void;
}

export function ControlDeck({
  config,
  state,
  isRunning,
  onModeChange,
  onConfigChange,
  onToggleRun,
  onStep,
  onReset,
  onManualBook,
}: ControlDeckProps) {
  const isUnsafe = config.mode === 'unsafe';

  return (
    <aside className="space-y-6">
      {/* Simulation Controls Card */}
      <section
        aria-label="Simulation Controls"
        className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6"
      >
        <div className="pb-4 border-b border-slate-100">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Controls
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Switch lock mode or tune concurrent arrivals to observe mutual exclusion.
          </p>
        </div>

        {/* Mode Segmented Toggle */}
        <div className="mt-4">
          <span className="block text-xs font-medium text-slate-700 mb-2">
            Concurrency Guard
          </span>
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg" role="group" aria-label="Lock mode">
            <button
              type="button"
              onClick={() => onModeChange('mutex')}
              className={`py-2 px-3 text-xs font-medium rounded-md transition-all whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
                config.mode === 'mutex'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mutex Enabled
            </button>
            <button
              type="button"
              onClick={() => onModeChange('unsafe')}
              className={`py-2 px-3 text-xs font-medium rounded-md transition-all whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
                config.mode === 'unsafe'
                  ? 'bg-white text-red-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              No Mutex (Race)
            </button>
          </div>
        </div>

        {/* Playback Controls */}
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onToggleRun}
            disabled={state.isComplete}
            className="col-span-2 inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
          >
            {isRunning ? (
              <>
                <Pause className="w-4 h-4" aria-hidden="true" />
                Pause Simulation
              </>
            ) : (
              <>
                <Play className="w-4 h-4" aria-hidden="true" />
                {state.tick === 0 ? 'Start Concurrent Threads' : 'Resume Threads'}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onStep}
            disabled={state.isComplete}
            className="inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
          >
            <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
            Step Once
          </button>

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset
          </button>

          <button
            type="button"
            onClick={onManualBook}
            className="col-span-2 inline-flex items-center justify-center gap-2 py-2 px-3 text-xs font-medium text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
          >
            <TicketPlus className="w-3.5 h-3.5" aria-hidden="true" />
            Check &amp; Book 1 Ticket Now
          </button>
        </div>

        {/* Sliders */}
        <div className="mt-5 pt-4 border-t border-slate-100 space-y-4">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="slider-tickets" className="font-medium text-slate-700">
                Initial Tickets
              </label>
              <span className="font-mono tabular-nums text-slate-900 font-medium">
                {config.initialTickets} tickets
              </span>
            </div>
            <input
              id="slider-tickets"
              type="range"
              min={10}
              max={50}
              step={5}
              value={config.initialTickets}
              onChange={(e) => onConfigChange({ initialTickets: Number(e.target.value) })}
              className="w-full accent-sky-700 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="slider-threads" className="font-medium text-slate-700">
                Customer Threads
              </label>
              <span className="font-mono tabular-nums text-slate-900 font-medium">
                {config.totalThreads} threads
              </span>
            </div>
            <input
              id="slider-threads"
              type="range"
              min={10}
              max={80}
              step={5}
              value={config.totalThreads}
              onChange={(e) => onConfigChange({ totalThreads: Number(e.target.value) })}
              className="w-full accent-sky-700 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="slider-speed" className="font-medium text-slate-700">
                Simulation Speed
              </label>
              <span className="font-mono tabular-nums text-slate-900 font-medium">
                {config.speed.toFixed(1)}×
              </span>
            </div>
            <input
              id="slider-speed"
              type="range"
              min={0.5}
              max={4}
              step={0.5}
              value={config.speed}
              onChange={(e) => onConfigChange({ speed: Number(e.target.value) })}
              className="w-full accent-sky-700 cursor-pointer"
            />
          </div>
        </div>
      </section>

      {/* Synchronized Pseudocode Execution Trace */}
      <section
        aria-label="Synchronized Pseudocode"
        className="bg-slate-900 text-slate-100 border border-slate-800 rounded-xl p-5"
      >
        <div className="flex items-baseline justify-between gap-2 pb-3 mb-3 border-b border-slate-800">
          <h2 className="font-display text-base font-semibold text-white">
            BookTicket Pseudocode
          </h2>
          <span className="text-xs font-mono text-slate-400 tabular-nums">
            {state.activeActor ? `Actor: ${state.activeActor}` : 'Idle'}
          </span>
        </div>

        <pre className="text-[11.5px] leading-[1.65] font-mono overflow-x-auto">
          <code>
            {PSEUDOCODE_LINES.map((line) => {
              const isActive = line.lineNumber === state.activeLine;
              const isComment = line.text.startsWith('//');
              const isBypassed = isUnsafe && line.isMutexOp;
              const renderedText = line.text.replace('{INITIAL}', String(state.initialTickets));

              return (
                <div
                  key={line.lineNumber}
                  className={`flex items-start px-2 rounded-xs transition-colors duration-100 ${
                    isActive
                      ? 'bg-sky-600/30 text-white'
                      : isBypassed
                        ? 'text-red-400/75 line-through'
                        : isComment
                          ? 'text-slate-400'
                          : 'text-slate-200'
                  }`}
                >
                  <span className="w-6 shrink-0 text-right pr-2.5 select-none text-slate-500 tabular-nums">
                    {line.lineNumber}
                  </span>
                  <span
                    className="whitespace-pre"
                    style={{ paddingLeft: `${line.indent * 12}px` }}
                  >
                    {renderedText || ' '}
                  </span>
                </div>
              );
            })}
          </code>
        </pre>
      </section>
    </aside>
  );
}
