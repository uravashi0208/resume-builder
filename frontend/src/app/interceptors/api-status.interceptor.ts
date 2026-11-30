// src/app/interceptors/api-status.interceptor.ts
// Tells ApiStatusService when a call to our api starts / ends (drives the "server is waking up" banner).
import { Injectable } from '@angular/core';
import { HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { Observable } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { ApiStatusService } from '../services/api-status.service';

@Injectable()
export class ApiStatusInterceptor implements HttpInterceptor {
  constructor(private status: ApiStatusService) {}

  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    if (!req.url.startsWith(environment.apiUrl)) return next.handle(req);
    this.status.start();
    return next.handle(req).pipe(finalize(() => this.status.end()));
  }
}
