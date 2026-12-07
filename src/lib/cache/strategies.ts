export const CACHE_TTL = {
  PRODUCTS: 3600,           // 1 hour — menu items change infrequently
  CATEGORIES: 3600,         // 1 hour
  SHOP_SETTINGS: 86400,     // 24 hours — almost never changes
  CUSTOMER_SESSION: 604800, // 7 days
  REPORTS: 3600,            // 1 hour — expensive aggregation queries
  TRENDING_ORDERS: 1800,    // 30 minutes
} as const;
