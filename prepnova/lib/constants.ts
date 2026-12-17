/**
 * Application-wide constants.
 * Centralized location for all constant values used throughout the application.
 */

import type { OrderStatus, UserRole } from './types';

// ============================================
// ORDER CONSTANTS
// ============================================

/** Valid order statuses */
export const ORDER_STATUSES: readonly OrderStatus[] = [
  'pending',
  'packed',
  'shipped',
  'delivered',
  'cancelled',
] as const;

/** Order status labels for display */
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  packed: 'Packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

/** Order status colors for UI */
export const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  pending: 'yellow',
  packed: 'blue',
  shipped: 'purple',
  delivered: 'green',
  cancelled: 'red',
};

// ============================================
// USER CONSTANTS
// ============================================

/** Valid user roles */
export const USER_ROLES: readonly UserRole[] = ['user', 'seller', 'admin'] as const;

/** User role labels for display */
export const USER_ROLE_LABELS: Record<UserRole, string> = {
  user: 'User',
  seller: 'Seller',
  admin: 'Admin',
};

// ============================================
// RATE LIMITING
// ============================================

/** Rate limit for chat API (requests per minute) */
export const CHAT_RATE_LIMIT = 20;

/** Rate limit for marketplace API (requests per minute) */
export const MARKETPLACE_RATE_LIMIT = 60;

/** Rate limit for admin API (requests per minute) */
export const ADMIN_RATE_LIMIT = 100;

/** Rate limit window in milliseconds (1 minute) */
export const RATE_LIMIT_WINDOW_MS = 60 * 1000;

// ============================================
// VALIDATION CONSTANTS
// ============================================

/** Minimum product price */
export const MIN_PRODUCT_PRICE = 0.01;

/** Maximum product price */
export const MAX_PRODUCT_PRICE = 999999.99;

/** Minimum product name length */
export const MIN_PRODUCT_NAME_LENGTH = 3;

/** Maximum product name length */
export const MAX_PRODUCT_NAME_LENGTH = 100;

/** Minimum product description length */
export const MIN_PRODUCT_DESCRIPTION_LENGTH = 10;

/** Maximum product description length */
export const MAX_PRODUCT_DESCRIPTION_LENGTH = 2000;

/** Minimum review rating */
export const MIN_REVIEW_RATING = 1;

/** Maximum review rating */
export const MAX_REVIEW_RATING = 5;

/** Minimum review comment length */
export const MIN_REVIEW_COMMENT_LENGTH = 10;

/** Maximum review comment length */
export const MAX_REVIEW_COMMENT_LENGTH = 1000;

/** Maximum file upload size (10MB) */
export const MAX_FILE_SIZE = 10 * 1024 * 1024;

/** Allowed image MIME types */
export const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
] as const;

/** Allowed document MIME types */
export const ALLOWED_DOCUMENT_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
] as const;

// ============================================
// PAGINATION CONSTANTS
// ============================================

/** Default page size for pagination */
export const DEFAULT_PAGE_SIZE = 20;

/** Maximum page size for pagination */
export const MAX_PAGE_SIZE = 100;

// ============================================
// CHAT CONSTANTS
// ============================================

/** Maximum chat message length */
export const MAX_CHAT_MESSAGE_LENGTH = 10000;

/** Maximum conversation title length */
export const MAX_CONVERSATION_TITLE_LENGTH = 100;

/** Default conversation title */
export const DEFAULT_CONVERSATION_TITLE = 'New Chat';

/** Chat streaming timeout (30 seconds) */
export const CHAT_STREAM_TIMEOUT_MS = 30 * 1000;

// ============================================
// API ENDPOINTS
// ============================================

/** API base path */
export const API_BASE_PATH = '/api';

/** Chat API endpoint */
export const CHAT_API_ENDPOINT = `${API_BASE_PATH}/chat`;

/** Marketplace API endpoint */
export const MARKETPLACE_API_ENDPOINT = `${API_BASE_PATH}/marketplace`;

/** Admin API endpoint */
export const ADMIN_API_ENDPOINT = `${API_BASE_PATH}/admin`;

// ============================================
// ERROR CODES
// ============================================

/** Error code for authentication failures */
export const ERROR_CODE_UNAUTHORIZED = 'UNAUTHORIZED';

/** Error code for forbidden access */
export const ERROR_CODE_FORBIDDEN = 'FORBIDDEN';

/** Error code for not found resources */
export const ERROR_CODE_NOT_FOUND = 'NOT_FOUND';

/** Error code for validation failures */
export const ERROR_CODE_VALIDATION = 'VALIDATION_ERROR';

/** Error code for rate limiting */
export const ERROR_CODE_RATE_LIMIT = 'RATE_LIMIT_EXCEEDED';

/** Error code for server errors */
export const ERROR_CODE_INTERNAL = 'INTERNAL_ERROR';

/** Error code for bad requests */
export const ERROR_CODE_BAD_REQUEST = 'BAD_REQUEST';
