import { getAuthHeaders } from "./auth.js";

const API_URL = "http://localhost:8000/api/users";

// ===== RENDER TABLA USUARIOS (admin) =====
export function renderTabla(usuarios, materias) {
  const tablaBody = document.querySelector(".tabla-estudiante tbody");
  const tableHeader = document.querySelector("#table-header");
  const studentsTable = document.querySelector("#students-table");
  const emptyMessage = document.querySelector("#empty-message");

  if (!usuarios || usuarios.length === 0) {
    studentsTable.style.display = "none";
    emptyMessage.style.display = "block";
    tableHeader.innerHTML = `
      <tr>
        <th>Id</th>
        <th>Estudiante</th>
        <th>Correo</th>
        <th>Promedio</th>
        <th>Estado</th>
        <th>Acciones</th>
      </tr>`;
    tablaBody.innerHTML = "";
    return;
  }

  studentsTable.style.display = "table";
  emptyMessage.style.display = "none";

  // Encabezado dinámico con materias
  tableHeader.innerHTML = `
    <tr>
      <th>Id</th>
      <th>Estudiante</th>
      <th>Correo</th>
      ${materias.map(m => `<th>${m}</th>`).join("")}
      <th>Promedio</th>
      <th>Estado</th>
      <th>Acciones</th>
    </tr>`;

  // Cuerpo de la tabla con botones de edición de nota
  tablaBody.innerHTML = usuarios.map((u) => {
    const notasPorMateria = materias.map(m => {
      const nota = u.grades?.find(g => g.subject === m);
      if (nota) {
        return `
          <td>
            ${nota.score.toFixed(2)}
            <button class="btn-edit-grade" data-user="${u.id}" data-grade='${JSON.stringify(nota)}'>
              <span class="material-symbols-outlined" style="font-size:14px;">edit</span>
            </button>
          </td>`;
      }
      return "<td>-</td>";
    }).join("");

    const promedio = u.average != null ? u.average.toFixed(2) : "0.00";

    return `
      <tr>
        <td>${u.id}</td>
        <td>${u.name}</td>
        <td>${u.email}</td>
        ${notasPorMateria}
        <td>${promedio}</td>
        <td>${u.status?.toUpperCase() || (u.average >= 3 ? "APROBADO" : "REPROBADO")}</td>
        <td>
          <button class="btn-edit" data-id="${u.id}">
            <span class="material-symbols-outlined">edit</span>
          </button>
          <button class="btn-delete" data-id="${u.id}">
            <span class="material-symbols-outlined">delete</span>
          </button>
          <button class="btn-add-grade" data-id="${u.id}">
            <span class="material-symbols-outlined">add</span>
          </button>
        </td>
      </tr>`;
  }).join("");
}

// ===== RENDER TABLA NOTAS (estudiante) =====
export function renderNotas(notas) {
  const studentSection = document.querySelector("#student-section");
  const tablaWrapper = studentSection.querySelector(".tabla-wrapper");
  const notasTable = tablaWrapper.querySelector("table");

  let emptyMessage = tablaWrapper.querySelector(".empty-message");
  if (!emptyMessage) {
    emptyMessage = document.createElement("p");
    emptyMessage.classList.add("empty-message");
    emptyMessage.style.textAlign = "center";
    emptyMessage.style.fontStyle = "italic";
    emptyMessage.style.color = "#7d8da1";
    tablaWrapper.prepend(emptyMessage);
  }

  if (!notas || notas.length === 0) {
    notasTable.style.display = "none";
    emptyMessage.textContent = "No hay notas registradas";
    emptyMessage.style.display = "block";
    return;
  }

  notasTable.style.display = "table";
  emptyMessage.style.display = "none";

  const notasBody = notasTable.querySelector("tbody");
  notasBody.innerHTML = notas.map((n) => `
    <tr>
      <td>${n.subject}</td>
      <td>${n.score.toFixed(2)}</td>
      <td>${n.score >= 3 ? "APROBADO" : "REPROBADO"}</td>
    </tr>
  `).join("");
}

// ===== RENDER PERFIL (estudiante) =====
export function renderPerfil(perfil) {
  const perfilInfo = document.querySelector("#perfil-info");
  perfilInfo.innerHTML = `
    <p><strong>Nombre:</strong> ${perfil.name}</p>
    <p><strong>Correo:</strong> ${perfil.email}</p>`;
}

// ===== MODAL (agregar o editar nota) =====
export function renderModal(userId, refreshCallback, grade = null) {
  const modalContainer = document.querySelector("#modal-container");
  const isEditing = !!grade;

  modalContainer.innerHTML = `
    <div class="modal" role="dialog" aria-labelledby="modal-title">
      <div class="modal-content">
        <h3 id="modal-title">${isEditing ? "Editar Nota" : "Agregar Nota"}</h3>
        <form id="formularioNota">
          <div class="datos">
            <label for="subject">Materia:</label>
            <input type="text" id="subject" placeholder="Materia" required aria-required="true"
              value="${grade?.subject || ""}" ${isEditing ? "readonly" : ""}/>
          </div>
          <div class="datos">
            <label for="score">Nota (0-5):</label>
            <input type="number" id="score" placeholder="Nota" min="0" max="5" step="0.1"
              required aria-required="true" value="${grade?.score || ""}" />
          </div>
          <button type="submit" class="btn-guardar" aria-label="${isEditing ? "Actualizar" : "Guardar"} nota">
            ${isEditing ? "Actualizar" : "Guardar"}
          </button>
          <button type="button" class="btn-cerrar" aria-label="Cerrar modal">Cerrar</button>
        </form>
      </div>
    </div>
  `;

  modalContainer.querySelector(".modal").style.display = "flex";

  modalContainer.querySelector(".btn-cerrar").addEventListener("click", () => {
    modalContainer.innerHTML = "";
  });

  modalContainer.querySelector("#formularioNota").addEventListener("submit", async (e) => {
    e.preventDefault();
    const subject = modalContainer.querySelector("#subject").value.trim();
    const score = parseFloat(modalContainer.querySelector("#score").value);

    if (!subject || isNaN(score) || score < 0 || score > 5) {
      alert("Por favor completa todos los campos correctamente (nota entre 0 y 5).");
      return;
    }

    try {
      if (isEditing) {
        await updateGrade(grade.id, userId, { subject, score });
      } else {
        await addGrade(userId, { subject, score });
      }
      modalContainer.innerHTML = "";
      refreshCallback();
    } catch (err) {
      console.error("Error en renderModal:", err);
      alert(err.message);
    }
  });
}

// ===== AGREGAR ESTUDIANTE (admin) =====
export async function addStudent(form, usuarios) {
  const name = form.querySelector("#name-student").value.trim();
  const email = form.querySelector("#email").value.trim();
  const password = form.querySelector("#password").value.trim();

  if (!name || !email || !password) {
    alert("Por favor completa todos los campos correctamente.");
    return;
  }

  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getAuthHeaders() },
      body: JSON.stringify({ name, email, password }),
    });
    if (!res.ok) throw new Error((await res.json()).error || "Error al crear usuario");
    const created = await res.json();
    created.grades = [];
    usuarios.push(created);
    const materias = [...new Set(usuarios.flatMap(u => u.grades.map(g => g.subject)))];
    renderTabla(usuarios, materias);
    form.reset();
    alert("Usuario creado correctamente");
  } catch (err) {
    console.error("Error en addStudent:", err);
    alert(err.message);
  }
}

// ===== AGREGAR NOTA (admin) =====
export async function addGrade(userId, data) {
  try {
    const res = await fetch(`${API_URL}/${userId}/grades`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getAuthHeaders() },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error((await res.json()).error || "Error al agregar nota");
    alert("Nota agregada correctamente");
  } catch (err) {
    console.error("Error en addGrade:", err);
    throw err;
  }
}

// ===== ACTUALIZAR NOTA (admin) =====
export async function updateGrade(gradeId, userId, data) {
  try {
    const res = await fetch(`http://localhost:8000/api/grades/${gradeId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...getAuthHeaders() },
      body: JSON.stringify({ user_id: userId, ...data }),
    });
    if (!res.ok) throw new Error((await res.json()).error || "Error al actualizar nota");
    alert("Nota actualizada correctamente");
  } catch (err) {
    console.error("Error en updateGrade:", err);
    throw err;
  }
}

// ===== EXTRAS =====
export function crearCardPokemon(pokemon) {
  const imageUrl = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${pokemon.id}.png`;
  const tipoPrincipal = pokemon.types[0]?.type.name || "desconocido";

  return `
    <div class="pokemon-card ${tipoPrincipal}">
      <img src="${imageUrl}" alt="${pokemon.name}" loading="lazy">
      <h4>${pokemon.name.toUpperCase()}</h4>
      <p>ID: #${pokemon.id}</p>
      <p>Altura: ${pokemon.height}</p>
      <p>Peso: ${pokemon.weight}</p>
      <p>Tipo: ${pokemon.types.map(t => t.type.name).join(", ")}</p>
    </div>
  `;
}

export function renderPokemons(container, pokemons) {
  container.innerHTML = pokemons.map(p => crearCardPokemon(p)).join("");
}

export function mostrarMensaje(container, mensaje, tipo = "info") {
  const color = tipo === "error" ? "red" : "#333";
  container.innerHTML = `<p style="color:${color}; text-align:center;">${mensaje}</p>`;
}