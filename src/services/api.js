const configuredApiUrl =
  (typeof process !== "undefined" && process.env?.VITE_API_URL) ||
  import.meta.env.VITE_API_URL ||
  "https://server-alpha-one-24.vercel.app/api";

const API_URL = (import.meta.env.DEV ? "/api" : configuredApiUrl).replace(/\/+$/, "");

function buildUrl(path) {
  const normalizedPath = String(path).startsWith("/") ? String(path) : `/${path}`;
  return `${API_URL}${normalizedPath}`;
}

async function readResponse(response) {
  const raw = await response.text();
  if (!raw) return null;

  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(
      response.status === 502 || response.status === 503
        ? "The server is unavailable. Please try again."
        : "The server returned an invalid response."
    );
  }
}

async function request(path, options = {}) {
  const headers = { ...options.headers };
  if (!(options.body instanceof FormData) && options.body != null) {
    headers["Content-Type"] = headers["Content-Type"] || "application/json";
  }

  const response = await fetch(buildUrl(path), {
    ...options,
    headers,
    credentials: "include"
  });

  return { response, body: await readResponse(response) };
}

export async function api(path, options = {}) {
  let result = await request(path, options);

  if (
    result.response.status === 401 &&
    path !== "/auth/login" &&
    path !== "/auth/register" &&
    path !== "/auth/refresh"
  ) {
    const refresh = await request("/auth/refresh", { method: "POST" });
    if (refresh.response.ok) {
      result = await request(path, options);
    }
  }

  const { response, body } = result;
  if (!body) {
    throw new Error(
      response.status === 502 || response.status === 503
        ? "The server is unavailable. Please try again."
        : `Server request failed with status ${response.status}.`
    );
  }
  if (!response.ok) {
    throw new Error(
      body.error?.message ||
      body.message ||
      body.error ||
      "Request failed"
    );
  }
  return body.data;
}
