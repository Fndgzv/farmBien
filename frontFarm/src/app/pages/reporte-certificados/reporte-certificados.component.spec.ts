import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of, Subject } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { CertificadosMedicosService, FilaCertificadoMedico } from '../../services/certificados-medicos.service';
import { FarmaciaService } from '../../services/farmacia.service';
import { UsuarioService } from '../../services/usuario.service';
import { ReporteCertificadosComponent } from './reporte-certificados.component';

describe('Reporte de certificados médicos', () => {
  const idFarmacia = '64b000000000000000000001';
  const fila: FilaCertificadoMedico = {
    _id: '64b000000000000000000006',
    farmacia: { _id: idFarmacia, nombre: 'Farmacia de prueba' },
    medico: { nombre: 'Médica de prueba' },
    nombre: 'Paciente de prueba', fechaRevision: '2026-11-18',
    fechaNacimiento: '2026-06-10', edad: 0, domicilio: 'Colonia Centro',
  };
  let fixture: ComponentFixture<ReporteCertificadosComponent>;
  let servicio: jasmine.SpyObj<CertificadosMedicosService>;
  let catalogo: Subject<NonNullable<FilaCertificadoMedico['farmacia']>[]>;
  let usuarioService: jasmine.SpyObj<UsuarioService>;
  const almacenamiento = new Map<string, string | null>();

  beforeEach(async () => {
    for (const clave of ['user_farmacia', 'farmaciaActivaId', 'usuario']) {
      almacenamiento.set(clave, localStorage.getItem(clave));
      localStorage.removeItem(clave);
    }
    localStorage.setItem('usuario', JSON.stringify({ farmacia: fila.farmacia }));
    servicio = jasmine.createSpyObj('CertificadosMedicosService', ['obtenerReporte', 'obtenerPorId', 'actualizar']);
    servicio.obtenerReporte.and.returnValue(of({
      ok: true, certificados: [fila], paginacion: { page: 1, limit: 20, total: 1, totalPages: 1 },
    }));
    usuarioService = jasmine.createSpyObj('UsuarioService', ['obtenerUsuarios']);
    catalogo = new Subject();

    await TestBed.configureTestingModule({
      imports: [ReporteCertificadosComponent],
      providers: [
        provideNoopAnimations(),
        { provide: AuthService, useValue: { getUserData: () => ({ rol: 'admin', nombre: 'Administrador' }) } },
        { provide: FarmaciaService, useValue: { obtenerFarmacias: () => catalogo } },
        { provide: CertificadosMedicosService, useValue: servicio },
        { provide: UsuarioService, useValue: usuarioService },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ReporteCertificadosComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    TestBed.inject(MatDialog).closeAll();
    for (const [clave, valor] of almacenamiento) {
      if (valor === null) localStorage.removeItem(clave);
      else localStorage.setItem(clave, valor);
    }
    almacenamiento.clear();
  });

  async function recibirCatalogo(): Promise<void> {
    catalogo.next([fila.farmacia!]);
    catalogo.complete();
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('selecciona la farmacia del usuario antes de consultar y conserva el filtro al ordenar por edad', async () => {
    expect(servicio.obtenerReporte).not.toHaveBeenCalled();
    await recibirCatalogo();
    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector<HTMLSelectElement>('#certificados-farmacia')!.value).toBe(idFarmacia);
    expect(servicio.obtenerReporte).toHaveBeenCalledOnceWith(jasmine.objectContaining({
      farmacia: idFarmacia, page: 1, limit: 20, sortBy: 'fechaRevision', sortDir: 'desc',
    }));
    expect(host.querySelector('tbody')!.textContent).toContain('18/11/2026');
    expect(Array.from(host.querySelectorAll('tbody td'))[5].textContent?.trim()).toBe('0');

    const edad = host.querySelector<HTMLInputElement>('#certificados-edad')!;
    edad.value = '0';
    edad.dispatchEvent(new Event('input'));
    host.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    Array.from(host.querySelectorAll<HTMLButtonElement>('.ordenar'))
      .find(boton => boton.textContent?.trim() === 'Edad')!.click();
    expect(servicio.obtenerReporte.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({
      edad: 0, farmacia: idFarmacia, sortBy: 'edad', sortDir: 'asc',
    }));
  });

  it('envía todos los filtros y vuelve a consultar al borrar cada uno de forma individual', async () => {
    await recibirCatalogo();
    const host: HTMLElement = fixture.nativeElement;
    const valores = {
      medico: 'garcia jose', nombre: 'maria perez', domicilio: 'hidalgo 42',
      'revision-desde': '2026-11-01', 'revision-hasta': '2026-11-18',
      'nacimiento-desde': '2026-01-01', 'nacimiento-hasta': '2026-11-18', edad: '0',
    };
    for (const [id, valor] of Object.entries(valores)) {
      const control = host.querySelector<HTMLInputElement>(`#certificados-${id}`)!;
      control.value = valor;
      control.dispatchEvent(new Event('input'));
    }
    host.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();

    expect(servicio.obtenerReporte.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({
      farmacia: idFarmacia, medicoNombre: 'garcia jose', nombre: 'maria perez',
      domicilio: 'hidalgo 42', edad: 0, fechaRevisionDesde: '2026-11-01', fechaRevisionHasta: '2026-11-18',
      fechaNacimientoDesde: '2026-01-01', fechaNacimientoHasta: '2026-11-18',
    }));

    fixture.detectChanges();
    let consulta = servicio.obtenerReporte.calls.mostRecent().args[0];
    for (const campo of host.querySelectorAll<HTMLInputElement | HTMLSelectElement>('form [name]')) {
      const grupo = campo.closest('app-filtro-limpiable')!;
      const borrar = grupo.querySelector<HTMLButtonElement>('button')!;
      const cajaCampo = campo.getBoundingClientRect();
      const cajaBoton = borrar.getBoundingClientRect();
      expect(borrar.classList.contains('btn-rojo-chico')).toBeTrue();
      expect(borrar.querySelector('svg')).not.toBeNull();
      expect(getComputedStyle(borrar).position).toBe('absolute');
      expect(cajaBoton.top).toBeGreaterThan(cajaCampo.top);
      expect(cajaBoton.bottom).toBeLessThan(cajaCampo.bottom);
      expect(cajaBoton.right).toBeLessThan(cajaCampo.right);
      expect(cajaBoton.left).toBeGreaterThan(cajaCampo.right - parseFloat(getComputedStyle(campo).paddingRight));
      const llamadas = servicio.obtenerReporte.calls.count();
      borrar.click();

      consulta = { ...consulta, [campo.name]: campo.name === 'edad' ? null : '', page: 1 };
      expect(servicio.obtenerReporte).toHaveBeenCalledTimes(llamadas + 1);
      expect(servicio.obtenerReporte.calls.mostRecent().args[0]).toEqual(consulta);
      fixture.detectChanges();
      await fixture.whenStable();
      expect(campo.value).toBe('');
      expect(grupo.querySelector('button')).toBeNull();
    }
  });

  it('muestra los cuatro apartados del documento en modo de consulta y ofrece reimpresión', async () => {
    servicio.obtenerPorId.and.returnValue(of({
      certificado: {
        ...fila,
        antecedentesHereditarios: { diabetes: ['Madre'] },
        antecedentesPersonales: { alergias: 'Alergia registrada' },
        examenFisico: { peso: '7.5 kg' },
        saludBucal: { observaciones: 'Observación dental' },
        medicoSnapshot: { nombre: 'Médica registrada', cedulaProfesional: '12345' },
      },
    }));
    await recibirCatalogo();
    fixture.nativeElement.querySelector('tbody button').click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const dialogo = document.querySelector('mat-dialog-container')!;
    const vista = dialogo.querySelector<HTMLElement>('.vista-certificado')!;
    expect(servicio.obtenerPorId).toHaveBeenCalledWith(fila._id);
    expect(usuarioService.obtenerUsuarios).not.toHaveBeenCalled();
    expect(vista.hidden).toBeFalse();
    expect(vista.querySelectorAll('.print-page').length).toBe(2);
    for (const contenido of ['Madre', 'Alergia registrada', '7.5 kg', 'Observación dental', 'Médica registrada']) {
      expect(vista.textContent).toContain(contenido);
    }
    expect(dialogo.querySelector('input, select, textarea, .btn-verde')).toBeNull();
    const reimprimir = dialogo.querySelector<HTMLButtonElement>('.btn-amarillo')!;
    expect(reimprimir.textContent).toContain('Reimprimir certificado');

    const impresion = new Promise<{ paginas: number; contenido: string }>(resolve => {
      const observer = new MutationObserver(() => {
        const marco = [...document.querySelectorAll<HTMLIFrameElement>('body > iframe')].find(iframe =>
          iframe.contentDocument?.querySelector('.certificado-print')
        );
        if (!marco?.contentWindow) return;
        const ventana = marco.contentWindow;
        observer.disconnect();
        spyOn(ventana, 'print').and.callFake(() => {
          resolve({
            paginas: ventana.document.querySelectorAll('.print-page').length,
            contenido: ventana.document.querySelector('.certificado-print')?.textContent || '',
          });
          ventana.dispatchEvent(new Event('afterprint'));
        });
      });
      observer.observe(document.body, { childList: true });
    });
    reimprimir.click();
    const copia = await impresion;
    expect(copia.paginas).toBe(2);
    expect(copia.contenido).toContain('Médica registrada');
    expect(copia.contenido).toContain('Observación dental');
    expect(servicio.actualizar).not.toHaveBeenCalled();
  });
});
