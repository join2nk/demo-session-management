import { deleteSession } from "../session";

interface AuthResult {
  success: boolean;
  error?: string;
  redirectTo?: string;
}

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