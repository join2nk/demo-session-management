export const GOOGLE_OAUTH_CONFIG = {
  TOKEN_URL: "https://oauth2.googleapis.com/token",
  USER_INFO_URL: "https://www.googleapis.com/oauth2/v1/userinfo",
  SCOPE: "openid email profile",
  AUTH_URL: "https://accounts.google.com/o/oauth2/v2/auth",
  CLIENT_ID: process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
  CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
} as const;