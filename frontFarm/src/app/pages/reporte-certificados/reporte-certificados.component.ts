import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { catchError, EMPTY, expand, finalize, of } from 'rxjs';
import { FiltroLimpiableComponent } from '../../components/filtro-limpiable/filtro-limpiable.component';
import {
  CertificadoMedicoComponent,
  CertificadoMedicoDialogData,
} from '../../components/certificado-medico/certificado-medico.component';
import { formatoFechaCertificado } from '../../models/certificado-medico.model';
import {
  CertificadosMedicosFiltros,
  CertificadosMedicosService,
  FilaCertificadoMedico,
  OrdenReporteCertificados,
} from '../../services/certificados-medicos.service';
import { Farmacia, FarmaciaService } from '../../services/farmacia.service';
import { obtenerFarmaciaGuardada } from '../../shared/utils/farmacia-activa';

type Filtros = Required<Pick<CertificadosMedicosFiltros,
  'farmacia' | 'medicoNombre' | 'nombre' | 'domicilio' | 'edad' |
  'fechaRevisionDesde' | 'fechaRevisionHasta' | 'fechaNacimientoDesde' | 'fechaNacimientoHasta'
>>;

@Component({
  selector: 'app-reporte-certificados',
  standalone: true,
  imports: [CommonModule, FormsModule, MatDialogModule, FiltroLimpiableComponent],
  templateUrl: './reporte-certificados.component.html',
  styleUrl: './reporte-certificados.component.css',
})
export class ReporteCertificadosComponent implements OnInit {
  private readonly api = inject(CertificadosMedicosService);
  private readonly farmaciaService = inject(FarmaciaService);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);

  readonly columnas: { key: OrdenReporteCertificados; titulo: string }[] = [
    { key: 'farmacia', titulo: 'Farmacia' },
    { key: 'medico', titulo: 'Médico' },
    { key: 'fechaRevision', titulo: 'Fecha de revisión' },
    { key: 'nombre', titulo: 'Nombre' },
    { key: 'fechaNacimiento', titulo: 'Fecha de nacimiento' },
    { key: 'edad', titulo: 'Edad' },
    { key: 'domicilio', titulo: 'Domicilio' },
  ];

  private readonly limite = 20;
  farmacias: Pick<Farmacia, '_id' | 'nombre'>[] | null = null;
  filtros = this.filtrosIniciales();
  private filtrosAplicados = { ...this.filtros };
  filas: FilaCertificadoMedico[] = [];
  sortBy: OrdenReporteCertificados = 'fechaRevision';
  sortDir: 'asc' | 'desc' = 'desc';
  pagina = 1;
  totalPaginas = 1;
  total = 0;
  cargando = true;
  errorCatalogo = '';
  errorListado = '';

  get errorFiltros(): string {
    const f = this.filtros;
    if (f.fechaRevisionDesde && f.fechaRevisionHasta && f.fechaRevisionDesde > f.fechaRevisionHasta) {
      return 'La fecha inicial de revisión debe ser anterior o igual a la final.';
    }
    if (f.fechaNacimientoDesde && f.fechaNacimientoHasta && f.fechaNacimientoDesde > f.fechaNacimientoHasta) {
      return 'La fecha inicial de nacimiento debe ser anterior o igual a la final.';
    }
    if (f.edad != null && (!Number.isFinite(f.edad) || f.edad < 0 || f.edad > 150)) {
      return 'La edad debe estar entre 0 y 150 años.';
    }
    return '';
  }

  ngOnInit(): void {
    this.farmaciaService.obtenerFarmacias().pipe(
      catchError(() => {
        this.errorCatalogo = 'No se pudo cargar el catálogo de farmacias.';
        return of([]);
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(farmacias => {
      this.farmacias = farmacias.filter(f => !!f._id).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      this.cargando = false;
      this.limpiar();
    });
  }

  buscar(): void {
    if (this.cargando || this.errorFiltros) return;
    this.filtrosAplicados = { ...this.filtros };
    this.cargar(1);
  }

  limpiarFiltro(campo: keyof Filtros): void {
    if (campo === 'edad') this.filtros.edad = null;
    else this.filtros[campo] = '';
    this.buscar();
  }

  limpiar(): void {
    this.filtros = this.filtrosIniciales();
    const farmacia = obtenerFarmaciaGuardada();
    if (farmacia && this.farmacias) {
      this.filtros.farmacia = farmacia.id;
      if (!this.farmacias.some(f => f._id === farmacia.id)) {
        this.farmacias = [{ _id: farmacia.id, nombre: farmacia.nombre || 'Farmacia activa' }, ...this.farmacias];
      }
    }
    this.buscar();
  }

  ordenar(columna: OrdenReporteCertificados): void {
    if (this.cargando) return;
    this.sortDir = this.sortBy === columna && this.sortDir === 'asc' ? 'desc' : 'asc';
    this.sortBy = columna;
    this.cargar(1);
  }

  irPagina(pagina: number): void {
    if (!this.cargando && pagina >= 1 && pagina <= this.totalPaginas && pagina !== this.pagina) {
      this.cargar(pagina);
    }
  }

  verDetalle(fila: FilaCertificadoMedico): void {
    const data: CertificadoMedicoDialogData = {
      origen: 'reporte-certificados', modo: 'consulta', certificadoId: fila._id,
    };
    this.dialog.open(CertificadoMedicoComponent, {
      data,
      width: '95vw',
      maxWidth: '1050px',
      height: '95vh',
      maxHeight: '95vh',
      panelClass: 'certificado-medico-dialog',
      autoFocus: 'dialog',
      ariaLabel: 'Detalle del certificado médico',
    });
  }

  valorColumna(fila: FilaCertificadoMedico, key: OrdenReporteCertificados): string | number {
    if (key === 'farmacia' || key === 'medico') return fila[key]?.nombre || '—';
    if (key === 'fechaRevision' || key === 'fechaNacimiento') return formatoFechaCertificado(fila[key]) || '—';
    if (key === 'edad') return fila.edad ?? '—';
    return fila[key] || '—';
  }

  private cargar(page: number): void {
    this.cargando = true;
    this.errorListado = '';
    const consultar = (pagina: number) => this.api.obtenerReporte({
      ...this.filtrosAplicados, page: pagina, limit: this.limite, sortBy: this.sortBy, sortDir: this.sortDir,
    });

    consultar(page).pipe(
      expand(({ paginacion }) => paginacion.page > paginacion.totalPages ? consultar(paginacion.totalPages) : EMPTY),
      takeUntilDestroyed(this.destroyRef),
      finalize(() => { this.cargando = false; }),
    ).subscribe({
      next: ({ certificados, paginacion }) => {
        this.filas = certificados;
        this.pagina = paginacion.page;
        this.totalPaginas = paginacion.totalPages;
        this.total = paginacion.total;
      },
      error: err => {
        this.filas = [];
        this.pagina = this.totalPaginas = 1;
        this.total = 0;
        const mensaje = err?.error?.mensaje;
        this.errorListado = err?.status === 404 || (err?.status === 400 && mensaje === 'ID de certificado inválido.')
          ? 'El servidor todavía no tiene disponible el reporte de certificados médicos.'
          : mensaje || 'No se pudo cargar el reporte de certificados médicos.';
      },
    });
  }

  private filtrosIniciales(): Filtros {
    return {
      farmacia: '', medicoNombre: '', nombre: '', domicilio: '', edad: null,
      fechaRevisionDesde: '', fechaRevisionHasta: '', fechaNacimientoDesde: '', fechaNacimientoHasta: '',
    };
  }
}
