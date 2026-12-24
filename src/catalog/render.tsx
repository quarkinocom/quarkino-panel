"use client";

import { accordionCell } from "./cells/Accordion";
import { alertCell } from "./cells/Alert";
import { aspectRatioCell } from "./cells/AspectRatio";
import { auditTimelineCell } from "./cells/AuditTimeline";
import { avatarCell } from "./cells/Avatar";
import { badgeCell } from "./cells/Badge";
import { booleanFieldCell } from "./cells/BooleanField";
import { breadcrumbCell } from "./cells/Breadcrumb";
import { bulkActionBarCell } from "./cells/BulkActionBar";
import { buttonCell } from "./cells/Button";
import { buttonGroupCell } from "./cells/ButtonGroup";
import { carouselCell } from "./cells/Carousel";
import { cardCell } from "./cells/Card";
import { chartCanvasCell } from "./cells/ChartCanvas";
import { checkboxCell } from "./cells/Checkbox";
import { checkboxFieldCell } from "./cells/CheckboxField";
import { codeBlockCell } from "./cells/CodeBlock";
import { collapsibleCell } from "./cells/Collapsible";
import { comboboxCell } from "./cells/Combobox";
import { commandPaletteCell } from "./cells/CommandPalette";
import { confirmDialogCell } from "./cells/ConfirmDialog";
import { contextMenuCell } from "./cells/ContextMenu";
import { dashboardGridCell } from "./cells/DashboardGrid";
import { dataTableCell } from "./cells/DataTable";
import { dateFieldCell } from "./cells/DateField";
import { calendarCell } from "./cells/Calendar";
import { datePickerCell } from "./cells/DatePicker";
import { timePickerCell } from "./cells/TimePicker";
import { detailShellCell } from "./cells/DetailShell";
import { diffViewerCell } from "./cells/DiffViewer";
import { dropdownMenuCell } from "./cells/DropdownMenu";
import { dropZoneCell } from "./cells/DropZone";
import { editorCell } from "./cells/Editor";
import { emailFieldCell } from "./cells/EmailField";
import { emptyStateCell } from "./cells/EmptyState";
import { errorStateCell } from "./cells/ErrorState";
import { filterBarCell } from "./cells/FilterBar";
import { fieldSetCell } from "./cells/FieldSet";
import { figureStackCell } from "./cells/FigureStack";
import { formFieldCell } from "./cells/FormField";
import { gaugeCell } from "./cells/Gauge";
import { helpPanelCell } from "./cells/HelpPanel";
import { hintCell } from "./cells/Hint";
import { copyButtonCell } from "./cells/CopyButton";
import { copyableValueCell } from "./cells/CopyableValue";
import { holdToConfirmButtonCell } from "./cells/HoldToConfirmButton";
import { hoverCardCell } from "./cells/HoverCard";
import { inlineRefreshCell } from "./cells/InlineRefresh";
import { inputCell } from "./cells/Input";
import { itemCell } from "./cells/Item";
import { kbdCell } from "./cells/Kbd";
import { listSortCell } from "./cells/ListSort";
import { listShellCell } from "./cells/ListShell";
import { logTailCell } from "./cells/LogTail";
import { maskedInputCell } from "./cells/MaskedInput";
import { shebaInputCell } from "./cells/ShebaInput";
import { nationalIdInputCell } from "./cells/NationalIdInput";
import { cardNumberInputCell } from "./cells/CardNumberInput";
import { mediaFieldCell } from "./cells/MediaField";
import { menubarCell } from "./cells/Menubar";
import { factListCell } from "./cells/FactList";
import { blockGridCell } from "./cells/BlockGrid";
import { statRowCell } from "./cells/StatRow";
import { stateFlowCell } from "./cells/StateFlow";
import { messagePreviewCell } from "./cells/MessagePreview";
import { missingValueCell } from "./cells/MissingValue";
import { modalCell } from "./cells/Modal";
import { widgetPickerCell } from "./cells/WidgetPicker";
import { widgetSettingsCell } from "./cells/WidgetSettings";
import { multiSelectFieldCell } from "./cells/MultiSelectField";
import { nativeSelectCell } from "./cells/NativeSelect";
import { notificationCentreCell } from "./cells/NotificationCentre";
import { numberFieldCell } from "./cells/NumberField";
import { numberInputCell } from "./cells/NumberInput";
import { numberValueCell } from "./cells/NumberValue";
import { overflowGroupCell } from "./cells/OverflowGroup";
import { oneTimeCodeInputCell } from "./cells/OneTimeCodeInput";
import { paginationCell } from "./cells/Pagination";
import { passwordInputCell } from "./cells/PasswordInput";
import { permissionMatrixCell } from "./cells/PermissionMatrix";
import { phoneFieldCell } from "./cells/PhoneField";
import { phoneInputCell } from "./cells/PhoneInput";
import { colorInputCell } from "./cells/ColorInput";
import { dateTimeInputCell } from "./cells/DateTimeInput";
import { keyValueInputCell } from "./cells/KeyValueInput";
import { rangeInputCell } from "./cells/RangeInput";
import { repeaterInputCell } from "./cells/RepeaterInput";
import { slugInputCell } from "./cells/SlugInput";
import { translationsInputCell } from "./cells/TranslationsInput";
import { popoverCell } from "./cells/Popover";
import { progressCell } from "./cells/Progress";
import { radioFieldCell } from "./cells/RadioField";
import { radioGroupCell } from "./cells/RadioGroup";
import { checkboxGroupCell } from "./cells/CheckboxGroup";
import { searchInputCell } from "./cells/SearchInput";
import { connectionBannerCell } from "./cells/ConnectionBanner";
import { sectionNavCell } from "./cells/SectionNav";
import { statCardCell } from "./cells/StatCard";
import { tagsInputCell } from "./cells/TagsInput";
import { uploadListCell } from "./cells/UploadList";
import { actionSheetCell } from "./cells/ActionSheet";
import { saveBarCell } from "./cells/SaveBar";
import { recordActionsCell } from "./cells/RecordActions";
import { recordIdentityCell } from "./cells/RecordIdentity";
import { recordSwitchCell } from "./cells/RecordSwitch";
import { relativeTimeCell } from "./cells/RelativeTime";
import { ratingCell } from "./cells/Rating";
import { referenceFieldCell } from "./cells/ReferenceField";
import { referencePickerCell } from "./cells/ReferencePicker";
import { richTextFieldCell } from "./cells/RichTextField";
import { qrCodeCell } from "./cells/QrCode";
import { savedViewsCell } from "./cells/SavedViews";
import { schemaFormCell } from "./cells/SchemaForm";
import { scrollAreaCell } from "./cells/ScrollArea";
import { sectionCell } from "./cells/Section";
import { selectCell } from "./cells/Select";
import { selectFieldCell } from "./cells/SelectField";
import { separatorCell } from "./cells/Separator";
import { sheetCell } from "./cells/Sheet";
import { skeletonCell } from "./cells/Skeleton";
import { sliderCell } from "./cells/Slider";
import { sparklineCell } from "./cells/Sparkline";
import { sortableListCell } from "./cells/SortableList";
import { splitViewCell } from "./cells/SplitView";
import { spinnerCell } from "./cells/Spinner";
import { statusChipCell } from "./cells/StatusChip";
import { statusReadoutCell } from "./cells/StatusReadout";
import { statusStepsCell } from "./cells/StatusSteps";
import { stepperCell } from "./cells/Stepper";
import { summaryStripCell } from "./cells/SummaryStrip";
import { switchCell } from "./cells/Switch";
import { tableCell } from "./cells/Table";
import { tabsCell } from "./cells/Tabs";
import { taxonomyFieldCell } from "./cells/TaxonomyField";
import { textareaCell } from "./cells/Textarea";
import { textareaFieldCell } from "./cells/TextareaField";
import { textFieldCell } from "./cells/TextField";
import { moneyFieldCell } from "./cells/MoneyField";
import { rowsFieldCell } from "./cells/RowsField";
import { codeFieldCell } from "./cells/CodeField";
import { describedFieldsCell } from "./cells/DescribedFields";
import { latinTextFieldCell } from "./cells/LatinTextField";
import { dateTimeFieldCell } from "./cells/DateTimeField";
import { toastCell } from "./cells/Toast";
import { workspaceSwitcherCell } from "./cells/WorkspaceSwitcher";
import { secretFieldCell } from "./cells/SecretField";
import { secretOnceCell } from "./cells/SecretOnce";
import { stepUpDialogCell } from "./cells/StepUpDialog";
import { decisionQueueCell } from "./cells/DecisionQueue";
import { routingGridCell } from "./cells/RoutingGrid";
import { verdictActionCell } from "./cells/VerdictAction";
import { secretRevealCell } from "./cells/SecretReveal";
import { toggleCell } from "./cells/Toggle";
import { toggleGroupCell } from "./cells/ToggleGroup";
import { toolbarCell } from "./cells/Toolbar";
import { tooltipCell } from "./cells/Tooltip";
import { tourProviderCell } from "./cells/TourProvider";
import { treeViewCell } from "./cells/TreeView";
import { urlFieldCell } from "./cells/UrlField";
import { windowProviderCell } from "./cells/WindowProvider";
import { youTubeEmbedCell } from "./cells/YouTubeEmbed";
import type { CatalogRenderer } from "./cell-kit";

export type { CatalogRenderer, RenderArgs } from "./cell-kit";

/**
 * The JSX half of an entry — one file per cell, and this is the index.
 *
 * The catalogue walks `variants x states` from `meta.ts` and calls one of these
 * per cell, which is what "the catalogue renders the matrix from the
 * declaration" means: no entry hand-builds a grid, so every entry covers the
 * same axes and none of them quietly skips one.
 *
 * **What a live matrix can and cannot do.** `disabled`, `loading`, `invalid`,
 * `empty` and `error` are props, so a cell can be *put* in them. `hover`,
 * `focus-visible` and `active` are not — they belong to the pointer and the
 * keyboard, and the catalogue labels those cells and asks the reader to try them.
 */
export const catalogRender: Record<string, CatalogRenderer> = {
  Button: buttonCell,
  CopyButton: copyButtonCell,
  HoldToConfirmButton: holdToConfirmButtonCell,
  ButtonGroup: buttonGroupCell,
  Toggle: toggleCell,
  ToggleGroup: toggleGroupCell,
  FieldSet: fieldSetCell,
  FormField: formFieldCell,
  Input: inputCell,
  MaskedInput: maskedInputCell,
  ShebaInput: shebaInputCell,
  NationalIdInput: nationalIdInputCell,
  CardNumberInput: cardNumberInputCell,
  NumberInput: numberInputCell,
  OneTimeCodeInput: oneTimeCodeInputCell,
  PasswordInput: passwordInputCell,
  PhoneInput: phoneInputCell,
  ColorInput: colorInputCell,
  DateTimeInput: dateTimeInputCell,
  KeyValueInput: keyValueInputCell,
  RangeInput: rangeInputCell,
  RepeaterInput: repeaterInputCell,
  SlugInput: slugInputCell,
  TranslationsInput: translationsInputCell,
  Textarea: textareaCell,
  Checkbox: checkboxCell,
  RadioGroup: radioGroupCell,
  CheckboxGroup: checkboxGroupCell,
  StatCard: statCardCell,
  SectionNav: sectionNavCell,
  ConnectionBanner: connectionBannerCell,
  TagsInput: tagsInputCell,
  SearchInput: searchInputCell,
  UploadList: uploadListCell,
  Switch: switchCell,
  Slider: sliderCell,
  Rating: ratingCell,
  NativeSelect: nativeSelectCell,
  Select: selectCell,
  Combobox: comboboxCell,
  DatePicker: datePickerCell,
  Calendar: calendarCell,
  TimePicker: timePickerCell,
  DropZone: dropZoneCell,
  DropdownMenu: dropdownMenuCell,
  ContextMenu: contextMenuCell,
  Menubar: menubarCell,
  Modal: modalCell,
  WidgetPicker: widgetPickerCell,
  WidgetSettings: widgetSettingsCell,
  ConfirmDialog: confirmDialogCell,
  Sheet: sheetCell,
  Popover: popoverCell,
  Tooltip: tooltipCell,
  HoverCard: hoverCardCell,
  Toolbar: toolbarCell,
  Kbd: kbdCell,
  ListSort: listSortCell,
  StatusReadout: statusReadoutCell,
  Toast: toastCell,
  WorkspaceSwitcher: workspaceSwitcherCell,
  SecretField: secretFieldCell,
  SecretOnce: secretOnceCell,
  StepUpDialog: stepUpDialogCell,
  DecisionQueue: decisionQueueCell,
  RoutingGrid: routingGridCell,
  VerdictAction: verdictActionCell,
  SecretReveal: secretRevealCell,
  Alert: alertCell,
  SortableList: sortableListCell,
  SplitView: splitViewCell,
  Spinner: spinnerCell,
  Progress: progressCell,
  Skeleton: skeletonCell,
  InlineRefresh: inlineRefreshCell,
  Section: sectionCell,
  Tabs: tabsCell,
  Accordion: accordionCell,
  CodeBlock: codeBlockCell,
  Collapsible: collapsibleCell,
  ScrollArea: scrollAreaCell,
  Carousel: carouselCell,
  Separator: separatorCell,
  NumberValue: numberValueCell,
  Badge: badgeCell,
  Breadcrumb: breadcrumbCell,
  Avatar: avatarCell,
  Table: tableCell,
  Item: itemCell,
  ActionSheet: actionSheetCell,
  SaveBar: saveBarCell,
  RecordActions: recordActionsCell,
  RecordIdentity: recordIdentityCell,
  RecordSwitch: recordSwitchCell,
  FigureStack: figureStackCell,
  CopyableValue: copyableValueCell,
  RelativeTime: relativeTimeCell,
  OverflowGroup: overflowGroupCell,
  Sparkline: sparklineCell,
  FactList: factListCell,
  BlockGrid: blockGridCell,
  StatRow: statRowCell,
  StateFlow: stateFlowCell,
  MessagePreview: messagePreviewCell,
  MissingValue: missingValueCell,
  Card: cardCell,
  AspectRatio: aspectRatioCell,
  YouTubeEmbed: youTubeEmbedCell,
  EmptyState: emptyStateCell,
  ErrorState: errorStateCell,
  StatusChip: statusChipCell,
  DataTable: dataTableCell,
  BulkActionBar: bulkActionBarCell,
  DetailShell: detailShellCell,
  ListShell: listShellCell,
  FilterBar: filterBarCell,
  DashboardGrid: dashboardGridCell,
  SummaryStrip: summaryStripCell,
  CommandPalette: commandPaletteCell,
  TourProvider: tourProviderCell,
  HelpPanel: helpPanelCell,
  Hint: hintCell,
  Pagination: paginationCell,
  PermissionMatrix: permissionMatrixCell,
  TreeView: treeViewCell,
  ReferencePicker: referencePickerCell,
  AuditTimeline: auditTimelineCell,
  DiffViewer: diffViewerCell,
  NotificationCentre: notificationCentreCell,
  ChartCanvas: chartCanvasCell,
  Editor: editorCell,
  Gauge: gaugeCell,
  LogTail: logTailCell,
  SavedViews: savedViewsCell,
  QrCode: qrCodeCell,
  WindowProvider: windowProviderCell,
  SchemaForm: schemaFormCell,
  RichTextField: richTextFieldCell,
  MediaField: mediaFieldCell,
  ReferenceField: referenceFieldCell,
  TaxonomyField: taxonomyFieldCell,
  TextField: textFieldCell,
  TextareaField: textareaFieldCell,
  NumberField: numberFieldCell,
  BooleanField: booleanFieldCell,
  DateField: dateFieldCell,
  SelectField: selectFieldCell,
  MultiSelectField: multiSelectFieldCell,
  CheckboxField: checkboxFieldCell,
  RadioField: radioFieldCell,
  EmailField: emailFieldCell,
  PhoneField: phoneFieldCell,
  UrlField: urlFieldCell,
  MoneyField: moneyFieldCell,
  RowsField: rowsFieldCell,
  CodeField: codeFieldCell,
  DescribedFields: describedFieldsCell,
  LatinTextField: latinTextFieldCell,
  DateTimeField: dateTimeFieldCell,
  StatusSteps: statusStepsCell,
  Stepper: stepperCell,
};
