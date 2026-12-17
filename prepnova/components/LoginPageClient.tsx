"use client";

import { LoginForm } from "@/components/LoginForm";
import { Header } from "@/components/Header";
import SplineScene from "@/components/SplineScene";

export function LoginPageClient() {
  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-gray-950">
      <Header />

      <main className="flex-1 flex w-full relative pt-16">
        <div className="hidden lg:flex w-1/2 relative overflow-hidden bg-gradient-to-br from-blue-100 to-purple-100 dark:from-blue-900/20 dark:to-purple-900/20 items-center justify-center">
          <SplineScene
            sceneUrl="https://prod.spline.design/8ZL2ZSdtJaHHf9MU/scene.splinecode"
            className="w-full h-full"
          />
          <div className="absolute bottom-8 left-8 right-8 rounded-2xl bg-black/60 backdrop-blur-xl border border-white/15 p-5 text-white">
            <p className="text-xs font-semibold uppercase tracking-widest text-blue-300 mb-1">
              5th Regional · 3rd National (2nd Runner-Up) @ IIT Delhi
            </p>
            <p className="text-sm text-white/90">
              Built in 8 hours by Team B2093SR1 (PM SHRI KV Barwani) on HackBoiler — unlocking free education &amp; NCERT offline AI for rural India.
            </p>
          </div>
        </div>

        <div className="w-full lg:w-1/2 flex items-center justify-center p-8 sm:p-12 relative">
          <div className="absolute inset-0 lg:hidden overflow-hidden pointer-events-none">
            <div className="absolute -top-20 -right-20 w-64 h-64 bg-purple-500/20 rounded-full blur-3xl opacity-30" />
            <div className="absolute -bottom-20 -left-20 w-64 h-64 bg-blue-500/20 rounded-full blur-3xl opacity-30" />
          </div>

          <div className="w-full max-w-md space-y-8 relative z-10">
            <div className="text-center lg:text-left">
              <h1 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white">
                Welcome to PrepNova
              </h1>
              <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                Sign in to access free AI mock tests, offline Ollama tutoring, and personalized analytics
              </p>
            </div>

            <LoginForm />

            <p className="px-4 text-center text-xs text-gray-500 dark:text-gray-400">
              Core learning features on PrepNova are 100% free for every student across India.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
