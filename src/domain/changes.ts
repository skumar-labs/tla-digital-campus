import type { Actor, ActivityEvent, CampusData, EntityCollection, IsoInstant, Notification } from './types';

/**
 * A command never mutates state. It returns a ChangeSet describing every
 * record it creates or replaces; the store applies the whole set in one
 * update, so multi-entity operations are atomic.
 */
export type ChangeSet = {
  [K in EntityCollection]?: CampusData[K][string][];
};

export interface CommandContext {
  now: Date;
  actor: Actor;
  newId: (prefix: string) => string;
}

export interface CommandOutcome<T = undefined> {
  changes: ChangeSet;
  /** User-facing confirmation, shown as a toast. */
  message: string;
  value: T;
}

export function applyChangeSet(data: CampusData, changes: ChangeSet): CampusData {
  const next: CampusData = { ...data };
  for (const key of Object.keys(changes) as EntityCollection[]) {
    const records = changes[key];
    if (!records || records.length === 0) continue;
    const collection: Record<string, { id: string }> = { ...(data[key] as Record<string, { id: string }>) };
    for (const record of records) collection[record.id] = record;
    (next as unknown as Record<EntityCollection, Record<string, { id: string }>>)[key] = collection;
  }
  return next;
}

export function mergeChangeSets(...sets: ChangeSet[]): ChangeSet {
  const merged: Record<string, { id: string }[]> = {};
  for (const set of sets) {
    for (const [key, records] of Object.entries(set) as [string, { id: string }[]][]) {
      merged[key] = [...(merged[key] ?? []), ...records];
    }
  }
  return merged as ChangeSet;
}

/** Admin-only commands. A demo ownership check, not authorization. */
export function isAdmin(ctx: CommandContext): boolean {
  return ctx.actor.role === 'admin';
}

export function nowIso(ctx: CommandContext): IsoInstant {
  return ctx.now.toISOString();
}

export function makeNotification(
  ctx: CommandContext,
  input: Omit<Notification, 'id' | 'createdAtUtc' | 'readAtUtc' | 'simulated' | 'link'> &
    Partial<Pick<Notification, 'simulated' | 'link'>>,
): Notification {
  return {
    id: ctx.newId('ntf'),
    createdAtUtc: nowIso(ctx),
    readAtUtc: null,
    simulated: false,
    link: null,
    ...input,
  };
}

export function makeActivity(
  ctx: CommandContext,
  input: Pick<ActivityEvent, 'entity' | 'entityId' | 'action' | 'summary'>,
): ActivityEvent {
  return { id: ctx.newId('act'), actor: ctx.actor, atUtc: nowIso(ctx), ...input };
}
