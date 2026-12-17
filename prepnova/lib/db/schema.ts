import {
  pgTable,
  text,
  timestamp,
  integer,
  primaryKey,
  decimal,
  boolean,
  index,
  jsonb,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import type { AdapterAccountType } from "next-auth/adapters";

// ============================================
// USERS & AUTH TABLES (HackBoiler + PrepNova)
// ============================================

export const users = pgTable("user", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").notNull().unique(),
  emailVerified: timestamp("emailVerified", { mode: "date" }),
  image: text("image"),
  password: text("password"),
  credits: integer("credits").default(0).notNull(),
  role: text("role").default("user").notNull(), // user, seller, admin
  plan: text("plan").default("free").notNull(),
  planExpiresAt: timestamp("plan_expires_at", { mode: "date" }),
  themePreference: text("theme_preference").default("system").notNull(),
  autoDarkMode: boolean("auto_dark_mode").default(false).notNull(),
  accentColor: text("accent_color").default("#3b82f6").notNull(),
  ollamaBaseUrl: text("ollama_base_url"),
});

export const accounts = pgTable(
  "account",
  {
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("providerAccountId").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (account) => ({
    compoundKey: primaryKey({
      columns: [account.provider, account.providerAccountId],
    }),
    userIdIdx: index("account_userId_idx").on(account.userId),
  })
);

export const sessions = pgTable(
  "session",
  {
    sessionToken: text("sessionToken").primaryKey(),
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expires: timestamp("expires", { mode: "date" }).notNull(),
    device: text("device"),
    browser: text("browser"),
    os: text("os"),
    ipAddress: text("ip_address"),
    location: text("location"),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
    lastActiveAt: timestamp("last_active_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    userIdIdx: index("session_userId_idx").on(table.userId),
  })
);

export const verificationTokens = pgTable(
  "verificationToken",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date" }).notNull(),
  },
  (verificationToken) => ({
    compositePk: primaryKey({
      columns: [verificationToken.identifier, verificationToken.token],
    }),
  })
);

export const authenticators = pgTable(
  "authenticator",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    credentialID: text("credentialID").notNull().unique(),
    credentialPublicKey: text("credentialPublicKey").notNull(),
    counter: integer("counter").notNull().default(0),
    credentialDeviceType: text("credentialDeviceType").notNull(),
    credentialBackedUp: boolean("credentialBackedUp").notNull().default(false),
    transports: text("transports"),
    deviceName: text("deviceName"),
    createdAt: timestamp("createdAt", { mode: "date" }).defaultNow().notNull(),
    lastUsedAt: timestamp("lastUsedAt", { mode: "date" }),
  },
  (table) => ({
    userIdIdx: index("authenticator_userId_idx").on(table.userId),
  })
);

export const loginHistory = pgTable("login_history", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  loginTime: timestamp("login_time", { mode: "date" }).defaultNow().notNull(),
  device: text("device"),
  browser: text("browser"),
  os: text("os"),
  ipAddress: text("ip_address"),
  location: text("location"),
  authMethod: text("auth_method").notNull(),
  success: boolean("success").default(true).notNull(),
  failureReason: text("failure_reason"),
});

// ============================================
// CHAT & RAG TABLES
// ============================================

export const fileChunks = pgTable("file_chunks", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  content: text("content").notNull(),
  metadata: text("metadata"),
  createdAt: timestamp("createdAt", { mode: "date" }).defaultNow().notNull(),
  userId: text("userId").references(() => users.id, { onDelete: "cascade" }),
});

export const chatFolders = pgTable("chat_folders", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  color: text("color").default("#3b82f6").notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
});

export const conversations = pgTable(
  "conversations",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull().default("New Chat"),
    summary: text("summary"),
    isPinned: boolean("is_pinned").default(false).notNull(),
    folderId: text("folder_id"),
    createdAt: timestamp("createdAt", { mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updatedAt", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    userIdIdx: index("conversations_userId_idx").on(table.userId),
  })
);

export const messages = pgTable(
  "messages",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    conversationId: text("conversationId")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    content: text("content").notNull(),
    createdAt: timestamp("createdAt", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    conversationIdIdx: index("messages_conversationId_idx").on(table.conversationId),
  })
);

export const messageAttachments = pgTable("message_attachments", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  messageId: text("messageId")
    .notNull()
    .references(() => messages.id, { onDelete: "cascade" }),
  fileName: text("fileName").notNull(),
  fileType: text("fileType").notNull(),
  mimeType: text("mimeType").notNull(),
  fileSize: integer("fileSize").notNull(),
  fileUrl: text("fileUrl").notNull(),
  createdAt: timestamp("createdAt", { mode: "date" }).defaultNow().notNull(),
});

// ============================================
// STUDY MARKETPLACE / BOOK EXCHANGE TABLES
// ============================================

export const products = pgTable(
  "products",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    name: text("name").notNull(),
    description: text("description").notNull(),
    price: decimal("price", { precision: 10, scale: 2 }).notNull(),
    image: text("image").notNull(),
    category: text("category").notNull(),
    stock: integer("stock").default(0).notNull(),
    isActive: boolean("isActive").default(true).notNull(),
    sellerId: text("seller_id").references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("createdAt", { mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updatedAt", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    sellerIdIdx: index("products_sellerId_idx").on(table.sellerId),
    createdAtIdx: index("products_createdAt_idx").on(table.createdAt),
  })
);

export const cartItems = pgTable(
  "cart_items",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    productId: text("productId")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    quantity: integer("quantity").default(1).notNull(),
    createdAt: timestamp("createdAt", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    userIdIdx: index("cart_items_userId_idx").on(table.userId),
  })
);

export const orders = pgTable(
  "orders",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    total: decimal("total", { precision: 10, scale: 2 }).notNull(),
    status: text("status").default("pending").notNull(),
    shippingAddress: text("shippingAddress").notNull(),
    createdAt: timestamp("createdAt", { mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updatedAt", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    userIdIdx: index("orders_userId_idx").on(table.userId),
    createdAtIdx: index("orders_createdAt_idx").on(table.createdAt),
  })
);

export const orderItems = pgTable("order_items", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  orderId: text("orderId")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  productId: text("productId")
    .notNull()
    .references(() => products.id),
  quantity: integer("quantity").notNull(),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  createdAt: timestamp("createdAt", { mode: "date" }).defaultNow().notNull(),
});

export const productReviews = pgTable(
  "product_reviews",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    productId: text("productId")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    rating: integer("rating").notNull(),
    comment: text("comment").notNull(),
    createdAt: timestamp("createdAt", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    productIdIdx: index("product_reviews_productId_idx").on(table.productId),
  })
);

export const sellerReviews = pgTable(
  "seller_reviews",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    sellerId: text("seller_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    rating: integer("rating").notNull(),
    comment: text("comment").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    sellerIdIdx: index("seller_reviews_sellerId_idx").on(table.sellerId),
  })
);

export const wishlistItems = pgTable(
  "wishlist_items",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    userIdIdx: index("wishlist_items_userId_idx").on(table.userId),
  })
);

// ============================================
// SCHEDULER TASKS TABLE
// ============================================

export const schedulerTasks = pgTable(
  "scheduler_tasks",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").default(""),
    date: timestamp("date", { mode: "date" }).notNull(),
    completed: boolean("completed").default(false).notNull(),
    priority: text("priority").default("Normal").notNull(),
    priorityColor: text("priority_color").default(""),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    userIdIdx: index("scheduler_tasks_userId_idx").on(table.userId),
  })
);

// ============================================
// WEB VITALS & TELEMETRY
// ============================================

export const webVitals = pgTable(
  "web_vitals",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    name: text("name").notNull(),
    value: decimal("value", { precision: 10, scale: 2 }).notNull(),
    rating: text("rating").notNull(),
    delta: decimal("delta", { precision: 10, scale: 2 }).notNull(),
    metricId: text("metric_id").notNull(),
    navigationType: text("navigation_type").notNull(),
    url: text("url").notNull(),
    userAgent: text("user_agent").notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    nameIdx: index("web_vitals_name_idx").on(table.name),
    createdAtIdx: index("web_vitals_created_at_idx").on(table.createdAt),
  })
);

// ============================================
// AI STUDY SWARM TABLES
// ============================================

export const agentSwarmTasks = pgTable(
  "agent_swarm_tasks",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    goal: text("goal").notNull(),
    status: text("status").default("pending").notNull(),
    plan: jsonb("plan"),
    finalResult: text("final_result"),
    pauseReason: text("pause_reason"),
    pausedAt: timestamp("paused_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    userIdIdx: index("swarm_tasks_userId_idx").on(table.userId),
    statusIdx: index("swarm_tasks_status_idx").on(table.status),
  })
);

export const agentSteps = pgTable(
  "agent_steps",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    swarmTaskId: text("swarm_task_id")
      .notNull()
      .references(() => agentSwarmTasks.id, { onDelete: "cascade" }),
    agentType: text("agent_type").notNull(),
    status: text("status").default("queued").notNull(),
    inputContext: text("input_context"),
    output: text("output"),
    model: text("model"),
    provider: text("provider"),
    durationMs: integer("duration_ms"),
    errorMessage: text("error_message"),
    stepOrder: integer("step_order").default(0).notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
    completedAt: timestamp("completed_at", { mode: "date" }),
  },
  (table) => ({
    swarmTaskIdIdx: index("agent_steps_swarmTaskId_idx").on(table.swarmTaskId),
  })
);

export const swarmFeedback = pgTable(
  "swarm_feedback",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    swarmTaskId: text("swarm_task_id")
      .notNull()
      .references(() => agentSwarmTasks.id, { onDelete: "cascade" }),
    message: text("message").notNull(),
    consumed: boolean("consumed").default(false).notNull(),
    injectedAt: timestamp("injected_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    swarmTaskIdIdx: index("swarm_feedback_swarmTaskId_idx").on(table.swarmTaskId),
  })
);

// ============================================
// SAVED MAP TRIPS TABLE (Exam Center & Hub Routes)
// ============================================

export const savedTrips = pgTable(
  "saved_trips",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    themeId: text("theme_id").notNull(),
    waypoints: jsonb("waypoints").notNull(),
    totalKm: decimal("total_km", { precision: 10, scale: 2 }),
    optimised: boolean("optimised").default(false).notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (table) => ({
    userIdIdx: index("saved_trips_userId_idx").on(table.userId),
  })
);

// ============================================
// EXAM-COMPASS TABLES (PrepNova Core)
// ============================================

export const exams = pgTable("exams", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  fullName: text("full_name").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(),
  logoUrl: text("logo_url"),
  difficulty: text("difficulty").notNull(),
  totalSeats: integer("total_seats"),
  estimatedApplicants: integer("estimated_applicants"),
  syllabus: text("syllabus"),
  careerPaths: text("career_paths"),
  examPattern: text("exam_pattern"),
  eligibility: text("eligibility"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
});

export const examTimelines = pgTable("exam_timelines", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  examId: text("exam_id")
    .notNull()
    .references(() => exams.id, { onDelete: "cascade" }),
  eventType: text("event_type").notNull(),
  eventName: text("event_name").notNull(),
  startDate: timestamp("start_date", { mode: "date" }),
  endDate: timestamp("end_date", { mode: "date" }),
  description: text("description"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
});

export const mockQuestions = pgTable("mock_questions", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  examId: text("exam_id")
    .notNull()
    .references(() => exams.id, { onDelete: "cascade" }),
  subject: text("subject").notNull(),
  topic: text("topic").notNull(),
  question: text("question").notNull(),
  options: text("options").notNull(),
  correctAnswer: text("correct_answer").notNull(),
  explanation: text("explanation").notNull(),
  baseExplanation: text("base_explanation"),
  difficulty: text("difficulty").notNull(),
  questionType: text("question_type").notNull(),
  isAIGenerated: boolean("is_ai_generated").default(false).notNull(),
  basedOnYear: integer("based_on_year"),
  tags: text("tags"),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
});

export const userExamPreferences = pgTable("user_exam_preferences", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  examId: text("exam_id")
    .notNull()
    .references(() => exams.id, { onDelete: "cascade" }),
  targetYear: integer("target_year").notNull(),
  preferredDifficulty: text("preferred_difficulty").default("Medium"),
  targetRank: integer("target_rank"),
  targetCollege: text("target_college"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
});

export const mockTestSessions = pgTable("mock_test_sessions", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  examId: text("exam_id")
    .notNull()
    .references(() => exams.id, { onDelete: "cascade" }),
  difficulty: text("difficulty").notNull(),
  aiModel: text("ai_model").default("gemini-2.5-flash"),
  totalQuestions: integer("total_questions").notNull(),
  correctAnswers: integer("correct_answers").default(0).notNull(),
  score: decimal("score", { precision: 5, scale: 2 }),
  timeSpent: integer("time_spent"),
  status: text("status").default("in_progress").notNull(),
  startedAt: timestamp("started_at", { mode: "date" }).defaultNow().notNull(),
  completedAt: timestamp("completed_at", { mode: "date" }),
});

export const userProgress = pgTable("user_progress", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  examId: text("exam_id")
    .notNull()
    .references(() => exams.id, { onDelete: "cascade" }),
  questionId: text("question_id")
    .notNull()
    .references(() => mockQuestions.id, { onDelete: "cascade" }),
  userAnswer: text("user_answer").notNull(),
  isCorrect: boolean("is_correct").notNull(),
  timeSpent: integer("time_spent"),
  sessionId: text("session_id").references(() => mockTestSessions.id, { onDelete: "cascade" }),
  attemptedAt: timestamp("attempted_at", { mode: "date" }).defaultNow().notNull(),
});

export const studyGroups = pgTable("study_groups", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  description: text("description"),
  examId: text("exam_id")
    .notNull()
    .references(() => exams.id, { onDelete: "cascade" }),
  createdBy: text("created_by")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  maxMembers: integer("max_members").default(10).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
});

export const studyGroupMembers = pgTable("study_group_members", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  groupId: text("group_id")
    .notNull()
    .references(() => studyGroups.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  role: text("role").default("member").notNull(),
  joinedAt: timestamp("joined_at", { mode: "date" }).defaultNow().notNull(),
});

export const userAchievements = pgTable("user_achievements", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  achievementType: text("achievement_type").notNull(),
  achievementName: text("achievement_name").notNull(),
  description: text("description"),
  iconUrl: text("icon_url"),
  earnedAt: timestamp("earned_at", { mode: "date" }).defaultNow().notNull(),
});

// ============================================
// RELATIONS
// ============================================

export const usersRelations = relations(users, ({ many }) => ({
  conversations: many(conversations),
  cartItems: many(cartItems),
  orders: many(orders),
  authenticators: many(authenticators),
}));

export const chatFoldersRelations = relations(chatFolders, ({ one, many }) => ({
  user: one(users, {
    fields: [chatFolders.userId],
    references: [users.id],
  }),
  conversations: many(conversations),
}));

export const conversationsRelations = relations(conversations, ({ one, many }) => ({
  user: one(users, {
    fields: [conversations.userId],
    references: [users.id],
  }),
  messages: many(messages),
  folder: one(chatFolders, {
    fields: [conversations.folderId],
    references: [chatFolders.id],
  }),
}));

export const messagesRelations = relations(messages, ({ one, many }) => ({
  conversation: one(conversations, {
    fields: [messages.conversationId],
    references: [conversations.id],
  }),
  attachments: many(messageAttachments),
}));

export const messageAttachmentsRelations = relations(messageAttachments, ({ one }) => ({
  message: one(messages, {
    fields: [messageAttachments.messageId],
    references: [messages.id],
  }),
}));

export const productsRelations = relations(products, ({ many, one }) => ({
  cartItems: many(cartItems),
  orderItems: many(orderItems),
  reviews: many(productReviews),
  seller: one(users, {
    fields: [products.sellerId],
    references: [users.id],
  }),
}));

export const cartItemsRelations = relations(cartItems, ({ one }) => ({
  user: one(users, {
    fields: [cartItems.userId],
    references: [users.id],
  }),
  product: one(products, {
    fields: [cartItems.productId],
    references: [products.id],
  }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, {
    fields: [orders.userId],
    references: [users.id],
  }),
  orderItems: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  product: one(products, {
    fields: [orderItems.productId],
    references: [products.id],
  }),
}));

export const productReviewsRelations = relations(productReviews, ({ one }) => ({
  product: one(products, {
    fields: [productReviews.productId],
    references: [products.id],
  }),
  user: one(users, {
    fields: [productReviews.userId],
    references: [users.id],
  }),
}));

export const sellerReviewsRelations = relations(sellerReviews, ({ one }) => ({
  seller: one(users, {
    fields: [sellerReviews.sellerId],
    references: [users.id],
    relationName: "sellerReviews",
  }),
  user: one(users, {
    fields: [sellerReviews.userId],
    references: [users.id],
    relationName: "reviewAuthor",
  }),
}));

export const wishlistItemsRelations = relations(wishlistItems, ({ one }) => ({
  user: one(users, {
    fields: [wishlistItems.userId],
    references: [users.id],
  }),
  product: one(products, {
    fields: [wishlistItems.productId],
    references: [products.id],
  }),
}));

export const schedulerTasksRelations = relations(schedulerTasks, ({ one }) => ({
  user: one(users, {
    fields: [schedulerTasks.userId],
    references: [users.id],
  }),
}));

export const loginHistoryRelations = relations(loginHistory, ({ one }) => ({
  user: one(users, {
    fields: [loginHistory.userId],
    references: [users.id],
  }),
}));

export const agentSwarmTasksRelations = relations(agentSwarmTasks, ({ one, many }) => ({
  user: one(users, {
    fields: [agentSwarmTasks.userId],
    references: [users.id],
  }),
  steps: many(agentSteps),
  feedback: many(swarmFeedback),
}));

export const agentStepsRelations = relations(agentSteps, ({ one }) => ({
  swarmTask: one(agentSwarmTasks, {
    fields: [agentSteps.swarmTaskId],
    references: [agentSwarmTasks.id],
  }),
}));

export const swarmFeedbackRelations = relations(swarmFeedback, ({ one }) => ({
  swarmTask: one(agentSwarmTasks, {
    fields: [swarmFeedback.swarmTaskId],
    references: [agentSwarmTasks.id],
  }),
}));

export const savedTripsRelations = relations(savedTrips, ({ one }) => ({
  user: one(users, {
    fields: [savedTrips.userId],
    references: [users.id],
  }),
}));

export const examsRelations = relations(exams, ({ many }) => ({
  timelines: many(examTimelines),
  questions: many(mockQuestions),
  userPreferences: many(userExamPreferences),
  studyGroups: many(studyGroups),
  mockTestSessions: many(mockTestSessions),
}));

export const examTimelinesRelations = relations(examTimelines, ({ one }) => ({
  exam: one(exams, {
    fields: [examTimelines.examId],
    references: [exams.id],
  }),
}));

export const mockQuestionsRelations = relations(mockQuestions, ({ one, many }) => ({
  exam: one(exams, {
    fields: [mockQuestions.examId],
    references: [exams.id],
  }),
  userProgress: many(userProgress),
}));

export const userExamPreferencesRelations = relations(userExamPreferences, ({ one }) => ({
  user: one(users, {
    fields: [userExamPreferences.userId],
    references: [users.id],
  }),
  exam: one(exams, {
    fields: [userExamPreferences.examId],
    references: [exams.id],
  }),
}));

export const userProgressRelations = relations(userProgress, ({ one }) => ({
  user: one(users, {
    fields: [userProgress.userId],
    references: [users.id],
  }),
  exam: one(exams, {
    fields: [userProgress.examId],
    references: [exams.id],
  }),
  question: one(mockQuestions, {
    fields: [userProgress.questionId],
    references: [mockQuestions.id],
  }),
}));

export const mockTestSessionsRelations = relations(mockTestSessions, ({ one }) => ({
  user: one(users, {
    fields: [mockTestSessions.userId],
    references: [users.id],
  }),
  exam: one(exams, {
    fields: [mockTestSessions.examId],
    references: [exams.id],
  }),
}));

export const studyGroupsRelations = relations(studyGroups, ({ one, many }) => ({
  exam: one(exams, {
    fields: [studyGroups.examId],
    references: [exams.id],
  }),
  creator: one(users, {
    fields: [studyGroups.createdBy],
    references: [users.id],
  }),
  members: many(studyGroupMembers),
}));

export const studyGroupMembersRelations = relations(studyGroupMembers, ({ one }) => ({
  group: one(studyGroups, {
    fields: [studyGroupMembers.groupId],
    references: [studyGroups.id],
  }),
  user: one(users, {
    fields: [studyGroupMembers.userId],
    references: [users.id],
  }),
}));

export const userAchievementsRelations = relations(userAchievements, ({ one }) => ({
  user: one(users, {
    fields: [userAchievements.userId],
    references: [users.id],
  }),
}));
