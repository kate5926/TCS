// Validación front-end y back-end

export const PATRONES = {
  // Solo letras (incluye tildes y ñ) separadas por un espacio simple.
  nombre: /^[A-Za-zÁÉÍÓÚÜáéíóúüÑñ]+( [A-Za-zÁÉÍÓÚÜáéíóúüÑñ]+)*$/,
  // DNI peruano: exactamente 8 digitos.
  dni: /^\d{8}$/,
  // Licencia de conducir peruana: 1 letra + 8 digitos (ej. Q12345678).
  licencia: /^[A-Z]\d{8}$/i,
  // Placa: 3 letras + guion opcional + 3 digitos (ej. ABC-123).
  placa: /^[A-Z]{3}-?\d{3}$/i,
  // Usuario: de 4 a 20 letras, numeros o guion bajo.
  usuario: /^[A-Za-z0-9_]{4,20}$/,
  // Contrasena: minimo 8 caracteres, con al menos una letra y un numero.
  password: /^(?=.*[A-Za-z])(?=.*\d).{8,64}$/,
};

// Misma normalizacion que el backend: "abc123" -> "ABC-123".
export function normalizarPlaca(placa) {
  const limpia = (placa || '').trim().toUpperCase().replace('-', '');
  return `${limpia.slice(0, 3)}-${limpia.slice(3)}`;
}

export function validarCampo(campo, valor) {
  const texto = (valor || '').trim();
  if (!texto) return 'validacion.requerido';
  if (!PATRONES[campo].test(texto)) return `validacion.${campo}`;
  return '';
}

// Valida todos los campos indicados y devuelve { campo: claveError }.
export function validarFormulario(form, campos) {
  const errores = {};
  for (const [campo, regla] of Object.entries(campos)) {
    errores[campo] = validarCampo(regla, form[campo]);
  }
  return errores;
}

export function hayErrores(errores) {
  return Object.values(errores).some(Boolean);
}
