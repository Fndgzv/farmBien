import { ReportesPresupuestoService } from '../../services/reportes-presupuesto.service';
import { ReportePresupuestoComponent } from './reporte-presupuesto.component';

describe('ReportePresupuestoComponent fechas iniciales', () => {
    let component: ReportePresupuestoComponent;

    beforeEach(() => {
        jasmine.clock().install();
        const service = jasmine.createSpyObj<ReportesPresupuestoService>('ReportesPresupuestoService', ['getPresupuesto']);
        component = new ReportePresupuestoComponent(service);
    });

    afterEach(() => jasmine.clock().uninstall());

    it('usa el mes y el día vigentes antes de medianoche en Ciudad de México', () => {
        jasmine.clock().mockDate(new Date('2026-12-01T05:59:59.999Z'));

        component.ngOnInit();

        expect(component.fechaIni).toBe('2026-11-01');
        expect(component.fechaFin).toBe('2026-11-30');
    });

    it('cambia al nuevo mes desde medianoche en Ciudad de México', () => {
        jasmine.clock().mockDate(new Date('2026-12-01T06:00:00.000Z'));

        component.ngOnInit();

        expect(component.fechaIni).toBe('2026-12-01');
        expect(component.fechaFin).toBe('2026-12-01');
    });
});
