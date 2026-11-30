// src/app/interceptors/auth.interceptor.ts
// Adds the Firebase ID token to every call to OUR api — so services never deal with tokens.
import { Injectable } from '@angular/core';
import { HttpEvent, HttpHandler, HttpInterceptor, HttpRequest } from '@angular/common/http';
import { Observable, from } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { AuthService } from '../services/auth.service';

@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  constructor(private auth: AuthService) {}

  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    if (!req.url.startsWith(environment.apiUrl)) return next.handle(req);
    return from(this.auth.getIdToken()).pipe(
      switchMap((token) => next.handle(token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req))
    );
  }
}
