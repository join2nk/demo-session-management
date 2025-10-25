import "server-only";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";

const SESSION_CONFIG = {
  name: "session",
  options: {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
  },
  duration: 24 * 60 * 60 * 1000, // 24 hours
} as const;

// Validate SECRET key exists
if (!process.env.SECRET) {
  throw new Error(
    "SECRET environment variable is required for session management. Run the following command to generate one:\n\nopenssl rand -base64 32\n\nThen set it in your .env file as:\nSECRET=<your_generated_secret>",
  );
}

const key = new TextEncoder().encode(process.env.SECRET);

// Types
type SessionPayload = {
  userId: string;
  expires: Date;
  [key: string]: unknown;
};

type SessionResult<T = unknown> =
  | { success: true; data: T }
  | { success: false; error: string };

type VerifySessionData = {
  userId: string;
  [key: string]: unknown;
};

async function encrypt(payload: SessionPayload): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("1day")
    .sign(key);
}

// Can be used in middleware to verify the session
export async function decrypt(session: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(session, key, {
      algorithms: ["HS256"],
    }).catch(() => {

      return { payload: null };
    });

    return payload as SessionPayload;
  } catch (error) {
    // Log error in development for debugging
    if (process.env.NODE_ENV === "development") {
      console.error("Session decryption failed:", error);
    }
    return null;
  }
}

export async function createSession({
  userId,
  ...payload
}: {
  userId: string;

} & { [key: string]: unknown }): Promise<SessionResult<void>> {
  try {
    const expires = new Date(Date.now() + SESSION_CONFIG.duration);
    const sessionPayload: SessionPayload = {
      userId,
      expires,
      ...payload,
    };

    const session = await encrypt(sessionPayload);
    const cookieStore = await cookies();

    cookieStore.set(SESSION_CONFIG.name, session, {
      ...SESSION_CONFIG.options,
      expires,
    });

    return { success: true, data: undefined };
  } catch (error) {
    console.error("Failed to create session:", error);
    return {
      success: false,
      error: "Failed to create session",
    };
  }
}

export async function verifySession(): Promise<
  SessionResult<VerifySessionData>
> {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get(SESSION_CONFIG.name)?.value;

    if (!sessionCookie) {
      return { success: false, error: "No session found" };
    }

    const session = await decrypt(sessionCookie);

    if (!session?.userId) {
      return {
        success: false,
        error: "Invalid session",
      };
    }

    // Check if session has expired
    if (new Date(session.expires) < new Date()) {
      await deleteSession();
      return {
        success: false,
        error: "Session expired",
      };
    }

    // Extract userId and any additional payload data
    const { userId, _expires, ...additionalData } = session;

    return {
      success: true,
      data: { userId, ...additionalData },
    };
  } catch (error) {
    // console.error("Session verification failed:", error); 
    return {
      success: false,
      error: "Session verification failed",
    };
  }
}

export async function updateSession({
  userId,
  ...payload
}: {
  userId: string;
} & { [key: string]: unknown }): Promise<SessionResult<void>> {
  // Update session by creating a new one with extended expiry
  return createSession({ userId, ...payload });
}

export async function deleteSession(): Promise<SessionResult<void>> {
  try {
    const cookieStore = await cookies();
    cookieStore.delete(SESSION_CONFIG.name);
    return {
      success: true,
      data: undefined,
    };
  } catch (error) {
    console.error("Failed to delete session:", error);
    return {
      success: false,
      error: "Failed to delete session",
    };
  }
}