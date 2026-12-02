// Index, app index, login/logout, password change, delete confirmations and history pages.
import type { Child } from 'hono/jsx'
import type { ObjectAction } from '../options'
import type { PopupResponse } from '../related'
import type { AdminSite } from '../site'
import { type AdminContext, type Crumb, CsrfInput } from './base'

export interface RecentAction {
  className: 'addlink' | 'changelink' | 'deletelink'
  repr: string
  url: string | null
  contentType: string
}

export interface IndexPageProps {
  ctx: AdminContext
  /** The current user's latest LogEntries ("Recent actions"). */
  recent: RecentAction[]
}

export function IndexPage({ ctx, recent }: IndexPageProps) {
  const { Page, AppList } = ctx.theme
  return (
    <Page ctx={ctx} title={ctx.indexTitle} bodyClass="dashboard" contentClass="colMS">
      <div id="content-main">
        <AppList apps={ctx.availableApps} />
      </div>
      <div id="content-related">
        <div class="module" id="recent-actions-module">
          <h2>Recent actions</h2>
          <h3>My actions</h3>
          {recent.length ? (
            <ul class="actionlist">
              {recent.map((a) => (
                <li class={a.className}>
                  <span class="visually-hidden">
                    {a.className === 'addlink'
                      ? 'Added:'
                      : a.className === 'changelink'
                        ? 'Changed:'
                        : 'Deleted:'}
                  </span>
                  {a.url ? <a href={a.url}>{a.repr}</a> : a.repr}
                  <br />
                  <span class="mini quiet">{a.contentType || 'Unknown content'}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p>None available</p>
          )}
        </div>
      </div>
    </Page>
  )
}

export interface AppIndexPageProps {
  ctx: AdminContext
  appLabel: string
  appName: string
  apps: AdminContext['availableApps']
}

export function AppIndexPage({ ctx, appLabel, appName, apps }: AppIndexPageProps) {
  const { Page, AppList } = ctx.theme
  return (
    <Page
      ctx={ctx}
      title={`${appName} administration`}
      bodyClass={`app-${appLabel} dashboard`}
      breadcrumbs={[{ label: 'Home', url: ctx.urls.index }, { label: appName }]}
      navSidebar
    >
      <div id="content-main">
        <AppList apps={apps} currentApp={appLabel} />
      </div>
    </Page>
  )
}

export interface LoginPageProps {
  ctx: AdminContext
  action: string
  next: string
  username: string
  usernameLabel: string
  errors: string[]
  authenticatedNotStaff: string | null
  passwordResetUrl: string | null
}

export function LoginPage(p: LoginPageProps) {
  const { Page, ErrorList } = p.ctx.theme
  return (
    <Page ctx={p.ctx} title="Log in" heading={null} bodyClass="login" hideUserTools contentClass="colM">
      {p.errors.length ? (
        <p class="errornote">
          {p.errors.length === 1 ? 'Please correct the error below.' : 'Please correct the errors below.'}
        </p>
      ) : null}
      <ErrorList errors={p.errors} nonfield />
      {p.authenticatedNotStaff ? (
        <p class="errornote">
          You are authenticated as {p.authenticatedNotStaff}, but are not authorized to access this page.
          Would you like to login to a different account?
        </p>
      ) : null}
      <div id="content-main">
        <form action={p.action} method="post" id="login-form">
          <CsrfInput token={p.ctx.csrfToken} />
          <div class="form-row">
            <label class="required" for="id_username">
              {p.usernameLabel}:
            </label>
            <input
              type="text"
              name="username"
              autofocus
              autocapitalize="none"
              autocomplete="username"
              maxlength={150}
              required
              id="id_username"
              value={p.username}
            />
          </div>
          <div class="form-row">
            <label class="required" for="id_password">
              Password:
            </label>
            <input
              type="password"
              name="password"
              autocomplete="current-password"
              required
              id="id_password"
            />
            <input type="hidden" name="next" value={p.next} />
          </div>
          {p.passwordResetUrl ? (
            <div class="password-reset-link">
              <a href={p.passwordResetUrl}>Forgotten your password or username?</a>
            </div>
          ) : null}
          <div class="submit-row">
            <input type="submit" value="Log in" />
          </div>
        </form>
      </div>
    </Page>
  )
}

export interface LoggedOutPageProps {
  ctx: AdminContext
  loginUrl: string
}

export function LoggedOutPage({ ctx, loginUrl }: LoggedOutPageProps) {
  const { Page } = ctx.theme
  return (
    <Page ctx={ctx} title="Logged out" heading={null} breadcrumbs={[{ label: 'Home', url: ctx.urls.index }]}>
      <p>Thanks for spending some quality time with the web site today.</p>
      <p>
        <a href={loginUrl}>Log in again</a>
      </p>
    </Page>
  )
}

export interface PasswordFormField {
  name: string
  label: string
  errors: string[]
  help?: Child
  autocomplete: string
}

export interface PasswordFormPageProps {
  ctx: AdminContext
  title: string
  breadcrumbs: Crumb[]
  action: string
  intro: Child
  fields: PasswordFormField[]
  nonFieldErrors: string[]
  submitLabel: string
  bodyClass?: string
}

export function PasswordFormPage(p: PasswordFormPageProps) {
  const { Page, ErrorList } = p.ctx.theme
  const errorCount = p.nonFieldErrors.length + p.fields.reduce((n, f) => n + (f.errors.length ? 1 : 0), 0)
  return (
    <Page ctx={p.ctx} title={p.title} breadcrumbs={p.breadcrumbs} bodyClass={p.bodyClass}>
      <div id="content-main">
        <form method="post" action={p.action} novalidate>
          <CsrfInput token={p.ctx.csrfToken} />
          <div>
            {errorCount ? (
              <p class="errornote">
                {errorCount === 1 ? 'Please correct the error below.' : 'Please correct the errors below.'}
              </p>
            ) : null}
            <ErrorList errors={p.nonFieldErrors} nonfield />
            <p>{p.intro}</p>
            <fieldset class="module aligned wide">
              {p.fields.map((f) => (
                <div class={`form-row${f.errors.length ? ' errors' : ''}`}>
                  <ErrorList errors={f.errors} />
                  <div class="flex-container">
                    <label for={`id_${f.name}`} class="required">
                      {f.label}:
                    </label>
                    <input
                      type="password"
                      name={f.name}
                      autocomplete={f.autocomplete}
                      required
                      id={`id_${f.name}`}
                    />
                  </div>
                  {f.help ? <div class="help">{f.help}</div> : null}
                </div>
              ))}
            </fieldset>
            <div class="submit-row">
              <input type="submit" value={p.submitLabel} class="default" />
            </div>
          </div>
        </form>
      </div>
    </Page>
  )
}

export interface MessagePageProps {
  ctx: AdminContext
  title: string
  breadcrumbs: Crumb[]
  children?: Child
}

export function MessagePage({ ctx, title, breadcrumbs, children }: MessagePageProps) {
  const { Page } = ctx.theme
  return (
    <Page ctx={ctx} title={title} breadcrumbs={breadcrumbs}>
      {children}
    </Page>
  )
}

export interface PasswordChangeDonePageProps {
  ctx: AdminContext
}

export function PasswordChangeDonePage({ ctx }: PasswordChangeDonePageProps) {
  const { MessagePage } = ctx.theme
  return (
    <MessagePage
      ctx={ctx}
      title="Password change successful"
      breadcrumbs={[{ label: 'Home', url: ctx.urls.index }, { label: 'Password change' }]}
    >
      <p>Your password was changed.</p>
    </MessagePage>
  )
}

export interface DatabaseErrorPageProps {
  ctx: AdminContext
}

export function DatabaseErrorPage({ ctx }: DatabaseErrorPageProps) {
  const { MessagePage } = ctx.theme
  return (
    <MessagePage ctx={ctx} title="Database error" breadcrumbs={[{ label: 'Home', url: ctx.urls.index }]}>
      <p>
        Something’s wrong with your database installation. Make sure the appropriate database tables have been
        created, and make sure the database is readable by the appropriate user.
      </p>
    </MessagePage>
  )
}

export interface AutocompleteResult {
  id: string
  text: string
}

/** No `ctx`: building it would consume the request's flash messages. */
export interface AutocompleteResultsProps {
  /** The admin site answering the request. */
  site: AdminSite
  results: AutocompleteResult[]
  /** 1-based page of results. */
  page: number
  /** Whether a further page exists. */
  more: boolean
}

/** The autocomplete endpoint's HTML fragment (requests sent by htmx). */
export function AutocompleteResults({ results }: AutocompleteResultsProps) {
  return (
    <ul class="autocomplete-list">
      {results.length ? (
        results.map((r) => (
          <li>
            <a href="#" data-autocomplete-id={r.id}>
              {r.text}
            </a>
          </li>
        ))
      ) : (
        <li class="quiet">No results found</li>
      )}
    </ul>
  )
}

/** Nested list of objects to delete (Django's `unordered_list`). */
export type DeletedTree = Array<{ label: Child; children: DeletedTree }>

export function NestedList({ items }: { items: DeletedTree }) {
  return (
    <>
      {items.map((it) => (
        <li>
          {it.label}
          {it.children.length ? (
            <ul>
              <NestedList items={it.children} />
            </ul>
          ) : null}
        </li>
      ))}
    </>
  )
}

export interface DeleteConfirmationPageProps {
  ctx: AdminContext
  title: string
  breadcrumbs: Crumb[]
  bodyClass: string
  objectName: string
  objectRepr: string
  deletedObjects: DeletedTree
  modelCount: Array<[string, number]>
  permsLacking: string[]
  protectedObjects: Child[]
  hidden: Array<[string, string]>
  action: string
  cancelUrl: string
  /** Bulk delete (delete_selected). */
  bulk?: boolean
  currentModel?: unknown
}

export function DeleteConfirmationPage(p: DeleteConfirmationPageProps) {
  const { Page } = p.ctx.theme
  const what = p.bulk ? `the selected ${p.objectName}` : `the ${p.objectName} “${p.objectRepr}”`
  let body: Child
  if (p.permsLacking.length) {
    body = (
      <>
        <p>
          {p.bulk
            ? `Deleting the selected ${p.objectName} would result in deleting related objects, but your account doesn’t have permission to delete the following types of objects:`
            : `Deleting ${what} would result in deleting related objects, but your account doesn’t have permission to delete the following types of objects:`}
        </p>
        <h2>Objects</h2>
        <ul id="deleted-objects">
          {p.permsLacking.map((x) => (
            <li>{x}</li>
          ))}
        </ul>
      </>
    )
  } else if (p.protectedObjects.length) {
    body = (
      <>
        <p>
          {p.bulk
            ? `Deleting the selected ${p.objectName} would require deleting the following protected related objects:`
            : `Deleting ${what} would require deleting the following protected related objects:`}
        </p>
        <ul>
          {p.protectedObjects.map((x) => (
            <li>{x}</li>
          ))}
        </ul>
      </>
    )
  } else {
    body = (
      <>
        <p>
          {p.bulk
            ? `Are you sure you want to delete the selected ${p.objectName}? All of the following objects and their related items will be deleted:`
            : `Are you sure you want to delete ${what}? All of the following related items will be deleted:`}
        </p>
        <h2>Summary</h2>
        <ul>
          {p.modelCount.map(([name, count]) => (
            <li>
              {name}: {count}
            </li>
          ))}
        </ul>
        <h2>Objects</h2>
        <ul id="deleted-objects">
          <NestedList items={p.deletedObjects} />
        </ul>
        <form method="post" action={p.action}>
          <CsrfInput token={p.ctx.csrfToken} />
          <div>
            {p.hidden.map(([k, v]) => (
              <input type="hidden" name={k} value={v} />
            ))}
            <input type="hidden" name="post" value="yes" />
            <input type="submit" value="Yes, I’m sure" />{' '}
            <a href={p.cancelUrl} class="button cancel-link">
              No, take me back
            </a>
          </div>
        </form>
      </>
    )
  }
  return (
    <Page
      ctx={p.ctx}
      title={p.title}
      bodyClass={p.bodyClass}
      breadcrumbs={p.breadcrumbs}
      navSidebar
      currentModel={p.currentModel}
    >
      <div class="delete-confirmation">{body}</div>
    </Page>
  )
}

/** Django's `delete_selected_confirmation.html`: by default the delete page in bulk mode. */
export function DeleteSelectedConfirmationPage(p: DeleteConfirmationPageProps) {
  const { DeleteConfirmationPage } = p.ctx.theme
  return <DeleteConfirmationPage {...p} bulk />
}

export interface HistoryEntry {
  time: string
  isoTime: string
  user: string
  message: string
}

export interface HistoryPageProps {
  ctx: AdminContext
  title: string
  subtitle: string
  breadcrumbs: Crumb[]
  bodyClass: string
  entries: HistoryEntry[]
  currentModel?: unknown
}

export function HistoryPage({
  ctx,
  title,
  subtitle,
  breadcrumbs,
  bodyClass,
  entries,
  currentModel,
}: HistoryPageProps) {
  const { Page } = ctx.theme
  return (
    <Page
      ctx={ctx}
      title={title}
      subtitle={subtitle}
      breadcrumbs={breadcrumbs}
      bodyClass={bodyClass}
      navSidebar
      currentModel={currentModel}
    >
      <div id="content-main">
        <div id="change-history" class="module">
          {entries.length ? (
            <table>
              <thead>
                <tr>
                  <th scope="col">Date/time</th>
                  <th scope="col">User</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr>
                    <th scope="row">
                      <time datetime={e.isoTime}>{e.time}</time>
                    </th>
                    <td>{e.user}</td>
                    <td>{e.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p>This object doesn’t have a change history. It probably wasn’t added via this admin site.</p>
          )}
        </div>
      </div>
    </Page>
  )
}

/** No `ctx`: building it would consume the request's flash messages, which belong to the opener's next page. */
export interface PopupResponsePageProps {
  /** The admin site answering the request. */
  site: AdminSite
  /** What to report back to the opener / parent frame. */
  response: PopupResponse
  /** URL of one of the theme's static files (`popup_response.js` in the default theme). */
  staticUrl: (name: string) => string
}

/**
 * The page a related-object popup answers with after saving or deleting (Django's `popup_response.html`):
 * `popup_response.js` posts `{ type: 'ghuri:admin:popup-response', ...response }` to the opener and the parent
 * frame, then closes the popup window.
 */
export function PopupResponsePage({ response, staticUrl }: PopupResponsePageProps) {
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <title>Popup closing…</title>
        <script
          id="ghuri-admin-popup-response"
          src={staticUrl('popup_response.js')}
          data-popup-response={JSON.stringify(response)}
        ></script>
      </head>
      <body></body>
    </html>
  )
}

export interface ActionConfirmationPageProps {
  ctx: AdminContext
  title: string
  breadcrumbs: Crumb[]
  bodyClass: string
  /** The row / detail action about to run (`action.confirm` is the question). */
  action: ObjectAction
  objectName: string
  objectRepr: string
  /** POST here with `hidden` to run it. */
  formAction: string
  hidden: Array<[string, string]>
  cancelUrl: string
  currentModel?: unknown
}

/** Confirmation of a row / detail action with `confirm` (shown when JavaScript did not confirm already). */
export function ActionConfirmationPage(p: ActionConfirmationPageProps) {
  const { Page } = p.ctx.theme
  return (
    <Page
      ctx={p.ctx}
      title={p.title}
      bodyClass={p.bodyClass}
      breadcrumbs={p.breadcrumbs}
      navSidebar
      currentModel={p.currentModel}
    >
      <div class="delete-confirmation">
        <p>{p.action.confirm}</p>
        <p>
          {p.objectName}: <strong>{p.objectRepr}</strong>
        </p>
        <form method="post" action={p.formAction}>
          <CsrfInput token={p.ctx.csrfToken} />
          <div>
            {p.hidden.map(([k, v]) => (
              <input type="hidden" name={k} value={v} />
            ))}
            <input type="submit" value="Yes, I’m sure" />{' '}
            <a href={p.cancelUrl} class="button cancel-link">
              No, take me back
            </a>
          </div>
        </form>
      </div>
    </Page>
  )
}
