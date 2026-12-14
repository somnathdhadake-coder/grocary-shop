 
const RAW_BASE =
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:5000/api";

export const API_BASE_URL = RAW_BASE.replace(/\/+$/, "");

const TOKEN_KEY = "gc_auth_token";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || null;
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  }
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

let coldStartWarned = false;

export async function apiRequest(
  path,
  {
    method = "GET",
    body,
    headers = {},
    isForm = false
  } = {}
) {
  const finalHeaders = { ...headers };

  if (!isForm && body !== undefined) {
    finalHeaders["Content-Type"] = "application/json";
  }

  const token = getToken();

  if (token) {
    finalHeaders.Authorization = `Bearer ${token}`;
  }

  const endpoint = `${API_BASE_URL}/${path.replace(/^\/+/, "")}`;

  let slowTimer;

  if (!coldStartWarned) {
    slowTimer = setTimeout(() => {
      coldStartWarned = true;
      window.dispatchEvent(new CustomEvent("api:slow"));
    }, 4000);
  }

  let response;

  try {
    response = await fetch(endpoint, {
      method,
      headers: finalHeaders,
      body:
        body !== undefined
          ? isForm
            ? body
            : JSON.stringify(body)
          : undefined,
    });
  } catch (error) {
    throw new ApiError(
      `Unable to connect to backend at ${API_BASE_URL}. Check server and CORS settings.`,
      0
    );
  } finally {
    clearTimeout(slowTimer);
  }

  const contentType = response.headers.get("content-type") || "";

  const payload = contentType.includes("application/json")
    ? await response.json().catch(() => ({}))
    : {};

  if (!response.ok) {
    throw new ApiError(
      payload.message || response.statusText || "Request failed",
      response.status
    );
  }

  return payload;
}

export const api = {
  get: (path) =>
    apiRequest(path, { method: "GET" }),

  post: (path, body, opts = {}) =>
    apiRequest(path, { method: "POST", body, ...opts }),

  put: (path, body, opts = {}) =>
    apiRequest(path, { method: "PUT", body, ...opts }),

  del: (path, body) =>
    apiRequest(path, { method: "DELETE", body }),
};

export { ApiError };
