/**
 * Centralized error handling for the application.
 * Provides custom error classes and utilities for consistent error responses.
 */

import type { ApiErrorResponse } from './types';
import {
  ERROR_CODE_UNAUTHORIZED,
  ERROR_CODE_FORBIDDEN,
  ERROR_CODE_NOT_FOUND,
  ERROR_CODE_VALIDATION,
  ERROR_CODE_RATE_LIMIT,
  ERROR_CODE_INTERNAL,
  ERROR_CODE_BAD_REQUEST,
} from './constants';

// ============================================
// CUSTOM ERROR CLASSES
// ============================================

/**
 * Base application error class.
 * All custom errors should extend this class.
 */
export class AppError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode: number,
    public details?: Record<string, unknown>
  ) {
    super(message);
    this.name = this.constructor.name;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Authentication error (401).
 * Thrown when user is not authenticated.
 */
export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required', details?: Record<string, unknown>) {
    super(message, ERROR_CODE_UNAUTHORIZED, 401, details);
  }
}

/**
 * Authorization error (403).
 * Thrown when user lacks permission for an action.
 */
export class ForbiddenError extends AppError {
  constructor(message = 'Access forbidden', details?: Record<string, unknown>) {
    super(message, ERROR_CODE_FORBIDDEN, 403, details);
  }
}

/**
 * Not found error (404).
 * Thrown when a resource is not found.
 */
export class NotFoundError extends AppError {
  constructor(message = 'Resource not found', details?: Record<string, unknown>) {
    super(message, ERROR_CODE_NOT_FOUND, 404, details);
  }
}

/**
 * Validation error (400).
 * Thrown when input validation fails.
 */
export class ValidationError extends AppError {
  constructor(message = 'Validation failed', details?: Record<string, unknown>) {
    super(message, ERROR_CODE_VALIDATION, 400, details);
  }
}

/**
 * Rate limit error (429).
 * Thrown when rate limit is exceeded.
 */
export class RateLimitError extends AppError {
  constructor(message = 'Rate limit exceeded', details?: Record<string, unknown>) {
    super(message, ERROR_CODE_RATE_LIMIT, 429, details);
  }
}

/**
 * Bad request error (400).
 * Thrown when request is malformed or invalid.
 */
export class BadRequestError extends AppError {
  constructor(message = 'Bad request', details?: Record<string, unknown>) {
    super(message, ERROR_CODE_BAD_REQUEST, 400, details);
  }
}

/**
 * Internal server error (500).
 * Thrown for unexpected server errors.
 */
export class InternalError extends AppError {
  constructor(message = 'Internal server error', details?: Record<string, unknown>) {
    super(message, ERROR_CODE_INTERNAL, 500, details);
  }
}

// ============================================
// ERROR FORMATTING UTILITIES
// ============================================

/**
 * Formats an error into a standard API error response.
 * 
 * @param error - The error to format
 * @returns Formatted API error response
 * 
 * @example
 * ```ts
 * try {
 *   // ... some operation
 * } catch (error) {
 *   return Response.json(formatError(error), { status: 500 });
 * }
 * ```
 */
export function formatError(error: unknown): ApiErrorResponse {
  // Handle custom AppError instances
  if (error instanceof AppError) {
    return {
      success: false,
      error: error.message,
      code: error.code,
      details: error.details,
    };
  }

  // Handle standard Error instances
  if (error instanceof Error) {
    return {
      success: false,
      error: error.message,
      code: ERROR_CODE_INTERNAL,
    };
  }

  // Handle unknown error types
  return {
    success: false,
    error: 'An unexpected error occurred',
    code: ERROR_CODE_INTERNAL,
    details: { originalError: String(error) },
  };
}

/**
 * Gets the HTTP status code from an error.
 * 
 * @param error - The error to get status code from
 * @returns HTTP status code
 * 
 * @example
 * ```ts
 * const statusCode = getErrorStatusCode(error);
 * return Response.json(formatError(error), { status: statusCode });
 * ```
 */
export function getErrorStatusCode(error: unknown): number {
  if (error instanceof AppError) {
    return error.statusCode;
  }
  return 500;
}

/**
 * Creates a standardized error response.
 * 
 * @param error - The error to create response from
 * @returns Response object with error details
 * 
 * @example
 * ```ts
 * try {
 *   // ... some operation
 * } catch (error) {
 *   return createErrorResponse(error);
 * }
 * ```
 */
export function createErrorResponse(error: unknown): Response {
  const statusCode = getErrorStatusCode(error);
  const errorResponse = formatError(error);
  
  return Response.json(errorResponse, { status: statusCode });
}

/**
 * Logs an error with context information.
 * 
 * @param error - The error to log
 * @param context - Additional context information
 * 
 * @example
 * ```ts
 * try {
 *   // ... some operation
 * } catch (error) {
 *   logError(error, { userId: session.user.id, action: 'checkout' });
 *   throw error;
 * }
 * ```
 */
export function logError(error: unknown, context?: Record<string, unknown>): void {
  const timestamp = new Date().toISOString();
  const errorInfo = {
    timestamp,
    error: error instanceof Error ? {
      name: error.name,
      message: error.message,
      stack: error.stack,
    } : String(error),
    context,
  };

  // In production, this would send to a logging service
  console.error('[ERROR]', JSON.stringify(errorInfo, null, 2));
}

/**
 * Wraps an async function with error handling.
 * 
 * @param fn - The async function to wrap
 * @returns Wrapped function with error handling
 * 
 * @example
 * ```ts
 * export const POST = withErrorHandling(async (req: Request) => {
 *   // ... your handler code
 *   return Response.json({ success: true });
 * });
 * ```
 */
export function withErrorHandling<T extends unknown[], R>(
  fn: (...args: T) => Promise<R>
): (...args: T) => Promise<R | Response> {
  return async (...args: T) => {
    try {
      return await fn(...args);
    } catch (error) {
      logError(error, { function: fn.name });
      return createErrorResponse(error);
    }
  };
}
export { UnauthorizedError as AuthenticationError, ForbiddenError as AuthorizationError };
