import { setupServer } from 'msw/node'

/**
 * Fake API for component tests. It starts with no routes: each test says with `server.use(...)`
 * what the API answers, so the test shows its own data.
 */
export const server = setupServer()
