// src/app/components/board/board.component.ts
// Kanban board: one column per status. Drag a card to another column (or use the "Move to" list on touch screens)
// to change its status. The card moves right away; if saving fails it jumps back.

import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ApplicationService } from '../../services/application.service';
import { APPLICATION_STATUSES, Application, ApplicationStatus, statusKey } from '../../models/application.model';
import { nextDate } from '../../models/application-stats';
import { shortDate } from '../../shared/utils/date';
import { normalizeUrl } from '../../shared/utils/text';

interface Column { status: ApplicationStatus; items: Application[]; }

@Component({
  selector: 'app-board',
  templateUrl: './board.component.html',
  styleUrls: ['./board.component.css'],
})
export class BoardComponent implements OnInit {
  readonly statuses = APPLICATION_STATUSES;
  readonly key = statusKey;
  readonly shortDate = shortDate;
  readonly url = normalizeUrl;

  apps: Application[] = [];
  columns: Column[] = [];
  nextById = new Map<string, ReturnType<typeof nextDate>>();
  loading = true;
  errorMsg = '';

  dragId: string | null = null;
  overStatus: ApplicationStatus | null = null;

  /** cards that were moved but not yet confirmed by the server (a slow list response must not undo them) */
  private pending = new Map<string, ApplicationStatus>();

  constructor(private applicationService: ApplicationService, private router: Router) {}

  ngOnInit(): void {
    this.applicationService.getMyApplications().subscribe({
      next: (list) => {
        this.apps = list.map((a) => (a.id && this.pending.has(a.id) ? { ...a, status: this.pending.get(a.id)! } : a));
        this.rebuild();
        this.loading = false;
      },
      error: (err) => {
        this.errorMsg = err?.error?.message || 'Failed to load applications.';
        this.loading = false;
      },
    });
  }

  private rebuild() {
    this.columns = this.statuses.map((status) => ({
      status,
      items: this.apps
        .filter((a) => a.status === status)
        .sort((a, b) => (b.applyDate || '').localeCompare(a.applyDate || '')),
    }));
    this.nextById = new Map(this.apps.filter((a) => a.id).map((a) => [a.id!, nextDate(a)]));
  }

  private setStatus(id: string, status: ApplicationStatus) {
    this.apps = this.apps.map((a) => (a.id === id ? { ...a, status } : a));
    this.rebuild();
  }

  /** change the status of a card */
  move(app: Application, status: ApplicationStatus) {
    const id = app.id;
    if (!id || app.status === status) return;
    const previous = app.status;
    this.errorMsg = '';

    this.pending.set(id, status);
    this.setStatus(id, status);                         // instant

    this.applicationService.updateStatus(id, status).subscribe({
      next: () => this.pending.delete(id),
      error: (err) => {
        this.pending.delete(id);
        this.setStatus(id, previous);                   // put it back
        this.errorMsg = err?.error?.message || 'Could not move the card. Please try again.';
      },
    });
  }

  // ── drag & drop ──
  onDragStart(e: DragEvent, app: Application) {
    this.dragId = app.id ?? null;
    e.dataTransfer?.setData('text/plain', app.id ?? '');   // Firefox needs data to start a drag
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
  }
  onDragOver(e: DragEvent, status: ApplicationStatus) {
    if (!this.dragId) return;
    e.preventDefault();                                    // allow drop
    this.overStatus = status;
  }
  onDragLeave(status: ApplicationStatus) {
    if (this.overStatus === status) this.overStatus = null;
  }
  onDrop(e: DragEvent, status: ApplicationStatus) {
    e.preventDefault();
    const app = this.apps.find((a) => a.id === this.dragId);
    this.onDragEnd();
    if (app) this.move(app, status);
  }
  onDragEnd() {
    this.dragId = this.overStatus = null;
  }

  trackById = (_: number, a: Application) => a.id;

  open(app: Application) {
    this.router.navigate(['/cv-view', app.id]);
  }
  edit(app: Application) {
    this.router.navigate(['/applications/edit', app.id]);
  }
  add() {
    this.router.navigate(['/applications/new']);
  }
}
