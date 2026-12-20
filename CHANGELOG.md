# Changelog

## 0.1.0-alpha.7

- Fixed: searchable selects (more than 10 options) could not be used on a phone. Opening one focuses its search box,
  which brings up the keyboard; that scrolls (iOS) or resizes (Android) the page, and the panel closed on either. The
  panel now follows its select, and its list fits the space the keyboard leaves. A press outside, Escape and Tab still
  close it.
- Fixed: after an upgrade, browsers kept running the old `admin.js` and `admin.css`. Both are cached for a year, and
  the version in their URL had stayed at 0.1.0-alpha.4. Their URLs now carry a hash of the content, as theme files'
  already did, and `VERSION` is read from `package.json`.

## 0.1.0-alpha.6

- Hono 5: the `hono` peer and dev dependency is now `^5.0.0`, and `engines.node` is `>=22.12` (Hono 5 needs it). Apps
  must upgrade `hono` with this release.

## 0.1.0-alpha.5

- `AdminSite.register()` refuses models with a composite primary key (`ImproperlyConfigured`), as Django's admin does.

## 0.1.0-alpha.4

- Fixed: popup-mode pages (`?_popup=1`) answer with `X-Frame-Options: SAMEORIGIN`, so a theme can show the
  related-object form in a frame (the admin theme's side drawer) under the default `X_FRAME_OPTIONS: 'DENY'`.
  Before, the frame was refused and the theme fell back to a popup window unless the project loosened the setting
  for the whole site. Only the admin's own origin may frame these pages, and only these pages; a header the view
  set itself is kept.

## 0.1.0-alpha.3

- Related-object links (Django's `RelatedFieldWidgetWrapper`): select, select-multiple, filter-horizontal/vertical
  and autocomplete widgets of a FK / M2M whose model is registered on the same site get add / change / delete /
  view links, each only with the related admin's permission (change / delete / view only for single values;
  no delete link for `CASCADE` foreign keys). Turn a link off with the new `FormField` options `canAddRelated`,
  `canChangeRelated`, `canDeleteRelated`, `canViewRelated` (through `formfieldOverrides` or
  `formfieldForDbField()`). The data is on `field.meta.related` (`RelatedWidgetInfo`), rendered by the new
  themable `RelatedFieldWidgetWrapper`; `FieldWidget` renders a widget with its links.
- Related-object popups: `_popup=1` on the add, change and delete views renders them without the site chrome
  (body class `popup`), keeps `_popup` / `_to_field` through the post, and answers with the new themable
  `PopupResponsePage`, whose `popup_response.js` posts `{ type: 'ghuri:admin:popup-response', action, value, obj,
  newValue? }` to `window.opener` and `window.parent` (same origin). `_to_field` is validated as in Django
  (`DisallowedModelAdminToField`, 400). The default theme opens the links in a popup window and adds, renames or
  removes the option in the opener's widget (including searchable selects and autocomplete widgets).
- `responseDelete(c, objDisplay, objId?)` takes the deleted object's id (used for popups).
- Single-object actions, after django-unfold: `actionsRow` (a button per changelist row), `actionsDetail` (the
  change page's object tools) and `actionsSubmitLine` (submit-row buttons that save, then run the action). Each
  is a list of method names or `action()` functions; row / detail actions get `(c, objectId)` and run by POST
  (CSRF-checked) to the new `<id>/actions/<name>/` URL, submit-line actions get `(c, obj)` after the save.
  Return a Response, or nothing to go back with a message (a default one when the action queued none).
  `action()` takes `confirm` (asked by `admin.js`, or on the new themable `ActionConfirmationPage` without
  JavaScript), `primary` and `icon`; `permissions` are checked with `has<P>Permission(c, obj)`. Themes get
  `ObjectAction`s on `ResultRow.actions`, `ChangeFormPageProps.detailActions` and `SubmitRowView.actions`.
- List filters to opt into in `listFilter`: `DateRangeFilter` (the date filter's presets plus a custom
  `<field>__from` / `<field>__to` range, both inclusive), `NumericRangeFilter` (`<field>__gte` / `<field>__lte`),
  `MultipleChoicesFilter` (`<field>__in`) and `MultipleRelatedFilter` (`<field>__<target>__in`; FK, M2M or
  reverse), the multiple ones with per-value counts over the admin's queryset. Values may repeat or be
  comma-separated and survive paging and sorting. Bad input is ignored with a warning message (and
  `ListFilter.errors`). Each filter has a `form(cl)`: a `FilterForm` on `ChangeListFilterView.form` for themes,
  rendered by the default theme as a small GET form in the filter sidebar (`FilterFormView`).
- For themes: `AdminContext.site` (the `AdminSite` rendering the page), `ModelForm.modelAdmin` (the ModelAdmin or
  inline admin that built the form, so `Widget` and `RelatedFieldWidgetWrapper` can read admin options on any
  site), `site` on the context-less `AutocompleteResultsProps` / `PopupResponsePageProps`,
  `ResultRow.deleteUrl` (the delete page when `hasDeletePermission(c, obj)`, else null; not shown by the
  default theme) and `field.meta.file` on file / image widgets (`FileWidgetInfo`: `accept` and the extensions
  every `FileExtensionValidator` allows; `@ghuri/storage` has no size validator, so no size limit is exposed).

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
