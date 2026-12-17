"use client";

import { useState } from "react";
import { User, Mail, Check, AlertCircle, Shield, Award, Loader2, ImageIcon } from "lucide-react";
import { updateProfile } from "@/lib/settings/actions";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface UserProfile {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  role: string;
  credits: number;
  plan?: string;
}

interface ProfilePageClientProps {
  user: UserProfile;
}

export function ProfilePageClient({ user }: ProfilePageClientProps) {
  const [name, setName] = useState(user.name || "");
  const [email, setEmail] = useState(user.email || "");
  const [image, setImage] = useState(user.image || "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setStatusMessage(null);

    try {
      const res = await updateProfile({
        name: name.trim() || undefined,
        email: email.trim() || undefined,
        image: image.trim() || undefined,
      });

      if (res?.success) {
        setStatusMessage({ type: "success", text: "Profile updated successfully!" });
      } else {
        setStatusMessage({
          type: "error",
          text: (res as { error?: string })?.error || "Failed to update profile",
        });
      }
    } catch {
      setStatusMessage({ type: "error", text: "An unexpected error occurred" });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Profile Overview Card */}
      <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-6 shadow-sm flex flex-col sm:flex-row items-center gap-5">
        <Avatar
          className="h-20 w-20 border-2 flex-shrink-0"
          style={{ borderColor: "rgba(var(--accent-rgb), 0.35)" }}
        >
          <AvatarImage src={image || user.image || undefined} />
          <AvatarFallback
            className="text-white font-bold text-xl"
            style={{
              background:
                "linear-gradient(135deg, rgb(var(--accent-rgb)), rgb(var(--accent-lighter-rgb)))",
            }}
          >
            {(name || user.email || "U").slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>

        <div className="space-y-1.5 text-center sm:text-left flex-1 min-w-0">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 truncate">
              {name || "Unnamed User"}
            </h2>
            <span
              className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider border"
              style={{
                backgroundColor: "rgba(var(--accent-rgb), 0.1)",
                color: "rgb(var(--accent-rgb))",
                borderColor: "rgba(var(--accent-rgb), 0.25)",
              }}
            >
              {user.plan || "Free"} Plan
            </span>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400 truncate">{email}</p>
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 pt-1 text-xs text-gray-500 dark:text-gray-400">
            <span className="inline-flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-blue-500" />
              Role: <strong className="text-gray-900 dark:text-gray-100 capitalize">{user.role}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Award className="h-3.5 w-3.5 text-amber-500" />
              Credits: <strong className="text-gray-900 dark:text-gray-100">{user.credits.toLocaleString()}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Edit Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-6 shadow-sm space-y-6"
      >
        <div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            Personal Information
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Update your display name, email address, and profile avatar.
          </p>
        </div>

        {statusMessage && (
          <div
            role="status"
            className={`px-4 py-3 rounded-xl text-sm flex items-center gap-2.5 border ${
              statusMessage.type === "success"
                ? "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 border-green-200 dark:border-green-800"
                : "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800"
            }`}
          >
            {statusMessage.type === "success" ? (
              <Check className="h-4 w-4 flex-shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label
              htmlFor="profile-name"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5"
            >
              Full Name
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                id="profile-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl bg-gray-50/70 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--accent-rgb))]/25 focus:border-[rgb(var(--accent-rgb))] transition-colors"
                placeholder="Ada Lovelace"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="profile-email"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5"
            >
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                id="profile-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl bg-gray-50/70 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--accent-rgb))]/25 focus:border-[rgb(var(--accent-rgb))] transition-colors"
                placeholder="ada@example.com"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="profile-avatar"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5"
            >
              Avatar Image URL (HTTPS)
            </label>
            <div className="relative">
              <ImageIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                id="profile-avatar"
                type="url"
                value={image}
                onChange={(e) => setImage(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl bg-gray-50/70 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--accent-rgb))]/25 focus:border-[rgb(var(--accent-rgb))] transition-colors"
                placeholder="https://images.unsplash.com/photo-..."
              />
            </div>
          </div>
        </div>

        <div className="pt-2 flex justify-end border-t border-gray-100 dark:border-gray-700/70">
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-50 transition-all active:scale-[0.99]"
            style={{
              background:
                "linear-gradient(to right, rgb(var(--accent-rgb)), rgb(var(--accent-lighter-rgb)))",
            }}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <span>Save Changes</span>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
