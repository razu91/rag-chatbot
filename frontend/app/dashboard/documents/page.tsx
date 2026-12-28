"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ApiError, apiRequest } from "../../../lib/api";
import Button from "../../../components/ui/Button";
import Card from "../../../components/ui/Card";
import Input from "../../../components/ui/Input";

interface Document {
    id: number;
    title: string;
    original_name: string;
    mime_type: string;
    status: "pending" | "completed" | "failed";
    created_at: string;
    updated_at: string;
}

interface PaginatedDocuments {
    current_page: number;
    data: Document[];
    last_page: number;
    total: number;
}

interface UploadResponse {
    message: string;
    document: Pick<Document, "id" | "title" | "original_name" | "status">;
}

export default function DocumentsPage() {
    const router = useRouter();

    const [success, setSuccess] = useState("");
    const [documents, setDocuments] = useState<Document[]>([]);
    const [documentToDelete, setDocumentToDelete] = useState<Document | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [page, setPage] = useState(1);
    const [lastPage, setLastPage] = useState(1);
    const [total, setTotal] = useState(0);

    const [uploading, setUploading] = useState(false);
    const [file, setFile] = useState<File | null>(null);
    const [title, setTitle] = useState("");

    const [editingId, setEditingId] = useState<number | null>(null);
    const [editingTitle, setEditingTitle] = useState("");
    const [savingId, setSavingId] = useState<number | null>(null);
    const [deletingId, setDeletingId] = useState<number | null>(null);

    const loadDocuments = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const response = await apiRequest<PaginatedDocuments>(
                `/api/documents?page=${page}`,
            );

            setDocuments(response.data);
            setLastPage(response.last_page);
            setTotal(response.total);
        } catch (err) {
            if (err instanceof ApiError && err.status === 401) {
                router.replace("/login");
                return;
            }

            setError(
                err instanceof ApiError
                    ? err.message
                    : "Unable to load documents. Please try again.",
            );
        } finally {
            setLoading(false);
        }
    }, [page, router]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- Load documents when the page or pagination changes.
        void loadDocuments();
    }, [loadDocuments]);

    async function handleUpload(event: React.FormEvent<HTMLFormElement>) {

        event.preventDefault();

        if (!file) {
            setError("Please select a document.");
            return;
        }

        const extension = file.name.split(".").pop()?.toLowerCase();

        if (!["txt", "pdf"].includes(extension ?? "")) {
            setError("Only .txt and .pdf files are supported.");
            return;
        }

        if (file.size > 1024 * 1024) {
            setError("File size must not exceed 1 MB.");
            return;
        }

        setUploading(true);
        setError("");
        setSuccess("");

        const formData = new FormData();
        formData.append("file", file);

        if (title.trim()) {
            formData.append("title", title.trim());
        }

        const form = event.currentTarget;

        try {

            const response = await apiRequest<UploadResponse>("/api/documents", {
                method: "POST",
                body: formData,
            });

            setSuccess(response.message);
            setFile(null);
            setTitle("");
            form.reset();

            if (page !== 1) {
                setPage(1);
            } else {
                await loadDocuments();
            }
        } catch (err) {
            setError(
                err instanceof ApiError
                    ? err.message
                    : "Unable to upload document. Please try again.",
            );
        } finally {
            setUploading(false);
        }
    }

    function startEditing(document: Document) {
        setEditingId(document.id);
        setEditingTitle(document.title);
        setError("");
    }

    async function handleRename(documentId: number) {
        const newTitle = editingTitle.trim();

        if (!newTitle) {
            setError("Document title cannot be empty.");
            return;
        }

        setSavingId(documentId);
        setError("");

        try {
            const response = await apiRequest<{
                message: string;
                document: Document;
            }>(`/api/documents/${documentId}`, {
                method: "PATCH",
                body: { title: newTitle },
            });

            setDocuments((current) =>
                current.map((document) =>
                    document.id === documentId
                        ? { ...document, ...response.document }
                        : document,
                ),
            );

            setEditingId(null);
            setEditingTitle("");
        } catch (err) {
            setError(
                err instanceof ApiError
                    ? err.message
                    : "Unable to rename document.",
            );
        } finally {
            setSavingId(null);
        }
    }

    async function handleDelete() {
        if (!documentToDelete) return;

        const document = documentToDelete;

        setDeletingId(document.id);
        setError("");

        try {
            await apiRequest(`/api/documents/${document.id}`, {
                method: "DELETE",
            });

            setDocumentToDelete(null);

            if (documents.length === 1 && page > 1) {
                setPage((current) => current - 1);
            } else {
                await loadDocuments();
            }

            if (editingId === document.id) {
                setEditingId(null);
            }
        } catch (err) {
            setError(
                err instanceof ApiError
                    ? err.message
                    : "Unable to delete document.",
            );
        } finally {
            setDeletingId(null);
        }
    }

    function getStatusStyles(status: Document["status"]) {
        switch (status) {
            case "completed":
                return "bg-green-100 text-green-700";
            case "failed":
                return "bg-red-100 text-red-700";
            default:
                return "bg-amber-100 text-amber-700";
        }
    }

    return (
        <main className="min-h-screen bg-slate-50">
            <header className="border-b border-slate-200 bg-white">
                <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
                    <Link href="/dashboard" className="text-lg font-bold text-slate-900">
                        RAG Chatbot
                    </Link>

                    <Link
                        href="/dashboard"
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                        >
                        <span aria-hidden="true">←</span>
                        Back to dashboard
                    </Link>
                </div>
            </header>

            <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">
                        Documents
                    </h1>
                    <p className="mt-2 text-sm text-slate-500">
                        Upload and manage the documents used by your AI assistant.
                    </p>
                </div>

                {error && (
                    <div
                        role="alert"
                        className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                    >
                        {error}
                    </div>
                )}

                {success && (
                    <div
                        role="status"
                        className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
                    >
                        {success}
                    </div>
                )}

                <Card>
                    <h2 className="text-lg font-semibold text-slate-900">
                        Upload a document
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                        Supported format: TXT, PDF. Maximum file size: 1 MB.
                    </p>

                    <form onSubmit={handleUpload} className="mt-5 space-y-4">
                        <Input
                            id="document-title"
                            label="Document title"
                            placeholder="e.g. Company Documentation"
                            value={title}
                            onChange={(event) => setTitle(event.target.value)}
                            maxLength={255}
                        />

                        <div className="space-y-1.5">
                            <label
                                htmlFor="document-file"
                                className="block text-sm font-medium text-slate-700"
                            >
                                Document file <span className="text-red-500">*</span>
                            </label>

                            <input
                                id="document-file"
                                type="file"
                                accept=".txt,.pdf,text/plain,application/pdf"
                                required
                                disabled={uploading}
                                onChange={(event) =>
                                    setFile(event.target.files?.[0] ?? null)
                                }
                                className="block w-full rounded-lg border border-slate-300 bg-white text-sm text-slate-700 file:mr-4 file:border-0 file:bg-slate-100 file:px-4 file:py-2.5 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200"
                            />
                        </div>

                        <Button type="submit" disabled={uploading || !file}>
                            {uploading ? "Uploading..." : "Upload document"}
                        </Button>
                    </form>
                </Card>

                <Card>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-semibold text-slate-900">
                                Your documents
                            </h2>
                            <p className="mt-1 text-sm text-slate-500">
                                {total} {total === 1 ? "document" : "documents"} in your workspace
                            </p>
                        </div>

                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => void loadDocuments()}
                            disabled={loading}
                        >
                            Refresh
                        </Button>
                    </div>

                    {loading ? (
                        <div className="py-12 text-center text-sm text-slate-500">
                            Loading documents...
                        </div>
                    ) : documents.length === 0 ? (
                        <div className="py-12 text-center">
                            <h3 className="font-medium text-slate-900">
                                No documents yet
                            </h3>
                            <p className="mt-2 text-sm text-slate-500">
                                Upload your first document to get started.
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="mt-6 divide-y divide-slate-100">
                                {documents.map((document) => (
                                    <div
                                        key={document.id}
                                        className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between"
                                    >
                                        <div className="min-w-0 flex-1">
                                            {editingId === document.id ? (
                                                <div className="flex flex-col gap-2 sm:flex-row">
                                                    <div className="flex-1">
                                                        <Input
                                                            id={`rename-${document.id}`}
                                                            value={editingTitle}
                                                            onChange={(event) =>
                                                                setEditingTitle(event.target.value)
                                                            }
                                                            maxLength={255}
                                                            aria-label="New document title"
                                                        />
                                                    </div>

                                                    <div className="flex gap-2">
                                                        <Button
                                                            size="sm"
                                                            onClick={() => void handleRename(document.id)}
                                                            disabled={savingId === document.id}
                                                        >
                                                            {savingId === document.id ? "Saving..." : "Save"}
                                                        </Button>

                                                        <Button
                                                            size="sm"
                                                            variant="secondary"
                                                            onClick={() => setEditingId(null)}
                                                            disabled={savingId === document.id}
                                                        >
                                                            Cancel
                                                        </Button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <h3 className="truncate font-semibold text-slate-900">
                                                    {document.title}
                                                </h3>
                                            )}

                                            <p className="mt-1 truncate text-sm text-slate-500">
                                                {document.original_name}
                                            </p>

                                            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                                                <span>
                                                    Uploaded{" "}
                                                    {new Date(document.created_at).toLocaleDateString()}
                                                </span>

                                                <span
                                                    className={`rounded-full px-2.5 py-1 font-medium capitalize ${getStatusStyles(document.status)}`}
                                                >
                                                    {document.status}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="flex shrink-0 gap-2">
                                            <Button
                                                size="sm"
                                                variant="secondary"
                                                onClick={() => startEditing(document)}
                                                disabled={
                                                    editingId === document.id ||
                                                    savingId === document.id ||
                                                    deletingId === document.id
                                                }
                                            >
                                                Rename
                                            </Button>

                                            <Button
                                                size="sm"
                                                variant="danger"
                                                onClick={() => setDocumentToDelete(document)}
                                                disabled={
                                                    deletingId === document.id ||
                                                    savingId === document.id
                                                }
                                            >
                                                {deletingId === document.id ? "Deleting..." : "Delete"}
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
                                <p className="text-sm text-slate-500">
                                    Page {page} of {lastPage}
                                </p>

                                <div className="flex gap-2">
                                    <Button
                                        variant="secondary"
                                        size="sm"
                                        disabled={page <= 1 || loading}
                                        onClick={() => setPage((current) => current - 1)}
                                    >
                                        Previous
                                    </Button>

                                    <Button
                                        variant="secondary"
                                        size="sm"
                                        disabled={page >= lastPage || loading}
                                        onClick={() => setPage((current) => current + 1)}
                                    >
                                        Next
                                    </Button>
                                </div>
                            </div>
                        </>
                    )}
                </Card>
            </div>
            {documentToDelete && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-4 py-6 backdrop-blur-sm"
                    onClick={(event) => {
                        if (event.target === event.currentTarget && !deletingId) {
                            setDocumentToDelete(null);
                        }
                    }}
                >
                    <div
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="delete-dialog-title"
                        aria-describedby="delete-dialog-description"
                        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
                    >
                        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600">
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                className="h-6 w-6"
                                aria-hidden="true"
                            >
                                <path d="M12 9v4m0 4h.01M10.3 3.9 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
                            </svg>
                        </div>

                        <h2
                            id="delete-dialog-title"
                            className="text-lg font-bold text-slate-900"
                        >
                            Delete document?
                        </h2>

                        <p
                            id="delete-dialog-description"
                            className="mt-2 text-sm leading-6 text-slate-600"
                        >
                            Are you sure you want to delete{" "}
                            <span className="font-semibold text-slate-900">
                                &quot;{documentToDelete.title}&quot;
                            </span>
                            ? This action cannot be undone.
                        </p>

                        <div className="mt-7 flex justify-end gap-3">
                            <Button
                                variant="secondary"
                                onClick={() => setDocumentToDelete(null)}
                                disabled={deletingId !== null}
                            >
                                Cancel
                            </Button>

                            <Button
                                variant="danger"
                                onClick={() => void handleDelete()}
                                disabled={deletingId !== null}
                            >
                                {deletingId !== null ? "Deleting..." : "Delete document"}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </main>
    );
}
