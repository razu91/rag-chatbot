
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ApiError, apiRequest } from "@/lib/api";

interface AuthUser {
  id: number;
  name: string;
  email: string;
}

type AuthStatus = "checking" | "authenticated" | "guest";

export default function Navbar() {
  const router = useRouter();

  const [authStatus, setAuthStatus] = useState<AuthStatus>("checking");
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkAuthentication() {
      try {
        await apiRequest<AuthUser>("/api/user");

        if (active) {
          setAuthStatus("authenticated");
        }
      } catch (error) {
        if (!active) return;

        if (error instanceof ApiError && error.status === 401) {
          setAuthStatus("guest");
        } else {
          setAuthStatus("guest");
        }
      }
    }

    void checkAuthentication();

    return () => {
      active = false;
    };
  }, []);

  async function handleLogout() {
    setLoggingOut(true);

    try {
      await apiRequest("/logout", { method: "POST" });
      setAuthStatus("guest");
      router.refresh();
    } catch {
      setLoggingOut(false);
    }
  }

  return (
    <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
      <Link href="/" aria-label="RAG Chatbot home" className="flex shrink-0 items-center">
        <Image
          src="/logo.svg"
          alt="RAG Chatbot"
          width={190}
          height={45}
          priority
          className="h-auto w-[165px] sm:w-[190px] lg:w-[210px]"
        />
      </Link>

      <div className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
        <a href="#features" className="hover:text-indigo-600">
          Features
        </a>
        <a href="#how-it-works" className="hover:text-indigo-600">
          How it works
        </a>
      </div>

      <div className="flex items-center gap-4">
        {authStatus === "checking" ? (
          <span className="text-sm text-slate-400">
            Checking...
          </span>
        ) : authStatus === "authenticated" ? (
          <>
            <Link
              href="/dashboard"
              className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              Dashboard
            </Link>

            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="text-sm font-medium text-slate-700 hover:text-indigo-600 disabled:opacity-60"
            >
              {loggingOut ? "Signing out..." : "Sign out"}
            </button>
          </>
        ) : (
          <>
            <Link
              href="/login"
              className="hidden text-sm font-medium text-slate-700 hover:text-indigo-600 sm:block"
            >
              Login
            </Link>

            <Link
              href="/register"
              className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              Get Started
            </Link>
          </>
        )}
      </div>
    </nav>
  );
}
