// Turns one raw log line into terminal columns: time, level, source, message.
// The services write a mix of pino JSON (api, worker), tsx/Next.js text and
// the supervisor's own `--- <time> ...` markers; ANSI codes are stripped.
export type LogLevel = 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal' | 'sys'

export type LogRow = {
  time: string
  level: LogLevel
  text: string
}
