import { startSession, type Role } from '../api/session'

/** Signs a fake demo user in, the way the login page does after a successful login. */
export function signIn(role: Role) {
  startSession({
    token: 'test-token',
    expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    username: role.toLowerCase() + '1',
    displayName: 'Test ' + role,
    role,
  })
}
