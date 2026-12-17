"use client";

import { useState } from "react";
import { changePassword } from "@/lib/settings/actions";
import { getUserAuthenticators, deleteAuthenticator } from "@/lib/settings/actions";
import { Button } from "@/components/ui/button";
import { Lock, Key, Trash2, Loader2, Smartphone } from "lucide-react";
import { useEffect } from "react";

interface Authenticator {
  id: string;
  deviceName: string | null;
  credentialDeviceType: string;
  createdAt: Date;
  lastUsedAt: Date | null;
}

export function SecuritySection() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [authenticators, setAuthenticators] = useState<Authenticator[]>([]);
  const [loadingAuth, setLoadingAuth] = useState(true);

  useEffect(() => {
    const loadAuthenticators = async () => {
      const auths = await getUserAuthenticators();
      setAuthenticators(auths as Authenticator[]);
      setLoadingAuth(false);
    };
    
    loadAuthenticators();
  }, []);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    if (newPassword !== confirmPassword) {
      setMessage({ type: "error", text: "New passwords don't match" });
      return;
    }

    if (newPassword.length < 8) {
      setMessage({ type: "error", text: "Password must be at least 8 characters" });
      return;
    }

    setIsLoading(true);

    const result = await changePassword({
      currentPassword,
      newPassword,
    });

    if (result.success) {
      setMessage({ type: "success", text: "Password changed successfully!" });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } else {
      setMessage({ type: "error", text: result.error || "Failed to change password" });
    }

    setIsLoading(false);
  };

  const handleDeleteAuthenticator = async (id: string) => {
    if (!confirm("Are you sure you want to remove this passkey?")) return;

    const result = await deleteAuthenticator(id);
    if (result.success) {
      const auths = await getUserAuthenticators();
      setAuthenticators(auths as Authenticator[]);
    }
  };

  return (
    <div className="space-y-8">
      {/* Change Password */}
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-1">
          Change Password
        </h3>
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
          Update your password to keep your account secure
        </p>

        <form onSubmit={handlePasswordChange} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              <Lock className="inline h-4 w-4 mr-2" />
              Current Password
            </label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              New Password
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              required
              minLength={8}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Confirm New Password
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              required
              minLength={8}
            />
          </div>

          {message && (
            <div
              className={`p-3 rounded-lg ${
                message.type === "success"
                  ? "bg-green-50 dark:bg-green-900/20 text-green-800 dark:text-green-200"
                  : "bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-200"
              }`}
            >
              {message.text}
            </div>
          )}

          <Button
            type="submit"
            disabled={isLoading}
            style={{ background: 'linear-gradient(to right, rgb(var(--accent-rgb)), rgb(var(--accent-lighter-rgb)))' }}
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Changing...
              </>
            ) : (
              "Change Password"
            )}
          </Button>
        </form>
      </div>

      {/* Passkeys/Authenticators */}
      <div className="border-t border-gray-200 dark:border-gray-700 pt-8">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-1">
          Passkeys & Authenticators
        </h3>
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
          Manage your registered passkeys for passwordless login
        </p>

        {loadingAuth ? (
          <div className="text-center py-4">
            <Loader2 className="h-6 w-6 animate-spin mx-auto text-gray-400" />
          </div>
        ) : authenticators.length === 0 ? (
          <div className="text-center py-8 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
            <Key className="h-12 w-12 mx-auto text-gray-400 mb-3" />
            <p className="text-gray-600 dark:text-gray-400">No passkeys registered</p>
            <p className="text-sm text-gray-500 dark:text-gray-500 mt-1">
              Register a passkey from the login page
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {authenticators.map((auth) => (
              <div
                key={auth.id}
                className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                    <Smartphone className="h-5 w-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-900 dark:text-gray-100">
                      {auth.deviceName || "Unnamed Device"}
                    </p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      {auth.credentialDeviceType === "singleDevice" ? "Single Device" : "Multi Device"}
                      {" • "}
                      Added {new Date(auth.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDeleteAuthenticator(auth.id)}
                  className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
