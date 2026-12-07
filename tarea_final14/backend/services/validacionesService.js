
//  Funciones stateless - validaciones

// Placas
function validarFormatoPlaca(placa) {
  const patron = /^[A-Z]{3}-?\d{3}$/i;
  return patron.test((placa || '').trim());
}

// DNI peruano: exactamente 8 digitos numericos.
function validarDNI(dni) {
  const patron = /^\d{8}$/;
  return patron.test((dni || '').trim());
}

// Nombre: solo letras (con tildes y ñ) y un espacio entre palabras.
function validarNombre(nombre) {
  const patron = /^[A-Za-zÁÉÍÓÚÜáéíóúüÑñ]+( [A-Za-zÁÉÍÓÚÜáéíóúüÑñ]+)*$/;
  return patron.test((nombre || '').trim());
}

// Licencia de conducir: 1 letra + 8 digitos (ej. Q12345678).
function validarLicencia(licencia) {
  const patron = /^[A-Z]\d{8}$/i;
  return patron.test((licencia || '').trim());
}

// Nombre de usuario: de 4 a 20 letras, numeros o guion bajo.
function validarUsuario(usuario) {
  const patron = /^[A-Za-z0-9_]{4,20}$/;
  return patron.test((usuario || '').trim());
}

// Contrasena: minimo 8 caracteres, con al menos una letra y un numero.
function validarPassword(password) {
  const patron = /^(?=.*[A-Za-z])(?=.*\d).{8,64}$/;
  return patron.test(password || '');
}

// Normaliza la placa si "abc123" y "ABC-123" se guardan igual y no se registran dos veces.
function normalizarPlaca(placa) {
  const limpia = (placa || '').trim().toUpperCase().replace('-', '');
  return `${limpia.slice(0, 3)}-${limpia.slice(3)}`;
}

module.exports = {
  validarFormatoPlaca,
  validarDNI,
  validarNombre,
  validarLicencia,
  validarUsuario,
  validarPassword,
  normalizarPlaca,
};
