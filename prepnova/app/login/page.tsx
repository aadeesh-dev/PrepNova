import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { LoginPageClient } from "@/components/LoginPageClient";

export const metadata = {
  title: "Sign In — PrepNova",
};

export default async function LoginPage() {
  const session = await auth();
  if (session?.user) {
    redirect("/dashboard");
  }

  return <LoginPageClient />;
}
