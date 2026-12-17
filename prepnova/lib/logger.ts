type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogContext {
  [key: string]: unknown;
  userId?: string;
  requestId?: string;
  duration?: number;
}

class Logger {
  private isDevelopment = process.env.NODE_ENV === 'development';
  private isProduction = process.env.NODE_ENV === 'production';

  private formatMessage(level: LogLevel, message: string, context?: LogContext) {
    const timestamp = new Date().toISOString();

    if (this.isProduction) {
      return JSON.stringify({
        timestamp,
        level,
        message,
        ...context,
        environment: process.env.NODE_ENV,
        version: process.env.NEXT_PUBLIC_APP_VERSION || '2.0.0',
      });
    }

    const levelColors = {
      debug: '\x1b[36m',
      info: '\x1b[32m',
      warn: '\x1b[33m',
      error: '\x1b[31m',
    };
    const reset = '\x1b[0m';
    const color = levelColors[level];

    const contextStr = context ? ` ${JSON.stringify(context, null, 2)}` : '';
    return `${color}[${level.toUpperCase()}]${reset} ${timestamp} - ${message}${contextStr}`;
  }

  debug(message: string, context?: LogContext) {
    if (!this.isDevelopment) return;
    console.debug(this.formatMessage('debug', message, context));
  }

  info(message: string, context?: LogContext) {
    console.info(this.formatMessage('info', message, context));
  }

  warn(message: string, context?: LogContext) {
    console.warn(this.formatMessage('warn', message, context));
  }

  error(message: string, error?: Error | unknown, context?: LogContext) {
    const errorContext = {
      ...context,
      ...(error instanceof Error && {
        errorName: error.name,
        errorMessage: error.message,
        errorStack: error.stack,
      }),
    };

    console.error(this.formatMessage('error', message, errorContext));
  }

  async measureTime<T>(
    operation: string,
    fn: () => Promise<T>,
    context?: LogContext
  ): Promise<T> {
    const startTime = performance.now();
    try {
      const result = await fn();
      const duration = Math.round(performance.now() - startTime);
      this.info(`${operation} completed`, { ...context, duration });
      return result;
    } catch (error) {
      const duration = Math.round(performance.now() - startTime);
      this.error(`${operation} failed`, error, { ...context, duration });
      throw error;
    }
  }
}

export const logger = new Logger();
