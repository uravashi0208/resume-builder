// src/app/components/applications-table/applications-table.component.ts
import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ApplicationService } from '../../services/application.service';
import { APPLICATION_STATUSES, Application, ApplicationStatus } from '../../models/application.model';
import { nextDate } from '../../models/application-stats';
import { downloadJson } from '../../shared/utils/download';
import { normalizeUrl } from '../../shared/utils/text';
import { shortDate, todayIso } from '../../shared/utils/date';
import { StatusFilterValue } from '../../shared/components/status-filter/status-filter.component';

const PAGE_SIZE = 15;

@Component({
  selector: 'app-applications-table',
  templateUrl: './applications-table.component.html',
  styleUrls: ['./applications-table.component.css'],
})
export class ApplicationsTableComponent implements OnInit {
  allApplications: Application[] = [];
  filteredApplications: Application[] = [];
  pagedApplications: Application[] = [];

  loading = true;
  errorMsg = '';

  // Search + filter
  searchTerm = '';
  statusFilter: StatusFilterValue = 'All';

  /** how many applications each status has (feeds the summary strip; rebuilt whenever the list is loaded) */
  counts: { status: ApplicationStatus; count: number }[] = [];

  /** next interview / follow-up of each application (computed once per load) */
  nextById = new Map<string, ReturnType<typeof nextDate>>();

  exporting = false;
  readonly shortDate = shortDate;
  readonly url = normalizeUrl;

  // Pagination
  currentPage = 1;
  pageSize = PAGE_SIZE;
  totalPages = 1;

  constructor(private applicationService: ApplicationService, private router: Router) {}

  ngOnInit(): void {
    this.loadApplications();
  }

  loadApplications() {
    this.loading = true;
    this.applicationService.getMyApplications().subscribe({
      next: (apps) => {
        this.allApplications = apps;
        this.counts = this.buildCounts(apps);
        this.nextById = new Map(apps.filter((a) => a.id).map((a) => [a.id!, nextDate(a)]));
        this.applyFilters();
        this.loading = false;
      },
      error: (err) => {
        this.errorMsg = err?.error?.message || 'Failed to load applications.';
        this.loading = false;
      },
    });
  }

  // ---------- Search + Status filter ----------
  applyFilters() {
    const term = this.searchTerm.trim().toLowerCase();

    this.filteredApplications = this.allApplications.filter((app) => {
      const matchesSearch =
        !term ||
        app.companyName?.toLowerCase().includes(term) ||
        app.appliedTitle?.toLowerCase().includes(term) ||
        app.location?.toLowerCase().includes(term);

      const matchesStatus = this.statusFilter === 'All' || app.status === this.statusFilter;

      return matchesSearch && matchesStatus;
    });

    this.currentPage = 1;
    this.updatePagination();
  }

  onSearchChange(value: string) {
    this.searchTerm = value;
    this.applyFilters();
  }

  onStatusFilterChange(value: StatusFilterValue) {
    this.statusFilter = value;
    this.applyFilters();
  }

  // ---------- Pagination ----------
  updatePagination() {
    this.totalPages = Math.max(1, Math.ceil(this.filteredApplications.length / this.pageSize));
    if (this.currentPage > this.totalPages) this.currentPage = this.totalPages;

    const start = (this.currentPage - 1) * this.pageSize;
    this.pagedApplications = this.filteredApplications.slice(start, start + this.pageSize);
  }

  goToPage(page: number) {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.updatePagination();
  }

  get pageNumbers(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  // ---------- Navigation ----------
  addApplication() {
    this.router.navigate(['/applications/new']);
  }

  editApplication(app: Application) {
    this.router.navigate(['/applications/edit', app.id]);
  }

  deleteApp(app: Application) {
    if (!app.id) return;
    if (!confirm(`Delete application for "${app.companyName}"?`)) return;

    this.applicationService.deleteApplication(app.id).subscribe({
      next: () => this.loadApplications(),
    });
  }

  // ---------- Actions ----------
  viewCv(app: Application) {
    this.router.navigate(['/cv-view', app.id]);
  }

  /** "Export backup": downloads everything (profile + all applications with CV and job description) as one JSON file */
  exportBackup() {
    this.exporting = true;
    this.errorMsg = '';
    this.applicationService.exportBackup().subscribe({
      next: (data) => {
        downloadJson(`resume-builder-backup-${todayIso()}.json`, data);
        this.exporting = false;
      },
      error: (err) => {
        this.errorMsg = err?.error?.message || 'Could not create the backup. Please try again.';
        this.exporting = false;
      },
    });
  }

  private buildCounts(all: Application[]) {
    return APPLICATION_STATUSES.map((status) => ({ status, count: all.filter((a) => a.status === status).length }));
  }
}
