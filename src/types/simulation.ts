export type SimulationMode = 'mutex' | 'unsafe';

export type ThreadPhase =
  | 'pending'
  | 'waiting'
  | 'acquired'
  | 'checking'
  | 'decrementing'
  | 'setting_success'
  | 'setting_fail'
  | 'releasing'
  | 'displaying'
  | 'finished';

export type BookingResult = 'Booking successful' | 'Booking unsuccessful';

export interface CustomerThread {
  id: string;
  label: string;
  index: number;
  phase: ThreadPhase;
  result?: BookingResult;
  assignedTicket?: number;
  localReadValue?: number;
  localWriteValue?: number;
  isManual?: boolean;
  hasCollision?: boolean;
  arrivalTick: number;
  enteredCriticalTick?: number;
  exitedCriticalTick?: number;
  finishedTick?: number;
  /** Number of ticks spent waiting for the mutex lock */
  waitTicks: number;
  /** Remaining ticks before thread can advance its current action in unsafe mode */
  subStepDelay: number;
}

export interface TicketSlot {
  number: number;
  claimedBy: string[];
  isDoubleBooked: boolean;
}

export type LogCategory = 'success' | 'fail' | 'lock' | 'collision' | 'system';

export interface LogEntry {
  id: number;
  tick: number;
  threadId: string;
  action: string;
  detail: string;
  category: LogCategory;
  ticketsAfter: number;
  ticketNumber?: number;
}

export interface TimelineSpan {
  threadId: string;
  startWaitTick: number;
  startCriticalTick: number;
  endCriticalTick: number;
  result?: BookingResult;
  hasCollision: boolean;
}

export interface SimulationState {
  mode: SimulationMode;
  initialTickets: number;
  availableTickets: number;
  totalThreadsTarget: number;
  tick: number;
  mutexOwner: string | null;
  threads: CustomerThread[];
  queue: string[];
  activeCriticalIds: string[];
  ticketSlots: TicketSlot[];
  logs: LogEntry[];
  timeline: TimelineSpan[];
  activeLine: number;
  activeActor: string | null;
  successCount: number;
  failCount: number;
  collisionCount: number;
  oversoldCount: number;
  lostUpdateCount: number;
  manualCounter: number;
  nextThreadToSpawn: number;
  isComplete: boolean;
}

export interface SimulationConfig {
  mode: SimulationMode;
  initialTickets: number;
  totalThreads: number;
  speed: number;
}

export interface PseudocodeLine {
  lineNumber: number;
  text: string;
  indent: number;
  section?: 'init' | 'entry' | 'critical' | 'exit' | 'remainder' | 'main';
  isMutexOp?: boolean;
}

export interface ComparisonResult {
  mode: SimulationMode;
  initialTickets: number;
  totalThreads: number;
  successCount: number;
  failCount: number;
  finalAvailableTickets: number;
  expectedFinalTickets: number;
  uniqueTicketsIssued: number;
  duplicateClaims: number;
  oversoldCount: number;
  lostUpdates: number;
  maxConcurrentInCritical: number;
  invariantPassed: boolean;
}
