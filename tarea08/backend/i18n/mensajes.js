// Internacionalizacion del BACKEND.
// Los servicios lanzan errores con un CODIGO (ej. 'DNI_INVALIDO'), no con
// un texto fijo. El controlador traduce ese codigo al idioma que pidio el
// navegador en el header Accept-Language.

const IDIOMAS = ['es', 'en', 'pt'];

const MENSAJES = {
  es: {
    PLACA_REQUERIDA: 'La placa y la categoría son obligatorias',
    PLACA_INVALIDA: 'Formato de placa inválido (esperado: ABC-123)',
    CATEGORIA_INVALIDA: "La categoría debe ser 'tracto' o 'carreta'",
    PLACA_DUPLICADA: 'Ya existe una placa registrada con el número {placa}',
    PLACA_NO_EXISTE: 'La placa {id} no existe',
    CONDUCTOR_REQUERIDO: 'El nombre, el DNI y la licencia son obligatorios',
    NOMBRE_INVALIDO: 'Nombre inválido (solo letras y espacios)',
    DNI_INVALIDO: 'DNI inválido (debe tener 8 dígitos)',
    LICENCIA_INVALIDA: 'Licencia inválida (1 letra + 8 dígitos)',
    DNI_DUPLICADO: 'Ya existe un conductor registrado con el DNI {dni}',
    CONDUCTOR_NO_EXISTE: 'El conductor {id} no existe',
    REGISTRO_BLOQUEADO: 'Otro usuario está editando este registro. Inténtalo cuando termine.',
    ERROR_INTERNO: 'Error interno del servidor',
  },
  en: {
    PLACA_REQUERIDA: 'Plate and category are required',
    PLACA_INVALIDA: 'Invalid plate format (expected: ABC-123)',
    CATEGORIA_INVALIDA: "Category must be 'tracto' or 'carreta'",
    PLACA_DUPLICADA: 'A plate with number {placa} is already registered',
    PLACA_NO_EXISTE: 'Plate {id} does not exist',
    CONDUCTOR_REQUERIDO: 'Name, ID number and license are required',
    NOMBRE_INVALIDO: 'Invalid name (letters and spaces only)',
    DNI_INVALIDO: 'Invalid ID number (must have 8 digits)',
    LICENCIA_INVALIDA: 'Invalid license (1 letter + 8 digits)',
    DNI_DUPLICADO: 'A driver with ID number {dni} is already registered',
    CONDUCTOR_NO_EXISTE: 'Driver {id} does not exist',
    REGISTRO_BLOQUEADO: 'Another user is editing this record. Try again when they finish.',
    ERROR_INTERNO: 'Internal server error',
  },
  pt: {
    PLACA_REQUERIDA: 'A placa e a categoria são obrigatórias',
    PLACA_INVALIDA: 'Formato de placa inválido (esperado: ABC-123)',
    CATEGORIA_INVALIDA: "A categoria deve ser 'tracto' ou 'carreta'",
    PLACA_DUPLICADA: 'Já existe uma placa cadastrada com o número {placa}',
    PLACA_NO_EXISTE: 'A placa {id} não existe',
    CONDUCTOR_REQUERIDO: 'O nome, o documento e a CNH são obrigatórios',
    NOMBRE_INVALIDO: 'Nome inválido (apenas letras e espaços)',
    DNI_INVALIDO: 'Documento inválido (deve ter 8 dígitos)',
    LICENCIA_INVALIDA: 'CNH inválida (1 letra + 8 dígitos)',
    DNI_DUPLICADO: 'Já existe um motorista cadastrado com o documento {dni}',
    CONDUCTOR_NO_EXISTE: 'O motorista {id} não existe',
    REGISTRO_BLOQUEADO: 'Outro usuário está editando este registro. Tente quando ele terminar.',
    ERROR_INTERNO: 'Erro interno do servidor',
  },
};

// Devuelve el texto del codigo en el idioma pedido, reemplazando {param}.
function traducir(idioma, codigo, params = {}) {
  const diccionario = MENSAJES[idioma] || MENSAJES.es;
  const texto = diccionario[codigo] || MENSAJES.es[codigo] || codigo;
  return texto.replace(/\{(\w+)\}/g, (_, clave) => params[clave] ?? `{${clave}}`);
}

module.exports = { IDIOMAS, traducir };
