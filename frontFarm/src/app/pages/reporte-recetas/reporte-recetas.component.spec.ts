import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of, Subject } from 'rxjs';
import { FilaReceta, RespuestaDetalleReceta } from '../../models/receta.model';
import { FarmaciaService } from '../../services/farmacia.service';
import { RecetasService } from '../../services/recetas.service';
import { ReporteRecetasComponent } from './reporte-recetas.component';

describe('Reporte de recetas', () => {
  const farmaciaId = '5733583d6b8bcdbe954fe75c';
  const farmaciaAnteriorId = '5733583d6b8bcdbe954fe75e';
  const fila: FilaReceta = {
    _id: '5733583d6b8bcdbe954fe75d', fecha: '2026-11-18T05:59:00Z',
    farmacia: 'Farmacia de prueba', medico: 'José García', paciente: 'María',
    medicamentosTotal: 1,
  };
  const detalle: RespuestaDetalleReceta = {
    receta: {
      _id: fila._id, folio: 'R-42', fecha: fila.fecha, estado: 'cancelada',
      farmaciaId: { _id: farmaciaId, nombre: 'Farmacia de prueba', direccion: 'Sucursal de la receta' },
      medicoId: { _id: 'médico', nombre: 'José García' },
      pacienteId: {
        _id: 'paciente', nombre: '<María>', apMaterno: 'Ruiz',
        datosGenerales: { fechaNacimiento: '2000-11-18T00:00:00Z' },
      },
      medicamentos: [{ nombreLibre: 'Fórmula', via: 'OTRA', viaOtra: 'Vía de prueba', cantidad: 0 }],
    },
    signosVitales: null,
  };
  let fixture: ComponentFixture<ReporteRecetasComponent>;
  let recetas: jasmine.SpyObj<RecetasService>;
  let catalogo: Subject<{ _id: string; nombre: string }[]>;
  let farmaciaGuardada: string | null;
  let farmaciaActivaGuardada: string | null;

  beforeEach(async () => {
    farmaciaGuardada = localStorage.getItem('user_farmacia');
    farmaciaActivaGuardada = localStorage.getItem('farmaciaActivaId');
    localStorage.setItem('user_farmacia', JSON.stringify({ _id: farmaciaId, nombre: 'Farmacia de prueba' }));
    localStorage.setItem('farmaciaActivaId', farmaciaAnteriorId);
    recetas = jasmine.createSpyObj('RecetasService', ['listarReporte', 'obtenerDetalleReporte']);
    recetas.listarReporte.and.returnValue(of({ rows: [fila], total: 80 }));
    recetas.obtenerDetalleReporte.and.returnValue(of(detalle));
    catalogo = new Subject();
    await TestBed.configureTestingModule({
      imports: [ReporteRecetasComponent],
      providers: [
        provideNoopAnimations(),
        { provide: RecetasService, useValue: recetas },
        {
          provide: FarmaciaService,
          useValue: { obtenerFarmacias: () => catalogo },
        },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ReporteRecetasComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    TestBed.inject(MatDialog).closeAll();
    for (const [clave, valor] of [
      ['user_farmacia', farmaciaGuardada], ['farmaciaActivaId', farmaciaActivaGuardada],
    ] as const) {
      if (valor === null) localStorage.removeItem(clave);
      else localStorage.setItem(clave, valor);
    }
  });

  function recibirCatalogo(): void {
    catalogo.next([
      { _id: farmaciaAnteriorId, nombre: 'Farmacia anterior' },
      { _id: farmaciaId, nombre: 'Farmacia de prueba' },
    ]);
    catalogo.complete();
    fixture.detectChanges();
  }

  it('carga la farmacia elegida al iniciar sesión, ordena por farmacia y pagina los resultados', async () => {
    recibirCatalogo();
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector<HTMLSelectElement>('#recetas-farmacia')!.value).toBe(farmaciaId);
    expect(host.querySelector('form [name="folio"], form [name="estado"]')).toBeNull();
    const columnas = Array.from(host.querySelectorAll('thead th'), (th) => th.textContent?.trim());
    expect(columnas).toEqual(['Fecha y hora', 'Farmacia', 'Médico', 'Paciente', 'Medicamentos', 'Acciones']);
    expect(recetas.listarReporte.calls.mostRecent().args).toEqual([
      jasmine.objectContaining({ farmaciaId }), { sort: 'fecha', dir: 'desc' }, { page: 1, limit: 20 },
    ]);

    const paciente = host.querySelector<HTMLInputElement>('#recetas-paciente')!;
    paciente.value = 'María';
    paciente.dispatchEvent(new Event('input'));
    host.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    fixture.detectChanges();
    expect(recetas.listarReporte.calls.mostRecent().args[0].paciente).toBe('María');

    host.querySelectorAll<HTMLButtonElement>('.ordenar')[1].click();
    fixture.detectChanges();
    expect(recetas.listarReporte.calls.mostRecent().args[1]).toEqual({ sort: 'farmacia', dir: 'asc' });

    const limite = host.querySelector<HTMLSelectElement>('#recetas-limite')!;
    limite.selectedIndex = 1;
    limite.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('[aria-label="Página siguiente"]')!.click();
    expect(recetas.listarReporte.calls.mostRecent().args).toEqual([
      jasmine.objectContaining({ farmaciaId, paciente: 'María' }), { sort: 'farmacia', dir: 'asc' }, { page: 2, limit: 50 },
    ]);
  });

  it('usa la farmacia guardada cuando se recibe el catálogo y evita una primera consulta sin farmacia', async () => {
    localStorage.removeItem('user_farmacia');
    localStorage.removeItem('farmaciaActivaId');
    fixture.destroy();
    fixture = TestBed.createComponent(ReporteRecetasComponent);
    recetas.listarReporte.calls.reset();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(recetas.listarReporte).not.toHaveBeenCalled();

    localStorage.setItem('user_farmacia', JSON.stringify({ _id: farmaciaId }));
    recibirCatalogo();
    await fixture.whenStable();

    const selector = fixture.nativeElement.querySelector('#recetas-farmacia') as HTMLSelectElement;
    expect(selector.selectedOptions[0].textContent?.trim()).toBe('Farmacia de prueba');
    expect(recetas.listarReporte).toHaveBeenCalledOnceWith(
      jasmine.objectContaining({ farmaciaId }), { sort: 'fecha', dir: 'desc' }, { page: 1, limit: 20 },
    );
  });

  it('recupera el ID guardado anteriormente si falta la farmacia de la sesión', () => {
    recibirCatalogo();
    localStorage.setItem('user_farmacia', 'null');
    localStorage.setItem('farmaciaActivaId', JSON.stringify(farmaciaAnteriorId.toUpperCase()));

    fixture.componentInstance.limpiar();

    expect(recetas.listarReporte.calls.mostRecent().args[0].farmaciaId).toBe(farmaciaAnteriorId);
  });

  it('borra cada campo sin perder los otros filtros y vuelve a la primera página', async () => {
    recibirCatalogo();
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    const valores = { medico: 'José', paciente: 'María', inicio: '2026-11-01', fin: '2026-11-18' };
    for (const [id, valor] of Object.entries(valores)) {
      const campo = host.querySelector<HTMLInputElement>(`#recetas-${id}`)!;
      campo.value = valor;
      campo.dispatchEvent(new Event('input'));
    }
    host.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('[aria-label="Página siguiente"]')!.click();
    expect(recetas.listarReporte.calls.mostRecent().args[2].page).toBe(2);
    fixture.detectChanges();

    let filtros = recetas.listarReporte.calls.mostRecent().args[0];
    for (const campo of host.querySelectorAll<HTMLInputElement | HTMLSelectElement>('form [name]')) {
      const grupo = campo.closest('app-filtro-limpiable')!;
      const borrar = grupo.querySelector<HTMLButtonElement>('button')!;
      const llamadas = recetas.listarReporte.calls.count();
      borrar.click();

      filtros = { ...filtros, [campo.name]: '' };
      expect(recetas.listarReporte).toHaveBeenCalledTimes(llamadas + 1);
      expect(recetas.listarReporte.calls.mostRecent().args).toEqual([
        filtros, { sort: 'fecha', dir: 'desc' }, { page: 1, limit: 20 },
      ]);
      fixture.detectChanges();
      await fixture.whenStable();
      expect(campo.value).toBe('');
      expect(grupo.querySelector('button')).toBeNull();
    }
  });

  it('abre el detalle y reimprime la receta con los datos guardados y la fecha de CDMX', async () => {
    recibirCatalogo();
    const imprimirHtml = jasmine.createSpy('write');
    spyOn(window, 'open').and.returnValue({
      document: { open() {}, write: imprimirHtml, close() {} },
    } as unknown as Window);

    fixture.nativeElement.querySelector('tbody button').click();
    fixture.detectChanges();
    await fixture.whenStable();
    const dialogo = document.querySelector<HTMLElement>('mat-dialog-container')!;
    expect(recetas.obtenerDetalleReporte).toHaveBeenCalledWith(fila._id);
    expect(dialogo.textContent).toContain('17/11/2026');
    expect(dialogo.textContent).toContain('Vía de prueba');
    dialogo.querySelector<HTMLButtonElement>('.btn-verde')!.click();
    const html: string = imprimirHtml.calls.mostRecent().args[0];
    expect(html).toContain('RECETA CANCELADA');
    expect(html).toContain('Folio R-42');
    expect(html).toContain('&lt;María&gt; Ruiz');
    expect(html).toContain('17/11/2026');
    expect(html).toContain('25 años');
    expect(html).toContain('Sucursal de la receta');
    expect(html).toContain('<b>Cant.:</b> 0');
  });
});
