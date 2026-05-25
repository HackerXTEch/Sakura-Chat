const API_BASE = "http://localhost:8000";

function getTokens() {
  return {
    access: localStorage.getItem("access_token"),
    refresh: localStorage.getItem("refresh_token"),
  };
}

function setTokens(tokens) {
  if (tokens.access) {
    localStorage.setItem("access_token", tokens.access);
  }
  if (tokens.refresh) {
    localStorage.setItem("refresh_token", tokens.refresh);
  }
}

async function apiRequest(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const headers = Object.assign({ "Content-Type": "application/json" }, options.headers || {});
  const { access } = getTokens();

  if (access) {
    headers.Authorization = `Bearer ${access}`;
  }

  const response = await fetch(url, { ...options, headers });
  if (!response.ok) {
    let errorBody = {};
    try {
      errorBody = await response.json();
    } catch (_err) {
      errorBody = { detail: "Request failed" };
    }
    const error = new Error(errorBody.detail || "Request failed");
    error.status = response.status;
    error.body = errorBody;
    throw error;
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}

export async function register(payload) {
  const data = await apiRequest("/api/auth/register/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  setTokens(data);
  return data;
}

export async function login(payload) {
  const data = await apiRequest("/api/auth/login/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  setTokens(data);
  return data;
}

export function getMe() {
  return apiRequest("/api/auth/me/");
}

export function searchUsers(query) {
  return apiRequest(`/api/auth/users/search/?q=${encodeURIComponent(query)}`);
}

export function updatePublicKey(publicKey) {
  return apiRequest("/api/auth/me/public-key/", {
    method: "POST",
    body: JSON.stringify({ public_key: publicKey }),
  });
}

export function getPublicKey(userId) {
  return apiRequest(`/api/auth/users/${userId}/public-key/`);
}

export function listRooms() {
  return apiRequest("/api/chat/rooms/");
}

export function createRoom(payload) {
  return apiRequest("/api/chat/rooms/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function listMessages(roomId) {
  return apiRequest(`/api/chat/rooms/${roomId}/messages/`);
}

export function sendMessage(roomId, encryptedContent) {
  return apiRequest(`/api/chat/rooms/${roomId}/messages/`, {
    method: "POST",
    body: JSON.stringify({ encrypted_content: encryptedContent }),
  });
}

export function getSessionKey(roomId) {
  return apiRequest(`/api/chat/rooms/${roomId}/session-key/`);
}

export function setSessionKey(roomId, encryptedSessionKey) {
  return apiRequest(`/api/chat/rooms/${roomId}/session-key/`, {
    method: "POST",
    body: JSON.stringify({ encrypted_session_key: encryptedSessionKey }),
  });
}
