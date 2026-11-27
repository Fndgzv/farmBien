import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, TemplateRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { catchError, EMPTY, expand, finalize, map, of, takeUntil } from 'rxjs';
import Swal from 'sweetalert2';
import { FiltroLimpiableComponent } from '../../components/filtro-limpiable/filtro-limpiable.component';
import {
  DetalleReceta,
  DireccionRecetas,
  FilaReceta,
  FiltrosRecetas,
  MedicamentoReceta,
  OrdenRecetas,
  RespuestaDetalleReceta,
} from '../../models/receta.model';
import { Farmacia, FarmaciaService } from '../../services/farmacia.service';
import { RecetasService } from '../../services/recetas.service';
import { buildImgUrl } from '../../shared/img-url';
import { obtenerFarmaciaGuardada } from '../../shared/utils/farmacia-activa';
import {
  construirHtmlImpresionReceta,
  construirResumenSignosVitales,
  renderizarHtmlImpresion,
} from '../../shared/utils/receta-print';

const ZONA = 'America/Mexico_City';
const opcionesFecha: Intl.DateTimeFormatOptions = {
  timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit',
};
const fechaCorta = new Intl.DateTimeFormat('es-MX', opcionesFecha);
const fechaHora = new Intl.DateTimeFormat('es-MX', {
  ...opcionesFecha, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const fechaIso = new Intl.DateTimeFormat('sv-SE', opcionesFecha);

@Component({
  selector: 'app-reporte-recetas',
  standalone: true,
  imports: [CommonModule, FormsModule, MatDialogModule, FiltroLimpiableComponent],
  templateUrl: './reporte-recetas.component.html',
  styleUrl: './reporte-recetas.component.css',
})
export class ReporteRecetasComponent implements OnInit {
  private readonly recetas = inject(RecetasService);
  private readonly farmaciasService = inject(FarmaciaService);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);

  readonly columnas: { key: OrdenRecetas; titulo: string }[] = [
    { key: 'fecha', titulo: 'Fecha y hora' },
    { key: 'farmacia', titulo: 'Farmacia' },
    { key: 'medico', titulo: 'Médico' },
    { key: 'paciente', titulo: 'Paciente' },
    { key: 'medicamentosTotal', titulo: 'Medicamentos' },
  ];
  readonly limites = [20, 50, 100];
  farmacias: Farmacia[] | null = null;
  errorFarmacias = '';
  filtros = this.filtrosIniciales();
  private filtrosAplicados = { ...this.filtros };
  sort: OrdenRecetas = 'fecha';
  dir: DireccionRecetas = 'desc';
  page = 1;
  limit = 20;
  total = 0;
  filas: FilaReceta[] = [];
  cargando = true;
  errorListado = '';
  detalle: RespuestaDetalleReceta | null = null;
  signosDetalle: string[] = [];
  errorDetalle = '';

  get totalPaginas(): number {
    return Math.max(1, Math.ceil(this.total / this.limit));
  }

  get rangoInvalido(): boolean {
    const { fechaIni, fechaFin } = this.filtros;
    return !!fechaIni && !!fechaFin && fechaIni > fechaFin;
  }

  get farmaciaSinCatalogo(): boolean {
    return !!this.filtros.farmaciaId && !this.farmacias?.some((f) => f._id === this.filtros.farmaciaId);
  }

  ngOnInit(): void {
    this.farmaciasService.obtenerFarmacias().pipe(
      catchError(() => {
        this.errorFarmacias = 'No se pudo cargar el catálogo de farmacias.';
        return of([]);
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((farmacias) => {
      this.farmacias = farmacias.filter((f) => !!f._id)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      this.filtros.farmaciaId = obtenerFarmaciaGuardada()?.id || '';
      this.cargando = false;
      this.buscar();
    });
  }

  buscar(): void {
    if (this.cargando || this.rangoInvalido) return;
    this.filtrosAplicados = { ...this.filtros };
    this.cargar(1);
  }

  limpiarFiltro(campo: keyof FiltrosRecetas): void {
    this.filtros[campo] = '';
    this.buscar();
  }

  limpiar(): void {
    this.filtros = this.filtrosIniciales();
    this.buscar();
  }

  ordenar(columna: OrdenRecetas): void {
    this.dir = this.sort === columna && this.dir === 'asc' ? 'desc' : 'asc';
    this.sort = columna;
    this.cargar(1);
  }

  cambiarLimite(limit: number): void {
    this.limit = limit;
    this.cargar(1);
  }

  irPagina(page: number): void {
    if (page >= 1 && page <= this.totalPaginas && page !== this.page) this.cargar(page);
  }

  private cargar(page: number): void {
    this.cargando = true;
    this.errorListado = '';
    const consultar = (pagina: number) => this.recetas
      .listarReporte(this.filtrosAplicados, { sort: this.sort, dir: this.dir }, { page: pagina, limit: this.limit })
      .pipe(map((resultado) => ({ ...resultado, pagina })));

    consultar(page).pipe(
      expand(({ total, pagina }) => {
        const ultima = Math.max(1, Math.ceil(total / this.limit));
        return pagina > ultima ? consultar(ultima) : EMPTY;
      }),
      takeUntilDestroyed(this.destroyRef),
      finalize(() => { this.cargando = false; }),
    )
      .subscribe({
        next: ({ rows, total, pagina }) => {
          this.filas = rows;
          this.total = total;
          this.page = pagina;
        },
        error: (err) => {
          this.filas = [];
          this.total = 0;
          this.page = 1;
          this.errorListado = err?.error?.msg || err?.error?.mensaje || 'No se pudo consultar el reporte.';
        },
      });
  }

  verDetalle(fila: FilaReceta, plantilla: TemplateRef<unknown>): void {
    this.detalle = null;
    this.signosDetalle = [];
    this.errorDetalle = '';
    const dialogo = this.dialog.open(plantilla, { width: '950px', maxWidth: '95vw', autoFocus: 'dialog' });

    this.recetas.obtenerDetalleReporte(fila._id)
      .pipe(takeUntil(dialogo.beforeClosed()), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (detalle) => {
          this.detalle = detalle;
          this.signosDetalle = construirResumenSignosVitales(detalle.signosVitales);
        },
        error: (err) => {
          this.errorDetalle = err?.error?.msg || err?.error?.mensaje || 'No se pudo consultar la receta.';
        },
      });
  }

  imprimir(detalle: RespuestaDetalleReceta): void {
    const { receta, signosVitales } = detalle;
    const { medicoId, farmaciaId } = receta;
    const data = {
      medicoNombre: medicoId?.nombre || '',
      medicoTitulo: medicoId?.titulo || '',
      medicoEscuela: medicoId?.escuela || '',
      logoEscuelaUrl: medicoId?.logoescuela ? buildImgUrl(medicoId.logoescuela) : '',
      cedula: medicoId?.cedulaProfesional || '',
      pacienteNombre: this.nombrePaciente(receta),
      fecha: this.formatearFecha(receta.fecha, false),
      citaSeguimiento: this.formatearFecha(receta.citaSeguimiento, false),
      diagnosticos: receta.diagnosticos || [],
      edad: this.edadEnReceta(receta),
      alergias: receta.alergias?.join(', '),
      signosVitales: construirResumenSignosVitales(signosVitales),
      recomendaciones: receta.indicacionesGenerales || receta.observaciones,
      direccion: farmaciaId?.direccion,
      telefono: farmaciaId?.telefono,
      folio: receta.folio,
      cancelada: receta.estado === 'cancelada',
      medicamentos: (receta.medicamentos || []).map((m) => ({
        nombre: this.nombreMedicamento(m),
        dosis: m.dosis || '',
        via: this.viaMedicamento(m),
        frecuencia: m.frecuencia || '',
        duracion: m.duracion || '',
        cantidad: m.cantidad,
        indicaciones: m.indicaciones,
      })),
    };

    try {
      renderizarHtmlImpresion(construirHtmlImpresionReceta(data));
    } catch {
      Swal.fire('Aviso', 'No se pudo abrir la ventana de impresión. Revisa el bloqueador de ventanas emergentes.', 'warning');
    }
  }

  valorColumna(fila: FilaReceta, key: OrdenRecetas): string | number {
    if (key === 'fecha') return this.formatearFecha(fila.fecha) || '—';
    const valor = fila[key];
    return valor === '' ? '—' : valor ?? '—';
  }

  formatearFecha(valor?: string, conHora = true): string {
    const fecha = valor ? new Date(valor) : null;
    return fecha && !Number.isNaN(fecha.getTime()) ? (conHora ? fechaHora : fechaCorta).format(fecha) : '';
  }

  nombrePaciente(receta: DetalleReceta): string {
    const paciente = receta.pacienteId;
    return [paciente?.nombre, paciente?.apPaterno, paciente?.apMaterno].filter(Boolean).join(' ');
  }

  nombreMedicamento(m: MedicamentoReceta): string {
    return m.nombreLibre || m.productoId?.nombre || 'Medicamento sin nombre';
  }

  viaMedicamento(m: MedicamentoReceta): string {
    return m.via === 'OTRA' && m.viaOtra ? `OTRA: ${m.viaOtra}` : m.via;
  }

  private filtrosIniciales(): FiltrosRecetas {
    const hoy = fechaIso.format(new Date());
    return {
      farmaciaId: obtenerFarmaciaGuardada()?.id || '',
      fechaIni: `${hoy.slice(0, 7)}-01`,
      fechaFin: hoy,
      medico: '',
      paciente: '',
    };
  }

  private edadEnReceta(receta: DetalleReceta): string {
    const nacimiento = receta.pacienteId?.datosGenerales?.fechaNacimiento?.slice(0, 10);
    const fecha = new Date(receta.fecha);
    if (!nacimiento || Number.isNaN(fecha.getTime())) return '';

    const [anio, mes, dia] = fechaIso.format(fecha).split('-').map(Number);
    const [anioNac, mesNac, diaNac] = nacimiento.split('-').map(Number);
    const meses = (anio - anioNac) * 12 + mes - mesNac - Number(dia < diaNac);
    if (!Number.isSafeInteger(meses) || meses < 0) return '';
    if (meses < 12) return meses === 1 ? '1 mes' : `${meses} meses`;
    const anios = Math.floor(meses / 12);
    return anios === 1 ? '1 año' : `${anios} años`;
  }
}
