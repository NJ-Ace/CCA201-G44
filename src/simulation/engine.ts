import {
  ComparisonResult,
  CustomerThread,
  LogEntry,
  SimulationMode,
  SimulationState,
  TicketSlot,
} from '../types/simulation';
import { LINE_MAP } from './pseudocode';

let globalLogId = 1;

function createTicketSlots(count: number): TicketSlot[] {
  return Array.from({ length: count }, (_, idx) => ({
    number: idx + 1,
    claimedBy: [],
    isDoubleBooked: false,
  }));
}

function makeThread(index: number, arrivalTick: number, isManual = false): CustomerThread {
  const padded = String(index).padStart(2, '0');
  const id = isManual ? `M-${padded}` : `C-${padded}`;
  return {
    id,
    label: isManual ? `Guest ${padded}` : `Customer ${padded}`,
    index,
    phase: 'waiting',
    arrivalTick,
    waitTicks: 0,
    subStepDelay: 0,
    isManual,
  };
}

function pushLog(
  logs: LogEntry[],
  tick: number,
  threadId: string,
  action: string,
  detail: string,
  category: LogEntry['category'],
  ticketsAfter: number,
  ticketNumber?: number,
): LogEntry[] {
  const entry: LogEntry = {
    id: globalLogId++,
    tick,
    threadId,
    action,
    detail,
    category,
    ticketsAfter,
    ticketNumber,
  };
  return [entry, ...logs].slice(0, 250);
}

export function createInitialState(
  mode: SimulationMode,
  initialTickets = 50,
  totalThreadsTarget = 60,
): SimulationState {
  globalLogId = 1;
  const ticketSlots = createTicketSlots(initialTickets);

  // Pre-seed initial batch of waiting customer threads so the queue looks alive immediately
  const initialBatch = Math.min(6, totalThreadsTarget);
  const threads: CustomerThread[] = [];
  const queue: string[] = [];

  for (let i = 1; i <= initialBatch; i++) {
    const t = makeThread(i, 0);
    threads.push(t);
    queue.push(t.id);
  }

  let logs: LogEntry[] = [];
  logs = pushLog(
    logs,
    0,
    'SYSTEM',
    'Initialize',
    `available_tickets = ${initialTickets}, mutex_lock = ${mode === 'mutex' ? 'unlocked' : 'bypassed (unsafe mode)'}`,
    'system',
    initialTickets,
  );
  logs = pushLog(
    logs,
    0,
    'SYSTEM',
    'Create threads',
    `${totalThreadsTarget} customer threads prepared (${initialBatch} arrived in Entry Section).`,
    'system',
    initialTickets,
  );

  return {
    mode,
    initialTickets,
    availableTickets: initialTickets,
    totalThreadsTarget,
    tick: 0,
    mutexOwner: null,
    threads,
    queue,
    activeCriticalIds: [],
    ticketSlots,
    logs,
    timeline: [],
    activeLine: LINE_MAP.INIT_TICKETS,
    activeActor: 'SYSTEM',
    successCount: 0,
    failCount: 0,
    collisionCount: 0,
    oversoldCount: 0,
    lostUpdateCount: 0,
    manualCounter: 0,
    nextThreadToSpawn: initialBatch + 1,
    isComplete: false,
  };
}

/**
 * Injects a single manual customer thread right into the waiting queue so users
 * can test ticket checking interactively at any point (even after completion).
 */
export function enqueueManualCustomer(prev: SimulationState): SimulationState {
  const manualNum = prev.manualCounter + 1;
  const newThread = makeThread(manualNum, prev.tick, true);

  return {
    ...prev,
    manualCounter: manualNum,
    isComplete: false,
    threads: [...prev.threads, newThread],
    queue: [newThread.id, ...prev.queue],
    logs: pushLog(
      prev.logs,
      prev.tick,
      newThread.id,
      'Manual ticket check',
      `${newThread.label} entered Entry Section waiting queue.`,
      'system',
      prev.availableTickets,
    ),
  };
}

function claimTicketSlot(
  slots: TicketSlot[],
  ticketNumber: number,
  threadId: string,
): { slots: TicketSlot[]; isDouble: boolean } {
  let isDouble = false;
  const next = slots.map((slot) => {
    if (slot.number !== ticketNumber) return slot;
    if (slot.claimedBy.length > 0) {
      isDouble = true;
    }
    return {
      ...slot,
      claimedBy: [...slot.claimedBy, threadId],
      isDoubleBooked: slot.claimedBy.length > 0,
    };
  });
  return { slots: next, isDouble };
}

/**
 * Advances the simulation by one atomic discrete step.
 * - In 'mutex' mode: only one thread can hold mutex_lock and step through the Critical Section.
 * - In 'unsafe' mode: up to 3 threads enter concurrently, read stale available_tickets, and
 *   overwrite each other's decrements (authentic read-check-modify race condition).
 */
export function stepSimulation(prev: SimulationState): SimulationState {
  if (prev.isComplete) {
    return prev;
  }

  const tick = prev.tick + 1;
  let availableTickets = prev.availableTickets;
  let mutexOwner = prev.mutexOwner;
  let queue = [...prev.queue];
  let activeCriticalIds = [...prev.activeCriticalIds];
  let ticketSlots = prev.ticketSlots;
  let logs = prev.logs;
  let timeline = [...prev.timeline];
  let successCount = prev.successCount;
  let failCount = prev.failCount;
  let collisionCount = prev.collisionCount;
  let lostUpdateCount = prev.lostUpdateCount;
  let nextThreadToSpawn = prev.nextThreadToSpawn;
  let activeLine: number = prev.activeLine;
  let activeActor: string | null = prev.activeActor;

  const threads = prev.threads.map((t) => ({ ...t }));
  const findThread = (id: string) => threads.find((t) => t.id === id);

  // Periodically spawn more concurrent customer arrivals
  const shouldSpawn =
    nextThreadToSpawn <= prev.totalThreadsTarget &&
    (queue.length < 7 || tick % 2 === 0);

  if (shouldSpawn) {
    const burst = Math.min(
      queue.length < 4 ? 2 : 1,
      prev.totalThreadsTarget - nextThreadToSpawn + 1,
    );
    for (let b = 0; b < burst; b++) {
      const nt = makeThread(nextThreadToSpawn, tick);
      threads.push(nt);
      queue.push(nt.id);
      nextThreadToSpawn++;
    }
  }

  // Increment wait time for everyone still queued
  for (const qId of queue) {
    const qt = findThread(qId);
    if (qt) qt.waitTicks += 1;
  }

  if (prev.mode === 'mutex') {
    // 1. If a thread currently holds the mutex lock, advance its exact atomic line
    if (mutexOwner) {
      const owner = findThread(mutexOwner);
      if (owner) {
        activeActor = owner.id;
        switch (owner.phase) {
          case 'acquired':
            owner.phase = 'checking';
            owner.localReadValue = availableTickets;
            activeLine = LINE_MAP.CHECK_IF;
            break;

          case 'checking':
            if ((owner.localReadValue ?? availableTickets) > 0) {
              owner.phase = 'decrementing';
              const ticketNum = prev.initialTickets - (owner.localReadValue ?? availableTickets) + 1;
              owner.assignedTicket = ticketNum;
              owner.localWriteValue = (owner.localReadValue ?? availableTickets) - 1;
              availableTickets = owner.localWriteValue;
              const claimed = claimTicketSlot(ticketSlots, ticketNum, owner.id);
              ticketSlots = claimed.slots;
              activeLine = LINE_MAP.DECREMENT;
              logs = pushLog(
                logs,
                tick,
                owner.id,
                'Decrement',
                `Read ${owner.localReadValue} > 0, updated available_tickets = ${availableTickets} (Ticket #${String(ticketNum).padStart(2, '0')}).`,
                'lock',
                availableTickets,
                ticketNum,
              );
            } else {
              owner.phase = 'setting_fail';
              owner.result = 'Booking unsuccessful';
              activeLine = LINE_MAP.SET_FAIL;
            }
            break;

          case 'decrementing':
            owner.phase = 'setting_success';
            owner.result = 'Booking successful';
            activeLine = LINE_MAP.SET_SUCCESS;
            break;

          case 'setting_success':
          case 'setting_fail':
            owner.phase = 'releasing';
            owner.exitedCriticalTick = tick;
            activeLine = LINE_MAP.RELEASE;
            logs = pushLog(
              logs,
              tick,
              owner.id,
              'Release mutex',
              `Released mutex_lock after Critical Section.`,
              'lock',
              availableTickets,
              owner.assignedTicket,
            );
            break;

          case 'releasing': {
            owner.phase = 'finished';
            owner.finishedTick = tick;
            mutexOwner = null;
            activeCriticalIds = [];
            activeLine = LINE_MAP.DISPLAY_RESULT;
            if (owner.result === 'Booking successful') {
              successCount += 1;
              logs = pushLog(
                logs,
                tick,
                owner.id,
                'Booking successful',
                `Assigned Ticket #${String(owner.assignedTicket ?? 0).padStart(2, '0')} · Remaining: ${availableTickets}`,
                'success',
                availableTickets,
                owner.assignedTicket,
              );
            } else {
              failCount += 1;
              logs = pushLog(
                logs,
                tick,
                owner.id,
                'Booking unsuccessful',
                `No tickets left (available_tickets = ${availableTickets}).`,
                'fail',
                availableTickets,
              );
            }
            timeline.push({
              threadId: owner.id,
              startWaitTick: owner.arrivalTick,
              startCriticalTick: owner.enteredCriticalTick ?? tick,
              endCriticalTick: owner.exitedCriticalTick ?? tick,
              result: owner.result,
              hasCollision: false,
            });
            break;
          }

          default:
            break;
        }
      }
    } else if (queue.length > 0) {
      // 2. Mutex is unlocked — next waiting customer thread acquires it!
      const nextId = queue.shift()!;
      const next = findThread(nextId);
      if (next) {
        mutexOwner = next.id;
        next.phase = 'acquired';
        next.enteredCriticalTick = tick;
        activeCriticalIds = [next.id];
        activeLine = LINE_MAP.ACQUIRE;
        activeActor = next.id;
        logs = pushLog(
          logs,
          tick,
          next.id,
          'Acquire mutex',
          `Entered Entry Section and locked mutex_lock (${queue.length} waiting).`,
          'lock',
          availableTickets,
        );
      }
    }
  } else {
    // UNSAFE MODE (No Mutex Lock): allow concurrent entry up to 3 threads at once
    const maxConcurrent = 3;
    while (activeCriticalIds.length < maxConcurrent && queue.length > 0) {
      const nextId = queue.shift()!;
      const next = findThread(nextId);
      if (next) {
        next.phase = 'checking';
        next.enteredCriticalTick = tick;
        next.localReadValue = availableTickets; // Stale snapshot read!
        // Create overlap intentionally so learners witness race conditions reliably
        next.subStepDelay = activeCriticalIds.length === 0 ? 1 : 0;
        activeCriticalIds.push(next.id);
        activeLine = LINE_MAP.CHECK_IF;
        activeActor = next.id;

        if (activeCriticalIds.length > 1) {
          next.hasCollision = true;
          collisionCount += 1;
          for (const existingId of activeCriticalIds) {
            const ex = findThread(existingId);
            if (ex) ex.hasCollision = true;
          }
          logs = pushLog(
            logs,
            tick,
            next.id,
            'Race collision',
            `Entered Critical Section concurrently with ${activeCriticalIds.filter((x) => x !== next.id).join(', ')} (all read available_tickets = ${availableTickets}).`,
            'collision',
            availableTickets,
          );
        }
      }
    }

    // Advance all threads currently inside the unprotected Critical Section simultaneously
    const stillActive: string[] = [];
    for (const cId of activeCriticalIds) {
      const ct = findThread(cId);
      if (!ct) continue;
      activeActor = ct.id;

      if (ct.subStepDelay > 0) {
        ct.subStepDelay -= 1;
        stillActive.push(cId);
        continue;
      }

      if (ct.phase === 'checking') {
        const readVal = ct.localReadValue ?? availableTickets;
        if (readVal > 0) {
          ct.phase = 'decrementing';
          const ticketNum = Math.max(1, prev.initialTickets - readVal + 1);
          ct.assignedTicket = ticketNum;
          ct.localWriteValue = readVal - 1;
          activeLine = LINE_MAP.DECREMENT;

          // Classic Lost Update: overwrite shared variable with stale (localReadValue - 1)
          if (readVal !== availableTickets) {
            lostUpdateCount += 1;
            ct.hasCollision = true;
            logs = pushLog(
              logs,
              tick,
              ct.id,
              'Stale overwrite',
              `Read stale ${readVal} earlier, overwrote available_tickets from ${availableTickets} to ${ct.localWriteValue}.`,
              'collision',
              ct.localWriteValue,
              ticketNum,
            );
          }

          availableTickets = ct.localWriteValue;
          const claimed = claimTicketSlot(ticketSlots, ticketNum, ct.id);
          ticketSlots = claimed.slots;
          if (claimed.isDouble) {
            ct.hasCollision = true;
            collisionCount += 1;
            logs = pushLog(
              logs,
              tick,
              ct.id,
              'Double-booked ticket',
              `Ticket #${String(ticketNum).padStart(2, '0')} was already assigned to another thread!`,
              'collision',
              availableTickets,
              ticketNum,
            );
          }
          stillActive.push(cId);
        } else {
          ct.phase = 'setting_fail';
          ct.result = 'Booking unsuccessful';
          activeLine = LINE_MAP.SET_FAIL;
          stillActive.push(cId);
        }
      } else if (ct.phase === 'decrementing') {
        ct.phase = 'setting_success';
        ct.result = 'Booking successful';
        activeLine = LINE_MAP.SET_SUCCESS;
        stillActive.push(cId);
      } else if (ct.phase === 'setting_success' || ct.phase === 'setting_fail') {
        ct.phase = 'finished';
        ct.exitedCriticalTick = tick;
        ct.finishedTick = tick;
        activeLine = LINE_MAP.DISPLAY_RESULT;
        if (ct.result === 'Booking successful') {
          successCount += 1;
          logs = pushLog(
            logs,
            tick,
            ct.id,
            'Booking successful',
            `Issued Ticket #${String(ct.assignedTicket ?? 0).padStart(2, '0')}${ct.hasCollision ? ' (unprotected race!)' : ''}`,
            ct.hasCollision ? 'collision' : 'success',
            availableTickets,
            ct.assignedTicket,
          );
        } else {
          failCount += 1;
          logs = pushLog(
            logs,
            tick,
            ct.id,
            'Booking unsuccessful',
            `Sold out (available_tickets = ${availableTickets}).`,
            'fail',
            availableTickets,
          );
        }
        timeline.push({
          threadId: ct.id,
          startWaitTick: ct.arrivalTick,
          startCriticalTick: ct.enteredCriticalTick ?? tick,
          endCriticalTick: ct.exitedCriticalTick ?? tick,
          result: ct.result,
          hasCollision: Boolean(ct.hasCollision),
        });
      }
    }
    activeCriticalIds = stillActive;
  }

  const oversoldCount = Math.max(0, successCount - prev.initialTickets);

  const allSpawned = nextThreadToSpawn > prev.totalThreadsTarget;
  const allFinished = allSpawned && queue.length === 0 && activeCriticalIds.length === 0 && mutexOwner === null;

  if (allFinished) {
    activeLine = LINE_MAP.DISPLAY_FINAL;
    activeActor = 'SYSTEM';
    logs = pushLog(
      logs,
      tick,
      'SYSTEM',
      'All threads finished',
      `Final available_tickets = ${availableTickets} · Successful: ${successCount} · Unsuccessful: ${failCount}${
        oversoldCount > 0 || lostUpdateCount > 0
          ? ` · Oversold/Lost updates detected!`
          : ' · Invariant preserved!'
      }`,
      oversoldCount > 0 || lostUpdateCount > 0 ? 'collision' : 'system',
      availableTickets,
    );
  }

  return {
    ...prev,
    tick,
    availableTickets,
    mutexOwner,
    threads,
    queue,
    activeCriticalIds,
    ticketSlots,
    logs,
    timeline: timeline.slice(-26),
    activeLine,
    activeActor,
    successCount,
    failCount,
    collisionCount,
    oversoldCount,
    lostUpdateCount,
    nextThreadToSpawn,
    isComplete: allFinished,
  };
}

/**
 * Executes a deterministic instant comparison burst for both Mutex Enabled and
 * No Mutex modes using the exact same initial ticket count and customer threads.
 */
export function runComparisonBurst(
  initialTickets: number,
  totalThreads: number,
): { mutex: ComparisonResult; unsafe: ComparisonResult } {
  const simulate = (mode: SimulationMode): ComparisonResult => {
    let state = createInitialState(mode, initialTickets, totalThreads);
    let maxConcurrent = 0;
    let safetyLimit = 0;

    while (!state.isComplete && safetyLimit < 2000) {
      state = stepSimulation(state);
      if (state.activeCriticalIds.length > maxConcurrent) {
        maxConcurrent = state.activeCriticalIds.length;
      }
      safetyLimit++;
    }

    const uniqueTicketsIssued = state.ticketSlots.filter((s) => s.claimedBy.length > 0).length;
    const duplicateClaims = state.ticketSlots.reduce(
      (acc, slot) => acc + Math.max(0, slot.claimedBy.length - 1),
      0,
    );
    const expectedFinalTickets = Math.max(0, initialTickets - totalThreads);
    const invariantPassed =
      state.availableTickets === expectedFinalTickets &&
      state.successCount === Math.min(initialTickets, totalThreads) &&
      state.failCount === Math.max(0, totalThreads - initialTickets) &&
      duplicateClaims === 0 &&
      state.lostUpdateCount === 0 &&
      maxConcurrent <= 1;

    return {
      mode,
      initialTickets,
      totalThreads,
      successCount: state.successCount,
      failCount: state.failCount,
      finalAvailableTickets: state.availableTickets,
      expectedFinalTickets,
      uniqueTicketsIssued,
      duplicateClaims,
      oversoldCount: state.oversoldCount,
      lostUpdates: state.lostUpdateCount,
      maxConcurrentInCritical: maxConcurrent,
      invariantPassed,
    };
  };

  return {
    mutex: simulate('mutex'),
    unsafe: simulate('unsafe'),
  };
}
