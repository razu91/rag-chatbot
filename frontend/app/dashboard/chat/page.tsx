
"use client";

import {
    FormEvent,
    useEffect,
    useCallback,
    useMemo,
    useRef,
    useState,
} from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ApiError, apiRequest } from "../../../lib/api";
import Button from "../../../components/ui/Button";

interface ChatSource {
    chunk_id: number;
    document_id: number;
    document_name?: string | null;
    chunk_index?: number | null;
    content: string;
}

interface Message {
    id: number | string;
    role: "user" | "assistant";
    content: string;
    sources?: ChatSource[] | null;
}

interface Conversation {
    id: number;
    title: string;
    updated_at: string;
    messages_count?: number;
}

interface ConversationListResponse {
    conversations: Conversation[];
}

interface ConversationResponse {
    conversation: Conversation & {
        messages: Message[];
    };
}

interface ChatResponse {
    conversation_id: number;
    user_message: Message;
    assistant_message: Message;
    answer: string;
    sources: ChatSource[];
}

type HistoryGroup = {
    label: string;
    conversations: Conversation[];
};

function getHistoryGroup(dateString: string): string {
    const date = new Date(dateString);
    const now = new Date();

    const startOfToday = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
    );

    const startOfDate = new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate(),
    );

    const daysAgo = Math.floor(
        (startOfToday.getTime() - startOfDate.getTime()) /
        (1000 * 60 * 60 * 24),
    );

    if (daysAgo <= 0) return "Today";
    if (daysAgo === 1) return "Yesterday";
    if (daysAgo <= 7) return "Previous 7 Days";

    return "Older";
}

export default function ChatPage() {
    const router = useRouter();
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const initialConversationHandled = useRef(false);

    const [menuConversationId, setMenuConversationId] = useState<number | null>(null);
    const [editingConversation, setEditingConversation] = useState<Conversation | null>(null);
    const [conversationTitle, setConversationTitle] = useState("");
    const [deletingConversation, setDeletingConversation] = useState<Conversation | null>(null);
    const [savingConversation, setSavingConversation] = useState(false);
    const [question, setQuestion] = useState("");
    const [search, setSearch] = useState("");
    const [messages, setMessages] = useState<Message[]>([]);
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [activeConversationId, setActiveConversationId] =
        useState<number | null>(null);

    const [sending, setSending] = useState(false);
    const [loadingHistory, setLoadingHistory] = useState(true);
    const [loadingConversation, setLoadingConversation] = useState(false);
    const [error, setError] = useState("");
    const [historyError, setHistoryError] = useState("");
    const [loggingOut, setLoggingOut] = useState(false);

    useEffect(() => {
        async function loadConversations() {
            try {
                const response = await apiRequest<ConversationListResponse>(
                    "/api/conversations",
                );

                setConversations(response.conversations);
            } catch (err) {
                if (err instanceof ApiError && err.status === 401) {
                    router.replace("/login");
                    return;
                }

                setHistoryError(
                    err instanceof ApiError
                        ? err.message
                        : "Unable to load chat history.",
                );
            } finally {
                setLoadingHistory(false);
            }
        }

        loadConversations();
    }, [router]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({
            behavior: "smooth",
        });
    }, [messages, sending]);

    const groupedConversations = useMemo(() => {
        const filtered = conversations.filter((conversation) =>
            conversation.title.toLowerCase().includes(search.toLowerCase()),
        );

        const groups: HistoryGroup[] = [];
        const groupOrder = [
            "Today",
            "Yesterday",
            "Previous 7 Days",
            "Older",
        ];

        for (const label of groupOrder) {
            const items = filtered.filter(
                (conversation) =>
                    getHistoryGroup(conversation.updated_at) === label,
            );

            if (items.length > 0) {
                groups.push({ label, conversations: items });
            }
        }

        return groups;
    }, [conversations, search]);

    async function refreshConversations() {
        const response = await apiRequest<ConversationListResponse>(
            "/api/conversations",
        );

        setConversations(response.conversations);
    }

    function handleNewChat() {
        setActiveConversationId(null);
        setMessages([]);
        setQuestion("");
        setError("");
        setHistoryError("");
        setLoadingConversation(false);
        textareaRef.current?.focus();
    }

    function handleStartRename(conversation: Conversation) {
        setMenuConversationId(null);
        setEditingConversation(conversation);
        setConversationTitle(conversation.title);
    }

    async function handleRenameConversation() {
        if (!editingConversation || !conversationTitle.trim()) return;

        setSavingConversation(true);
        setError("");

        try {
            await apiRequest(`/api/conversations/${editingConversation.id}`, {
                method: "PATCH",
                body: {
                    title: conversationTitle.trim(),
                },
            });

            setConversations((current) =>
                current.map((conversation) =>
                    conversation.id === editingConversation.id
                        ? { ...conversation, title: conversationTitle.trim() }
                        : conversation,
                ),
            );

            setEditingConversation(null);
            setConversationTitle("");
        } catch (err) {
            setError(
                err instanceof ApiError
                    ? err.message
                    : "Unable to rename conversation.",
            );
        } finally {
            setSavingConversation(false);
        }
    }

    async function handleDeleteConversation() {
        if (!deletingConversation) return;

        setSavingConversation(true);
        setError("");

        try {
            await apiRequest(`/api/conversations/${deletingConversation.id}`, {
                method: "DELETE",
            });

            setConversations((current) =>
                current.filter(
                    (conversation) => conversation.id !== deletingConversation.id,
                ),
            );

            if (activeConversationId === deletingConversation.id) {
                handleNewChat();
            }

            setDeletingConversation(null);
        } catch (err) {
            setError(
                err instanceof ApiError
                    ? err.message
                    : "Unable to delete conversation.",
            );
        } finally {
            setSavingConversation(false);
        }
    }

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

    const handleSelectConversation = useCallback(async (id: number) => {
        setMenuConversationId(null);

        if (sending || loadingConversation) return;

        setActiveConversationId(id);
        setMessages([]);
        setError("");
        setLoadingConversation(true);

        try {
            const response = await apiRequest<ConversationResponse>(
                `/api/conversations/${id}`,
            );

            setMessages(response.conversation.messages);
        } catch (err) {
            if (err instanceof ApiError && err.status === 401) {
                router.replace("/login");
                return;
            }

            setError(
                err instanceof ApiError
                    ? err.message
                    : "Unable to load this conversation.",
            );
        } finally {
            setLoadingConversation(false);
        }
    }, [loadingConversation, router, sending]);

    useEffect(() => {
        if (loadingHistory || initialConversationHandled.current) return;

        initialConversationHandled.current = true;

        const conversationParam = new URLSearchParams(
            window.location.search,
        ).get("conversation");

        if (!conversationParam) return;

        const conversationId = Number(conversationParam);

        if (!Number.isSafeInteger(conversationId) || conversationId <= 0) {
            return;
        }

        const conversationExists = conversations.some(
            (conversation) => conversation.id === conversationId,
        );

        if (!conversationExists) return;

        // eslint-disable-next-line react-hooks/set-state-in-effect -- Sync the URL-selected conversation with chat state.
        void handleSelectConversation(conversationId);

    }, [conversations, handleSelectConversation, loadingHistory]);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        const trimmedQuestion = question.trim();

        if (trimmedQuestion.length < 2) {
            setError("Please enter at least 2 characters.");
            return;
        }

        if (trimmedQuestion.length > 4000) {
            setError("Your question cannot exceed 4000 characters.");
            return;
        }

        setQuestion("");
        setError("");
        setSending(true);

        try {
            const response = await apiRequest<ChatResponse>("/api/chat", {
                method: "POST",
                body: {
                    question: trimmedQuestion,
                    ...(activeConversationId !== null
                        ? { conversation_id: activeConversationId }
                        : {}),
                },
            });

            setActiveConversationId(response.conversation_id);

            setMessages((current) => [
                ...current,
                response.user_message,
                response.assistant_message,
            ]);

            try {
                await refreshConversations();
            } catch {
                // The chat response is already saved.
                // History will refresh on the next page load.
            }
        } catch (err) {
            if (err instanceof ApiError && err.status === 401) {
                router.replace("/login");
                return;
            }

            setError(
                err instanceof ApiError
                    ? err.message
                    : "Unable to generate an answer. Please try again.",
            );

            setQuestion(trimmedQuestion);
        } finally {
            setSending(false);
            textareaRef.current?.focus();
        }
    }

    return (
        <main className="flex h-screen overflow-hidden bg-white text-slate-900">

            {/* Sidebar */}
            <aside className="flex w-72 shrink-0 flex-col border-r border-slate-200 bg-slate-50">

                {/* Brand */}
                <div className="flex h-16 items-center px-5">
                    <Link
                        href="/dashboard"
                        className="flex items-center gap-3 text-lg font-bold tracking-tight"
                    >
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
                            R
                        </span>
                        RAG Chatbot
                    </Link>
                </div>

                {/* New chat */}
                <div className="px-3 pt-3">
                    <button
                        type="button"
                        onClick={handleNewChat}
                        disabled={sending || loadingConversation}
                        className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-50"
                    >
                        <span className="text-xl leading-none">+</span>
                        New chat
                    </button>
                </div>

                {/* Search */}
                <div className="px-3 pt-5">
                    <div className="relative">
                        <svg
                            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            aria-hidden="true"
                        >
                            <circle cx="11" cy="11" r="7" />
                            <path d="m20 20-4-4" />
                        </svg>

                        <input
                            type="search"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Search conversations"
                            aria-label="Search conversations"
                            className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                        />
                    </div>
                </div>

                {/* History heading */}
                <div className="flex items-center justify-between px-5 pb-2 pt-6">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Your conversations
                    </h2>

                    <span className="text-xs text-slate-400">
                        {conversations.length}
                    </span>
                </div>

                {/* Conversation list */}
                <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">

                    {loadingHistory && (
                        <p className="px-3 py-5 text-sm text-slate-400">
                            Loading history...
                        </p>
                    )}

                    {historyError && (
                        <p role="alert" className="px-3 py-4 text-sm text-red-600">
                            {historyError}
                        </p>
                    )}

                    {!loadingHistory && !historyError && conversations.length === 0 && (
                        <p className="px-3 py-5 text-sm leading-6 text-slate-400">
                            No conversations yet. Start a new chat to see your history here.
                        </p>
                    )}

                    {!loadingHistory &&
                        !historyError &&
                        conversations.length > 0 &&
                        groupedConversations.length === 0 && (
                            <p className="px-3 py-5 text-sm text-slate-400">
                                No conversations found.
                            </p>
                        )}

                    <div className="space-y-5">
                        {groupedConversations.map((group) => (
                            <div key={group.label}>
                                <h3 className="px-3 pb-2 text-xs font-medium text-slate-400">
                                    {group.label}
                                </h3>

                                <div className="space-y-1">
                                    {group.conversations.map((conversation) => {
                                        const isActive =
                                            activeConversationId === conversation.id;

                                        return (

                                            <div
                                                key={conversation.id}
                                                className={`group relative flex items-center rounded-lg transition ${isActive
                                                    ? "bg-indigo-100 text-indigo-800"
                                                    : "text-slate-600 hover:bg-slate-200/70"
                                                    }`}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() => handleSelectConversation(conversation.id)}
                                                    disabled={sending || loadingConversation}
                                                    aria-current={isActive ? "page" : undefined}
                                                    className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-3 py-3 text-left disabled:opacity-50"
                                                >
                                                    <svg
                                                        className="h-4 w-4 shrink-0 opacity-60"
                                                        viewBox="0 0 24 24"
                                                        fill="none"
                                                        stroke="currentColor"
                                                        strokeWidth="1.7"
                                                        aria-hidden="true"
                                                    >
                                                        <path d="M8 10h8M8 14h5" />
                                                        <path d="M5 19l-1 2 4-2h9a3 3 0 0 0 3-3V6a3 3 0 0 0-3-3H7a3 3 0 0 0-3 3v10a3 3 0 0 0 1 2.3Z" />
                                                    </svg>

                                                    <span className="min-w-0 flex-1">
                                                        <span className="block truncate text-sm font-medium">
                                                            {conversation.title}
                                                        </span>
                                                        <span className="mt-1 block text-xs opacity-60">
                                                            {conversation.messages_count ?? 0} messages
                                                        </span>
                                                    </span>
                                                </button>

                                                <button
                                                    type="button"
                                                    aria-label="Conversation options"
                                                    title="Conversation options"
                                                    onClick={() =>
                                                        setMenuConversationId(
                                                            menuConversationId === conversation.id
                                                                ? null
                                                                : conversation.id,
                                                        )
                                                    }
                                                    className="mr-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-500 opacity-0 transition hover:bg-white hover:text-slate-900 group-hover:opacity-100 focus:opacity-100"
                                                >
                                                    <svg
                                                        width="18"
                                                        height="18"
                                                        viewBox="0 0 24 24"
                                                        fill="currentColor"
                                                        aria-hidden="true"
                                                    >
                                                        <circle cx="5" cy="12" r="1.7" />
                                                        <circle cx="12" cy="12" r="1.7" />
                                                        <circle cx="19" cy="12" r="1.7" />
                                                    </svg>
                                                </button>

                                                {menuConversationId === conversation.id && (
                                                    <div className="absolute right-2 top-12 z-30 w-40 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleStartRename(conversation)}
                                                            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100"
                                                        >
                                                            <span>✎</span>
                                                            Rename
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setMenuConversationId(null);
                                                                setDeletingConversation(conversation);
                                                            }}
                                                            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                                                        >
                                                            <span>⌫</span>
                                                            Delete
                                                        </button>
                                                    </div>
                                                )}
                                            </div>

                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Sidebar footer */}
                <div className="border-t border-slate-200 p-3">
                    <Link
                        href="/dashboard/documents"
                        className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-200/70 hover:text-slate-900"
                    >
                        <span>▤</span>
                        Manage documents
                    </Link>

                    <Link
                        href="/dashboard"
                        className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-200/70 hover:text-slate-900"
                    >
                        <span>←</span>
                        Back to dashboard
                    </Link>

                    <button
                        type="button"
                        onClick={handleLogout}
                        disabled={loggingOut}
                        className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-medium text-red-600 transition hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                    >
                        <span>↪</span>
                        {loggingOut ? "Signing out..." : "Log out"}
                    </button>
                </div>
            </aside>

            {/* Main chat area */}
            <section className="flex min-w-0 flex-1 flex-col bg-white">

                {/* Top bar */}
                <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-100 px-6">
                    <div>
                        <h1 className="text-sm font-semibold text-slate-800">
                            AI Knowledge Assistant
                        </h1>
                        <p className="text-xs text-slate-400">
                            Your document-powered assistant
                        </p>
                    </div>

                    <span className="hidden rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 sm:inline-flex">
                        ● Knowledge base connected
                    </span>
                </header>

                {/* Messages */}
                <div className="min-h-0 flex-1 overflow-y-auto">
                    <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-5 py-8 sm:px-8">

                        {loadingConversation && (
                            <div
                                role="status"
                                className="flex flex-1 items-center justify-center text-sm text-slate-400"
                            >
                                Loading conversation...
                            </div>
                        )}

                        {!loadingConversation && messages.length === 0 && (
                            <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
                                <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-3xl">
                                    ✨
                                </div>

                                <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
                                    What can I help you with?
                                </h2>

                                <p className="mt-3 max-w-md text-sm leading-7 text-slate-500">
                                    Ask anything about your uploaded documents. I will search
                                    your knowledge base and generate an answer using relevant
                                    information.
                                </p>

                                <div className="mt-8 grid w-full max-w-lg grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div className="rounded-xl border border-slate-200 p-4 text-left">
                                        <p className="text-sm font-medium text-slate-700">
                                            Ask questions
                                        </p>
                                        <p className="mt-1 text-xs leading-5 text-slate-400">
                                            Get answers from your uploaded documents.
                                        </p>
                                    </div>

                                    <div className="rounded-xl border border-slate-200 p-4 text-left">
                                        <p className="text-sm font-medium text-slate-700">
                                            Explore sources
                                        </p>
                                        <p className="mt-1 text-xs leading-5 text-slate-400">
                                            See which document chunks support an answer.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {!loadingConversation && (
                            <div className="space-y-9">
                                {messages.map((message) => (
                                    <div
                                        key={message.id}
                                        className={`flex gap-4 ${message.role === "user" ? "justify-end" : "justify-start"
                                            }`}
                                    >
                                        {message.role === "assistant" && (
                                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-sm font-semibold text-white">
                                                AI
                                            </div>
                                        )}

                                        <div
                                            className={`min-w-0 ${message.role === "user"
                                                ? "max-w-[85%] rounded-2xl rounded-br-md bg-slate-100 px-5 py-3"
                                                : "flex-1 pt-1"
                                                }`}
                                        >
                                            {message.role === "assistant" && (
                                                <p className="mb-2 text-sm font-semibold text-slate-800">
                                                    AI Assistant
                                                </p>
                                            )}

                                            <div
                                                className={`whitespace-pre-wrap break-words text-sm leading-7 ${message.role === "user"
                                                    ? "text-slate-800"
                                                    : "text-slate-700"
                                                    }`}
                                            >
                                                {message.content}
                                            </div>

                                            {message.role === "assistant" &&
                                                message.sources &&
                                                message.sources.length > 0 && (
                                                    <div className="mt-5 border-t border-slate-100 pt-3">
                                                        <div className="mb-2 flex items-center gap-2">
                                                            <svg
                                                                className="h-3.5 w-3.5 text-slate-400"
                                                                viewBox="0 0 24 24"
                                                                fill="none"
                                                                stroke="currentColor"
                                                                strokeWidth="1.8"
                                                                aria-hidden="true"
                                                            >
                                                                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                                                                <path d="M14 2v6h6M8 13h8M8 17h8" />
                                                            </svg>
                                                            <h3 className="text-xs font-semibold text-slate-500">
                                                                Sources
                                                            </h3>
                                                            <span className="text-xs text-slate-400">
                                                                {message.sources.length}
                                                            </span>
                                                        </div>

                                                        <div className="flex flex-wrap gap-2">
                                                            {message.sources.map((source, index) => (
                                                                <details
                                                                    key={source.chunk_id}
                                                                    className="group max-w-full"
                                                                >
                                                                    <summary className="flex max-w-full cursor-pointer list-none items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-xs font-medium text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 [&::-webkit-details-marker]:hidden">
                                                                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-indigo-50 text-[10px] font-semibold text-indigo-700">
                                                                            {index + 1}
                                                                        </span>
                                                                        <span className="max-w-56 truncate">
                                                                            {source.document_name || `Document #${source.document_id}`}
                                                                        </span>
                                                                        <span className="shrink-0 text-slate-400 group-open:rotate-180 transition-transform" aria-hidden="true">
                                                                            ▾
                                                                        </span>
                                                                    </summary>
                                                                    <div className="mt-2 w-full max-w-xl rounded-lg border border-slate-200 bg-slate-50 p-3">
                                                                        <div className="mb-2 flex items-center justify-between gap-3">
                                                                            <p className="truncate text-xs font-semibold text-slate-600">
                                                                                {source.document_name || `Document #${source.document_id}`}
                                                                            </p>
                                                                            <span className="shrink-0 text-[11px] text-slate-400">
                                                                                {typeof source.chunk_index === "number" ? `Chunk ${source.chunk_index + 1}` : "Source excerpt"}
                                                                            </span>
                                                                        </div>
                                                                        <p className="whitespace-pre-wrap break-words text-xs leading-6 text-slate-600">
                                                                            {source.content}
                                                                        </p>
                                                                    </div>
                                                                </details>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}

                                            {message.role === "assistant" &&
                                                message.sources?.length === 0 && (
                                                    <p className="mt-3 text-xs text-slate-400">
                                                        No relevant document sources were found.
                                                    </p>
                                                )}
                                        </div>

                                        {message.role === "user" && (
                                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-600">
                                                You
                                            </div>
                                        )}
                                    </div>
                                ))}

                                {sending && (
                                    <div className="flex items-center gap-4" role="status">
                                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 text-sm font-semibold text-white">
                                            AI
                                        </div>
                                        <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">
                                            Searching documents and generating an answer...
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        <div ref={messagesEndRef} />
                    </div>
                </div>

                {/* Error */}
                {error && (
                    <div
                        role="alert"
                        className="mx-auto mb-3 w-full max-w-3xl px-5 text-sm text-red-600"
                    >
                        {error}
                    </div>
                )}

                {/* Composer */}
                <div className="shrink-0 border-t border-slate-100 bg-white px-5 py-5 sm:px-8">
                    <form
                        onSubmit={handleSubmit}
                        className="mx-auto w-full max-w-3xl"
                    >
                        <label htmlFor="chat-question" className="sr-only">
                            Ask a question
                        </label>

                        <div className="rounded-2xl border border-slate-300 bg-white p-3 shadow-sm transition focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-100">
                            <textarea
                                ref={textareaRef}
                                id="chat-question"
                                value={question}
                                onChange={(event) => setQuestion(event.target.value)}
                                onKeyDown={(event) => {
                                    if (
                                        event.key === "Enter" &&
                                        !event.shiftKey &&
                                        !event.nativeEvent.isComposing
                                    ) {
                                        event.preventDefault();
                                        event.currentTarget.form?.requestSubmit();
                                    }
                                }}
                                placeholder="Message your knowledge assistant..."
                                rows={2}
                                maxLength={4000}
                                disabled={sending || loadingConversation}
                                className="max-h-40 min-h-14 w-full resize-y bg-transparent px-2 py-2 text-sm leading-6 text-slate-800 outline-none placeholder:text-slate-400 disabled:opacity-50"
                            />

                            <div className="flex items-center justify-between px-1 pt-2">
                                <span className="text-xs text-slate-400">
                                    Enter to send · Shift + Enter for a new line
                                    {" · "}
                                    {question.length}/4000
                                </span>

                                <Button
                                    type="submit"
                                    disabled={
                                        sending ||
                                        loadingConversation ||
                                        question.trim().length < 2
                                    }
                                >
                                    {sending ? "Thinking..." : "Send ↑"}
                                </Button>
                            </div>
                        </div>

                        <p className="mt-3 text-center text-xs text-slate-400">
                            AI responses may not always be accurate. Verify important information with the original documents.
                        </p>
                    </form>
                </div>
            </section>

            {/* Rename dialog */}
            {editingConversation && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="rename-title"
                        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
                    >
                        <h2 id="rename-title" className="text-lg font-semibold text-slate-900">
                            Rename conversation
                        </h2>

                        <label htmlFor="conversation-title" className="mt-5 block text-sm font-medium text-slate-700">
                            Conversation name
                        </label>

                        <input
                            id="conversation-title"
                            autoFocus
                            maxLength={100}
                            value={conversationTitle}
                            onChange={(event) => setConversationTitle(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === "Enter") void handleRenameConversation();
                            }}
                            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                        />

                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                type="button"
                                disabled={savingConversation}
                                onClick={() => setEditingConversation(null)}
                                className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                disabled={savingConversation || !conversationTitle.trim()}
                                onClick={() => void handleRenameConversation()}
                                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                            >
                                {savingConversation ? "Saving..." : "Save"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Delete confirmation dialog */}
            {deletingConversation && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
                    <div
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="delete-title"
                        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
                    >
                        <h2 id="delete-title" className="text-lg font-semibold text-slate-900">
                            Delete conversation?
                        </h2>

                        <p className="mt-3 text-sm leading-6 text-slate-500">
                            Are you sure you want to delete &quot;{deletingConversation.title}&quot;?
                            This will permanently delete its messages too.
                        </p>

                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                type="button"
                                disabled={savingConversation}
                                onClick={() => setDeletingConversation(null)}
                                className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                disabled={savingConversation}
                                onClick={() => void handleDeleteConversation()}
                                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
                            >
                                {savingConversation ? "Deleting..." : "Delete"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

        </main>
    );
}
