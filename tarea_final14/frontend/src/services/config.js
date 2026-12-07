// Dirección del back-end (API REST y WebSockets).
// En desarrollo no hace falta configurar nada: se usa http://localhost:3000.
// Al desplegar, se define VITE_API_URL en el servicio de hosting (por ejemplo Netlify)
// con la URL pública del back-end, sin "/api" al final.
// Vite reemplaza import.meta.env.VITE_API_URL por su valor al construir (npm run build).
export const URL_BACKEND = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');
