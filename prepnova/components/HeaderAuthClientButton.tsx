"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { HeaderClient } from "@/components/HeaderClient";

interface SessionUser {
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

export function HeaderAuthClientButton() {
  const [session, setSession] = useState<{ user?: SessionUser } | null>(null);

  useEffect(() => {
    let isMounted = true;
    fetch("/api/auth/session")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (isMounted && data?.user) {
          setSession(data);
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <>
      <div className="hidden sm:flex items-center gap-4">
        {session?.user ? (
          <Link href="/dashboard">
            <Button
              variant="default"
              style={{
                background:
                  "linear-gradient(to right, rgb(var(--accent-rgb)), rgb(var(--accent-lighter-rgb)))",
              }}
            >
              Dashboard
            </Button>
          </Link>
        ) : (
          <Link href="/login">
            <Button
              variant="default"
              style={{
                background:
                  "linear-gradient(to right, rgb(var(--accent-rgb)), rgb(var(--accent-lighter-rgb)))",
              }}
            >
              Login
            </Button>
          </Link>
        )}
      </div>

      <HeaderClient session={session} />
    </>
  );
}
