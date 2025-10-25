"use client"
import { handleGoogleAuth } from '@/app/google/redirect/action'
import { Loader2 } from 'lucide-react'
import { redirect } from 'next/navigation'
import { Suspense, use, useEffect } from 'react'
import { toast } from 'sonner'

export default function GoogleRedirectPageWrapper({ searchParams }: PageProps<"/google/redirect">) {
  const redirectTo = "app"
  const sp = use(searchParams)
  const code = sp.code
  if (!code || typeof code !== 'string') {
    // Handle the case where code is missing, maybe redirect or show an error
    return <div>Missing authentication code.</div>
  }
  useEffect(() => {
    if (!code) toast.error("Missing authentication code.")
    if (code) handleGoogleAuth(code)
      .then(res => {
        if (!res.success) {
          toast.error(res.error || "Google authentication failed. Please try again.")
          redirect("/")
        } else {
          if (redirectTo) {
            window.location.href = redirectTo.toString()
            // redirect("/")
          }
        }
      })

  }, [code])
  // This should never render, but just in case
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p>Completing Google sign in...</p>
        </div>
      </div>
    </Suspense>
  )
}
