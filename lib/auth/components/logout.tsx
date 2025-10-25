"use client";
import React, { useActionState } from "react";
import { logout } from "../../../app/google/redirect/action";
import { Button } from "@/shadcn/components/ui/button";

/**
 * Logout Component
 * Renders a logout button with loading state and success feedback
 */
export default function Logout() {
  const [state, action, pending] = useActionState(logout, null);

  return (
    <div className="flex flex-col items-start">
      <form action={action}>
        <Button 
          type="submit" 
          disabled={pending} 
          variant="ghost"
          className="text-blue-500 hover:underline hover:bg-transparent px-0"
        >
          {pending ? "Logging out..." : "Logout"}
        </Button>
      </form>
      
      {state?.success && (
        <p className="text-green-500 text-sm mt-2">
          Successfully logged out!
        </p>
      )}
      
      {state?.error && (
        <p className="text-red-500 text-sm mt-2">
          Logout failed. Please try again.
        </p>
      )}
    </div>
  );
}
