// @ghuri/admin — the Django admin for Ghuri. See ARCHITECTURE.md §9 (github.com/ghurijs/ghuri).
// Workers-safe: SSR with hono/jsx, no Node-only imports. @ghuri/storage is optional (file fields are duck-typed).
import { deleteSelected } from './actions'
import { AdminConfig } from './app'
import { GroupAdmin, UserAdmin } from './auth-admin'
import { action, display } from './decorators'
import {
  AllValuesFieldListFilter,
  BooleanFieldListFilter,
  ChoicesFieldListFilter,
  DateFieldListFilter,
  DateRangeFilter,
  EmptyFieldListFilter,
  FieldListFilter,
  ListFilter,
  MultipleChoicesFilter,
  MultipleRelatedFilter,
  NumericRangeFilter,
  RelatedFieldListFilter,
  RelatedOnlyFieldListFilter,
  SimpleListFilter,
} from './filters'
import { HORIZONTAL, InlineModelAdmin, ModelAdmin, StackedInline, TabularInline, VERTICAL } from './options'
import { AdminSite, register, site } from './site'

export { deleteSelected } from './actions'
export { AdminConfig } from './app'
export { GroupAdmin, UserAdmin } from './auth-admin'
export {
  ACTION_CHECKBOX,
  ALL_VAR,
  ChangeList,
  type ChangeListOptions,
  ERROR_FLAG,
  IncorrectLookupParameters,
  IS_POPUP_VAR,
  type ListFilterItem,
  ORDER_VAR,
  PAGE_VAR,
  SEARCH_VAR,
  TO_FIELD_VAR,
} from './changelist'
export {
  type ActionOptions,
  action,
  type DisplayOptions,
  display,
  getActionOptions,
  getDisplayOptions,
} from './decorators'
export {
  displayForField,
  displayForValue,
  type ListDisplayItem,
  labelForField,
  lookupField,
} from './display'
export {
  AllValuesFieldListFilter,
  BooleanFieldListFilter,
  ChoicesFieldListFilter,
  DateFieldListFilter,
  DateRangeFilter,
  EmptyFieldListFilter,
  FieldListFilter,
  type FilterChoice,
  type FilterForm,
  type FilterFormInput,
  type FilterFormOption,
  filterFormHidden,
  ListFilter,
  MultipleChoicesFilter,
  MultipleRelatedFilter,
  NumericRangeFilter,
  RelatedFieldListFilter,
  RelatedOnlyFieldListFilter,
  SimpleListFilter,
} from './filters'
export {
  type Choice,
  type FormDataLike,
  FormField,
  type FormFieldOptions,
  type FormsetSaveResult,
  InlineFormSet,
  ModelForm,
  type ModelFormOptions,
  toFormData,
  type WidgetType,
} from './forms'
export {
  addMessage,
  consumeMessages,
  DEBUG,
  ERROR,
  INFO,
  type Message,
  type MessageLevel,
  SUCCESS,
  WARNING,
} from './messages'
export {
  ACTION_FLAG_CHOICES,
  ADDITION,
  CHANGE,
  type ChangeMessage,
  type ChangeMessageEntry,
  DELETION,
  LogEntry,
  LogEntryManager,
} from './models'
export {
  type ActionFunction,
  BaseModelAdmin,
  constructSearch,
  type Fieldset,
  type FieldsetOptions,
  type FieldsetsInput,
  type FileWidgetInfo,
  type FormfieldOverrides,
  flattenFieldsets,
  getForeignKey,
  HORIZONTAL,
  InlineModelAdmin,
  ModelAdmin,
  normalizeFieldsets,
  type ObjectAction,
  type ObjectActionFunction,
  type ResolvedAction,
  type ResolvedObjectAction,
  StackedInline,
  SUBMIT_ACTION_VAR,
  type SubmitLineActionFunction,
  TabularInline,
  VERTICAL,
} from './options'
export {
  DisallowedModelAdminToField,
  fillRelatedUrl,
  POPUP_RESPONSE_MESSAGE,
  type PopupResponse,
  RELATED_PK_PLACEHOLDER,
  type RelatedWidgetInfo,
} from './related'
export {
  type AdminAssetsSetting,
  AdminSite,
  type AdminSiteOptions,
  AlreadyRegistered,
  DEFAULT_HTMX_URL,
  type ModelAdminClass,
  NotRegistered,
  register,
  site,
  VERSION,
} from './site'
export {
  type AdminAssets,
  type AdminContext,
  type AppEntry,
  type AppListProps,
  type BreadcrumbsProps,
  type Crumb,
  CsrfInput,
  type MessageListProps,
  type ModelEntry,
  type PageProps,
} from './templates/base'
export type {
  AdminFieldView,
  ChangeFormPageProps,
  FieldLineView,
  FieldsetProps,
  FieldsetView,
  InlineFormsetProps,
  InlineFormView,
  InlineView,
  SubmitRowProps,
  SubmitRowView,
} from './templates/changeform'
export type {
  ChangeListFilterView,
  ChangeListPageProps,
  DateHierarchyView,
  ResultCell,
  ResultHeader,
  ResultRow,
} from './templates/changelist'
export { FilterFormView } from './templates/changelist'
export type {
  ActionConfirmationPageProps,
  AppIndexPageProps,
  AutocompleteResult,
  AutocompleteResultsProps,
  DatabaseErrorPageProps,
  DeleteConfirmationPageProps,
  DeletedTree,
  HistoryEntry,
  HistoryPageProps,
  IndexPageProps,
  LoggedOutPageProps,
  LoginPageProps,
  MessagePageProps,
  PasswordChangeDonePageProps,
  PasswordFormField,
  PasswordFormPageProps,
  PopupResponsePageProps,
  RecentAction,
} from './templates/pages'
export {
  type ErrorListProps,
  FieldWidget,
  fieldId,
  type RelatedFieldWidgetWrapperProps,
  type WidgetProps,
} from './templates/widgets'
export {
  type AdminComponent,
  type AdminStaticFile,
  type AdminTheme,
  type AdminThemeOverrides,
  createTheme,
  defaultTheme,
  getAdminTheme,
  resolveTheme,
  setAdminTheme,
} from './theme'
export { quote, unquote } from './utils'

/**
 * Django's `from django.contrib import admin` namespace:
 * `admin.site.register(...)`, `@admin.register(Post)`, `admin.ModelAdmin`, `admin.display`, …
 */
export const admin = {
  site,
  register,
  AdminSite,
  AdminConfig,
  ModelAdmin,
  InlineModelAdmin,
  TabularInline,
  StackedInline,
  display,
  action,
  ListFilter,
  SimpleListFilter,
  FieldListFilter,
  BooleanFieldListFilter,
  ChoicesFieldListFilter,
  DateFieldListFilter,
  AllValuesFieldListFilter,
  RelatedFieldListFilter,
  RelatedOnlyFieldListFilter,
  EmptyFieldListFilter,
  DateRangeFilter,
  NumericRangeFilter,
  MultipleChoicesFilter,
  MultipleRelatedFilter,
  UserAdmin,
  GroupAdmin,
  HORIZONTAL,
  VERTICAL,
  deleteSelected,
}
