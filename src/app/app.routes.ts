import { Routes } from '@angular/router';
import { LandingPage } from './features/landing/pages/landing-page/landing-page';
import { SuperAdmin } from './features/landing/pages/super-admin/super-admin';
import { SuperAdminLayout } from './shared/layouts/super-admin-layout/super-admin-layout';
import { SuperAdminDashboard } from './features/super-admin/pages/dashboard/dashboard';
import { SuperAdminClientes } from './features/super-admin/pages/clientes/clientes';
import { SuperAdminPlanes } from './features/super-admin/pages/planes/planes';
import { SuperAdminPagos } from './features/super-admin/pages/pagos/pagos';
import { SuperAdminSoporte } from './features/super-admin/pages/soporte/soporte';
import { SuperAdminCiudades } from './features/super-admin/pages/ciudades/ciudades';
import { SuperAdminConfiguracion } from './features/super-admin/pages/configuracion/configuracion';
import { AdminLayout } from './shared/layouts/admin-layout/admin-layout';
import { AdminDashboard } from './features/admin/pages/dashboard/dashboard';
import { AdminPropiedades } from './features/admin/pages/propiedades/propiedades';
import { AdminHabitaciones } from './features/admin/pages/habitaciones/habitaciones';
import { AdminInquilinos } from './features/admin/pages/inquilinos/inquilinos';
import { AdminMantenimiento } from './features/admin/pages/mantenimiento/mantenimiento';
import { AdminPagos } from './features/admin/pages/pagos/pagos';
import { AdminGastos } from './features/admin/pages/gastos/gastos';
import { AdminContratos } from './features/admin/pages/contratos/contratos';
import { AdminReportes } from './features/admin/pages/reportes/reportes';
import { AdminConfiguracion } from './features/admin/pages/configuracion/configuracion';
import { CatalogoPublico } from './features/public/pages/catalogo-publico/catalogo-publico';
import { CuartoDetalle } from './features/public/pages/cuarto-detalle/cuarto-detalle';
import { guestGuard, roleGuard } from './core/guards/role-guard';

export const routes: Routes = [
  { path: '', component: LandingPage },
  { path: 'catalogo', component: CatalogoPublico },
  { path: 'catalogo/:id', component: CuartoDetalle },
  { path: 'login/super-admin', component: SuperAdmin, canActivate: [guestGuard] },
  {
    path: 'super-admin',
    children: [
      // Alias antiguo: hay un único login para todos los roles.
      { path: '', pathMatch: 'full', redirectTo: '/login/super-admin' },
      {
        path: '',
        component: SuperAdminLayout,
        canActivate: [roleGuard('SUPERADMIN')],
        children: [
          { path: 'dashboard', component: SuperAdminDashboard },
          { path: 'clientes', component: SuperAdminClientes },
          { path: 'planes', component: SuperAdminPlanes },
          { path: 'ciudades', component: SuperAdminCiudades },
          { path: 'pagos', component: SuperAdminPagos },
          { path: 'soporte', component: SuperAdminSoporte },
          { path: 'configuracion', component: SuperAdminConfiguracion },
        ],
      },
    ],
  },
  {
    path: 'admin',
    children: [
      {
        path: '',
        component: AdminLayout,
        canActivate: [roleGuard('ADMINISTRADOR')],
        children: [
          { path: 'dashboard', component: AdminDashboard },
          { path: 'propiedades', component: AdminPropiedades },
          { path: 'habitaciones', component: AdminHabitaciones },
          { path: 'inquilinos', component: AdminInquilinos },
          { path: 'mantenimiento', component: AdminMantenimiento },
          { path: 'pagos', component: AdminPagos },
          { path: 'gastos', component: AdminGastos },
          { path: 'contratos', component: AdminContratos },
          { path: 'reportes', component: AdminReportes },
          { path: 'configuracion', component: AdminConfiguracion },
          { path: '**', redirectTo: 'dashboard' },
        ],
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
