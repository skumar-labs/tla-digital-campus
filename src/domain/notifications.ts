import { isNotificationFor } from './access';
import type { CommandContext, CommandOutcome } from './changes';
import { nowIso } from './changes';
import { fail, ok, type Result } from './result';
import type { CampusData } from './types';

export function markNotificationRead(
  data: CampusData,
  ctx: CommandContext,
  notificationId: string,
): Result<CommandOutcome> {
  const notification = data.notifications[notificationId];
  if (!notification) return fail('NOT_FOUND', 'Notification not found.');
  if (!isNotificationFor(notification, ctx.actor)) {
    return fail('FORBIDDEN', 'This notification belongs to another persona.');
  }
  if (notification.readAtUtc)
    return ok({ changes: {}, message: 'Already marked as read.', value: undefined });
  return ok({
    changes: { notifications: [{ ...notification, readAtUtc: nowIso(ctx) }] },
    message: 'Marked as read.',
    value: undefined,
  });
}

export function markAllNotificationsRead(data: CampusData, ctx: CommandContext): Result<CommandOutcome> {
  const unread = Object.values(data.notifications).filter(
    (n) => n.readAtUtc === null && isNotificationFor(n, ctx.actor),
  );
  return ok({
    changes: { notifications: unread.map((n) => ({ ...n, readAtUtc: nowIso(ctx) })) },
    message: unread.length === 0 ? 'No unread notifications.' : `Marked ${unread.length} as read.`,
    value: undefined,
  });
}
