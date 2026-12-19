// No `@/` imports: `node --test` loads this file directly.

/**
 * Who a User Group holds, for its page header: "Everyone", "No Users",
 * "1 User", "<n> Users".
 */
export function userGroupMembers(
  group: { everyone?: boolean; users?: string[] } | undefined,
): string {
  if (group?.everyone) return "Everyone";
  const count = group?.users?.length ?? 0;
  if (count === 0) return "No Users";
  return count === 1 ? "1 User" : `${count} Users`;
}
