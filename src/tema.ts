export const c = {
  tinta: '#1D1A39', suave: '#5F5C7E', linea: '#DDE1F2', fondo: '#EEF2FF', blanco: '#FFFFFF',
  marca: '#4B32D6', ok: '#007F5C', okFondo: '#D3F5E8', alerta: '#C22F1F', alertaFondo: '#FFE3DE', sol: '#FFC933', solFondo: '#FFF1C7',
};
export const f = { titulo: 'Baloo2_800ExtraBold', sub: 'Baloo2_700Bold', texto: 'Nunito_600SemiBold', fuerte: 'Nunito_800ExtraBold' };

// Cada niño elige su color: tiñe todo su panel.
export const colores: Record<string, { fuerte: string; claro: string; nombre: string }> = {
  mora: { fuerte: '#6A3DE8', claro: '#EAE2FF', nombre: 'Mora' },
  menta: { fuerte: '#00805F', claro: '#D0F5E7', nombre: 'Menta' },
  coral: { fuerte: '#D83A2C', claro: '#FFE1DD', nombre: 'Coral' },
  cielo: { fuerte: '#0070C4', claro: '#D9EEFF', nombre: 'Cielo' },
  mango: { fuerte: '#B85C00', claro: '#FFE9CC', nombre: 'Mango' },
  frambuesa: { fuerte: '#C9226B', claro: '#FFDEEC', nombre: 'Frambuesa' },
};
export const colorDe = (k?: string) => colores[k ?? 'mora'] ?? colores.mora;

export const caras = ['🦊', '🦖', '🦄', '🐼', '🐯', '🐸', '🐙', '🦁', '🐨', '🚀', '⚽', '🌈'];
export const ideasTareas = [
  ['🛏️', 'Hacer la cama'], ['🦷', 'Lavarse los dientes'], ['🚿', 'Ducharse'], ['🍽️', 'Lavar los platos'], ['📚', 'Leer 20 minutos'],
  ['🧸', 'Ordenar la pieza'], ['🗑️', 'Sacar la basura'], ['🐶', 'Dar comida a la mascota'], ['👕', 'Guardar la ropa'], ['🌱', 'Regar las plantas'],
] as const;
export const ideasRecompensas = [
  ['🛝', 'Ir al parque'], ['🍦', 'Un helado'], ['🎮', '1 hora de videojuegos'], ['🎬', 'Noche de película'], ['🍕', 'Elegir la comida'],
  ['🏊', 'Ir a la piscina'], ['🌙', 'Dormir más tarde'], ['🧁', 'Cocinar algo rico'],
] as const;
export const emojisTarea = ['⭐', '🛏️', '🦷', '🚿', '🍽️', '📚', '🧸', '🗑️', '🐶', '👕', '🌱', '🧹', '✏️', '🎹', '⚽', '🥗'];
export const emojisRecompensa = ['🎁', '🛝', '🍦', '🎮', '🎬', '🍕', '🏊', '🌙', '🧁', '🚲', '🎡', '📱', '⚽', '🧩', '💵', '🏖️'];
