/**
 * Centralized type definitions for the HackBoiler application.
 * This file contains all shared types used across the application.
 */

import type { users, products, orders, orderItems, conversations, messages } from './db/schema';

// ============================================
// DATABASE TYPES
// ============================================

/** User from database */
export type User = typeof users.$inferSelect;

/** Product from database */
export type Product = typeof products.$inferSelect;

/** Order from database */
export type Order = typeof orders.$inferSelect;

/** Order item from database */
export type OrderItem = typeof orderItems.$inferSelect;

/** Conversation from database */
export type Conversation = typeof conversations.$inferSelect;

/** Message from database */
export type Message = typeof messages.$inferSelect;

// ============================================
// API RESPONSE TYPES
// ============================================

/** Standard API success response */
export interface ApiSuccessResponse<T = unknown> {
  success: true;
  data: T;
  message?: string;
}

/** Standard API error response */
export interface ApiErrorResponse {
  success: false;
  error: string;
  code?: string;
  details?: Record<string, unknown>;
}

/** Combined API response type */
export type ApiResponse<T = unknown> = ApiSuccessResponse<T> | ApiErrorResponse;

// ============================================
// CHAT TYPES
// ============================================

/** Chat message role */
export type MessageRole = 'user' | 'assistant' | 'system';

/** Chat message with attachments */
export interface ChatMessage {
  id: string;
  conversationId: string;
  role: MessageRole;
  content: string;
  createdAt: Date;
  attachments?: MessageAttachment[];
}

/** Message attachment */
export interface MessageAttachment {
  id: string;
  messageId: string;
  fileName: string;
  fileType: 'image' | 'document' | 'audio';
  mimeType: string;
  fileSize: number;
  fileUrl: string;
  createdAt: Date;
}

/** Chat streaming chunk */
export interface ChatStreamChunk {
  type: 'text' | 'tool_call' | 'error' | 'done';
  content?: string;
  toolCall?: ToolCall;
  error?: string;
}

/** Tool call definition */
export interface ToolCall {
  name: string;
  arguments: Record<string, unknown>;
  result?: unknown;
}

// ============================================
// MARKETPLACE TYPES
// ============================================

/** Order status */
export type OrderStatus = 'pending' | 'packed' | 'shipped' | 'delivered' | 'cancelled';

/** User role */
export type UserRole = 'user' | 'seller' | 'admin';

/** Minimal seller info returned by narrowed DB column projection */
export interface SellerInfo {
  id: string;
  name: string | null;
  email: string;  // used as display fallback ("name || email") in product/seller UI
  image: string | null;
}

/** Product with seller information (narrowed to public-safe columns) */
export interface ProductWithSeller extends Product {
  seller: SellerInfo | null;
}

/** Order with full details */
export interface OrderWithDetails extends Order {
  user: User;
  orderItems: OrderItemWithProduct[];
}

/** Order item with product details */
export interface OrderItemWithProduct extends OrderItem {
  product: Product | ProductWithSeller;
}

/** Seller order with calculated totals */
export interface SellerOrder extends OrderWithDetails {
  sellerTotal: number;
  isAdminView: boolean;
}

/** Cart item with product */
export interface CartItemWithProduct {
  id: string;
  userId: string;
  productId: string;
  quantity: number;
  createdAt: Date;
  product: Product;
}

/** Product review */
export interface ProductReview {
  id: string;
  productId: string;
  userId: string;
  rating: number;
  comment: string;
  createdAt: Date;
  user?: User;
}

/** Seller review */
export interface SellerReview {
  id: string;
  sellerId: string;
  userId: string;
  rating: number;
  comment: string;
  createdAt: Date;
  updatedAt: Date;
  user?: User;
}

// ============================================
// FORM TYPES
// ============================================

/** Checkout form data */
export interface CheckoutFormData {
  shippingAddress: string;
  paymentMethod?: string;
}

/** Product form data */
export interface ProductFormData {
  name: string;
  description: string;
  price: number;
  category: string;
  stock: number;
  image: string;
}

/** Review form data */
export interface ReviewFormData {
  rating: number;
  comment: string;
}

// ============================================
// AI/LLM TYPES
// ============================================

/** Ollama model information */
export interface OllamaModel {
  name: string;
  model: string;
  modified_at: string;
  size: number;
  digest: string;
  details: {
    parent_model?: string;
    format?: string;
    family?: string;
    families?: string[];
    parameter_size?: string;
    quantization_level?: string;
  };
}

/** Ollama list response */
export interface OllamaListResponse {
  models: OllamaModel[];
}

/** Ollama generate response */
export interface OllamaGenerateResponse {
  model: string;
  created_at: string;
  response: string;
  done: boolean;
  context?: number[];
  total_duration?: number;
  load_duration?: number;
  prompt_eval_count?: number;
  prompt_eval_duration?: number;
  eval_count?: number;
  eval_duration?: number;
}

/** Google Generative AI content part */
export interface GeminiContentPart {
  text?: string;
  inlineData?: {
    mimeType: string;
    data: string;
  };
}

/** Google Generative AI content */
export interface GeminiContent {
  role: 'user' | 'model';
  parts: GeminiContentPart[];
}

// ============================================
// UTILITY TYPES
// ============================================

/** Pagination parameters */
export interface PaginationParams {
  page: number;
  limit: number;
  offset: number;
}

/** Search parameters */
export interface SearchParams {
  query: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
}

/** Sort parameters */
export interface SortParams {
  field: string;
  order: 'asc' | 'desc';
}
