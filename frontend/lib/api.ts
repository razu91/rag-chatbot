const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

if (!API_BASE_URL) {
  throw new Error("NEXT_PUBLIC_API_URL is not configured.");
}

export interface ApiErrorResponse {
  message?: string;
  errors?: Record<string, string[]>;
}

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;

  constructor(
    message: string,
    status: number,
    errors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

function getXsrfToken(): string | null {
  if (typeof document === "undefined") {
    return null;
  }

  const cookie = document.cookie
    .split("; ")
    .find((item) => item.startsWith("XSRF-TOKEN="));

  if (!cookie) {
    return null;
  }

  return decodeURIComponent(cookie.substring("XSRF-TOKEN=".length));
}

async function ensureCsrfCookie(): Promise<void> {
  const response = await fetch(
    `${API_BASE_URL}/sanctum/csrf-cookie`,
    {
      method: "GET",
      credentials: "include",
      headers: {
        Accept: "application/json",
      },
    },
  );

  if (!response.ok) {
    throw new ApiError(
      "Unable to initialize CSRF protection.",
      response.status,
    );
  }
}

interface ApiRequestOptions
  extends Omit<RequestInit, "body"> {
  body?: BodyInit | Record<string, unknown> | null;
}

export async function apiRequest<T>(
  endpoint: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const method = (options.method ?? "GET").toUpperCase();
  const isSafeMethod = ["GET", "HEAD", "OPTIONS"].includes(method);

  if (!isSafeMethod) {
    await ensureCsrfCookie();
  }

  const headers = new Headers(options.headers);

  headers.set("Accept", "application/json");

  const isFormData =
    typeof FormData !== "undefined" &&
    options.body instanceof FormData;

  let body: BodyInit | undefined;

  if (
    options.body !== undefined &&
    options.body !== null
  ) {
    if (
      typeof options.body === "object" &&
      !isFormData &&
      !(options.body instanceof Blob)
    ) {
      headers.set("Content-Type", "application/json");
      body = JSON.stringify(options.body);
    } else {
      body = options.body as BodyInit;
    }
  }

  if (!isSafeMethod) {
    const token = getXsrfToken();

    if (token) {
      headers.set("X-XSRF-TOKEN", token);
    }
  }

  const response = await fetch(
    `${API_BASE_URL}${endpoint}`,
    {
      ...options,
      method,
      headers,
      body,
      credentials: "include",
    },
  );

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get("content-type");

  const data = contentType?.includes("application/json")
    ? await response.json()
    : null;

  if (!response.ok) {
    const errorData = data as ApiErrorResponse | null;

    throw new ApiError(
      errorData?.message ?? "Something went wrong.",
      response.status,
      errorData?.errors,
    );
  }

  return data as T;
}
