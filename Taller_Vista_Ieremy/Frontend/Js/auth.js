const API_URL = "http://localhost:8000/api";

/**
 * Inicia sesión con email y password.
 * Guarda token, role, userId y username en localStorage.
 */
export async function loginUser(email, password) {
  try {
    const res = await fetch(`${API_URL}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || "Login fallido");
    }

    const data = await res.json();
    localStorage.setItem("token", data.token);
    localStorage.setItem("role", data.user.role);
    localStorage.setItem("userId", data.user.id);
    localStorage.setItem("username", data.user.name);

    window.location.href = "/Frontend/index.html";
    return { ok: true };
  } catch (err) {
    return { ok: false, message: err.message };
  }
}

/**
 * Devuelve headers con token JWT.
 */
export function getAuthHeaders() {
  const token = localStorage.getItem("token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/**
 * Obtiene el rol del usuario.
 */
export function getRole() {
  return localStorage.getItem("role") || "student";
}

/**
 * Obtiene el ID del usuario.
 */
export function getUserId() {
  return localStorage.getItem("userId");
}

/**
 * Cierra sesión y redirige al login.
 */
export function logoutUser() {
  localStorage.clear();
  window.location.href = "/Frontend/login.html";
}