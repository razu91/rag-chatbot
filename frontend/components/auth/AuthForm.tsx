
"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ApiError, apiRequest } from "../../lib/api";

const DEMO_EMAIL = "demo@ragchatbot.com";
const DEMO_PASSWORD = "Demo@123456";

interface AuthFormProps {
  mode: "login" | "register";
}

export default function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const isRegister = mode === "register";

  const [name, setName] = useState("");
  const [email, setEmail] = useState(isRegister ? "" : DEMO_EMAIL);
  const [password, setPassword] = useState(isRegister ? "" : DEMO_PASSWORD);
  const [passwordConfirmation, setPasswordConfirmation] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<
    Record<string, string[]>
  >({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setFieldErrors({});

    if (isRegister && password !== passwordConfirmation) {
      setFieldErrors({
        password_confirmation: ["Passwords do not match."],
      });
      return;
    }

    setLoading(true);

    try {
      const endpoint = isRegister ? "/register" : "/login";

      const payload = isRegister
        ? {
            name: name.trim(),
            email: email.trim(),
            password,
            password_confirmation: passwordConfirmation,
          }
        : {
            email: email.trim(),
            password,
          };

      await apiRequest(endpoint, {
        method: "POST",
        body: payload,
      });

      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setFieldErrors(err.errors ?? {});
      } else {
        setError("Unable to connect to the server. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  function getFieldError(field: string): string | undefined {
    return fieldErrors[field]?.[0];
  }

  const inputClass =
    "mt-1.5 block w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 disabled:cursor-not-allowed disabled:bg-gray-100";

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12">
      <div className={`w-full ${isRegister ? "max-w-md" : "max-w-4xl"}`}>
        <div className="mb-8 text-center">
          <Link
            href="/"
            aria-label="RAG Chatbot home"
            className="inline-flex items-center justify-center"
          >
            <Image
              src="/logo.svg"
              alt="RAG Chatbot"
              width={220}
              height={52}
              priority
              className="h-auto w-[190px] sm:w-[210px]"
            />
          </Link>

          <h1 className="mt-7 text-2xl font-semibold tracking-tight text-gray-900">
            {isRegister ? "Create your account" : "Welcome back"}
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            {isRegister
              ? "Get started with your intelligent document assistant."
              : "Sign in to continue to your workspace."}
          </p>

          <Link
            href="/"
            className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-gray-500 transition hover:text-blue-600"
          >
            <span aria-hidden="true">←</span>
            Back to home
          </Link>
        </div>

        <div className={isRegister ? "" : "grid gap-6 md:grid-cols-[0.85fr_1.15fr] md:items-start"}>
          {!isRegister && (
            <aside className="rounded-2xl border border-blue-100 bg-blue-50 p-6">
              <div className="flex items-center gap-2 text-blue-700">
                <span className="text-lg" aria-hidden="true">✦</span>
                <h2 className="text-base font-semibold">Explore with a demo account</h2>
              </div>
              <p className="mt-2 text-sm leading-6 text-gray-600">
                Try the document assistant using a shared demo workspace. Select the account below to fill in the login form.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEmail(DEMO_EMAIL);
                  setPassword(DEMO_PASSWORD);
                  setError("");
                  setFieldErrors({});
                }}
                disabled={loading}
                className="mt-5 w-full rounded-xl border border-blue-200 bg-white p-4 text-left transition hover:border-blue-400 hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                aria-label="Use the public demo account"
              >
                <span className="block text-sm font-semibold text-gray-900">Demo User</span>
                <span className="mt-1 block break-all text-xs text-gray-500">{DEMO_EMAIL}</span>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
                  Use demo account <span aria-hidden="true">→</span>
                </span>
              </button>
              <p className="mt-4 text-xs leading-5 text-gray-500">
                This is a shared public account. Do not store personal or sensitive information.
              </p>
            </aside>
          )}

          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
          {error && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {isRegister && (
              <div>
                <label
                  htmlFor="name"
                  className="block text-sm font-medium text-gray-700"
                >
                  Full name
                </label>

                <input
                  id="name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  maxLength={255}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  aria-invalid={!!getFieldError("name")}
                  aria-describedby={
                    getFieldError("name") ? "name-error" : undefined
                  }
                  className={inputClass}
                  placeholder="Your name"
                  disabled={loading}
                />

                {getFieldError("name") && (
                  <p id="name-error" className="mt-1 text-xs text-red-600">
                    {getFieldError("name")}
                  </p>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-gray-700"
              >
                Email address
              </label>

              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={!!getFieldError("email")}
                aria-describedby={
                  getFieldError("email") ? "email-error" : undefined
                }
                className={inputClass}
                placeholder="you@example.com"
                disabled={loading}
              />

              {getFieldError("email") && (
                <p id="email-error" className="mt-1 text-xs text-red-600">
                  {getFieldError("email")}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-gray-700"
              >
                Password
              </label>

              <input
                id="password"
                name="password"
                type="password"
                autoComplete={
                  isRegister ? "new-password" : "current-password"
                }
                required
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={!!getFieldError("password")}
                aria-describedby={
                  getFieldError("password") ? "password-error" : undefined
                }
                className={inputClass}
                placeholder="Enter your password"
                disabled={loading}
              />

              {getFieldError("password") && (
                <p id="password-error" className="mt-1 text-xs text-red-600">
                  {getFieldError("password")}
                </p>
              )}
            </div>

            {isRegister && (
              <div>
                <label
                  htmlFor="password_confirmation"
                  className="block text-sm font-medium text-gray-700"
                >
                  Confirm password
                </label>

                <input
                  id="password_confirmation"
                  name="password_confirmation"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={passwordConfirmation}
                  onChange={(event) =>
                    setPasswordConfirmation(event.target.value)
                  }
                  aria-invalid={!!getFieldError("password_confirmation")}
                  aria-describedby={
                    getFieldError("password_confirmation")
                      ? "confirmation-error"
                      : undefined
                  }
                  className={inputClass}
                  placeholder="Confirm your password"
                  disabled={loading}
                />

                {getFieldError("password_confirmation") && (
                  <p
                    id="confirmation-error"
                    className="mt-1 text-xs text-red-600"
                  >
                    {getFieldError("password_confirmation")}
                  </p>
                )}
              </div>
            )}

            {!isRegister && (
              <div className="flex justify-end">
                <Link
                  href="/forgot-password"
                  className="text-sm font-medium text-blue-600 hover:text-blue-700"
                >
                  Forgot password?
                </Link>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading
                ? "Please wait..."
                : isRegister
                  ? "Create account"
                  : "Sign in"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-gray-500">
            {isRegister ? "Already have an account?" : "Don't have an account?"}{" "}
            <Link
              href={isRegister ? "/login" : "/register"}
              className="font-semibold text-blue-600 hover:text-blue-700"
            >
              {isRegister ? "Sign in" : "Create account"}
            </Link>
          </p>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-gray-400">
          Secure authentication powered by Laravel Sanctum.
        </p>
      </div>
    </main>
  );
}
