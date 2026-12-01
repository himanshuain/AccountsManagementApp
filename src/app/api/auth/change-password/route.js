import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getServerClient, isSupabaseConfigured } from "@/lib/supabase";
import { hashPassword, verifyPassword, validatePasswordStrength } from "@/lib/password";

async function incrementSessionVersion() {
  if (!isSupabaseConfigured()) return;

  try {
    const supabase = getServerClient();
    const { data: currentData } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", "session_version")
      .single();

    const currentVersion = parseInt(currentData?.value || "1", 10);
    const newVersion = String(currentVersion + 1);

    await supabase.from("app_settings").upsert(
      {
        key: "session_version",
        value: newVersion,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" }
    );

    return newVersion;
  } catch (error) {
    console.error("Failed to increment session version:", error);
    return null;
  }
}

export async function POST(request) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json({
        success: false,
        error: "Database not configured",
      });
    }

    const { currentPassword, newPassword } = await request.json();

    if (!newPassword) {
      return NextResponse.json(
        { success: false, error: "New password is required" },
        { status: 400 }
      );
    }

    const { valid, errors } = validatePasswordStrength(newPassword);
    if (!valid) {
      return NextResponse.json({ success: false, error: errors[0] }, { status: 400 });
    }

    const supabase = getServerClient();

    let existingSettings = null;
    let settingsKey = "app_password";

    const { data: passwordSettings, error: passwordFetchError } = await supabase
      .from("app_settings")
      .select("*")
      .eq("key", "app_password")
      .single();

    if (passwordFetchError && passwordFetchError.code === "PGRST116") {
      const { data: pinSettings, error: pinFetchError } = await supabase
        .from("app_settings")
        .select("*")
        .eq("key", "app_pin")
        .single();

      if (!pinFetchError && pinSettings) {
        existingSettings = pinSettings;
        settingsKey = "app_pin";
      }
    } else if (!passwordFetchError) {
      existingSettings = passwordSettings;
    }

    if (!existingSettings) {
      const envPassword = process.env.APP_PASSWORD || process.env.APP_PIN || "admin123";
      const { valid: envPasswordValid } = await verifyPassword(currentPassword, envPassword);
      if (currentPassword && !envPasswordValid) {
        return NextResponse.json(
          { success: false, error: "Current password is incorrect" },
          { status: 401 }
        );
      }

      const hashedNewPassword = await hashPassword(newPassword);

      const { error: insertError } = await supabase
        .from("app_settings")
        .insert({ key: "app_password", value: hashedNewPassword });

      if (insertError) {
        console.error("Failed to save password:", insertError);
        return NextResponse.json(
          {
            success: false,
            error: "Failed to save new password. Make sure app_settings table exists.",
          },
          { status: 500 }
        );
      }

      const newSessionVersion = await incrementSessionVersion();

      if (newSessionVersion) {
        const cookieStore = await cookies();
        cookieStore.set("shop_session_version", newSessionVersion, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          maxAge: 7 * 24 * 60 * 60, 
          path: "/",
        });
      }

      return NextResponse.json({ success: true, loggedOutOtherDevices: true });
    }

    const storedPassword =
      existingSettings?.value || process.env.APP_PASSWORD || process.env.APP_PIN || "admin123";
    const { valid: currentPasswordValid } = await verifyPassword(currentPassword, storedPassword);
    if (!currentPasswordValid) {
      return NextResponse.json(
        { success: false, error: "Current password is incorrect" },
        { status: 401 }
      );
    }

    const hashedNewPassword = await hashPassword(newPassword);

    if (settingsKey === "app_pin") {
      await supabase.from("app_settings").delete().eq("key", "app_pin");

      const { error: insertError } = await supabase
        .from("app_settings")
        .insert({
          key: "app_password",
          value: hashedNewPassword,
          updated_at: new Date().toISOString(),
        });

      if (insertError) {
        console.error("Failed to migrate password:", insertError);
        return NextResponse.json(
          { success: false, error: "Failed to update password" },
          { status: 500 }
        );
      }
    } else {
      const { error: updateError } = await supabase
        .from("app_settings")
        .update({ value: hashedNewPassword, updated_at: new Date().toISOString() })
        .eq("key", "app_password");

      if (updateError) {
        console.error("Failed to update password:", updateError);
        return NextResponse.json(
          { success: false, error: "Failed to update password" },
          { status: 500 }
        );
      }
    }

    const newSessionVersion = await incrementSessionVersion();

    if (newSessionVersion) {
      const cookieStore = await cookies();
      cookieStore.set("shop_session_version", newSessionVersion, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60, 
        path: "/",
      });
    }

    return NextResponse.json({ success: true, loggedOutOtherDevices: true });
  } catch (error) {
    console.error("Change password error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
