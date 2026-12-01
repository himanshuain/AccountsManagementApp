import Cookies from "js-cookie";

const AUTH_UI_COOKIE_NAME = "shop_auth_ui";
const SESSION_DURATION_DAYS = 7;

export function setAuthCookie(isAuthenticated) {
  if (isAuthenticated) {
    Cookies.set(AUTH_UI_COOKIE_NAME, "1", {
      expires: SESSION_DURATION_DAYS,
      sameSite: "lax",
      path: "/",
    });
  } else {
    Cookies.remove(AUTH_UI_COOKIE_NAME, { path: "/" });
  }
}

export function isAuthenticated() {
  return Cookies.get(AUTH_UI_COOKIE_NAME) === "1";
}

export function logout() {
  Cookies.remove(AUTH_UI_COOKIE_NAME, { path: "/" });
}

export async function verifySession() {
  try {
    if (!isAuthenticated()) {
      return { authenticated: false, reason: "no_cookie" };
    }

    const response = await fetch("/api/auth", {
      method: "GET",
      credentials: "include",
    });

    const data = await response.json();

    if (!data.authenticated) {
      logout();
      return { authenticated: false, reason: data.reason || "invalid_session" };
    }

    return { authenticated: true };
  } catch (error) {
    return { authenticated: isAuthenticated(), reason: "network_error" };
  }
}

export async function verifyPin(pin) {
  return verifyPassword(pin);
}

export async function verifyPassword(password) {
  try {
    const response = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });

    const data = await response.json();

    if (data.success) {
      setAuthCookie(true);
      return { success: true };
    }

    return { success: false, error: data.error || "Invalid password" };
  } catch (error) {
    return { success: false, error: "Connection error" };
  }
}
