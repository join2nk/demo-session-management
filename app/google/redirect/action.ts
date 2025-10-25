"use server";
import { createSession, deleteSession } from "@/lib/auth/session";
import db from "@/lib/db";
import { GOOGLE_OAUTH_CONFIG } from "../GOOGLE_OAUTH_CONFIG";

export async function logout(initialData: unknown, formData: FormData) {
  await deleteSession();
  return { success: true };
}

export async function handleGoogleAuth(code: string) {
  try {
    const redirectUri =
      process.env.NODE_ENV === "production"
        ? `https://${process.env.NEXT_PUBLIC_DOMAIN}/google/redirect`
        : "http://localhost:3000/google/redirect";

    const tokenResponse = await fetch(GOOGLE_OAUTH_CONFIG.TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        client_id: GOOGLE_OAUTH_CONFIG.CLIENT_ID,
        client_secret: GOOGLE_OAUTH_CONFIG.CLIENT_SECRET,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenResponse.ok) {
      const errorText = await tokenResponse.text();
      throw new Error(`Token exchange failed: ${errorText}`);
    }

    const tokenData = await tokenResponse.json();
    const { access_token } = tokenData;

    const userResponse = await fetch(
      GOOGLE_OAUTH_CONFIG.USER_INFO_URL,
      {
        headers: { Authorization: `Bearer ${access_token}` },
      },
    );

    if (!userResponse.ok) {
      const errorText = await userResponse.text();
      throw new Error(`User info fetch failed: ${errorText}`);
    }

    const userData = await userResponse.json();
    const { email, name } = userData;

    // !important with allowed users list
    // ? for just allowed users // already created in db
    // const user = await db.user.findUnique({ where: { email } });

    // ? for auto create user if not exists
    const user = await db.user.upsert({
      where: { email },
      update: { name },
      create: { email, name },
    });

    if (!user) return { success: false, error: "error from google/redirect/action.ts at ln:64 :: no user found" };

    await createSession({ userId: user.id });
    return { success: true, redirectTo: "/create-store" };
  } catch (error) {
    console.error("Google OAuth error:", error);
    return { success: false, error: "google_auth_failed" };
  }
}
