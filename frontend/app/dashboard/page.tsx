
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

interface DashboardStats {
    total_documents: number;
    completed_documents: number;
    total_conversations: number;
    total_messages: number;
}

interface Activity {
    date: string;
    label: string;
    documents: number;
    messages: number;
}

interface RecentDocument {
    id: number;
    title: string;
    status: string;
    created_at: string;
}

interface RecentConversation {
    id: number;
    title: string;
    messages_count: number;
    updated_at: string;
}

interface DashboardData {
    stats: DashboardStats;
    activity: Activity[];
    recent_documents: RecentDocument[];
    recent_conversations: RecentConversation[];
}

const emptyStats: DashboardStats = {
    total_documents: 0,
    completed_documents: 0,
    total_conversations: 0,
    total_messages: 0,
};

function formatDate(value: string) {
    return new Date(value).toLocaleDateString("en", {
        month: "short",
        day: "numeric",
    });
}

function StatCard({
    title,
    value,
    description,
    icon,
}: {
    title: string;
    value: number;
    description: string;
    icon: string;
}) {
    return (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between">
                <div>
                    <p className="text-sm font-medium text-slate-500">{title}</p>
                    <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                        {value.toLocaleString()}
                    </p>
                    <p className="mt-2 text-xs text-slate-500">{description}</p>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-lg font-semibold text-indigo-600">
                    {icon}
                </div>
            </div>
        </div>
    );
}

export default function DashboardPage() {
    const router = useRouter();

    const [user, setUser] = useState<AuthUser | null>(null);
    const [dashboard, setDashboard] = useState<DashboardData | null>(null);
    const [loading, setLoading] = useState(true);
    const [loggingOut, setLoggingOut] = useState(false);
    const [error, setError] = useState("");
    const [statsError, setStatsError] = useState("");

    const loadDashboard = useCallback(async () => {
        setLoading(true);
        setError("");
        setStatsError("");

        try {
            const currentUser = await apiRequest<AuthUser>("/api/user");
            setUser(currentUser);

            try {
                const data = await apiRequest<DashboardData>(
                    "/api/dashboard/stats"
                );
                setDashboard(data);
            } catch (err) {
                if (err instanceof ApiError && err.status === 401) {
                    router.replace("/login");
                    return;
                }

                setStatsError("Unable to load dashboard statistics.");
            }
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
        // eslint-disable-next-line react-hooks/set-state-in-effect -- Load dashboard data when the page mounts.
        void loadDashboard();
    }, [loadDashboard]);

    async function handleLogout() {
        setLoggingOut(true);
        setError("");

        try {
            await apiRequest("/logout", { method: "POST" });
            router.replace("/login");
            router.refresh();
        } catch {
            setError("Unable to sign out. Please try again.");
            setLoggingOut(false);
        }
    }

    if (loading) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-slate-50">
                <p className="text-sm text-slate-500">Loading your workspace...</p>
            </main>
        );
    }

    if (!user) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
                <div className="text-center">
                    <p role="alert" className="text-sm text-red-600">
                        {error || "Unable to verify your session."}
                    </p>
                    <button
                        onClick={() => void loadDashboard()}
                        className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                    >
                        Try again
                    </button>
                </div>
            </main>
        );
    }

    const stats = dashboard?.stats ?? emptyStats;
    const activity = dashboard?.activity ?? [];
    const maxActivity = Math.max(
        1,
        ...activity.map((day) => Math.max(day.documents, day.messages))
    );

    return (
        <main className="min-h-screen bg-slate-50">
            <header className="border-b border-slate-200 bg-white">
                <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
                    <Link href="/" className="text-lg font-bold tracking-tight text-slate-900">
                        RAG Chatbot
                    </Link>

                    <div className="flex items-center gap-4">
                        <span className="hidden text-sm text-slate-500 sm:block">
                            {user.name}
                        </span>
                        <button
                            onClick={handleLogout}
                            disabled={loggingOut}
                            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                        >
                            {loggingOut ? "Signing out..." : "Sign out"}
                        </button>
                    </div>
                </div>
            </header>

            <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
                <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                    <div>
                        <p className="text-sm font-medium text-indigo-600">
                            WORKSPACE OVERVIEW
                        </p>
                        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                            Welcome back, {user.name}
                        </h1>
                        <p className="mt-2 text-sm text-slate-500">
                            Here&apos;s what&apos;s happening in your knowledge workspace.
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-3">
                        <Link
                            href="/dashboard/documents"
                            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                            + Upload document
                        </Link>
                        <Link
                            href="/dashboard/chat"
                            className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                        >
                            Start a chat
                        </Link>
                    </div>
                </div>

                {error && (
                    <p role="alert" className="mt-6 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                        {error}
                    </p>
                )}

                {statsError && (
                    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
                        <p role="alert" className="text-sm text-amber-800">
                            {statsError} Showing default values.
                        </p>
                        <button
                            onClick={() => void loadDashboard()}
                            className="text-sm font-semibold text-amber-900 underline"
                        >
                            Retry
                        </button>
                    </div>
                )}

                <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <StatCard
                        title="Total documents"
                        value={stats.total_documents}
                        description="Documents in your workspace"
                        icon="▤"
                    />
                    <StatCard
                        title="Processed documents"
                        value={stats.completed_documents}
                        description="Successfully processed"
                        icon="✓"
                    />
                    <StatCard
                        title="Total conversations"
                        value={stats.total_conversations}
                        description="Your chat conversations"
                        icon="◷"
                    />
                    <StatCard
                        title="Total messages"
                        value={stats.total_messages}
                        description="Messages across conversations"
                        icon="✉"
                    />
                </section>

                <section className="mt-8 grid gap-6 lg:grid-cols-3">
                    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="font-semibold text-slate-900">
                                    Workspace activity
                                </h2>
                                <p className="mt-1 text-sm text-slate-500">
                                    Document uploads and messages over the last 7 days
                                </p>
                            </div>

                            <div className="flex gap-4 text-xs text-slate-600">
                                <span className="flex items-center gap-2">
                                    <span className="h-2.5 w-2.5 rounded-sm bg-indigo-500" />
                                    Documents
                                </span>
                                <span className="flex items-center gap-2">
                                    <span className="h-2.5 w-2.5 rounded-sm bg-sky-400" />
                                    Messages
                                </span>
                            </div>
                        </div>

                        {activity.length > 0 ? (
                            <div className="mt-8 grid grid-cols-7 gap-2 sm:gap-4">
                                {activity.map((day) => (
                                    <div key={day.date} className="flex min-w-0 flex-col items-center">
                                        <div className="flex h-40 w-full items-end justify-center gap-1 border-b border-slate-100 pb-2 sm:gap-2">
                                            <div
                                                title={`${day.documents} documents`}
                                                className="w-3 rounded-t bg-indigo-500 transition-all sm:w-5"
                                                style={{
                                                    height: `${Math.max(
                                                        day.documents > 0 ? 5 : 0,
                                                        (day.documents / maxActivity) * 100
                                                    )}%`,
                                                }}
                                            />
                                            <div
                                                title={`${day.messages} messages`}
                                                className="w-3 rounded-t bg-sky-400 transition-all sm:w-5"
                                                style={{
                                                    height: `${Math.max(
                                                        day.messages > 0 ? 5 : 0,
                                                        (day.messages / maxActivity) * 100
                                                    )}%`,
                                                }}
                                            />
                                        </div>
                                        <p className="mt-3 text-xs font-medium text-slate-500">
                                            {day.label}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="flex h-48 items-center justify-center text-sm text-slate-400">
                                No activity data available yet.
                            </div>
                        )}
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                        <h2 className="font-semibold text-slate-900">Quick access</h2>
                        <p className="mt-1 text-sm text-slate-500">
                            Continue working on your workspace.
                        </p>

                        <div className="mt-6 space-y-3">
                            <Link
                                href="/dashboard/documents"
                                className="flex items-center justify-between rounded-lg border border-slate-200 p-4 transition hover:border-indigo-200 hover:bg-indigo-50/50"
                            >
                                <div>
                                    <p className="text-sm font-semibold text-slate-800">
                                        Manage documents
                                    </p>
                                    <p className="mt-1 text-xs text-slate-500">
                                        Upload and organize files
                                    </p>
                                </div>
                                <span className="text-lg text-slate-400">→</span>
                            </Link>

                            <Link
                                href="/dashboard/chat"
                                className="flex items-center justify-between rounded-lg border border-slate-200 p-4 transition hover:border-indigo-200 hover:bg-indigo-50/50"
                            >
                                <div>
                                    <p className="text-sm font-semibold text-slate-800">
                                        AI conversations
                                    </p>
                                    <p className="mt-1 text-xs text-slate-500">
                                        Ask questions about your documents
                                    </p>
                                </div>
                                <span className="text-lg text-slate-400">→</span>
                            </Link>
                        </div>

                        <div className="mt-6 rounded-lg bg-slate-50 p-4">
                            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                                Account
                            </p>
                            <p className="mt-2 break-all text-sm font-medium text-slate-800">
                                {user.email}
                            </p>
                        </div>
                    </div>
                </section>

                <section className="mt-8 grid gap-6 lg:grid-cols-2">
                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                            <div>
                                <h2 className="font-semibold text-slate-900">
                                    Recent documents
                                </h2>
                                <p className="mt-1 text-xs text-slate-500">
                                    Latest documents added to your workspace
                                </p>
                            </div>
                            <Link
                                href="/dashboard/documents"
                                className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
                            >
                                View all
                            </Link>
                        </div>

                        <div className="divide-y divide-slate-100">
                            {dashboard?.recent_documents.length ? (
                                dashboard.recent_documents.map((document) => (
                                    <div key={document.id} className="flex items-center justify-between gap-3 px-5 py-4">
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-medium text-slate-800">
                                                {document.title}
                                            </p>
                                            <p className="mt-1 text-xs text-slate-400">
                                                {formatDate(document.created_at)}
                                            </p>
                                        </div>
                                        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
                                            document.status === "completed"
                                                ? "bg-emerald-50 text-emerald-700"
                                                : document.status === "failed"
                                                    ? "bg-red-50 text-red-700"
                                                    : "bg-amber-50 text-amber-700"
                                        }`}>
                                            {document.status}
                                        </span>
                                    </div>
                                ))
                            ) : (
                                <div className="px-5 py-10 text-center">
                                    <p className="text-sm text-slate-500">No documents yet.</p>
                                    <Link
                                        href="/dashboard/documents"
                                        className="mt-2 inline-block text-sm font-semibold text-indigo-600"
                                    >
                                        Upload your first document
                                    </Link>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                            <div>
                                <h2 className="font-semibold text-slate-900">
                                    Recent conversations
                                </h2>
                                <p className="mt-1 text-xs text-slate-500">
                                    Your latest AI conversations
                                </p>
                            </div>
                            <Link
                                href="/dashboard/chat"
                                className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
                            >
                                View all
                            </Link>
                        </div>

                        <div className="divide-y divide-slate-100">
                            {dashboard?.recent_conversations.length ? (
                                dashboard.recent_conversations.map((conversation) => (
                                    <Link
                                        key={conversation.id}
                                        href={`/dashboard/chat?conversation=${conversation.id}`}
                                        className="flex items-center justify-between gap-3 px-5 py-4 transition hover:bg-slate-50"
                                    >
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-medium text-slate-800">
                                                {conversation.title}
                                            </p>
                                            <p className="mt-1 text-xs text-slate-400">
                                                {formatDate(conversation.updated_at)}
                                            </p>
                                        </div>
                                        <span className="shrink-0 text-xs text-slate-500">
                                            {conversation.messages_count} messages
                                        </span>
                                    </Link>
                                ))
                            ) : (
                                <div className="px-5 py-10 text-center">
                                    <p className="text-sm text-slate-500">
                                        No conversations yet.
                                    </p>
                                    <Link
                                        href="/dashboard/chat"
                                        className="mt-2 inline-block text-sm font-semibold text-indigo-600"
                                    >
                                        Start your first chat
                                    </Link>
                                </div>
                            )}
                        </div>
                    </div>
                </section>
            </div>
        </main>
    );
}
