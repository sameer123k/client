const API_URL = "/api";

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
    if (response.status === 502 || response.status === 503) {
      throw new Error("The server is unavailable. Please try again.");
    }
    if (response.status === 404) {
      throw new Error("The API endpoint was not found. Check that the latest API deployment is active.");
    }
    throw new Error(`The server returned a non-JSON response (HTTP ${response.status}). Check the API deployment.`);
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
  let result;
  try {
    result = await request(path, options);
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(
        "Could not reach the API. Check your internet connection and API deployment."
      );
    }
    throw error;
  }

  if (
    result.response.status === 401 &&
    path !== "/auth/login" &&
    path !== "/auth/register" &&
    path !== "/auth/refresh"
  ) {
    try {
      const refresh = await request("/auth/refresh", { method: "POST" });
      if (refresh.response.ok) {
        result = await request(path, options);
      }
    } catch (error) {
      if (error instanceof TypeError) {
        throw new Error(
          "Could not reach the API. Check your internet connection and API deployment."
        );
      }
      throw error;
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
