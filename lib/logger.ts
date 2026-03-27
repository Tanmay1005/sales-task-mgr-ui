type LogLevel = 'info' | 'warn' | 'error' | 'debug';

const PII_KEYS = new Set(['deal_size', 'account_name', 'opportunity_name']);

function redact(context: Record<string, unknown>): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(context)) {
    if (PII_KEYS.has(key)) continue;
    cleaned[key] = value;
  }
  return cleaned;
}

function log(level: LogLevel, event: string, message: string, context?: Record<string, unknown>) {
  const entry: Record<string, unknown> = {
    timestamp: new Date().toISOString(),
    level,
    event,
    message,
  };

  if (context) {
    const cleaned = redact(context);
    if (Object.keys(cleaned).length > 0) {
      entry.context = cleaned;
    }

    // Include stack in dev only
    if (level === 'error' && context.error instanceof Error && process.env.NODE_ENV !== 'production') {
      entry.stack = context.error.stack;
    }
  }

  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (event: string, message: string, context?: Record<string, unknown>) => log('info', event, message, context),
  warn: (event: string, message: string, context?: Record<string, unknown>) => log('warn', event, message, context),
  error: (event: string, message: string, context?: Record<string, unknown>) => log('error', event, message, context),
  debug: (event: string, message: string, context?: Record<string, unknown>) => log('debug', event, message, context),
};
