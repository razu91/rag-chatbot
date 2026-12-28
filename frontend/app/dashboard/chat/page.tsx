"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ApiError, apiRequest } from "../../../lib/api";
import Button from "../../../components/ui/Button";
import Card from "../../../components/ui/Card";

interface ChatSource {
  chunk_id: number;
  document_id: number;
  content: string;
}

interface ChatResponse {
  answer: string;
  sources: ChatSource[];
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: ChatSource[];
}

export default function ChatPage() {
  const router = useRouter();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, sending]);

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

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: trimmedQuestion,
    };

    setMessages((current) => [...current, userMessage]);
    setQuestion("");
    setError("");
    setSending(true);

    try {
      const response = await apiRequest<ChatResponse>("/api/chat", {
        method: "POST",
        body: {
          question: trimmedQuestion,
        },
      });

      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: response.answer,
        sources: response.sources,
      };

      setMessages((current) => [...current, assistantMessage]);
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
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  }

  return (
    <main className="flex min-h-screen flex-col bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <Link
            href="/dashboard"
            className="text-lg font-bold text-slate-900"
          >
            RAG Chatbot
          </Link>

          <div className="flex flex-wrap items-center gap-3">
            <Link
                href="/dashboard/documents"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
            >
                <span aria-hidden="true">▤</span>
                Manage documents
            </Link>

            <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
            >
                <span aria-hidden="true">←</span>
                Back to dashboard
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-8 sm:px-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">
            AI Knowledge Assistant
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Ask questions about your uploaded documents.
          </p>
        </div>

        <Card className="flex flex-1 flex-col" padding="md">
          <div className="flex-1 space-y-6">
            {messages.length === 0 && (
              <div className="flex min-h-[350px] flex-col items-center justify-center text-center">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-2xl">
                  ✨
                </div>

                <h2 className="text-lg font-semibold text-slate-900">
                  What would you like to know?
                </h2>

                <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
                  Ask a question about your knowledge base. I will search
                  your uploaded documents and generate an answer using
                  relevant information.
                </p>
              </div>
            )}

            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${
                  message.role === "user"
                    ? "justify-end"
                    : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[90%] sm:max-w-[80%] ${
                    message.role === "user"
                      ? "rounded-2xl rounded-br-sm bg-indigo-600 px-4 py-3 text-white"
                      : "w-full"
                  }`}
                >
                  {message.role === "assistant" && (
                    <div className="mb-2 text-sm font-semibold text-indigo-700">
                      AI Assistant
                    </div>
                  )}

                  <div
                    className={`whitespace-pre-wrap break-words text-sm leading-7 ${
                      message.role === "user"
                        ? "text-white"
                        : "text-slate-800"
                    }`}
                  >
                    {message.content}
                  </div>

                  {message.role === "assistant" &&
                    message.sources &&
                    message.sources.length > 0 && (
                      <div className="mt-5 border-t border-slate-200 pt-4">
                        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Sources ({message.sources.length})
                        </h3>

                        <div className="space-y-3">
                          {message.sources.map((source) => (
                            <div
                              key={source.chunk_id}
                              className="rounded-lg border border-slate-200 bg-slate-50 p-3"
                            >
                              <p className="mb-2 text-xs font-medium text-slate-500">
                                Document #{source.document_id}
                                {" · "}
                                Chunk #{source.chunk_id}
                              </p>

                              <p className="whitespace-pre-wrap text-xs leading-6 text-slate-600">
                                {source.content}
                              </p>
                            </div>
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
              </div>
            ))}

            {sending && (
              <div className="flex justify-start">
                <div
                  className="rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-500"
                  role="status"
                  aria-live="polite"
                >
                  Searching documents and generating an answer...
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="mt-6 border-t border-slate-100 pt-5"
          >
            <label
              htmlFor="chat-question"
              className="sr-only"
            >
              Ask a question
            </label>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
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
                placeholder="Ask something about your documents..."
                rows={3}
                maxLength={4000}
                disabled={sending}
                className="min-h-20 flex-1 resize-y rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100"
              />

              <Button
                type="submit"
                disabled={sending || question.trim().length < 2}
              >
                {sending ? "Thinking..." : "Send message"}
              </Button>
            </div>

            <p className="mt-2 text-xs text-slate-400">
              Press Enter to send. Shift + Enter for a new line.
              {" "}
              {question.length}/4000
            </p>
          </form>
        </Card>
      </div>
    </main>
  );
}
