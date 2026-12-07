// WEB WORKER: lee y valida el archivo CSV de placas en un hilo aparte.
// La pagina sigue respondiendo (se puede escribir, hacer clic, animar)
// aunque el archivo tenga decenas de miles de filas.
// Reutiliza las MISMAS reglas de validacion que los formularios.
import { PATRONES, normalizarPlaca } from '../utils/validaciones.js';

const CATEGORIAS = ['tracto', 'carreta'];
const AVISAR_CADA = 2000; // filas entre cada mensaje de progreso

// Separa una linea en columnas. Acepta coma o punto y coma, y valores entre comillas.
function separar(linea, separador) {
  const columnas = [];
  let actual = '';
  let entreComillas = false;
  for (const c of linea) {
    if (c === '"') entreComillas = !entreComillas;
    else if (c === separador && !entreComillas) { columnas.push(actual); actual = ''; }
    else actual += c;
  }
  columnas.push(actual);
  return columnas.map((v) => v.trim());
}

// Revisa una fila y devuelve su estado:
//  valida · invalida (con el motivo) · repetida (otra vez en el archivo) · existe (ya registrada)
function revisarFila(columnas, vistas, existentes) {
  const [placaOriginal = '', categoriaOriginal = ''] = columnas;
  const categoria = categoriaOriginal.toLowerCase();

  if (!placaOriginal) return { estado: 'invalida', motivo: 'validacion.requerido' };
  if (!PATRONES.placa.test(placaOriginal)) return { estado: 'invalida', motivo: 'validacion.placa' };
  if (!CATEGORIAS.includes(categoria)) return { estado: 'invalida', motivo: 'validacion.categoria' };

  const placa = normalizarPlaca(placaOriginal);
  if (existentes.has(placa)) return { estado: 'existe', placa, categoria, motivo: 'importar.motivo.existe' };
  if (vistas.has(placa)) return { estado: 'repetida', placa, categoria, motivo: 'importar.motivo.repetida' };
  vistas.add(placa);
  return { estado: 'valida', placa, categoria };
}

self.onmessage = async ({ data }) => {
  const inicio = performance.now();
  try {
    // 1. Leer el archivo (tambien dentro del worker).
    const texto = await data.archivo.text();
    const lineas = texto.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
    if (!lineas.length) throw new Error('importar.errorVacio');

    // 2. Detectar el separador y si la primera fila es el encabezado.
    const separador = lineas[0].includes(';') ? ';' : ',';
    const tieneEncabezado = /placa/i.test(lineas[0]);
    const datos = tieneEncabezado ? lineas.slice(1) : lineas;

    // 3. Validar cada fila.
    const existentes = new Set(data.existentes);
    const vistas = new Set();
    const filas = [];
    const resumen = { total: datos.length, valida: 0, invalida: 0, repetida: 0, existe: 0 };

    datos.forEach((linea, i) => {
      const columnas = separar(linea, separador);
      const fila = {
        numero: i + (tieneEncabezado ? 2 : 1), // numero de linea en el archivo
        original: columnas.slice(0, 2).join(' · '),
        ...revisarFila(columnas, vistas, existentes),
      };
      resumen[fila.estado]++;
      filas.push(fila);
      if ((i + 1) % AVISAR_CADA === 0) {
        self.postMessage({ tipo: 'progreso', procesadas: i + 1, total: datos.length });
      }
    });

    self.postMessage({
      tipo: 'resultado',
      filas,
      resumen,
      milisegundos: Math.round(performance.now() - inicio),
    });
  } catch (e) {
    self.postMessage({ tipo: 'error', clave: e.message.startsWith('importar.') ? e.message : 'importar.errorLectura' });
  }
};
