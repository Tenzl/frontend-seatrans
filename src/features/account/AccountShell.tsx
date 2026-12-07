"use client";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/modules/auth/context/AuthContext";
import { Button } from "@/shared/components/ui/button";

export function AccountShell({ children }: { children: ReactNode }) {
  const { user, isLoading, authError, refreshUser } = useAuth();
  const pathname = usePathname();
  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-20 pt-28 sm:px-8">
      <h1 className="text-3xl font-bold tracking-tight">My Account</h1>
      <p className="mt-2 text-muted-foreground">
        Manage your contact information and follow your inquiries.
      </p>
      {isLoading ? (
        <p className="py-12" role="status">
          Verifying your session…
        </p>
      ) : authError ? (
        <div className="py-12" role="alert">
          <p>{authError}</p>
          <Button className="mt-4" onClick={() => void refreshUser()}>
            Retry
          </Button>
        </div>
      ) : !user ? (
        <div className="py-12">
          <p>Sign in to view your account.</p>
          <Button asChild className="mt-4">
            <Link href="/login">Sign in</Link>
          </Button>
        </div>
      ) : (
        <>
          <nav aria-label="My Account" className="my-8 flex gap-6 border-b">
            {[
              ["/account/profile", "Profile"],
              ["/account/inquiries", "My inquiries"],
            ].map(([href, label]) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname === href ? "page" : undefined}
                className={`border-b-2 pb-3 text-sm font-medium ${pathname === href ? "border-primary text-primary" : "border-transparent text-muted-foreground"}`}
              >
                {label}
              </Link>
            ))}
          </nav>
          {children}
        </>
      )}
    </main>
  );
}
