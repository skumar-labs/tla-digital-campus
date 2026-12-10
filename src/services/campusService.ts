import { createSeed, type SeedClock } from '@/data/seed';
import { createId } from '@/data/ids';
import type { CommandContext, CommandOutcome } from '@/domain/changes';
import { markAllNotificationsRead, markNotificationRead } from '@/domain/notifications';
import { fail, type Result } from '@/domain/result';
import type { CampusData } from '@/domain/types';
import type { CampusStore } from '@/store/campusStore';
import { actorOf, type PersonaStore } from '@/store/personaStore';

/**
 * The only write path into demo state.
 *
 * Each method resolves the acting persona, runs a pure domain command
 * against the latest data, and applies the resulting ChangeSet in a single
 * store update (atomic). Methods are async so a future API-backed
 * implementation can keep the same contract.
 */
export type ServiceResult<T = undefined> = Result<{ message: string; value: T }>;

export type DomainCommand<T> = (data: CampusData, ctx: CommandContext) => Result<CommandOutcome<T>>;

export interface CampusService {
  /** Runs any domain command as the current persona. */
  execute<T>(command: DomainCommand<T>): Promise<ServiceResult<T>>;
  markNotificationRead(notificationId: string): Promise<ServiceResult>;
  markAllNotificationsRead(): Promise<ServiceResult>;
  /** Replaces every record with a fresh deterministic seed and restores default personas. */
  resetDemo(): Promise<ServiceResult>;
}

export interface CampusServiceDeps {
  campusStore: CampusStore;
  personaStore: PersonaStore;
  clock: SeedClock;
  newId?: (prefix: string) => string;
}

export function createCampusService({
  campusStore,
  personaStore,
  clock,
  newId = createId,
}: CampusServiceDeps): CampusService {
  async function execute<T>(command: DomainCommand<T>): Promise<ServiceResult<T>> {
    const actor = actorOf(personaStore.getState());
    if (!actor) return fail('FORBIDDEN', 'Choose a demo persona first.');
    const ctx: CommandContext = { now: clock.now(), actor, newId };
    const result = command(campusStore.getState().data, ctx);
    if (!result.ok) return result;
    campusStore.getState().applyChanges(result.value.changes);
    return { ok: true, value: { message: result.value.message, value: result.value.value } };
  }

  return {
    execute,
    markNotificationRead: (id) => execute((data, ctx) => markNotificationRead(data, ctx, id)),
    markAllNotificationsRead: () => execute((data, ctx) => markAllNotificationsRead(data, ctx)),
    resetDemo: async () => {
      campusStore.getState().replaceData(createSeed(clock));
      personaStore.getState().resetPersonas();
      return { ok: true, value: { message: 'Demo data has been reset.', value: undefined } };
    },
  };
}
