import { Component, inject } from '@angular/core';
import { PageContext } from '../../core/page-context';

@Component({
  selector: 'app-reports',
  template: `
    <header class="page-header">
      <div>
        <h1>Scheduled Reports</h1>
        <p>Report schedules are part of the manager navigation. The API does not publish them yet.</p>
      </div>
    </header>
    <section class="card empty">
      <h2>No scheduled reports</h2>
      <p>Availability, downtime, and backlog exports will appear here when the API provides them.</p>
    </section>
  `,
})
export class Reports {
  constructor() {
    inject(PageContext).set('Scheduled Reports');
  }
}
