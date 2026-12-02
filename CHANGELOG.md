# Changelog

## 0.1.0-alpha.2

- Fixed: on screens wider than 1024px the options of a searchable select were pushed about 170px to the right
  inside the dropdown, with the highlight covering only the text. The form rule for radio lists
  (`form .aligned ul`) no longer applies to the dropdown's list.

## 0.1.0-alpha.1

- Admin themes: everything the admin renders is resolved through an `AdminTheme` (`Page`, the site and ModelAdmin
  pages, `Fieldset`, `InlineFormset`, `SubmitRow`, `Widget`, `ErrorList`, … plus the static files served at
  `<admin>/static/`), so a separate package can replace the look. `AdminSite.theme` / the `theme` option /
  `getTheme()`, `setAdminTheme()` / `getAdminTheme()` for every site, `createTheme()`, `defaultTheme`, and the prop
  types of every themable component are exported. `AdminContext` gains `theme`. The default theme renders the same
  HTML as before.
- Static files are routed with `<path:path>`, so theme files may live in subdirectories (`fonts/x.woff2`).
- Added: searchable selects. `admin.js` turns single `<select>`s with more than 10 options inside a form
  (inline rows added later included) into a filterable dropdown (`select-search*` classes); opt out with
  `data-no-search`.
- Fixed: the header no longer shrinks on tall pages (`flex-shrink: 0`), and the submit row's "Delete" / "Close"
  links are tall enough for their label under `box-sizing: border-box`.
- Fixed: single selects draw their own arrow, 9px inside the right edge with room for it, in place of the browser's
  arrow that sat against the rounded corner; searchable selects use the same arrow.
- `@display` / `@action` also work as legacy decorators compiled by Babel with decorator metadata (jiti — the `ghuri` CLI's loader).
- Function actions take a `name` option; anonymous (arrow) functions fall back to a slug of the description instead of the shared name `action`.

## 0.1.0-alpha.0

- Initial alpha: a Django-admin clone for Ghuri.
- `AdminSite` (default `admin.site`, custom sites, `register` / `unregister` / `isRegistered`, `@admin.register`
  for TC39 and legacy decorators), Django URL names in the site namespace, site-wide actions.
- `ModelAdmin` with Django's change list options (`listDisplay`, `listDisplayLinks`, `listFilter`,
  `listSelectRelated`, `listPerPage`, `listMaxShowAll`, `listEditable`, `searchFields` with `^ = @` prefixes and
  related lookups, `searchHelpText`, `dateHierarchy`, `ordering`, `sortableBy`, `showFullResultCount`,
  `emptyValueDisplay`, actions), form options (`fields`, `exclude`, `fieldsets` with `collapse`/`wide`,
  `readonlyFields`, `prepopulatedFields`, `rawIdFields`, `autocompleteFields`, `filterHorizontal`/`Vertical`,
  `radioFields`, `formfieldOverrides`, `saveAs`, `saveOnTop`, `viewOnSite`), hooks and permission methods.
- `display()` and `action()` decorators / helpers; `SimpleListFilter` and field list filters.
- `TabularInline` / `StackedInline` with `extra`, `minNum`, `maxNum`, `canDelete`, `fkName`, `showChangeLink`.
- A ModelForm/formset layer driven by `Field.formHint()`, `toPython()` and `fullClean()`, with widgets for
  every field type, file uploads (optional `@ghuri/storage`) and Django's error messages.
- Pages: login, logout, password change, index with recent actions, app index, change list (search, filters,
  date hierarchy, multi-column sorting, pagination, "show all", bulk actions with select-across, "delete
  selected" with confirmation), add/change forms with inlines, delete confirmation listing cascaded and
  protected objects, object history, autocomplete JSON/htmx endpoint.
- `UserAdmin` (password hash summary, change-password form, add form with two passwords) and `GroupAdmin`,
  registered automatically when `auth` is installed.
- `AdminConfig` with the `LogEntry` model (`django_admin_log`) and its migration (adapted to `AUTH_USER_MODEL`).
- One embedded stylesheet (Django look, responsive, light/dark) and a small progressive-enhancement script,
  served with long cache headers; htmx from a CDN by default (`ADMIN_ASSETS` to self-host).
