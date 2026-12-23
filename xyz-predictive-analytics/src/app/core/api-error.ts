import { HttpErrorResponse } from '@angular/common/http';

/** Turns an API failure (ProblemDetails or validation problem) into one readable sentence. */
export function readApiError(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) {
    return 'The request could not be completed.';
  }

  if (error.status === 0) {
    return 'The XYZ API is unreachable. Check that it is running.';
  }

  const body: unknown = error.error;
  if (body && typeof body === 'object') {
    const problem = body as { title?: unknown; detail?: unknown; errors?: unknown };
    if (problem.errors && typeof problem.errors === 'object') {
      const messages = Object.values(problem.errors as Record<string, unknown>)
        .flatMap((value) => (Array.isArray(value) ? value : []))
        .filter((value): value is string => typeof value === 'string');
      if (messages.length > 0) {
        return messages.join(' ');
      }
    }

    if (typeof problem.detail === 'string' && problem.detail.trim()) {
      return problem.detail;
    }

    if (typeof problem.title === 'string' && problem.title.trim()) {
      return problem.title;
    }
  }

  if (error.status === 403) {
    return 'Your role does not allow this.';
  }

  return `Request failed (${error.status}).`;
}
