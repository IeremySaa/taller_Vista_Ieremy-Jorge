import { renderTabla, renderNotas, renderPerfil, renderModal, addStudent, addGrade } from "./template.js";
import { getAuthHeaders, getRole, getUserId, logoutUser } from "./auth.js";

// ===== CONSTANTES Y VARIABLES GLOBALES =====
const API_URL = "http://localhost:8000/api/users";
const tablaBody = document.querySelector(".tabla-estudiante tbody");
const notasBody = document.querySelector("#notas-body");
const perfilInfo = document.querySelector("#perfil-info");
const form = document.querySelector("#formularioEstudiante");
const inputBuscar = document.querySelector("#busqueda");
const userNav = document.querySelector("#userNav");
const adminContent = document.querySelector("#admin-content");
const studentSection = document.querySelector("#student-section");
const studentProfile = document.querySelector("#student-profile");
const formSection = document.querySelector("#form-section");
const graficoSection = document.querySelector("#grafico-section");

let usuarios = [];
let notas = [];
let debounceTimer;
let chartInstance = null;

// ===== INICIALIZACIÓN =====
document.addEventListener("DOMContentLoaded", () => {
  const logoutBtn = document.querySelector("#logoutBtn");
  if (logoutBtn) logoutBtn.addEventListener("click", logoutUser);
  setupUI();
});

// ===== CONFIGURACIÓN DE UI SEGÚN ROL =====
function setupUI() {
  const role = getRole() || "student";
  if (role === "admin") {
    adminContent.style.display = "flex";
    studentSection.style.display = "none";
    studentProfile.style.display = "none";
    graficoSection.style.display = "block";
    cargarUsuarios();
  } else {
    adminContent.style.display = "none";
    studentSection.style.display = "block";
    studentProfile.style.display = "block";
    graficoSection.style.display = "block";
    cargarPerfil();
    cargarNotas();
  }
}

// ===== CARGAR DATOS =====
async function cargarUsuarios() {
  tablaBody.innerHTML = `<tr><td colspan="6">Cargando estudiantes...</td></tr>`;
  try {
    const res = await fetch(API_URL, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error((await res.json()).error || "Error al cargar usuarios");
    usuarios = await res.json();
    for (const user of usuarios) {
      const gradesRes = await fetch(`${API_URL}/${user.id}/grades`, { headers: getAuthHeaders() });
      user.grades = gradesRes.ok ? await gradesRes.json() : [];
    }
    const materias = [...new Set(usuarios.flatMap(u => u.grades.map(g => g.subject)))];
    renderTabla(usuarios, materias);
    renderChart();
  } catch (err) {
    tablaBody.innerHTML = `<tr><td colspan="6" style="color:red">${err.message}</td></tr>`;
    console.error("Error en cargarUsuarios:", err);
  }
}

async function cargarPerfil() {
  try {
    const userId = getUserId();
    if (!userId) throw new Error("ID de usuario no encontrado");
    const res = await fetch(`${API_URL}/${userId}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error((await res.json()).error || "Error al cargar perfil");
    const perfil = await res.json();
    renderPerfil(perfil);
  } catch (err) {
    perfilInfo.innerHTML = `<p style="color:red">${err.message}</p>`;
    console.error("Error en cargarPerfil:", err);
  }
}

async function cargarNotas() {
  notasBody.innerHTML = `<tr><td colspan="3">Cargando notas...</td></tr>`;
  try {
    const userId = getUserId();
    if (!userId) throw new Error("ID de usuario no encontrado");
    const res = await fetch(`${API_URL}/${userId}/grades`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error((await res.json()).error || "Error al cargar notas");
    notas = await res.json();
    renderNotas(notas);
    renderChart();
  } catch (err) {
    notasBody.innerHTML = `<tr><td colspan="3" style="color:red">${err.message}</td></tr>`;
    console.error("Error en cargarNotas:", err);
  }
}

// ===== FORMULARIO (Crear/Editar usuario, solo admin) =====
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = form.querySelector("#name-student").value.trim();
  const email = form.querySelector("#email").value.trim();
  const password = form.querySelector("#password").value.trim();
  const editingId = form.dataset.editing;

  if (!name || !email || (!editingId && !password)) {
    alert("Por favor completa todos los campos correctamente.");
    return;
  }

  try {
    if (editingId) {
      const res = await fetch(`${API_URL}/${editingId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ name, email }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Error al actualizar usuario");
      const updated = await res.json();
      usuarios = usuarios.map((u) => (u.id === updated.id ? { ...updated, grades: u.grades } : u));
      alert("Usuario actualizado correctamente");
      resetForm();
    } else {
      await addStudent(form, usuarios);
    }
    const materias = [...new Set(usuarios.flatMap(u => u.grades.map(g => g.subject)))];
    renderTabla(usuarios, materias);
    renderChart();
  } catch (err) {
    console.error("Error en formulario:", err);
    alert(err.message);
  }
});

// Botón Cancelar
form.addEventListener("click", (e) => {
  if (e.target.closest("#cancel-edit")) {
    resetForm();
  }
});

// Función para resetear el formulario
function resetForm() {
  form.reset();
  delete form.dataset.editing;
  form.querySelector("#password-field").style.display = "block";
  form.querySelector("#cancel-edit").style.display = "none";
  form.querySelector("button[type=submit]").innerHTML = `<span class="material-symbols-outlined">save</span> Guardar`;
}

// ===== ACCIONES DE LA TABLA (editar, eliminar, agregar nota, editar nota) =====
tablaBody.addEventListener("click", async (e) => {
  // --- EDITAR NOTA ---
  if (e.target.closest(".btn-edit-grade")) {
    const btn = e.target.closest(".btn-edit-grade");
    const userId = btn.dataset.user;
    const grade = JSON.parse(btn.dataset.grade);
    renderModal(userId, () => {
      cargarUsuarios();
      renderChart();
    }, grade);
    return;
  }

  // --- El resto de botones usan data-id ---
  const id = e.target.closest("button")?.dataset.id;
  if (!id) return;

  // --- ELIMINAR USUARIO ---
  if (e.target.closest(".btn-delete")) {
    if (!confirm("¿Deseas eliminar este usuario?")) return;
    try {
      const res = await fetch(`${API_URL}/${id}`, { method: "DELETE", headers: getAuthHeaders() });
      if (!res.ok) throw new Error((await res.json()).error || "Error al eliminar usuario");
      usuarios = usuarios.filter((u) => u.id !== Number(id));
      const materias = [...new Set(usuarios.flatMap(u => u.grades.map(g => g.subject)))];
      renderTabla(usuarios, materias);
      renderChart();
      alert("Usuario eliminado correctamente");
    } catch (err) {
      console.error("Error en eliminar usuario:", err);
      alert(err.message);
    }
  }

  // --- EDITAR USUARIO ---
  if (e.target.closest(".btn-edit")) {
    const user = usuarios.find((u) => u.id === Number(id));
    if (!user) return;
    form.querySelector("#name-student").value = user.name;
    form.querySelector("#email").value = user.email;
    form.dataset.editing = user.id;
    form.querySelector("#password-field").style.display = "none";
    form.querySelector("#cancel-edit").style.display = "inline-flex";
    form.querySelector("button[type=submit]").innerHTML = `<span class="material-symbols-outlined">check</span> Actualizar`;
    window.scrollTo({ top: form.offsetTop - 20, behavior: "smooth" });
  }

  // --- AGREGAR NOTA ---
  if (e.target.closest(".btn-add-grade")) {
    renderModal(id, () => {
      cargarUsuarios();
      renderChart();
    });
  }
});

// ===== FILTRO CON DEBOUNCE (admin) =====
inputBuscar.addEventListener("input", () => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    const term = inputBuscar.value.toLowerCase().trim();
    const filtrados = usuarios.filter((u) => {
      const estado = u.status?.toLowerCase() || (u.average >= 3 ? "aprobado" : "reprobado");
      const notasStr = u.grades ? u.grades.map((g) => `${g.subject} ${g.score}`).join(" ").toLowerCase() : "";
      return `${u.id} ${u.name.toLowerCase()} ${u.email.toLowerCase()} ${u.average} ${estado} ${notasStr}`.includes(term);
    });
    const materias = [...new Set(usuarios.flatMap(u => u.grades.map(g => g.subject)))];
    renderTabla(filtrados, materias);
    renderChart();
  }, 500);
});

// ===== GRÁFICO CHART.JS =====
function renderChart() {
  const canvas = document.getElementById("gradesChart");
  if (chartInstance) chartInstance.destroy();

  let labels, data, backgroundColors, borderColors;
  if (getRole() === "admin") {
    labels = usuarios.map((u) => u.name);
    data = usuarios.map((u) => u.average);
    backgroundColors = usuarios.map((u) => u.average >= 3 ? "rgba(76, 175, 80, 0.6)" : "rgba(244, 67, 54, 0.6)");
    borderColors = usuarios.map((u) => u.average >= 3 ? "rgba(76, 175, 80, 1)" : "rgba(244, 67, 54, 1)");
  } else {
    labels = notas.map((n) => n.subject);
    data = notas.map((n) => n.score);
    backgroundColors = notas.map((n) => n.score >= 3 ? "rgba(33, 150, 243, 0.6)" : "rgba(244, 67, 54, 0.6)");
    borderColors = notas.map((n) => n.score >= 3 ? "rgba(33, 150, 243, 1)" : "rgba(244, 67, 54, 1)");
  }

  chartInstance = new Chart(canvas, {
    type: "bar",
    data: {
      labels: labels,
      datasets: [{
        label: getRole() === "admin" ? "Promedio de Estudiantes" : "Notas por Materia",
        data: data,
        backgroundColor: backgroundColors,
        borderColor: borderColors,
        borderWidth: 1,
        borderRadius: 8,
        barThickness: "flex",
        maxBarThickness: 40
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true,
          position: "top",
          labels: {
            font: { size: 14, family: "Segoe UI" },
            color: "#363949"
          }
        },
        tooltip: {
          backgroundColor: "rgba(0, 0, 0, 0.8)",
          titleFont: { size: 14, family: "Segoe UI" },
          bodyFont: { size: 12, family: "Segoe UI" }
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          max: 5,
          title: {
            display: true,
            text: "Nota",
            font: { size: 14, family: "Segoe UI" }
          },
          ticks: { stepSize: 1 }
        },
        x: {
          title: {
            display: true,
            text: getRole() === "admin" ? "Estudiantes" : "Materias",
            font: { size: 14, family: "Segoe UI" }
          }
        }
      }
    }
  });
}
