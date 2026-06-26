export const GUEST_USER_ID = "guest";
export const TASKS_STORAGE_KEY = "zendo-tasks";
export const POMODORO_STORAGE_KEY = "zendo-pomodoro";
export const MIGRATED_FLAG_KEY = "zendo-migrated";

export function isGuestUser(userId: string | null | undefined): boolean {
  return !userId || userId === GUEST_USER_ID;
}
