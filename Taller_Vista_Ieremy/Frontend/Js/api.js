// Importa la función que crea la tarjeta visual  de cada Pokémon desde otro módulo
import { crearCardPokemon } from "./template.js";

// Espera a que el contenido HTML esté completamente cargado antes de ejecutar el script
document.addEventListener("DOMContentLoaded", async () => {
  // Contenedor donde se mostrarán las tarjetas de Pokémon
  const container = document.getElementById("pokemons");

  // Configuración de paginación 
  const limit = 12; // Número de Pokémon por página
  const total = 120; // Total de Pokémon a mostrar 
  const totalPaginas = Math.ceil(total / limit); // Calcula cuántas páginas se necesitan
  let paginaActual = 1; // Página inicial

  // Obtener lista de Pokémon desde la API pública
  async function obtenerPokemons(offset = 0, limit = 12) {
    // Llamada a la API pública de Pokémon con límite y desplazamiento (offset)
    const res = await fetch(`https://pokeapi.co/api/v2/pokemon?offset=${offset}&limit=${limit}`);
    const data = await res.json();

    // Para cada Pokémon en la lista, se realiza otra petición para obtener sus detalles completos
    const detalles = await Promise.all(
      data.results.map(p => fetch(p.url).then(r => r.json()))
    );

    // Retorna un arreglo con la información detallada de cada Pokémon
    return detalles;
  }

  // Funcion que renderiza los Pokémon en pantalla 
  function renderPokemons(pokemons) {
    // Limpia el contenedor y agrega el HTML de todas las tarjetas generadas
    container.innerHTML = pokemons.map(p => crearCardPokemon(p)).join("");
  }

  // Funciona para mostrar una página específica 
  async function mostrarPagina(pagina) {
    // Calcula el desplazamiento (offset) según la página actual
    const offset = (pagina - 1) * limit;

    // Obtiene los Pokémon correspondientes a esa página
    const pokemons = await obtenerPokemons(offset, limit);

    // Muestra las tarjetas en pantalla
    renderPokemons(pokemons);

    // Actualiza el texto del indicador de página
    document.getElementById("paginaActual").textContent = `Página ${pagina} de ${totalPaginas}`;
  }

  //  Crear y configurar controles de paginación 
  const paginacion = document.createElement("div"); // Crea un contenedor para los botones
  paginacion.classList.add("paginacion"); // Agrega clase para estilos CSS

  // Define el contenido HTML de los botones e indicador de página
  paginacion.innerHTML = `
    <button id="anterior">Anterior</button>
    <span id="paginaActual"></span>
    <button id="siguiente">Siguiente</button>
  `;

  // Inserta la barra de paginación justo después del contenedor de Pokémon
  container.insertAdjacentElement("afterend", paginacion);

  //  Evento botón "Anterior" 
  document.getElementById("anterior").addEventListener("click", () => {
    // Si no estamos en la primera página, retrocede una
    if (paginaActual > 1) {
      paginaActual--;
      mostrarPagina(paginaActual);
    }
  });

  // Evento botón "Siguiente" 
  document.getElementById("siguiente").addEventListener("click", () => {
    // Si no estamos en la última página, avanza una
    if (paginaActual < totalPaginas) {
      paginaActual++;
      mostrarPagina(paginaActual);
    }
  });

  //  Cargar automáticamente la primera página 
  mostrarPagina(paginaActual);
});
