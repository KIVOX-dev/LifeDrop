import type { Role } from '@/store/auth';

/** Accounts with a blood profile and the donor dashboard. The admin panel is ADMIN / SUPER_ADMIN only. */
export const MEMBER_ROLES: Role[] = ['USER', 'VOLUNTEER', 'VERIFIER'];
export const isMember = (role?: string) => !!role && (MEMBER_ROLES as string[]).includes(role);
export const roleLabel = (role?: string) => ({ USER: 'Member', VOLUNTEER: 'Volunteer', VERIFIER: 'Verifier', ADMIN: 'Admin', SUPER_ADMIN: 'Super admin' } as Record<string, string>)[role ?? ''] ?? '';
