// src/app/components/dashboard/dashboard.component.ts
// Your job search at a glance: hero with the key numbers, applications per month, what needs attention, pipeline.

import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ProfileService } from '../../services/profile.service';
import { ApplicationService } from '../../services/application.service';
import { DashboardStats, buildDashboardStats } from '../../models/application-stats';
import { statusKey } from '../../models/application.model';
import { BarSeries } from '../../shared/components/bar-chart/bar-chart.component';
import { dateParts } from '../../shared/utils/date';

interface Kpi { label: string; value: number; hint: string; }

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css'],
})
export class DashboardComponent implements OnInit {
  readonly key = statusKey;
  readonly parts = dateParts;

  /** only used for the greeting and the "create your profile" hint — the CV itself is not shown here */
  firstName = '';
  profileChecked = false;
  hasProfile = false;

  readonly greeting = greetingFor(new Date());
  readonly dateLabel = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

  stats: DashboardStats | null = null;
  statsLoading = true;
  kpis: Kpi[] = [];
  headline = 'Loading your numbers…';
  chartLabels: string[] = [];
  chartTitles: string[] = [];
  chartSeries: BarSeries[] = [];

  constructor(
    private profileService: ProfileService,
    private applicationService: ApplicationService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.profileService.getMyProfile().subscribe({
      next: (p) => {
        this.hasProfile = true;
        this.profileChecked = true;
        this.firstName = (p.fullName ?? '').trim().split(/\s+/)[0] ?? '';
      },
      error: () => (this.profileChecked = true),      // no profile yet -> we show a small hint
    });

    this.applicationService.getMyApplications().subscribe({
      next: (apps) => this.setStats(buildDashboardStats(apps)),
      error: () => {
        this.statsLoading = false;                    // the dashboard still works without numbers
        this.headline = 'Could not load your numbers right now.';
      },
    });
  }

  private setStats(s: DashboardStats) {
    this.stats = s;
    this.statsLoading = false;
    this.kpis = [
      { label: 'Applications', value: s.total, hint: `${s.active} still active` },
      { label: 'This month', value: s.thisMonth.applied, hint: s.thisMonth.title },
      { label: 'Interviews', value: s.interviewTotal, hint: `${s.thisMonth.interviews} from this month` },
      { label: 'Offers', value: s.offers, hint: 'offer + accepted' },
    ];
    this.chartLabels = s.monthly.map((m) => m.label);
    this.chartTitles = s.monthly.map((m) => m.title);
    this.chartSeries = [
      { name: 'Applied', values: s.monthly.map((m) => m.applied), tone: 'brand' },
      { name: 'Interviews', values: s.monthly.map((m) => m.interviews), tone: 'warn' },
    ];

    const overdue = s.upcoming.filter((u) => u.overdue).length;
    this.headline = s.total === 0
      ? 'Add your first application and your numbers will appear here.'
      : `${s.total} application${s.total === 1 ? '' : 's'}, ${s.active} still active`
        + (overdue ? ` — ${overdue} follow-up${overdue === 1 ? '' : 's'} overdue.` : '.');
  }

  edit() {
    this.router.navigate(['/profile-form']);
  }

  addApplication() {
    this.router.navigate(['/applications/new']);
  }
}

function greetingFor(now: Date): string {
  const h = now.getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}
