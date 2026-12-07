// Utilidades para llamadas asincronas.

// Ejecuta tareas asincronas (funciones que devuelven una promesa) con un
// maximo de "limite" peticiones en curso a la vez. Asi no se envian cientos
// de peticiones de golpe, pero tampoco se espera una por una.
// - alAvanzar(hechas, total, resultado) se llama al terminar cada tarea.
// - senal: AbortSignal para detener el proceso (las que faltan no se envian).
// Devuelve un arreglo con { ok, valor } o { ok: false, error } por tarea.
export async function ejecutarConLimite(tareas, limite, { alAvanzar, senal } = {}) {
  const resultados = new Array(tareas.length);
  let siguiente = 0;
  let hechas = 0;

  async function trabajador() {
    while (siguiente < tareas.length && !senal?.aborted) {
      const i = siguiente++;
      try {
        resultados[i] = { ok: true, valor: await tareas[i]() };
      } catch (error) {
        resultados[i] = { ok: false, error };
      }
      hechas++;
      alAvanzar?.(hechas, tareas.length, resultados[i]);
    }
  }

  const cantidad = Math.min(limite, tareas.length);
  await Promise.all(Array.from({ length: cantidad }, trabajador));
  return resultados;
}
