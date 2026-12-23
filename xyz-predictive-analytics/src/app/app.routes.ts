import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { AuthService } from './core/auth/auth.service';
import { adminGuard, authGuard, guestGuard } from './core/auth/guards';
import { Shell } from './layout/shell';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Sign in · XYZ',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/login/login').then((m) => m.Login),
  },
  {
    path: '',
    component: Shell,
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: () => {
          const auth = inject(AuthService);
          return auth.isSignedIn() ? auth.homeUrl() : '/login';
        },
      },
      {
        path: 'admin',
        title: 'Admin dashboard · XYZ',
        canActivate: [adminGuard],
        loadComponent: () => import('./pages/admin-dashboard/admin-dashboard').then((m) => m.AdminDashboard),
      },
      {
        path: 'admin/upload',
        title: 'Upload data · XYZ',
        canActivate: [adminGuard],
        loadComponent: () => import('./pages/upload/upload').then((m) => m.Upload),
      },
      {
        path: 'operations',
        title: 'Operations · XYZ',
        loadComponent: () => import('./pages/operations/operations').then((m) => m.Operations),
      },
      {
        path: 'assets/:id',
        title: 'Asset · XYZ',
        loadComponent: () => import('./pages/asset-detail/asset-detail').then((m) => m.AssetDetailPage),
      },
      {
        path: 'alerts',
        title: 'Alarms · XYZ',
        loadComponent: () => import('./pages/alerts/alerts').then((m) => m.Alerts),
      },
      {
        path: 'messages',
        title: 'Messages · XYZ',
        loadComponent: () => import('./pages/messages/messages').then((m) => m.Messages),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
