"use client";

import { useState } from "react";
import { deleteAccount } from "@/lib/settings/actions";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Trash2, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";

export function DangerPageClient() {
  const [showConfirm, setShowConfirm] = useState(false);
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  const handleDelete = async () => {
    if (!password) {
      setError("Please enter your password");
      return;
    }

    setIsLoading(true);
    setError("");

    const result = await deleteAccount(password);

    if (result.success) {
      router.push("/");
    } else {
      setError(result.error || "Failed to delete account");
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-red-200 dark:border-red-900/60 bg-white dark:bg-gray-800 p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row items-start gap-4">
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 flex-shrink-0">
            <AlertTriangle className="h-6 w-6" />
          </div>

          <div className="flex-1 min-w-0">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
              Delete Account
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 mb-4">
              Once you delete your account, there is no going back. This will permanently delete:
            </p>
            <ul className="text-sm text-gray-600 dark:text-gray-400 space-y-1.5 mb-6 list-disc list-inside">
              <li>Your profile and all personal data</li>
              <li>All chat conversations and messages</li>
              <li>Marketplace orders and wishlist</li>
              <li>Scheduler tasks and settings</li>
              <li>All uploaded files and documents</li>
            </ul>

            {!showConfirm ? (
              <Button
                onClick={() => setShowConfirm(true)}
                variant="outline"
                className="rounded-xl border-red-300 text-red-600 hover:bg-red-50 hover:text-red-700 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-900/20"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete My Account
              </Button>
            ) : (
              <div className="space-y-4 max-w-md">
                <div className="p-3.5 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl flex items-start gap-2.5">
                  <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                  <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                    This action cannot be undone. Enter your password to confirm.
                  </p>
                </div>

                <div>
                  <label htmlFor="confirm-delete-password" className="sr-only">
                    Confirm password
                  </label>
                  <input
                    id="confirm-delete-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/60 text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-red-500/25 focus:border-red-500 transition-colors"
                  />
                </div>

                {error && (
                  <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
                )}

                <div className="flex flex-wrap gap-3">
                  <Button
                    onClick={handleDelete}
                    disabled={isLoading}
                    className="rounded-xl bg-red-600 hover:bg-red-700 text-white"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Deleting...
                      </>
                    ) : (
                      <>
                        <Trash2 className="h-4 w-4 mr-2" />
                        Permanently Delete Account
                      </>
                    )}
                  </Button>
                  <Button
                    onClick={() => {
                      setShowConfirm(false);
                      setPassword("");
                      setError("");
                    }}
                    variant="outline"
                    disabled={isLoading}
                    className="rounded-xl border-gray-200 dark:border-gray-700 dark:hover:bg-gray-700"
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
