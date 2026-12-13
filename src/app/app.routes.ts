import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';
import { driverStatusGuard } from './core/guards/driver-status.guard';

export const routes: Routes = [
  // Public Routes
  {
    path: '',
    loadComponent: () =>
      import('./pages/splash/splash.page').then((m) => m.SplashPage),
    pathMatch: 'full',
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./pages/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'registro-cliente',
    loadComponent: () =>
      import('./pages/registro-cliente/registro-cliente.page').then(
        (m) => m.RegistroClientePage
      ),
  },
  {
    path: 'registro-conductor',
    loadComponent: () =>
      import('./pages/registro-conductor/registro-conductor.page').then(
        (m) => m.RegistroConductorPage
      ),
  },

  // Client Protected Routes
  {
    path: 'mapa-principal',
    loadComponent: () =>
      import('./pages/mapa-principal/mapa-principal.page').then(
        (m) => m.MapaPrincipalPage
      ),
    canActivate: [authGuard, roleGuard(['CLIENT'])],
  },
  {
    path: 'historial-viajes',
    loadComponent: () =>
      import('./pages/historial-viajes/historial-viajes.page').then(
        (m) => m.HistorialViajesPage
      ),
    canActivate: [authGuard, roleGuard(['CLIENT'])],
  },
  {
    path: 'perfil',
    loadComponent: () =>
      import('./pages/perfil/perfil.page').then((m) => m.PerfilPage),
    canActivate: [authGuard, roleGuard(['CLIENT'])],
  },
  {
    path: 'viaje-en-curso-cliente',
    loadComponent: () =>
      import('./pages/viaje-en-curso-cliente/viaje-en-curso-cliente.page').then(
        (m) => m.ViajeEnCursoClientePage
      ),
    canActivate: [authGuard, roleGuard(['CLIENT'])],
  },

  // Driver Status Route (allows pending/rejected/suspended drivers to see their state)
  {
    path: 'driver-status',
    loadComponent: () =>
      import('./pages/driver-status/driver-status.page').then(
        (m) => m.DriverStatusPage
      ),
    canActivate: [authGuard, roleGuard(['DRIVER'])],
  },

  // Driver Protected Routes
  {
    path: 'dashboard-conductor',
    loadComponent: () =>
      import('./pages/dashboard-conductor/dashboard-conductor.page').then(
        (m) => m.DashboardConductorPage
      ),
    canActivate: [authGuard, roleGuard(['DRIVER']), driverStatusGuard],
  },
  {
    path: 'perfil-conductor',
    loadComponent: () =>
      import('./pages/perfil-conductor/perfil-conductor.page').then(
        (m) => m.PerfilConductorPage
      ),
    canActivate: [authGuard, roleGuard(['DRIVER']), driverStatusGuard],
  },
  {
    path: 'historial-viajes-conductor',
    loadComponent: () =>
      import(
        './pages/historial-viajes-conductor/historial-viajes-conductor.page'
      ).then((m) => m.HistorialViajesConductorPage),
    canActivate: [authGuard, roleGuard(['DRIVER']), driverStatusGuard],
  },
  {
    path: 'billetera',
    loadComponent: () =>
      import('./pages/billetera/billetera.page').then((m) => m.BilleteraPage),
    canActivate: [authGuard, roleGuard(['DRIVER'])],
  },
    {
    path: 'recarga-saldo',
    loadComponent: () =>
      import('./pages/recarga-saldo/recarga-saldo.page').then(
        (m) => m.RecargaSaldoPage
      ),
    canActivate: [authGuard, roleGuard(['DRIVER'])],
  },
  {
    path: 'subir-comprobante',
    loadComponent: () =>
      import('./pages/subir-comprobante/subir-comprobante.page').then(
        (m) => m.SubirComprobantePage
      ),
    canActivate: [authGuard, roleGuard(['DRIVER'])],
  },
  {
    path: 'finalizacion-viaje',
    loadComponent: () =>
      import('./pages/finalizacion-viaje/finalizacion-viaje.page').then(
        (m) => m.FinalizacionViajePage
      ),
    canActivate: [authGuard, roleGuard(['DRIVER']), driverStatusGuard],
  },
  {
    path: 'finalizacion-viaje-ajustado',
    loadComponent: () =>
      import(
        './pages/finalizacion-viaje-ajustado/finalizacion-viaje-ajustado.page'
      ).then((m) => m.FinalizacionViajeAjustadoPage),
    canActivate: [authGuard, roleGuard(['DRIVER']), driverStatusGuard],
  },
  {
    path: 'servicio-activo',
    loadComponent: () =>
      import('./pages/servicio-activo/servicio-activo.page').then(
        (m) => m.ServicioActivoPage
      ),
    canActivate: [authGuard, roleGuard(['DRIVER']), driverStatusGuard],
  },
  {
    path: 'servicio-en-curso',
    loadComponent: () =>
      import('./pages/servicio-en-curso/servicio-en-curso.page').then(
        (m) => m.ServicioEnCursoPage
      ),
    canActivate: [authGuard, roleGuard(['DRIVER']), driverStatusGuard],
  },
  {
    path: 'soporte',
    loadComponent: () =>
      import('./pages/soporte/soporte.page').then((m) => m.SoportePage),
    canActivate: [authGuard],
  },
];
