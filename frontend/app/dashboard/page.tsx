
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ApiError, apiRequest } from "../../lib/api";

interface AuthUser {
    id: number;
    name: string;
    email: string;
}

export default function DashboardPage() {
    const router = useRouter();

    const [user, setUser] = useState<AuthUser | null>(null);
    const [loading, setLoading] = useState(true);
    const [loggingOut, setLoggingOut] = useState(false);
    const [error, setError] = useState("");

    const loadUser = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const currentUser = await apiRequest<AuthUser>("/api/user");
            setUser(currentUser);
        } catch (err) {
            if (err instanceof ApiError && err.status === 401) {
                router.replace("/login");
                return;
            }

            setError("Unable to load your account. Please try again.");
        } finally {
            setLoading(false);
        }
    }, [router]);

    useEffect(() => {
        void loadUser();
    }, [loadUser]);

    async function handleLogout() {
        setLoggingOut(true);
        setError("");

        try {
            await apiRequest("/logout", {
                method: "POST",
            });

            router.replace("/login");
            router.refresh();
        } catch {
            setError("Unable to sign out. Please try again.");
            setLoggingOut(false);
        }
    }

    if (loading) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-gray-50">
                <p className="text-sm text-gray-500">Loading your workspace...</p>
            </main>
        );
    }

    if (!user) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
                <div className="text-center">
                    <p role="alert" className="text-sm text-red-600">
                        {error || "Unable to verify your session."}
                    </p>
                    <button
                        onClick={() => void loadUser()}
                        className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                    >
                        Try again
                    </button>
                </div>
            </main>
        );
    }

    return (
        <main className="min-h-screen bg-gray-50">
            <header className="border-b border-gray-200 bg-white">
                <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
                    <Link href="/" className="text-lg font-bold text-gray-900">
                        RAG Chatbot
                    </Link>

                    <button
                        onClick={handleLogout}
                        disabled={loggingOut}
                        className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                    >
                        {loggingOut ? "Signing out..." : "Sign out"}
                    </button>
                </div>
            </header>

            <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
                <h1 className="text-2xl font-bold text-gray-900">
                    Welcome, {user.name}
                </h1>

                <p className="mt-2 text-sm text-gray-500">
                    You are signed in as {user.email}.
                </p>

                {error && (
                    <p role="alert" className="mt-4 text-sm text-red-600">
                        {error}
                    </p>
                )}

                <section className="mt-8 rounded-xl border border-gray-200 bg-white p-6">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <h2 className="text-lg font-semibold text-gray-900">
                                Document workspace
                            </h2>

                            <p className="mt-2 text-sm text-gray-500">
                                Upload, organize and manage your knowledge-base documents.
                            </p>
                        </div>

                        <Link
                            href="/dashboard/documents"
                            className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                        >
                            Manage documents
                        </Link>
                    </div>
                </section>
                <section className="mt-6 rounded-xl border border-gray-200 bg-white p-6">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <h2 className="text-lg font-semibold text-gray-900">
                                AI Chat
                            </h2>

                            <p className="mt-2 text-sm text-gray-500">
                                Ask questions and get answers from your uploaded documents.
                            </p>
                        </div>

                        <Link
                            href="/dashboard/chat"
                            className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                        >
                            Open chat
                        </Link>
                    </div>
                </section>
            </div>
        </main>
    );
}
