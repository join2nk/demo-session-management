"use server";
import { createSession, deleteSession } from "@/lib/auth/session";
import db from "@/lib/db";

// Constants for Google OAuth
const GOOGLE_OAUTH_CONFIG = {
  TOKEN_URL: "https://oauth2.googleapis.com/token",
  USER_INFO_URL: "https://www.googleapis.com/oauth2/v1/userinfo",
  CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
} as const;

// Validate required environment variables
const validateEnvironment = () => {
  const missing = [];
  if (!GOOGLE_OAUTH_CONFIG.CLIENT_ID) missing.push("GOOGLE_CLIENT_ID");
  if (!GOOGLE_OAUTH_CONFIG.CLIENT_SECRET) missing.push("GOOGLE_CLIENT_SECRET");
  
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}. ` +
      "Please ensure these are set in your .env file."
    );
  }
};

// Types
interface GoogleTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
}

interface GoogleUserInfo {
  id: string;
  email: string;
  verified_email: boolean;
  name: string;
  given_name: string;
  family_name: string;
  picture: string;
  locale: string;
}

interface AuthResult {
  success: boolean;
  error?: string;
  redirectTo?: string;
}

/**
 * Gets the appropriate redirect URI based on environment
 * @returns The redirect URI for Google OAuth
 */
const getRedirectUri = (): string => {
  if (process.env.NODE_ENV === "production") {
    if (!process.env.NEXT_PUBLIC_DOMAIN) {
      throw new Error("NEXT_PUBLIC_DOMAIN environment variable is required in production");
    }
    return `https://${process.env.NEXT_PUBLIC_DOMAIN}/google/redirect`;
  }
  return "http://localhost:3000/google/redirect";
};

/**
 * Retries a fetch operation with exponential backoff
 * @param url - The URL to fetch
 * @param options - Fetch options
 * @param maxRetries - Maximum number of retries (default: 3)
 * @returns Promise resolving to Response
 */
const fetchWithRetry = async (
  url: string,
  options: RequestInit,
  maxRetries: number = 3
): Promise<Response> => {
  let lastError: Error;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, {
        ...options,
        signal: AbortSignal.timeout(10000), // 10 second timeout
      });

      // If response is ok or it's a client error (4xx), don't retry
      if (response.ok || (response.status >= 400 && response.status < 500)) {
        return response;
      }

      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      
      if (attempt === maxRetries) {
        break;
      }

      // Exponential backoff: wait 2^attempt seconds
      const delayMs = Math.pow(2, attempt) * 1000;
      console.warn(`Fetch attempt ${attempt} failed, retrying in ${delayMs}ms:`, lastError.message);
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }

  throw lastError!;
};

/**
 * Logs out the current user by deleting their session
 * @param initialData - Initial data (unused)
 * @param formData - Form data (unused)
 * @returns Success result
 */
export async function logout(initialData: unknown, formData: FormData): Promise<AuthResult> {
  try {
    await deleteSession();
    return { success: true };
  } catch (error) {
    console.error("Logout error:", error);
    return { success: false, error: "logout_failed" };
  }
}

/**
 * Handles Google OAuth authentication flow
 * @param code - Authorization code from Google OAuth
 * @returns Authentication result with success status and redirect info
 */
export async function handleGoogleAuth(code: string): Promise<AuthResult> {
  // Input validation
  if (!code || typeof code !== "string" || code.trim().length === 0) {
    return { success: false, error: "invalid_code" };
  }

  try {
    // Validate environment variables before proceeding
    validateEnvironment();

    const redirectUri = getRedirectUri();

    const tokenResponse = await fetchWithRetry(GOOGLE_OAUTH_CONFIG.TOKEN_URL, {
      method: "POST",
      headers: { 
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify({
        code: code.trim(),
        client_id: GOOGLE_OAUTH_CONFIG.CLIENT_ID,
        client_secret: GOOGLE_OAUTH_CONFIG.CLIENT_SECRET,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenResponse.ok) {
      const errorText = await tokenResponse.text();
      console.error("Google token exchange failed:", {
        status: tokenResponse.status,
        statusText: tokenResponse.statusText,
        error: errorText,
      });
      return { success: false, error: "token_exchange_failed" };
    }

    const tokenData: GoogleTokenResponse = await tokenResponse.json();
    
    if (!tokenData.access_token) {
      console.error("No access token received from Google");
      return { success: false, error: "no_access_token" };
    }

    const userResponse = await fetchWithRetry(GOOGLE_OAUTH_CONFIG.USER_INFO_URL, {
      headers: { 
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: "application/json",
      },
    });

    if (!userResponse.ok) {
      const errorText = await userResponse.text();
      console.error("Google user info fetch failed:", {
        status: userResponse.status,
        statusText: userResponse.statusText,
        error: errorText,
      });
      return { success: false, error: "user_info_fetch_failed" };
    }

    const userData: GoogleUserInfo = await userResponse.json();
    
    // Validate required user data
    if (!userData.email || !userData.name) {
      console.error("Incomplete user data from Google:", userData);
      return { success: false, error: "incomplete_user_data" };
    }

    const { email, name } = userData;

    // Check if user exists in the database (only allowed users)
    const user = await db.user.findUnique({ 
      where: { email },
      select: { id: true, email: true, name: true },
    });

    if (!user) {
      console.warn(`Unauthorized login attempt for email: ${email}`);
      return { success: false, error: "user_not_allowed" };
    }

    // Create session for the authenticated user
    await createSession({ userId: user.id });
    
    return { success: true, redirectTo: "/create-store" };
  } catch (error) {
    console.error("Google OAuth error:", {
      message: error instanceof Error ? error.message : "Unknown error",
      stack: error instanceof Error ? error.stack : undefined,
      code,
    });
    return { success: false, error: "google_auth_failed" };
  }
}
