export async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
    credentials: "include"
  });
  const raw = await response.text();
  let body = null;
  if (raw) {
    try {
      body = JSON.parse(raw);
    } catch {
      throw new Error(
        response.status === 502 || response.status === 503
          ? "The server is unavailable. Please try again."
          : "The server returned an invalid response."
      );
    }
  }
  if (!body) {
    throw new Error(`Server request failed with status ${response.status}.`);
  }
  if (!response.ok) throw new Error(body.error?.message || "Request failed");
  return body.data;
}
