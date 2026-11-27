export type EstadoReceta = 'activa' | 'cancelada';
export type OrdenRecetas = 'fecha' | 'farmacia' | 'medico' | 'paciente' | 'medicamentosTotal';
export type DireccionRecetas = 'asc' | 'desc';

export interface FiltrosRecetas {
  farmaciaId: string;
  fechaIni: string;
  fechaFin: string;
  medico: string;
  paciente: string;
}

export interface FilaReceta {
  _id: string;
  fecha: string;
  farmacia?: string;
  medico?: string;
  paciente?: string;
  medicamentosTotal: number;
}

export interface ReporteRecetas {
  rows: FilaReceta[];
  total: number;
}

interface ReferenciaReceta {
  _id: string;
  nombre: string;
}

export interface MedicamentoReceta {
  productoId?: (ReferenciaReceta & { categoria?: string }) | null;
  nombreLibre?: string;
  dosis?: string;
  via: string;
  viaOtra?: string;
  frecuencia?: string;
  duracion?: string;
  cantidad?: number;
  indicaciones?: string;
  esControlado?: boolean;
}

export type SignosVitalesReceta = Partial<Record<
  'pesoKg' | 'tallaCm' | 'imc' | 'presionSis' | 'presionDia' |
  'temperatura' | 'fc' | 'fr' | 'spo2' | 'glucosaCapilar',
  number | string | null
>>;

export interface DetalleReceta {
  _id: string;
  fecha: string;
  folio?: string;
  estado: EstadoReceta;
  pacienteId: (ReferenciaReceta & {
    apPaterno?: string;
    apMaterno?: string;
    datosGenerales?: { fechaNacimiento?: string };
  }) | null;
  medicoId: (ReferenciaReceta & {
    titulo?: string;
    cedulaProfesional?: string;
    escuela?: string;
    logoescuela?: string;
  }) | null;
  farmaciaId: (ReferenciaReceta & { direccion?: string; telefono?: string }) | null;
  diagnosticos?: string[];
  alergias?: string[];
  observaciones?: string;
  medicamentos?: MedicamentoReceta[];
  indicacionesGenerales?: string;
  citaSeguimiento?: string;
  fichaConsultorioId?: string;
  ventaId?: string;
  creadaPor?: ReferenciaReceta | null;
  canceladaPor?: ReferenciaReceta | null;
  motivoCancelacion?: string;
  fechaCancelacion?: string;
}

export interface RespuestaDetalleReceta {
  receta: DetalleReceta;
  signosVitales: SignosVitalesReceta | null;
}
