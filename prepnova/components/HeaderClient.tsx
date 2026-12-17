"use client";

import { Menu } from "lucide-react";
import { useState } from "react";
import { MobileMenu } from "@/components/MobileMenu";

interface HeaderClientProps {
  session: { user?: { name?: string | null } } | null;
}

export function HeaderClient({ session }: HeaderClientProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setMobileMenuOpen(true)}
        className="sm:hidden p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 touch-target"
        aria-label="Open menu"
      >
        <Menu className="h-6 w-6 text-gray-600 dark:text-gray-300" />
      </button>

      <MobileMenu
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        session={session}
      />
    </>
  );
}
