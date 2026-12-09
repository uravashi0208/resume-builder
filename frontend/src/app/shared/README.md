# Shared UI Components

## Folder Structure
```
src/app/shared/
├── shared.module.ts          ← Import this in AppModule
├── index.ts                  ← Barrel exports
└── components/
    ├── input-field/          ← <app-input-field>
    ├── textarea-field/       ← <app-textarea-field>
    ├── checkbox-field/       ← <app-checkbox-field>
    ├── radio-group/          ← <app-radio-group>
    ├── select-field/         ← <app-select-field>
    ├── date-picker/          ← <app-date-picker>
    └── year-picker/          ← <app-year-picker>
```

## Setup
`app.module.ts` ma `SharedModule` import karo — ek vaar karva thi badha components available thai jay:
```ts
import { SharedModule } from './shared/shared.module';

@NgModule({
  imports: [BrowserModule, AppRoutingModule, HttpClientModule, SharedModule],
})
export class AppModule {}
```

---

## Component Usage Examples

### `<app-input-field>`
```html
<app-input-field
  label="Full Name"
  placeholder="Enter name"
  type="text"           <!-- text | email | password | number | tel | url -->
  [required]="true"
  hint="Your legal name"
  [control]="form.get('fullName')"   <!-- for error display -->
  formControlName="fullName">
</app-input-field>
```

### `<app-textarea-field>`
```html
<app-textarea-field
  label="About Me"
  [rows]="4"
  [maxLength]="500"
  [showToolbar]="true"   <!-- shows Bold/Italic/Underline/Bullet toolbar -->
  formControlName="aboutMe">
</app-textarea-field>
```

### `<app-checkbox-field>`
```html
<app-checkbox-field
  label="Present"
  description="I currently work here"
  formControlName="present">
</app-checkbox-field>
```

### `<app-radio-group>`
```html
<app-radio-group
  label="Job type"
  layout="horizontal"   <!-- vertical (default) | horizontal -->
  [options]="[
    { value: 'full', label: 'Full time' },
    { value: 'part', label: 'Part time' },
    { value: 'intern', label: 'Internship' }
  ]"
  formControlName="jobType">
</app-radio-group>
```

### `<app-select-field>`
```html
<app-select-field
  label="Status"
  placeholder="-- Select Status --"
  [options]="[
    { value: 'Applied',   label: 'Applied' },
    { value: 'Accepted',  label: 'Accepted' },
    { value: 'Rejected',  label: 'Rejected' }
  ]"
  formControlName="status">
</app-select-field>
```

### `<app-date-picker>`
```html
<!-- Simple date -->
<app-date-picker
  label="Start Date"
  formControlName="startDate">
</app-date-picker>

<!-- End date with "Present" toggle -->
<app-date-picker
  label="End Date"
  [allowPresent]="true"
  formControlName="endDate">
</app-date-picker>
```

### `<app-year-picker>`
```html
<!-- Used in Education section — year-only grid -->
<app-year-picker
  label="Start Year"
  [startYear]="1990"
  [endYear]="2030"
  [allowPresent]="true"
  formControlName="startDate">
</app-year-picker>
```

---

## All Components Support
- `formControlName` (Reactive Forms)
- `[control]="form.get('field')"` for error display
- `[required]="true"` — shows `*` on label
- `[disabled]="true"` — disables the input
- `[errorMessage]="'Custom error'"` — override default error text
- Auto error display on `touched + invalid`

---

## Design-system rules (read before writing CSS)

All look-and-feel lives in `src/styles.css` (tokens + shared classes) and `src/auth.css` (login/register layout).
Component CSS files should only hold layout that is unique to that component.

| Need | Use |
|---|---|
| Colours, radius, font-size, shadow | tokens: `var(--brand)`, `--text-muted`, `--border`, `--r-md`, `--fs-sm` … **never a hex value** |
| flex / grid / gap / alignment | utilities: `d-flex align-center justify-between gap-3 flex-column flex-wrap flex-1 d-grid grid-2` |
| Frosted surface | `glass` (+ `glass-pill` / `card-round`) |
| Buttons | `btn-primary` `btn-secondary` `btn-danger` `btn-ghost` `btn-add` `btn-icon` (+ `btn-sm`, `btn-block`) |
| Tabs / side nav | `tabs` (children get `.active`), `nav-item` |
| Form control | `field` `field-label` `field-input|textarea|select` `is-invalid` `field-hint` `field-error` |
| Check / radio / switch | `check` + `check-box` (`round`, `sm`), `switch` |
| Option buttons | `opt` + `opt-tile` / `opt-sq` / `opt-sm`, group them with `opt-group` |
| Page shell | `page` (width via `style="--page-w:1100px"`), `page-head`, `page-title`, `panel-title`, `card-title` |
| Status / messages | `badge applied|accepted|rejected`, `msg-error`, `msg-success` |

---

## Layout / UI building blocks (added in the clean-up)

Write once, use everywhere. All are declared in `SharedModule`.

| Component | What it replaces |
|---|---|
| `<app-icon name="back" [size]="18">` | every inline `<svg>` (logo, back, close, arrow, logout, check, calendar, pin, eye) |
| `<app-brand link="/dashboard" [size]="32">` | logo + "ResumeBuilder" text (navbar, login/register hero) |
| `<app-page-header eyebrow title accent>` + `[meta]` slot | the `.page-head` markup of every page |
| `<app-status-badge [status]>` | Applied / Accepted / Rejected pill (table, CV page) |
| `<app-state [loading]` / `message>` | "Loading…" and empty states |
| `<app-spinner [size]>` | the one loading spinner (used by `app-state` and the "server is waking up" banner) |
| `<app-status-bar [items]>` | one thin bar split by status (dashboard pipeline, filter strip) |
| `<app-status-filter [counts] [(value)]>` | applications summary strip: total + bar + clickable status pills = the status filter |
| `<app-bar-chart [labels] [series]>` | small grouped bar chart in plain CSS (dashboard) |
| `<app-due-chip kind date overdue>` | "Interview · 3 Dec 2026" / "Follow-up · overdue" pill (table, board, dashboard) |
| `<app-status-timeline [history]>` | vertical timeline of status changes (date, time, days since the previous step) |
| `<app-count-up [value] suffix>` | number that counts up when it appears (respects reduced-motion) |
| `<app-progress-ring [value]>` | animated circular progress; centre content is projected |
| `<app-segmented-tabs [options] [(value)]>` | CV / Job description / Side by side switcher |
| `<app-form-section title [card]>` | a titled form block (card on stacked pages, panel in the editor) |
| `<app-array-field [array] [create] addLabel>` | every "list of rows + ✕ + + Add" (education, experience, skills, languages, competencies…) |
| `<app-auth-card …>` | the card shared by Login and Register |

The CV form itself lives in **one** place: `components/cv-form` (`<app-cv-form [form] section>`) with
`services/cv-form.service.ts` (`build()` / `patch()`), used by both the Profile page and the Application editor.
Section list + language levels: `models/cv-sections.ts`. Status values: `APPLICATION_STATUSES` in `models/application.model.ts`.

Status colours live in ONE place: the global `.st-<status>` classes in `styles.css` (`--st`, `--st-bg`). Status list: `APPLICATION_STATUSES` in `models/application.model.ts` (keep in sync with `STATUSES` in `backend/controllers/applicationController.js`).
Dashboard maths: `models/application-stats.ts` (pure functions). Dates: `shared/utils/date.ts`.
