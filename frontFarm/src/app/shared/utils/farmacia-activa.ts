interface FarmaciaGuardada {
  id: string;
  nombre?: string;
}

function leerValorGuardado(clave: string): unknown {
  const valor = localStorage.getItem(clave)?.trim();
  if (!valor || (!valor.startsWith('{') && !valor.startsWith('"'))) return valor;
  try {
    return JSON.parse(valor);
  } catch {
    return null;
  }
}

function comoFarmacia(valor: unknown): FarmaciaGuardada | null {
  const datos = typeof valor === 'object' && valor !== null
    ? valor as { _id?: unknown; id?: unknown; nombre?: unknown }
    : null;
  const candidato = datos ? datos._id ?? datos.id : valor;
  if (typeof candidato !== 'string' || !/^[a-f\d]{24}$/i.test(candidato.trim())) return null;
  return {
    id: candidato.trim().toLowerCase(),
    nombre: typeof datos?.nombre === 'string' ? datos.nombre.trim() : undefined,
  };
}

export function obtenerFarmaciaGuardada(): FarmaciaGuardada | null {
  const activa = comoFarmacia(leerValorGuardado('user_farmacia')) ??
    comoFarmacia(leerValorGuardado('farmaciaActivaId'));
  if (activa) return activa;

  const usuario = leerValorGuardado('usuario');
  return usuario && typeof usuario === 'object' && 'farmacia' in usuario
    ? comoFarmacia(usuario.farmacia)
    : null;
}
