
const rateLimitStore = new Map();

const CLEANUP_INTERVAL = 5 * 60 * 1000;
let lastCleanup = Date.now();

function cleanupExpired() {
  const now = Date.now();
  if (now - lastCleanup < CLEANUP_INTERVAL) return;

  lastCleanup = now;
  for (const [key, value] of rateLimitStore.entries()) {
    if (value.resetTime < now) {
      rateLimitStore.delete(key);
    }
  }
}

export function checkRateLimit(identifier, { limit = 5, windowMs = 60000 } = {}) {
  cleanupExpired();

  const now = Date.now();
  const data = rateLimitStore.get(identifier);

  if (!data || data.resetTime < now) {
    rateLimitStore.set(identifier, {
      count: 1,
      resetTime: now + windowMs,
    });
    return {
      success: true,
      remaining: limit - 1,
      resetTime: now + windowMs,
    };
  }

  if (data.count >= limit) {
    return {
      success: false,
      remaining: 0,
      resetTime: data.resetTime,
      retryAfter: Math.ceil((data.resetTime - now) / 1000),
    };
  }

  data.count++;
  return {
    success: true,
    remaining: limit - data.count,
    resetTime: data.resetTime,
  };
}

export function resetRateLimit(identifier) {
  rateLimitStore.delete(identifier);
}

export function getClientIp(request) {
  const headers = request.headers;

  const xForwardedFor = headers.get("x-forwarded-for");
  if (xForwardedFor) {
    return xForwardedFor.split(",")[0].trim();
  }

  const cfConnectingIp = headers.get("cf-connecting-ip");
  if (cfConnectingIp) {
    return cfConnectingIp;
  }

  const xRealIp = headers.get("x-real-ip");
  if (xRealIp) {
    return xRealIp;
  }

  return "unknown";
}

export default {
  checkRateLimit,
  resetRateLimit,
  getClientIp,
};
