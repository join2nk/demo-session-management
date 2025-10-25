"use client";
import { Button } from "@/shadcn/components/ui/button";

// Configuration for Google OAuth
const GOOGLE_OAUTH_CONFIG = {
  CLIENT_ID: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
  AUTH_URL: "https://accounts.google.com/o/oauth2/v2/auth",
  SCOPE: "openid email profile",
} as const;

/**
 * Gets the appropriate redirect URI based on environment
 * @returns The redirect URI for Google OAuth
 */
const getRedirectUri = (): string => {
  if (typeof window !== "undefined") {
    return `${window.location.origin}/google/redirect`;
  }
  
  // Fallback for SSR
  return process.env.NODE_ENV === "production"
    ? `https://${process.env.NEXT_PUBLIC_DOMAIN}/google/redirect`
    : "http://localhost:3000/google/redirect";
};

/**
 * Constructs the Google OAuth authorization URL
 * @returns The complete authorization URL
 */
const getGoogleAuthUrl = (): string => {
  if (!GOOGLE_OAUTH_CONFIG.CLIENT_ID) {
    console.error("NEXT_PUBLIC_GOOGLE_CLIENT_ID environment variable is not set");
    return "#";
  }

  const params = new URLSearchParams({
    client_id: GOOGLE_OAUTH_CONFIG.CLIENT_ID,
    redirect_uri: getRedirectUri(),
    response_type: "code",
    scope: GOOGLE_OAUTH_CONFIG.SCOPE,
    access_type: "offline",
    prompt: "consent",
  });

  return `${GOOGLE_OAUTH_CONFIG.AUTH_URL}?${params.toString()}`;
};

/**
 * Google Login Button Component
 * Redirects users to Google OAuth authorization page
 */
export function GoogleLoginButton() {
  const handleLogin = () => {
    const authUrl = getGoogleAuthUrl();
    if (authUrl !== "#") {
      window.location.href = authUrl;
    } else {
      console.error("Cannot initiate Google login: missing configuration");
    }
  };

  return (
    <Button variant="outline" onClick={handleLogin} type="button">
      Login with Google
    </Button>
  );
}