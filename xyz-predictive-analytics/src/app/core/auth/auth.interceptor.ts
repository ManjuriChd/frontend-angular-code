import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { switchMap, throwError, catchError } from 'rxjs';
import { AUTH_URL, AuthService } from './auth.service';

/**
 * Adds the access token to API calls. On a 401 it refreshes once (shared across parallel requests)
 * and retries; if refresh fails the session is over and the user goes back to sign-in.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  if (!request.url.includes('/api/')) {
    return next(request);
  }

  const isSessionCall = request.url.startsWith(`${AUTH_URL}/`) && !request.url.endsWith('/me');
  if (isSessionCall) {
    return next(request);
  }

  const withToken = (req: HttpRequest<unknown>) => {
    const token = auth.accessToken();
    return token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
  };

  return next(withToken(request)).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401 || !auth.isSignedIn()) {
        return throwError(() => error);
      }

      return auth.refresh().pipe(
        switchMap((refreshed) => {
          if (!refreshed) {
            auth.endSession('Your session has ended. Sign in again.');
            return throwError(() => error);
          }

          return next(withToken(request));
        }),
      );
    }),
  );
};
