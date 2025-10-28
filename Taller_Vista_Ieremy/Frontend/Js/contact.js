// URL base de la API del backend
const API_URL = "http://localhost:8000/api";

// Escucha el evento "submit" del formulario con id "formularioContacto"
document.getElementById("formularioContacto").addEventListener("submit", function (e) {
  // Evita que el formulario se envíe de la manera tradicional
  e.preventDefault();

  // Obtiene y limpia los valores de los campos del formulario
  const data = {
    nombre: document.getElementById("nombre").value.trim(),
    correo: document.getElementById("correo").value.trim(),
    mensaje: document.getElementById("mensaje").value.trim(),
  };

  // Valida que todos los campos estén completos
  if (!data.nombre || !data.correo || !data.mensaje) {
    alert("Por favor completa todos los campos antes de enviar.");
    return; // Detiene la ejecución si falta algún dato
  }

  // Envía los datos al backend usando fetch con método POST
  fetch(`${API_URL}/contact`, {
    method: "POST",
    headers: { "Content-Type": "application/json" }, // Indica que el cuerpo será JSON
    body: JSON.stringify(data), // Convierte el objeto 'data' a formato JSON
  })
    .then(res => {
      // Verifica si la respuesta del servidor fue exitosa (código 200–299)
      if (!res.ok) throw new Error("Error en el servidor");
      return res.json(); // Convierte la respuesta en JSON
    })
    .then(() => {
      // Si todo sale bien, muestra mensaje de éxito
      alert("Mensaje enviado correctamente");
      this.reset(); // Limpia los campos del formulario
    })
    .catch(err => {
      // Captura cualquier error en la petición o en la respuesta
      console.error("Error enviando mensaje:", err);
      alert("Hubo un error al enviar tu mensaje");
    });
});
