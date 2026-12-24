/**
 * Security test specification for Firestore rules verification.
 * Verifies the "Dirty Dozen" attack payloads listed in security_spec.md
 * against DRAFT_firestore.rules / firestore.rules when run with the Firebase emulator.
 */

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Cross-user profile read denied', path: 'users/userA', op: 'get', actor: 'userB', expect: 'PERMISSION_DENIED' },
  { id: 2, name: 'Users directory list denied', path: 'users', op: 'list', actor: 'userB', expect: 'PERMISSION_DENIED' },
  { id: 3, name: 'Identity spoofing on profile create denied', path: 'users/userA', op: 'create', payload: { uid: 'userB' }, expect: 'PERMISSION_DENIED' },
  { id: 4, name: 'Shadow ghost field denied', path: 'users/userA', op: 'create', payload: { isAdmin: true }, expect: 'PERMISSION_DENIED' },
  { id: 5, name: 'Oversized displayName denied', path: 'users/userA', op: 'create', payload: { displayName: 'x'.repeat(500) }, expect: 'PERMISSION_DENIED' },
  { id: 6, name: 'Invalid examDate format denied', path: 'users/userA', op: 'create', payload: { examDate: '4 April 2027' }, expect: 'PERMISSION_DENIED' },
  { id: 7, name: 'Unverified email write denied', path: 'users/userA', op: 'create', emailVerified: false, expect: 'PERMISSION_DENIED' },
  { id: 8, name: 'Mutating locked attempt denied', path: 'users/userA/attempts/q1', op: 'update', payload: { isCorrect: true }, expect: 'PERMISSION_DENIED' },
  { id: 9, name: 'Deleting attempt history denied', path: 'users/userA/attempts/q1', op: 'delete', expect: 'PERMISSION_DENIED' },
  { id: 10, name: 'Forged client timestamp denied', path: 'users/userA/attempts/q1', op: 'create', payload: { savedAt: '2020-01-01T00:00:00Z' }, expect: 'PERMISSION_DENIED' },
  { id: 11, name: 'Unbounded array injection denied', path: 'users/userA', op: 'update', payload: { recentActiveDates: Array(20).fill('2026-12-23') }, expect: 'PERMISSION_DENIED' },
  { id: 12, name: 'Poisoned document ID denied', path: 'users/userA/attempts/bad id spaces!', op: 'create', expect: 'PERMISSION_DENIED' },
] as const;
