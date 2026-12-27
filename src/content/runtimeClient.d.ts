export interface ContentLogger {
  info(event: string, details?: Record<string, unknown>): void
  warn(event: string, details?: Record<string, unknown>): void
  debug(event: string, details?: Record<string, unknown>): void
}
