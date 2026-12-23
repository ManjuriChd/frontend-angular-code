import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  return auth.isSignedIn()
    ? true
    : inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

/** Upload and the admin console. The API enforces the same rule; this only keeps others off the pages. */
export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAdmin() ? true : inject(Router).createUrlTree([auth.homeUrl()]);
};

/** Fleet overview, import history, and reports. Users stay on the diagnostic workspace. */
export const managerGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isManager() ? true : inject(Router).createUrlTree(['/alerts']);
};

/** Managers are read-only. Admins and users may open the upload page. */
export const uploadGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.user()?.role === 'manager' ? inject(Router).createUrlTree(['/imports']) : true;
};

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isSignedIn() ? inject(Router).createUrlTree([auth.homeUrl()]) : true;
};
