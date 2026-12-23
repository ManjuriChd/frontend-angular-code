import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { AuthService } from './core/auth/auth.service';
import { adminGuard, authGuard, guestGuard, managerGuard, uploadGuard } from './core/auth/guards';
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
        redirectTo: () => (inject(AuthService).isSignedIn() ? inject(AuthService).homeUrl() : '/login'),
      },
      {
        path: 'operations',
        pathMatch: 'full',
        redirectTo: () => inject(AuthService).homeUrl(),
      },
      {
        path: 'admin',
        pathMatch: 'full',
        redirectTo: 'admin/imports',
      },
      {
        path: 'admin/upload',
        pathMatch: 'full',
        redirectTo: 'admin/imports',
      },
      {
        path: 'alerts',
        title: 'Assets · XYZ',
        loadComponent: () => import('./pages/workspace/workspace').then((m) => m.Workspace),
      },
      {
        path: 'backlog',
        title: 'Alert backlog · XYZ',
        canActivate: [managerGuard],
        loadComponent: () => import('./pages/alerts/alerts').then((m) => m.Alerts),
      },
      {
        path: 'overview',
        title: 'Fleet overview · XYZ',
        canActivate: [managerGuard],
        loadComponent: () => import('./pages/overview/overview').then((m) => m.Overview),
      },
      {
        path: 'kpi',
        title: 'KPI and downtime · XYZ',
        canActivate: [managerGuard],
        loadComponent: () => import('./pages/overview/overview').then((m) => m.Overview),
      },
      {
        path: 'imports',
        title: 'Import history · XYZ',
        loadComponent: () => import('./pages/imports/imports').then((m) => m.Imports),
      },
      {
        path: 'upload',
        title: 'Upload telemetry · XYZ',
        canActivate: [uploadGuard],
        loadComponent: () => import('./pages/upload/upload').then((m) => m.Upload),
      },
      {
        path: 'reports',
        title: 'Scheduled reports · XYZ',
        canActivate: [managerGuard],
        loadComponent: () => import('./pages/reports/reports').then((m) => m.Reports),
      },
      {
        path: 'admin/imports',
        title: 'Admin console · XYZ',
        canActivate: [adminGuard],
        data: { section: 'imports' },
        loadComponent: () => import('./pages/admin-console/admin-console').then((m) => m.AdminConsole),
      },
      {
        path: 'admin/health',
        title: 'System health · XYZ',
        canActivate: [adminGuard],
        data: { section: 'health' },
        loadComponent: () => import('./pages/admin-console/admin-console').then((m) => m.AdminConsole),
      },
      {
        path: 'admin/drift',
        title: 'Model drift · XYZ',
        canActivate: [adminGuard],
        data: { section: 'drift' },
        loadComponent: () => import('./pages/admin-console/admin-console').then((m) => m.AdminConsole),
      },
      {
        path: 'admin/access',
        title: 'Users and access · XYZ',
        canActivate: [adminGuard],
        data: { section: 'access' },
        loadComponent: () => import('./pages/admin-console/admin-console').then((m) => m.AdminConsole),
      },
      {
        path: 'admin/audit',
        title: 'Audit logs · XYZ',
        canActivate: [adminGuard],
        data: { section: 'audit' },
        loadComponent: () => import('./pages/admin-console/admin-console').then((m) => m.AdminConsole),
      },
      {
        path: 'assets/:id',
        title: 'Asset · XYZ',
        loadComponent: () => import('./pages/asset-detail/asset-detail').then((m) => m.AssetDetailPage),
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
