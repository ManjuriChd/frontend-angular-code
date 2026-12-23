import { Injectable, signal } from '@angular/core';

/** The crumb shown in the shared shell, for example "Assets › Pump-A1". */
@Injectable({ providedIn: 'root' })
export class PageContext {
  readonly crumb = signal('Predictive Analytics');

  set(crumb: string): void {
    this.crumb.set(crumb);
  }
}
