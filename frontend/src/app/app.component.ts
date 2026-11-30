// src/app/app.component.ts
import { Component } from '@angular/core';
import { ApiStatusService } from './services/api-status.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
})
export class AppComponent {
  title = 'resume-builder-app';

  constructor(apiStatus: ApiStatusService) {
    apiStatus.warmUp();   // start waking a sleeping server right away, while the user is still on the login screen
  }
}
