import { Routes } from '@angular/router';
import { authGuard, turnoCajaGuard, turnosOnlyGuard } from '../environments/guards/auth.guard';

import { HomeComponent } from './pages/home/home.component'
import { LoginComponent } from './pages/login/login.component';
import { VentasComponent } from './pages/ventas/ventas.component';
import { PedidosComponent } from './pages/pedidos/pedidos.component';
import { DevolucionesComponent } from './pages/devoluciones/devoluciones.component';
import { InicioTurnoComponent } from './pages/inicio-turno/inicio-turno.component';
import { SurtirFarmaciaComponent } from './pages/surtir-farmacia/surtir-farmacia.component';
import { ComprasComponent } from './pages/compras/compras.component';
import { AjustesInventarioComponent } from './pages/ajustes-inventario/ajustes-inventario.component';
import { MainLayoutComponent } from './layouts/main-layout.component';
import { ReporteVentasPorFarmaciaComponent } from './pages/reporte-ventas-por-farmacia/reporte-ventas-por-farmacia.component';
import { ReporteVentasProductoComponent } from './pages/reporte-ventas-producto/reporte-ventas-producto.component';
import { ReportePedidosComponent } from './pages/reporte-pedidos/reporte-pedidos.component';
import { ReporteVentasComponent } from './pages/reporte-ventas/reporte-ventas.component';
import { ReporteResumenUtilidadesComponent } from './pages/reporte-resumen-utilidades/reporte-resumen-utilidades.component';
import { ReportesUtilidadComponent } from './pages/reportes-utilidad/reportes-utilidad.component';
import { ReporteComprasComponent } from './pages/reporte-compras/reporte-compras.component';
import { devolucionesCatalogosResolver } from './reportes-devoluciones/devoluciones-catalogos.resolver';
import { HistorialProductoPageComponent } from './reportes-compras/historial-producto-page.component';
import { ReporteComprasVentasComponent } from './pages/reporte-compras-ventas/reporte-compras-ventas.component';
import { LabelDesignerComponent } from './pages/etiquetas/label-designer/label-designer.component';
import { EtiquetasPrintComponent } from './pages/etiquetas/etiquetas-print/etiquetas-print.component';
import { ReportePresupuestoComponent } from './pages/reporte-presupuesto/reporte-presupuesto.component';
import { SeleccionarFarmaciaComponent } from './inventario-portatil/seleccionar-farmacia/seleccionar-farmacia.component';
import { InventarioPortatilComponent } from './inventario-portatil/inventario-portatil.component';
import { BuscarProductoComponent } from './inventario-portatil/buscar-producto/buscar-producto.component';
import { AjustarExistenciaComponent } from './inventario-portatil/ajustar-existencia/ajustar-existencia.component';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { RankingProductosComponent } from './pages/dashboard/ranking-productos/ranking-productos.component';

export const routes: Routes = [
  {
    path: '',
    component: MainLayoutComponent,
    canActivateChild: [turnosOnlyGuard, turnoCajaGuard],
    children: [
      { path: '', redirectTo: 'home', pathMatch: 'full' },
      { path: 'home', component: HomeComponent },
      {
        path: 'ventas',
        component: VentasComponent,
        canActivate: [authGuard],
        data: { rolesPermitidos: ['admin', 'empleado'] }
      },
      {
        path: 'pedidos',
        component: PedidosComponent,
        canActivate: [authGuard],
        data: { rolesPermitidos: ['admin', 'empleado'] }
      },
      {
        path: 'devoluciones',
        component: DevolucionesComponent,
        canActivate: [authGuard],
        data: { rolesPermitidos: ['admin', 'empleado'] }
      },
      {
        path: 'inicio-turno', component: InicioTurnoComponent,
        canActivate: [authGuard],
        data: {
          rolesPermitidos: ['admin', 'empleado']
        }
      },
      {
        path: 'surtir-farmacia', component: SurtirFarmaciaComponent,
        canActivate: [authGuard],
        data: {
          rolesPermitidos: ['admin']
        }
      },
      {
        path: 'compras', component: ComprasComponent,
        canActivate: [authGuard],
        data: {
          rolesPermitidos: ['admin']
        }
      },
      {
        path: 'ajustes-inventario', component: AjustesInventarioComponent,
        canActivate: [authGuard],
        data: {
          rolesPermitidos: ['admin']
        }
      },
      {
        path: 'farmacias',
        loadComponent: () =>
          import('./admin/farmacias/mantenimiento/farmacias.component').then(m => m.FarmaciasComponent),
        data: {
          rolesPermitidos: ['admin']
        },
        canActivate: [authGuard]
      },
      {
        path: 'inventario-farmacias',
        loadComponent: () =>
          import('./admin/farmacias/ajustes-inventario-farmacia/ajustes-inventario-farmacia.component').then(m => m.AjustesInventarioFarmaciaComponent),
        data: { rolesPermitidos: ['admin'] },
        canActivate: [authGuard]
      },
      {
        path: 'ajuste-stocks-farmacias',
        loadComponent: () =>
          import('./admin/farmacias/ajuste-stock-auto/ajuste-stock-auto.component').then(m => m.AjusteStockAutoComponent),
        data: { rolesPermitidos: ['admin'] },
        canActivate: [authGuard]
      },
      {
        path: 'usuarios',
        loadComponent: () =>
          import('./admin/usuarios/usuarios.component').then(n => n.UsuariosComponent),
        data: {
          rolesPermitidos: ['admin']
        },
        canActivate: [authGuard]
      },
      {
        path: 'clientes',
        loadComponent: () =>
          import('./admin/clientes/clientes.component').then(n => n.ClientesComponent),
        data: {
          rolesPermitidos: ['admin']
        },
        canActivate: [authGuard]
      },
      {
        path: 'pacientes',
        loadComponent: () =>
          import('./pages/pacientes/pacientes.component').then(m => m.PacientesComponent),
        data: {
          rolesPermitidos: ['admin']
        },
        canActivate: [authGuard]
      },
      {
        path: 'proveedores',
        loadComponent: () =>
          import('./admin/proveedores/proveedores.component').then(m => m.ProveedoresComponent),
        data: { rolesPermitidos: ['admin'] },
        canActivate: [authGuard]
      },
      {
        path: 'laboratorios',
        loadComponent: () =>
          import('./pages/laboratorios/laboratorios.component').then(m => m.LaboratoriosComponent),
        data: { rolesPermitidos: ['admin'] },
        canActivate: [authGuard]
      },
      {
        path: 'cortes-de-caja',
        loadComponent: () =>
          import('./admin/cortes-de-caja/cortes-de-caja.component').then(m => m.CortesDeCajaComponent),
        data: { rolesPermitidos: ['admin'] },
        canActivate: [authGuard]
      },
      { path: 'reporte/ventas-por-farmacia', component: ReporteVentasPorFarmaciaComponent, canActivate: [authGuard] },
      { path: 'reporte/ventas-producto', component: ReporteVentasProductoComponent, canActivate: [authGuard] },
      { path: 'reporte/ventas', component: ReporteVentasComponent, canActivate: [authGuard] },
      {
        path: 'reporte/ventas-por-categoria',
        loadComponent: () => import('./pages/ventas-por-categoria/ventas-por-categoria.component')
          .then(m => m.VentasPorCategoriaComponent),
        canActivate: [authGuard],
        data: { rolesPermitidos: ['admin'] }
      },
      { path: 'reporte/pedidos', component: ReportePedidosComponent, canActivate: [authGuard] },
      { path: 'reporte/resumen-utilidades', component: ReporteResumenUtilidadesComponent, canActivate: [authGuard] },
      { path: 'reporte/utilidades', component: ReportesUtilidadComponent, canActivate: [authGuard] },
      { path: 'reporte/compras', component: ReporteComprasComponent, canActivate: [authGuard] },
      { path: 'reporte-presupuesto', component: ReportePresupuestoComponent, canActivate: [authGuard] },
      {
        path: 'reportes/devoluciones',
        loadComponent: () => import('./reportes-devoluciones/devoluciones-page.component')
          .then(m => m.DevolucionesPageComponent),
        canActivate: [authGuard],
        resolve: { cat: devolucionesCatalogosResolver }
      },
      {
        path: 'reportes-compras',
        loadComponent: () => import('./reportes-compras/compras-page.component')
          .then(m => m.ComprasPageComponent),
        canActivate: [authGuard]
      },
      {
        path: 'reporte/inventario-fisico',
        loadComponent: () =>
          import('./pages/reporte-inventario-fisico/reporte-inventario-fisico.component')
            .then(m => m.ReporteInventarioFisicoComponent),
        canActivate: [authGuard],
        data: { rolesPermitidos: ['admin'] }
      },
      {
        path: 'reportes/compras-historial-producto',
        component: HistorialProductoPageComponent,
        canActivate: [authGuard]
      },
      {
        path: 'reportes/cancelaciones',
        loadComponent: () => import('./reportes-cancelaciones/cancelaciones-page.component')
          .then(m => m.CancelacionesPageComponent),
        canActivate: [authGuard]
      },
      {
        path: 'reportes/compras-ventas',
        component: ReporteComprasVentasComponent,
        canActivate: [authGuard]
      },
      {
        path: 'reportes/surtidos',
        loadComponent: () => import('./pages/reporte-surtidos/reporte-surtidos.component')
          .then(m => m.ReporteSurtidosComponent),
        canActivate: [authGuard],
        data: { rolesPermitidos: ['admin'] }
      },
      {
        path: 'servicios-medicos-realizados',
        loadComponent: () => import('./pages/servicios-medicos-realizados/servicios-medicos-realizados.component')
          .then(m => m.ServiciosMedicosRealizadosComponent),
        canActivate: [authGuard],
        data: { rolesPermitidos: ['admin'] }
      },
      {
        path: 'reportes/recetas',
        loadComponent: () => import('./pages/reporte-recetas/reporte-recetas.component')
          .then(m => m.ReporteRecetasComponent),
        canActivate: [authGuard],
        data: { rolesPermitidos: ['admin'] }
      },
      {
        path: 'reportes/certificados',
        loadComponent: () => import('./pages/reporte-certificados/reporte-certificados.component')
          .then(m => m.ReporteCertificadosComponent),
        canActivate: [authGuard],
        data: { rolesPermitidos: ['admin'] }
      },
      {
        path: 'etiquetas/print',
        component: EtiquetasPrintComponent,
        canActivate: [authGuard]
      }
      ,
      {
        path: 'etiquetas/design',
        component: LabelDesignerComponent,
        canActivate: [authGuard]
      },

      {
        path: 'inventario-portatil',
        component: InventarioPortatilComponent,
        canActivate: [authGuard],
        children: [
          { path: '', redirectTo: 'seleccionar', pathMatch: 'full' },
          { path: 'seleccionar', component: SeleccionarFarmaciaComponent },
          { path: 'buscar/:farmaciaId', component: BuscarProductoComponent },
          { path: 'ajustar/:farmaciaId/:productoId', component: AjustarExistenciaComponent }
        ]
      },
      {
        path: 'dashboard',
        component: DashboardComponent,
        canActivate: [authGuard],
        children: [
          {
            path: '',
            redirectTo: 'ventas-tiempo',
            pathMatch: 'full'
          },
          {
            path: 'ventas-tiempo',
            loadComponent: () =>
              import('./pages/dashboard/ventas-tiempo-chart/ventas-tiempo-chart.component')
                .then(m => m.VentasTiempoChartComponent)
          },
          {
            path: 'ranking-productos',
            component: RankingProductosComponent
          }
        ]
      },
      {
        path: 'consultas',
        loadComponent: () => import('./pages/medico-consultorio/medico-consultorio.component')
          .then(m => m.MedicoConsultorioComponent),
        canActivate: [authGuard],
        data: { rolesPermitidos: ['admin', 'medico'] }
      },
      {
        path: 'certificados-medicos',
        loadComponent: () => import('./pages/certificados-medicos/certificados-medicos.component')
          .then(m => m.CertificadosMedicosComponent),
        canActivate: [authGuard],
        data: { rolesPermitidos: ['admin', 'medico'] }
      },
      {
        path: 'pantalla-turnos',
        loadComponent: () => import('./pages/pantalla-turnos/pantalla-turnos.component')
          .then(m => m.PantallaTurnosComponent),
        canActivate: [authGuard],
        data: { rolesPermitidos: ['admin', 'turnos'] }
      },


    ]
  },

  { path: 'login', component: LoginComponent } // fuera del layout
];

