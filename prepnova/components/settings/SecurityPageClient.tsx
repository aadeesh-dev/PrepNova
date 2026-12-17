"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  Fingerprint,
  Trash2,
  Plus,
  Loader2,
  Smartphone,
  Monitor,
  Clock,
  MapPin,
  Shield,
  AlertTriangle,
  CheckCircle,
  XCircle,
} from "lucide-react";

interface Authenticator {
  id: string;
  deviceName: string;
  credentialDeviceType: string;
  credentialBackedUp: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

interface Session {
  sessionToken: string;
  device: string | null;
  browser: string | null;
  os: string | null;
  ipAddress: string | null;
  location: string | null;
  createdAt: string;
  lastActiveAt: string;
  expires: string;
}

interface LoginHistoryItem {
  id: string;
  loginTime: string;
  device: string | null;
  browser: string | null;
  os: string | null;
  ipAddress: string | null;
  location: string | null;
  authMethod: string;
  success: boolean;
  failureReason: string | null;
}

type Tab = "passkeys" | "sessions" | "history";

export function SecurityPageClient() {
  const [activeTab, setActiveTab] = useState<Tab>("sessions");
  const [authenticators, setAuthenticators] = useState<Authenticator[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loginHistory, setLoginHistory] = useState<LoginHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRegistering, setIsRegistering] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchAuthenticators = async () => {
    try {
      const response = await fetch("/api/auth/passkey/list");
      if (response.ok) {
        const data = await response.json();
        setAuthenticators(data.authenticators || []);
      }
    } catch (err) {
      console.error("Failed to fetch authenticators:", err);
    }
  };

  const fetchSessions = async () => {
    try {
      const response = await fetch("/api/auth/sessions");
      if (response.ok) {
        const data = await response.json();
        setSessions(data.sessions || []);
      }
    } catch (err) {
      console.error("Failed to fetch sessions:", err);
    }
  };

  const fetchLoginHistory = async () => {
    try {
      const response = await fetch("/api/auth/login-history");
      if (response.ok) {
        const data = await response.json();
        setLoginHistory(data.history || []);
      }
    } catch (err) {
      console.error("Failed to fetch login history:", err);
    }
  };

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      if (activeTab === "passkeys") {
        await fetchAuthenticators();
      } else if (activeTab === "sessions") {
        await fetchSessions();
      } else if (activeTab === "history") {
        await fetchLoginHistory();
      }
    } finally {
      setIsLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    (async () => {
      await fetchData();
    })();
  }, [fetchData]);

  const handleRegisterPasskey = async () => {
    setIsRegistering(true);
    setError("");
    setSuccess("");

    try {
      const { startRegistration } = await import("@simplewebauthn/browser");

      const optionsResponse = await fetch("/api/auth/passkey/register/options", {
        method: "POST",
      });

      if (!optionsResponse.ok) {
        const data = await optionsResponse.json();
        setError(data.error || "Failed to start passkey registration");
        setIsRegistering(false);
        return;
      }

      const options = await optionsResponse.json();
      const credential = await startRegistration({ optionsJSON: options });
      const deviceName = prompt("Give this passkey a name (e.g., 'iPhone 15 Pro'):");

      const verifyResponse = await fetch("/api/auth/passkey/register/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credential,
          deviceName: deviceName || undefined,
        }),
      });

      const verifyData = await verifyResponse.json();

      if (!verifyResponse.ok || !verifyData.verified) {
        setError(verifyData.error || "Passkey registration failed");
        setIsRegistering(false);
        return;
      }

      setSuccess("Passkey registered successfully!");
      setIsRegistering(false);
      fetchAuthenticators();
    } catch (err) {
      console.error("Passkey registration error:", err);
      setError("Passkey registration failed. Please try again.");
      setIsRegistering(false);
    }
  };

  const handleDeletePasskey = async (id: string) => {
    if (!confirm("Are you sure you want to delete this passkey?")) {
      return;
    }

    try {
      const response = await fetch(`/api/auth/passkey/${id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        setSuccess("Passkey deleted successfully");
        fetchAuthenticators();
      } else {
        const data = await response.json();
        setError(data.error || "Failed to delete passkey");
      }
    } catch (err) {
      console.error("Failed to delete passkey:", err);
      setError("Failed to delete passkey");
    }
  };

  const handleRevokeSession = async (sessionToken: string) => {
    if (!confirm("Are you sure you want to revoke this session? You will be logged out from that device.")) {
      return;
    }

    try {
      const response = await fetch(`/api/auth/sessions/${sessionToken}`, {
        method: "DELETE",
      });

      if (response.ok) {
        setSuccess("Session revoked successfully");
        fetchSessions();
      } else {
        const data = await response.json();
        setError(data.error || "Failed to revoke session");
      }
    } catch (err) {
      console.error("Failed to revoke session:", err);
      setError("Failed to revoke session");
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins} min${diffMins === 1 ? "" : "s"} ago`;
    if (diffHours < 24) return `${diffHours} hour${diffHours === 1 ? "" : "s"} ago`;
    if (diffDays < 7) return `${diffDays} day${diffDays === 1 ? "" : "s"} ago`;
    return date.toLocaleDateString();
  };

  const getAuthMethodBadge = (method: string) => {
    const colors: Record<string, string> = {
      password: "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
      passkey: "bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300",
      google: "bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300",
      github: "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300",
    };

    return (
      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${colors[method] || colors.password}`}>
        {method.charAt(0).toUpperCase() + method.slice(1)}
      </span>
    );
  };

  const subTabs: { id: Tab; label: string; icon: typeof Monitor }[] = [
    { id: "sessions", label: "Active Sessions", icon: Monitor },
    { id: "history", label: "Login History", icon: Clock },
    { id: "passkeys", label: "Passkeys", icon: Shield },
  ];

  return (
    <div className="space-y-6">
      {error && (
        <div
          role="alert"
          className="px-4 py-3 rounded-xl text-sm flex items-center gap-2.5 border bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-400"
        >
          <XCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="px-4 py-3 rounded-xl text-sm flex items-center gap-2.5 border bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 text-green-700 dark:text-green-400"
        >
          <CheckCircle className="w-4 h-4 flex-shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Segmented Sub-navigation */}
      <div
        role="tablist"
        aria-label="Security views"
        className="inline-flex max-w-full overflow-x-auto scrollbar-hide rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-1 gap-1 shadow-sm"
      >
        {subTabs.map((tab) => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${
                isSelected
                  ? "text-white shadow-sm"
                  : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-700/50"
              }`}
              style={
                isSelected
                  ? {
                      background:
                        "linear-gradient(to right, rgb(var(--accent-rgb)), rgb(var(--accent-lighter-rgb)))",
                    }
                  : undefined
              }
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Sessions Tab */}
      {activeTab === "sessions" && (
        <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-sm p-6">
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
              Active Browser Sessions
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              Manage devices and browsers that are currently logged into your account.
            </p>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-7 h-7 animate-spin text-gray-400" />
            </div>
          ) : sessions.length === 0 ? (
            <div className="text-center py-12">
              <Monitor className="w-12 h-12 mx-auto mb-3 text-gray-300 dark:text-gray-600" />
              <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">
                No active sessions
              </h3>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                You don&apos;t have any active sessions at the moment.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {sessions.map((session) => (
                <div
                  key={session.sessionToken}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50/50 dark:bg-gray-900/40 hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors"
                >
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                    <div className="p-2.5 bg-blue-50 dark:bg-blue-900/20 rounded-xl flex-shrink-0">
                      <Monitor className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate">
                        {session.device || "Unknown Device"}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                        <span>{session.browser || "Unknown Browser"}</span>
                        {session.os && (
                          <>
                            <span>•</span>
                            <span>{session.os}</span>
                          </>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-gray-500 dark:text-gray-400 mt-1">
                        {session.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            <span>{session.location}</span>
                          </span>
                        )}
                        {session.ipAddress && (
                          <>
                            {session.location && <span>•</span>}
                            <span className="font-mono">{session.ipAddress}</span>
                          </>
                        )}
                        {(session.location || session.ipAddress) && <span>•</span>}
                        <span>Last active {formatDate(session.lastActiveAt)}</span>
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleRevokeSession(session.sessionToken)}
                    className="self-start sm:self-center rounded-xl border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                  >
                    <Trash2 className="w-4 h-4 mr-1.5" />
                    Revoke
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Login History Tab */}
      {activeTab === "history" && (
        <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-sm p-6">
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
              Login History
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              Recent login attempts to your account (last 50 events).
            </p>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-7 h-7 animate-spin text-gray-400" />
            </div>
          ) : loginHistory.length === 0 ? (
            <div className="text-center py-12">
              <Clock className="w-12 h-12 mx-auto mb-3 text-gray-300 dark:text-gray-600" />
              <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">
                No login history
              </h3>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Your login history will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {loginHistory.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start gap-3.5 p-4 border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50/50 dark:bg-gray-900/40"
                >
                  <div
                    className={`p-2.5 rounded-xl flex-shrink-0 ${
                      item.success
                        ? "bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400"
                        : "bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400"
                    }`}
                  >
                    {item.success ? (
                      <CheckCircle className="w-5 h-5" />
                    ) : (
                      <XCircle className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                        {item.success ? "Successful Login" : "Failed Login"}
                      </h3>
                      {getAuthMethodBadge(item.authMethod)}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-gray-500 dark:text-gray-400 mt-1">
                      <span>{item.device || "Unknown Device"}</span>
                      {item.browser && (
                        <>
                          <span>•</span>
                          <span>{item.browser}</span>
                        </>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-gray-500 dark:text-gray-400 mt-1">
                      {item.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          <span>{item.location}</span>
                        </span>
                      )}
                      {item.ipAddress && (
                        <>
                          {item.location && <span>•</span>}
                          <span className="font-mono">{item.ipAddress}</span>
                        </>
                      )}
                      {(item.location || item.ipAddress) && <span>•</span>}
                      <span>{formatDate(item.loginTime)}</span>
                    </div>
                    {!item.success && item.failureReason && (
                      <div className="flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400 mt-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                        <span>{item.failureReason}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Passkeys Tab */}
      {activeTab === "passkeys" && (
        <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-sm p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
                Passkeys
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                Use biometrics or security keys to sign in without a password.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRegisterPasskey}
              disabled={isRegistering}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-50 transition-all active:scale-[0.99] self-start sm:self-auto"
              style={{
                background:
                  "linear-gradient(to right, rgb(var(--accent-rgb)), rgb(var(--accent-lighter-rgb)))",
              }}
            >
              {isRegistering ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Registering...</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>Add Passkey</span>
                </>
              )}
            </button>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-7 h-7 animate-spin text-gray-400" />
            </div>
          ) : authenticators.length === 0 ? (
            <div className="text-center py-12">
              <Fingerprint className="w-12 h-12 mx-auto mb-3 text-gray-300 dark:text-gray-600" />
              <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">
                No passkeys registered
              </h3>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Add a passkey to enable fast, secure sign-in with biometrics.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {authenticators.map((auth) => (
                <div
                  key={auth.id}
                  className="flex items-center justify-between gap-4 p-4 border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50/50 dark:bg-gray-900/40"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="p-2.5 bg-purple-50 dark:bg-purple-900/20 rounded-xl flex-shrink-0">
                      <Smartphone className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate">
                        {auth.deviceName}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                        <span>Added {new Date(auth.createdAt).toLocaleDateString()}</span>
                        {auth.lastUsedAt && (
                          <>
                            <span>•</span>
                            <span>Last used {new Date(auth.lastUsedAt).toLocaleDateString()}</span>
                          </>
                        )}
                        {auth.credentialBackedUp && (
                          <>
                            <span>•</span>
                            <span className="text-green-600 dark:text-green-400 font-medium">
                              Synced
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDeletePasskey(auth.id)}
                    aria-label={`Delete passkey ${auth.deviceName}`}
                    className="rounded-xl border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}

          <div className="mt-6 rounded-xl bg-blue-50/70 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800/70 p-4">
            <h3 className="text-sm font-semibold text-blue-900 dark:text-blue-200 mb-1">
              What are passkeys?
            </h3>
            <p className="text-xs leading-relaxed text-blue-800 dark:text-blue-300">
              Passkeys are a secure, passwordless way to sign in using your device&apos;s biometrics
              (Face ID, Touch ID, fingerprint) or security keys. They&apos;re resistant to phishing
              and credential theft.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
