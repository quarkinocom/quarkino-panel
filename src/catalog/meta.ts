import type { CatalogMeta } from "./types";

import { accordionEntry } from "./entries/Accordion.ts";
import { alertEntry } from "./entries/Alert.ts";
import { aspectRatioEntry } from "./entries/AspectRatio.ts";
import { auditTimelineEntry } from "./entries/AuditTimeline.ts";
import { avatarEntry } from "./entries/Avatar.ts";
import { badgeEntry } from "./entries/Badge.ts";
import { booleanFieldEntry } from "./entries/BooleanField.ts";
import { breadcrumbEntry } from "./entries/Breadcrumb.ts";
import { bulkActionBarEntry } from "./entries/BulkActionBar.ts";
import { buttonEntry } from "./entries/Button.ts";
import { buttonGroupEntry } from "./entries/ButtonGroup.ts";
import { carouselEntry } from "./entries/Carousel.ts";
import { cardEntry } from "./entries/Card.ts";
import { chartCanvasEntry } from "./entries/ChartCanvas.ts";
import { checkboxEntry } from "./entries/Checkbox.ts";
import { checkboxFieldEntry } from "./entries/CheckboxField.ts";
import { codeBlockEntry } from "./entries/CodeBlock.ts";
import { collapsibleEntry } from "./entries/Collapsible.ts";
import { comboboxEntry } from "./entries/Combobox.ts";
import { commandPaletteEntry } from "./entries/CommandPalette.ts";
import { confirmDialogEntry } from "./entries/ConfirmDialog.ts";
import { contextMenuEntry } from "./entries/ContextMenu.ts";
import { copyButtonEntry } from "./entries/CopyButton.ts";
import { copyableValueEntry } from "./entries/CopyableValue.ts";
import { dashboardGridEntry } from "./entries/DashboardGrid.ts";
import { dataTableEntry } from "./entries/DataTable.ts";
import { dateFieldEntry } from "./entries/DateField.ts";
import { calendarEntry } from "./entries/Calendar.ts";
import { datePickerEntry } from "./entries/DatePicker.ts";
import { timePickerEntry } from "./entries/TimePicker.ts";
import { detailShellEntry } from "./entries/DetailShell.ts";
import { diffViewerEntry } from "./entries/DiffViewer.ts";
import { dropdownMenuEntry } from "./entries/DropdownMenu.ts";
import { dropZoneEntry } from "./entries/DropZone.ts";
import { editorEntry } from "./entries/Editor.ts";
import { emailFieldEntry } from "./entries/EmailField.ts";
import { emptyStateEntry } from "./entries/EmptyState.ts";
import { errorStateEntry } from "./entries/ErrorState.ts";
import { filterBarEntry } from "./entries/FilterBar.ts";
import { fieldSetEntry } from "./entries/FieldSet.ts";
import { figureStackEntry } from "./entries/FigureStack.ts";
import { factListEntry } from "./entries/FactList.ts";
import { blockGridEntry } from "./entries/BlockGrid.ts";
import { statRowEntry } from "./entries/StatRow.ts";
import { stateFlowEntry } from "./entries/StateFlow.ts";
import { messagePreviewEntry } from "./entries/MessagePreview.ts";
import { formFieldEntry } from "./entries/FormField.ts";
import { gaugeEntry } from "./entries/Gauge.ts";
import { helpPanelEntry } from "./entries/HelpPanel.ts";
import { hintEntry } from "./entries/Hint.ts";
import { holdToConfirmButtonEntry } from "./entries/HoldToConfirmButton.ts";
import { hoverCardEntry } from "./entries/HoverCard.ts";
import { inlineRefreshEntry } from "./entries/InlineRefresh.ts";
import { inputEntry } from "./entries/Input.ts";
import { itemEntry } from "./entries/Item.ts";
import { kbdEntry } from "./entries/Kbd.ts";
import { listSortEntry } from "./entries/ListSort.ts";
import { listShellEntry } from "./entries/ListShell.ts";
import { logTailEntry } from "./entries/LogTail.ts";
import { maskedInputEntry } from "./entries/MaskedInput.ts";
import { shebaInputEntry } from "./entries/ShebaInput.ts";
import { nationalIdInputEntry } from "./entries/NationalIdInput.ts";
import { cardNumberInputEntry } from "./entries/CardNumberInput.ts";
import { mediaFieldEntry } from "./entries/MediaField.ts";
import { menubarEntry } from "./entries/Menubar.ts";
import { missingValueEntry } from "./entries/MissingValue.ts";
import { modalEntry } from "./entries/Modal.ts";
import { widgetPickerEntry } from "./entries/WidgetPicker.ts";
import { widgetSettingsEntry } from "./entries/WidgetSettings.ts";
import { multiSelectFieldEntry } from "./entries/MultiSelectField.ts";
import { nativeSelectEntry } from "./entries/NativeSelect.ts";
import { notificationCentreEntry } from "./entries/NotificationCentre.ts";
import { numberFieldEntry } from "./entries/NumberField.ts";
import { numberInputEntry } from "./entries/NumberInput.ts";
import { numberValueEntry } from "./entries/NumberValue.ts";
import { overflowGroupEntry } from "./entries/OverflowGroup.ts";
import { oneTimeCodeInputEntry } from "./entries/OneTimeCodeInput.ts";
import { paginationEntry } from "./entries/Pagination.ts";
import { passwordInputEntry } from "./entries/PasswordInput.ts";
import { permissionMatrixEntry } from "./entries/PermissionMatrix.ts";
import { phoneFieldEntry } from "./entries/PhoneField.ts";
import { phoneInputEntry } from "./entries/PhoneInput.ts";
import { colorInputEntry } from "./entries/ColorInput.ts";
import { dateTimeInputEntry } from "./entries/DateTimeInput.ts";
import { keyValueInputEntry } from "./entries/KeyValueInput.ts";
import { rangeInputEntry } from "./entries/RangeInput.ts";
import { repeaterInputEntry } from "./entries/RepeaterInput.ts";
import { slugInputEntry } from "./entries/SlugInput.ts";
import { translationsInputEntry } from "./entries/TranslationsInput.ts";
import { popoverEntry } from "./entries/Popover.ts";
import { progressEntry } from "./entries/Progress.ts";
import { radioFieldEntry } from "./entries/RadioField.ts";
import { radioGroupEntry } from "./entries/RadioGroup.ts";
import { checkboxGroupEntry } from "./entries/CheckboxGroup.ts";
import { searchInputEntry } from "./entries/SearchInput.ts";
import { connectionBannerEntry } from "./entries/ConnectionBanner.ts";
import { sectionNavEntry } from "./entries/SectionNav.ts";
import { statCardEntry } from "./entries/StatCard.ts";
import { tagsInputEntry } from "./entries/TagsInput.ts";
import { uploadListEntry } from "./entries/UploadList.ts";
import { actionSheetEntry } from "./entries/ActionSheet.ts";
import { saveBarEntry } from "./entries/SaveBar.ts";
import { recordActionsEntry } from "./entries/RecordActions.ts";
import { recordIdentityEntry } from "./entries/RecordIdentity.ts";
import { recordSwitchEntry } from "./entries/RecordSwitch.ts";
import { relativeTimeEntry } from "./entries/RelativeTime.ts";
import { ratingEntry } from "./entries/Rating.ts";
import { referenceFieldEntry } from "./entries/ReferenceField.ts";
import { referencePickerEntry } from "./entries/ReferencePicker.ts";
import { richTextFieldEntry } from "./entries/RichTextField.ts";
import { qrCodeEntry } from "./entries/QrCode.ts";
import { savedViewsEntry } from "./entries/SavedViews.ts";
import { schemaFormEntry } from "./entries/SchemaForm.ts";
import { scrollAreaEntry } from "./entries/ScrollArea.ts";
import { sectionEntry } from "./entries/Section.ts";
import { selectEntry } from "./entries/Select.ts";
import { selectFieldEntry } from "./entries/SelectField.ts";
import { separatorEntry } from "./entries/Separator.ts";
import { sheetEntry } from "./entries/Sheet.ts";
import { skeletonEntry } from "./entries/Skeleton.ts";
import { sliderEntry } from "./entries/Slider.ts";
import { sparklineEntry } from "./entries/Sparkline.ts";
import { sortableListEntry } from "./entries/SortableList.ts";
import { splitViewEntry } from "./entries/SplitView.ts";
import { spinnerEntry } from "./entries/Spinner.ts";
import { statusChipEntry } from "./entries/StatusChip.ts";
import { statusReadoutEntry } from "./entries/StatusReadout.ts";
import { statusStepsEntry } from "./entries/StatusSteps.ts";
import { stepperEntry } from "./entries/Stepper.ts";
import { summaryStripEntry } from "./entries/SummaryStrip.ts";
import { switchEntry } from "./entries/Switch.ts";
import { tableEntry } from "./entries/Table.ts";
import { tabsEntry } from "./entries/Tabs.ts";
import { taxonomyFieldEntry } from "./entries/TaxonomyField.ts";
import { textareaEntry } from "./entries/Textarea.ts";
import { textareaFieldEntry } from "./entries/TextareaField.ts";
import { textFieldEntry } from "./entries/TextField.ts";
import { moneyFieldEntry } from "./entries/MoneyField.ts";
import { rowsFieldEntry } from "./entries/RowsField.ts";
import { codeFieldEntry } from "./entries/CodeField.ts";
import { describedFieldsEntry } from "./entries/DescribedFields.ts";
import { latinTextFieldEntry } from "./entries/LatinTextField.ts";
import { dateTimeFieldEntry } from "./entries/DateTimeField.ts";
import { toastEntry } from "./entries/Toast.ts";
import { workspaceSwitcherEntry } from "./entries/WorkspaceSwitcher.ts";
import { secretFieldEntry } from "./entries/SecretField.ts";
import { secretOnceEntry } from "./entries/SecretOnce.ts";
import { decisionQueueEntry } from "./entries/DecisionQueue.ts";
import { routingGridEntry } from "./entries/RoutingGrid.ts";
import { verdictActionEntry } from "./entries/VerdictAction.ts";
import { stepUpDialogEntry } from "./entries/StepUpDialog.ts";
import { secretRevealEntry } from "./entries/SecretReveal.ts";
import { toggleEntry } from "./entries/Toggle.ts";
import { toggleGroupEntry } from "./entries/ToggleGroup.ts";
import { toolbarEntry } from "./entries/Toolbar.ts";
import { tooltipEntry } from "./entries/Tooltip.ts";
import { tourProviderEntry } from "./entries/TourProvider.ts";
import { treeViewEntry } from "./entries/TreeView.ts";
import { urlFieldEntry } from "./entries/UrlField.ts";
import { windowProviderEntry } from "./entries/WindowProvider.ts";
import { youTubeEmbedEntry } from "./entries/YouTubeEmbed.ts";

/**
 * Every entry, as data — one file each, and this is the order they appear in.
 *
 * Pure: no React, no path aliases, so `scripts/catalog.mjs` can import it and
 * emit `public/catalog.json` without a build step. That is what keeps the
 * machine-readable index from drifting — there is one description of each
 * component, and both the rendered page and the index read it. The specifiers
 * carry `.ts` because that script goes through Node's type stripping and Node's
 * resolver does not guess extensions; `allowImportingTsExtensions` is already
 * on for exactly this reason.
 *
 * **Why the entries are not in this file.** They were, all 2,900 lines of them,
 * and every issue that adds a component inserted a fifty-line object into the
 * middle of one array. With one session that is a diff; with five in parallel it
 * is five conflicts a day, hand-resolved, in a file where a silently dropped
 * line from a `states` array fails nothing. An import and a name are two
 * one-line insertions into two ordered lists, which git merges by itself.
 */
export const catalogMeta: CatalogMeta[] = [
  /* ---- Actions ------------------------------------------------------- */
  buttonEntry,
  copyButtonEntry,
  qrCodeEntry,
  holdToConfirmButtonEntry,
  buttonGroupEntry,
  toggleEntry,
  toggleGroupEntry,
  /* ---- Form controls -------------------------------------------------- */
  fieldSetEntry,
  formFieldEntry,
  inputEntry,
  maskedInputEntry,
  shebaInputEntry,
  nationalIdInputEntry,
  cardNumberInputEntry,
  numberInputEntry,
  oneTimeCodeInputEntry,
  passwordInputEntry,
  secretFieldEntry,
  secretRevealEntry,
  phoneInputEntry,
  colorInputEntry,
  dateTimeInputEntry,
  keyValueInputEntry,
  rangeInputEntry,
  repeaterInputEntry,
  slugInputEntry,
  translationsInputEntry,
  textareaEntry,
  checkboxEntry,
  radioGroupEntry,
  checkboxGroupEntry,
  statCardEntry,
  sectionNavEntry,
  connectionBannerEntry,
  tagsInputEntry,
  searchInputEntry,
  uploadListEntry,
  switchEntry,
  sliderEntry,
  ratingEntry,
  nativeSelectEntry,
  selectEntry,
  comboboxEntry,
  datePickerEntry,
  calendarEntry,
  timePickerEntry,
  dropZoneEntry,
  /* ---- Menus ---------------------------------------------------------- */
  dropdownMenuEntry,
  contextMenuEntry,
  menubarEntry,
  /* ---- Navigation ----------------------------------------------------- */
  breadcrumbEntry,
  paginationEntry,
  /* ---- Layers --------------------------------------------------------- */
  modalEntry,
  widgetPickerEntry,
  widgetSettingsEntry,
  confirmDialogEntry,
  sheetEntry,
  popoverEntry,
  tooltipEntry,
  kbdEntry,
  listSortEntry,
  toolbarEntry,
  hoverCardEntry,
  statusReadoutEntry,
  toastEntry,
  workspaceSwitcherEntry,
  secretOnceEntry,
  stepUpDialogEntry,
  decisionQueueEntry,
  routingGridEntry,
  verdictActionEntry,
  /* ---- Feedback ------------------------------------------------------- */
  alertEntry,
  spinnerEntry,
  skeletonEntry,
  progressEntry,
  inlineRefreshEntry,
  sectionEntry,
  /* ---- Disclosure ------------------------------------------------------ */
  tabsEntry,
  accordionEntry,
  collapsibleEntry,
  scrollAreaEntry,
  carouselEntry,
  separatorEntry,
  /* ---- Display -------------------------------------------------------- */
  numberValueEntry,
  codeBlockEntry,
  badgeEntry,
  avatarEntry,
  tableEntry,
  itemEntry,
  /* ---- Cells: the presentations a page of records repeats ------- */
  actionSheetEntry,
  saveBarEntry,
  recordActionsEntry,
  recordIdentityEntry,
  recordSwitchEntry,
  figureStackEntry,
  copyableValueEntry,
  relativeTimeEntry,
  overflowGroupEntry,
  sparklineEntry,
  factListEntry,
  blockGridEntry,
  statRowEntry,
  stateFlowEntry,
  messagePreviewEntry,
  missingValueEntry,
  cardEntry,
  emptyStateEntry,
  errorStateEntry,
  statusChipEntry,
  statusStepsEntry,
  stepperEntry,
  dataTableEntry,
  bulkActionBarEntry,
  schemaFormEntry,
  textFieldEntry,
  textareaFieldEntry,
  numberFieldEntry,
  booleanFieldEntry,
  dateFieldEntry,
  selectFieldEntry,
  multiSelectFieldEntry,
  checkboxFieldEntry,
  radioFieldEntry,
  emailFieldEntry,
  phoneFieldEntry,
  urlFieldEntry,
  richTextFieldEntry,
  mediaFieldEntry,
  referenceFieldEntry,
  taxonomyFieldEntry,
  moneyFieldEntry,
  rowsFieldEntry,
  codeFieldEntry,
  describedFieldsEntry,
  latinTextFieldEntry,
  dateTimeFieldEntry,
  detailShellEntry,
  listShellEntry,
  filterBarEntry,
  savedViewsEntry,
  windowProviderEntry,
  logTailEntry,
  dashboardGridEntry,
  summaryStripEntry,
  chartCanvasEntry,
  editorEntry,
  gaugeEntry,
  commandPaletteEntry,
  notificationCentreEntry,
  auditTimelineEntry,
  diffViewerEntry,
  permissionMatrixEntry,
  treeViewEntry,
  sortableListEntry,
  splitViewEntry,
  referencePickerEntry,
  tourProviderEntry,
  helpPanelEntry,
  hintEntry,
  aspectRatioEntry,
  youTubeEmbedEntry,
];
