// Development builds only: the local dev server and the dev deploy (`--mode dev`).
function isDev(): boolean {
  return import.meta.env.DEV || import.meta.env.MODE === 'dev'
}

// eslint-disable-next-line no-console
const _log   = console.log.bind(console)
// eslint-disable-next-line no-console
const _warn  = console.warn.bind(console)
// eslint-disable-next-line no-console
const _error = console.error.bind(console)

export const logger = {
  log:   (...args: unknown[]): void => { if (isDev()) _log(...args)   },
  warn:  (...args: unknown[]): void => { if (isDev()) _warn(...args)  },
  error: (...args: unknown[]): void => { if (isDev()) _error(...args) },
}
