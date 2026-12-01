import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getServerClient, isSupabaseConfigured } from "@/lib/supabase";
import { checkRateLimit, resetRateLimit, getClientIp } from "@/lib/rate-limit";
import { verifyPassword, hashPassword } from "@/lib/password";

const DEFAULT_PASSWORD = process.env.APP_PASSWORD || process.env.APP_PIN || "admin123";
const AUTH_COOKIE_NAME = "shop_auth";
const AUTH_UI_COOKIE_NAME = "shop_auth_ui"; 
const SESSION_VERSION_COOKIE = "shop_session_version";
const SESSION_DURATION_SECONDS = 7 * 24 * 60 * 60; 

const LOGIN_RATE_LIMIT = {
  limit: 5, 
  windowMs: 60 * 1000, 
};

async function getStoredPassword() {
  if (!isSupabaseConfigured()) {
    return { value: DEFAULT_PASSWORD, fromDb: false };
  }

  try {
    const supabase = getServerClient();
    const { data, error } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", "app_password")
      .single();

    if (error || !data) {
      const { data: legacyData, error: legacyError } = await supabase
        .from("app_settings")
        .select("value")
        .eq("key", "app_pin")
        .single();

      if (legacyError || !legacyData) {
        return { value: DEFAULT_PASSWORD, fromDb: false };
      }

      return { value: legacyData.value || DEFAULT_PASSWORD, fromDb: true, isLegacy: true };
    }

    return { value: data.value || DEFAULT_PASSWORD, fromDb: true };
  } catch {
    return { value: DEFAULT_PASSWORD, fromDb: false };
  }
}

async function upgradeToHashedPassword(password) {
  if (!isSupabaseConfigured()) return;

  try {
    const supabase = getServerClient();
    const hashedPassword = await hashPassword(password);
    await supabase.from("app_settings").upsert(
      {
        key: "app_password",
        value: hashedPassword,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" }
    );
    console.log("Password upgraded to hashed version");
  } catch (error) {
    console.error("Failed to upgrade password to hash:", error);
  }
}

async function getSessionVersion() {
  if (!isSupabaseConfigured()) {
    return "1";
  }

  try {
    const supabase = getServerClient();
    const { data, error } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", "session_version")
      .single();

    if (error || !data) {
      return "1";
    }

    return data.value || "1";
  } catch {
    return "1";
  }
}

export async function POST(request) {
  try {
    const clientIp = getClientIp(request);
    const rateLimitKey = `login_auth:${clientIp}`;

    const rateLimit = checkRateLimit(rateLimitKey, LOGIN_RATE_LIMIT);

    if (!rateLimit.success) {
      return NextResponse.json(
        {
          success: false,
          error: `Too many login attempts. Please try again in ${rateLimit.retryAfter} seconds.`,
          retryAfter: rateLimit.retryAfter,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(rateLimit.retryAfter),
            "X-RateLimit-Remaining": "0",
          },
        }
      );
    }

    const body = await request.json();
    const password = body.password || body.pin;

    if (!password) {
      return NextResponse.json(
        {
          success: false,
          error: "Password is required",
          remaining: rateLimit.remaining,
        },
        {
          status: 400,
          headers: {
            "X-RateLimit-Remaining": String(rateLimit.remaining),
          },
        }
      );
    }

    const storedPasswordData = await getStoredPassword();

    const { valid, needsUpgrade } = await verifyPassword(password, storedPasswordData.value);

    if (valid) {
      resetRateLimit(rateLimitKey);

      if (needsUpgrade && storedPasswordData.fromDb) {
        upgradeToHashedPassword(password).catch(() => {}); 
      }

      const sessionVersion = await getSessionVersion();
      const cookieStore = await cookies();

      cookieStore.set(AUTH_COOKIE_NAME, "authenticated", {
        httpOnly: true, 
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: SESSION_DURATION_SECONDS,
        path: "/",
      });

      cookieStore.set(AUTH_UI_COOKIE_NAME, "1", {
        httpOnly: false,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: SESSION_DURATION_SECONDS,
        path: "/",
      });

      cookieStore.set(SESSION_VERSION_COOKIE, sessionVersion, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: SESSION_DURATION_SECONDS,
        path: "/",
      });

      return NextResponse.json({ success: true });
    }

    return NextResponse.json(
      {
        success: false,
        error: "Invalid password",
        remaining: rateLimit.remaining,
      },
      {
        status: 401,
        headers: {
          "X-RateLimit-Remaining": String(rateLimit.remaining),
        },
      }
    );
  } catch (error) {
    console.error("Auth error:", error);
    return NextResponse.json({ success: false, error: "Authentication failed" }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const cookieStore = await cookies();
    cookieStore.delete(AUTH_COOKIE_NAME);
    cookieStore.delete(AUTH_UI_COOKIE_NAME);
    cookieStore.delete(SESSION_VERSION_COOKIE);

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ success: false, error: "Logout failed" }, { status: 500 });
  }
}

export async function GET() {
  try {
    const cookieStore = await cookies();
    const authCookie = cookieStore.get(AUTH_COOKIE_NAME);
    const sessionVersionCookie = cookieStore.get(SESSION_VERSION_COOKIE);

    if (authCookie?.value !== "authenticated") {
      return NextResponse.json({ authenticated: false });
    }

    const currentSessionVersion = await getSessionVersion();
    if (sessionVersionCookie?.value !== currentSessionVersion) {
      cookieStore.delete(AUTH_COOKIE_NAME);
      cookieStore.delete(AUTH_UI_COOKIE_NAME);
      cookieStore.delete(SESSION_VERSION_COOKIE);
      return NextResponse.json({
        authenticated: false,
        reason: "session_invalidated",
      });
    }

    return NextResponse.json({ authenticated: true });
  } catch (error) {
    return NextResponse.json({ authenticated: false });
  }
}
