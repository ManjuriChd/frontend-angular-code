import { Component } from '@angular/core';
import { IntelligenceGrid } from './intelligence-grid/intelligence-grid';

@Component({
  imports: [IntelligenceGrid],
  selector: 'app-root',
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {}
