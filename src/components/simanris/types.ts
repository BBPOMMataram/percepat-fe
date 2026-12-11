export interface SimanrisApiResponse<T> {
  status: "success" | "error" | "duplicate_detected";
  message?: string;
  data: T;
}

export interface PaginatedData<T> {
  current_page: number;
  data: T[];
  first_page_url?: string;
  from: number | null;
  last_page: number;
  per_page: number;
  to: number | null;
  total: number;
}

export interface RiskFunctionItem {
  id: number;
  code: string;
  name: string;
}

export interface RiskCategoryItem {
  id: number;
  code: string;
  name: string;
}

export interface TemplateVersionItem {
  id: number;
  template_name: string;
  version: string;
  effective_date: string | null;
  is_active: boolean;
}

export interface ImportBatchSummary {
  id: number;
  file_name: string;
  status?: string;
  total_rows?: number;
  valid_rows?: number;
  warning_rows?: number;
  error_rows?: number;
  published_at: string | null;
}

export interface PeriodItem {
  id: number;
  year: number;
  semester: number;
  period_name: string;
  status?: string;
  high_risk_min_level: number;
  active_import_batch_id: number | null;
  active_import_batch?: ImportBatchSummary | null;
  import_batches_count?: number;
}

export interface MasterOptionsData {
  periods: PeriodItem[];
  functions: RiskFunctionItem[];
  categories: RiskCategoryItem[];
  templates: TemplateVersionItem[];
}

export interface SimanrisDashboardFilters {
  period_id?: number | "";
  batch_id?: number | "";
  year?: number | "";
  semester?: number | "";
  function_id?: number | "";
  risk_category_id?: number | "";
  risk_source?: string;
  inherent_level?: string;
  residual_level?: string;
  search?: string;
  status?: string;
  entry_mode?: string;
  include_unpublished?: boolean;
  use_alias_mapping?: boolean;
}

export interface ReconciliationSummary {
  kompilasi_count?: number;
  function_sheets_total?: number;
  function_sheet_counts?: Record<string, number>;
  sheet8_total?: number | null;
  missing_in_function_sheets?: number;
  extra_in_function_sheets?: number;
  [key: string]: unknown;
}

export interface OverviewData {
  period: {
    id: number;
    year: number;
    semester: number;
    period_name: string;
    high_risk_min_level: number;
  } | null;
  batch: {
    id: number;
    file_name: string;
    source_type: string;
    published_at: string | null;
    reconciliation_summary: ReconciliationSummary | null;
  } | null;
  total_rows: number;
  total_records: number;
  unique_risk_codes: number;
  duplicate_candidates: number;
  inherent_high: number;
  residual_high: number;
  functions_count: number;
  categories_count: number;
  data_quality_issues: number;
  warning_issues_count: number;
  error_issues_count: number;
  rtp_count: number;
  positive_risks_count: number;
  data_status: string;
}

export interface CategoryDistributionItem {
  category_id: number | null;
  code: string;
  name: string;
  total: number;
  inherent_high: number;
  residual_high: number;
}

export interface FunctionDistributionItem {
  function_id: number | null;
  code: string;
  name: string;
  total: number;
  inherent_high: number;
  residual_high: number;
}

export interface ResidualLevelItem {
  level: number;
  total: number;
}

export interface InherentVsResidualItem {
  level: number;
  inherent_count: number;
  residual_count: number;
}

export interface RiskSourceItem {
  source: string;
  total: number;
}

export interface MatrixCellCount {
  likelihood: number;
  impact: number;
  level: number | null;
  count: number;
}

export interface RiskMatrixData {
  available: boolean;
  reason?: string;
  high_risk_min_level: number;
  matrix_config: Record<string, number>;
  inherent: MatrixCellCount[];
  residual: MatrixCellCount[];
}

export interface RiskPriorityItem {
  id: number;
  risk_code: string | null;
  risk_event: string | null;
  function_name: string | null;
  category_name: string | null;
  risk_source: string | null;
  inherent_likelihood: number | null;
  inherent_impact: number | null;
  inherent_level: number | null;
  residual_likelihood: number | null;
  residual_impact: number | null;
  residual_level: number | null;
  has_matrix_anomaly: boolean;
  is_duplicate_code_candidate: boolean;
  source_sheet: string | null;
  source_row: number | null;
}

export interface RiskRecordItem {
  id: number;
  period_id: number;
  import_batch_id: number;
  function_id: number | null;
  risk_category_id: number | null;
  risk_code: string | null;
  normalized_risk_code: string | null;
  business_process: string | null;
  objective: string | null;
  risk_event: string | null;
  risk_cause: string | null;
  risk_impact_desc: string | null;
  risk_source: string | null;
  raw_category_name: string | null;
  raw_unit_name: string | null;
  existing_control: string | null;
  control_effectiveness: string | null;
  inherent_likelihood: number | null;
  inherent_impact: number | null;
  inherent_level: number | null;
  residual_likelihood: number | null;
  residual_impact: number | null;
  residual_level: number | null;
  has_matrix_anomaly: boolean;
  is_duplicate_code_candidate: boolean;
  source_sheet: string | null;
  source_row: number | null;
  raw_data?: Record<string, unknown> | null;
  risk_function?: RiskFunctionItem | null;
  risk_category?: RiskCategoryItem | null;
  period?: PeriodItem | null;
  import_batch?: ImportBatchItem | null;
}

export interface RiskListData {
  period: {
    id: number;
    period_name: string;
    high_risk_min_level: number;
  } | null;
  batch: {
    id: number;
    file_name: string;
  } | null;
  records: PaginatedData<RiskRecordItem>;
}

export interface RiskTreatmentPlanItem {
  id: number;
  risk_code: string | null;
  risk_event?: string | null;
  treatment_plan?: string | null;
  action_plan?: string | null;
  pic?: string | null;
  target_timeline?: string | null;
  status?: string | null;
  source_sheet: string | null;
  source_row: number | null;
  raw_data?: Record<string, unknown> | null;
}

export interface ControlTestingItem {
  id: number;
  risk_code: string | null;
  control_name?: string | null;
  testing_result?: string | null;
  source_sheet: string | null;
  source_row: number | null;
  raw_data?: Record<string, unknown> | null;
}

export interface RiskReviewItem {
  id: number;
  risk_code: string | null;
  review_result?: string | null;
  reviewer?: string | null;
  review_date?: string | null;
  source_sheet: string | null;
  source_row: number | null;
  raw_data?: Record<string, unknown> | null;
}

export interface PositiveRiskItem {
  id: number;
  risk_code: string | null;
  opportunity_event?: string | null;
  impact_desc?: string | null;
  source_sheet: string | null;
  source_row: number | null;
  raw_data?: Record<string, unknown> | null;
}

export interface RiskContextItem {
  id: number;
  sheet_name?: string | null;
  context_type?: string | null;
  title?: string | null;
  description?: string | null;
  source_sheet: string | null;
  source_row: number | null;
  raw_data?: Record<string, unknown> | null;
}

export interface RiskDetailData {
  record: RiskRecordItem;
  treatment_plans: RiskTreatmentPlanItem[];
  control_testings: ControlTestingItem[];
  reviews: RiskReviewItem[];
}

export interface ImportIssueItem {
  id: number;
  import_batch_id: number;
  sheet_name: string | null;
  row_number: number | null;
  column_name: string | null;
  issue_code: string;
  severity: "error" | "warning" | "info";
  message: string;
  raw_value?: string | null;
}

export interface DataQualityData {
  batch_id: number | null;
  file_name?: string | null;
  summary: {
    missing_risk_codes: number;
    incomplete_risk_codes: number;
    duplicate_candidates: number;
    missing_categories: number;
    missing_functions: number;
    missing_assessments: number;
    invalid_numerical_values: number;
    matrix_anomalies: number;
    reconciliation_issues: number;
    total_warnings: number;
    total_errors: number;
  };
  reconciliation_summary: ReconciliationSummary | null;
  issues: ImportIssueItem[];
}

export interface ImportBatchItem {
  id: number;
  period_id: number;
  version?: number;
  function_id: number | null;
  template_version_id: number | null;
  file_name: string;
  file_hash?: string;
  file_size?: number;
  source_type: "master_compilation" | "function_workbook";
  status:
    | "uploaded"
    | "processing"
    | "preview_ready"
    | "validation_failed"
    | "ready_to_publish"
    | "parsed"
    | "validated"
    | "staged"
    | "published"
    | "failed"
    | "cancelled";
  is_active: boolean;
  total_rows: number;
  valid_rows: number;
  warning_rows: number;
  error_rows: number;
  info_rows?: number;
  uploaded_by?: string | null;
  uploaded_by_name?: string | null;
  notes?: string | null;
  published_at: string | null;
  created_at: string;
  reconciliation_summary: ReconciliationSummary | null;
  detected_sheets?: Array<{
    name?: string;
    sheet_name?: string;
    sheet_type?: string;
    classified_as?: string;
    status?: string;
    row_count?: number;
  }> | null;
  period?: PeriodItem | null;
  risk_function?: RiskFunctionItem | null;
  template_version?: TemplateVersionItem | null;
}

export interface ImportStagingRowItem {
  id: number;
  import_batch_id: number;
  source_sheet: string;
  source_row: number;
  row_type:
    | "risk_register"
    | "function_register"
    | "function_cross_check"
    | "rtp"
    | "control_testing"
    | "review"
    | "positive_risk"
    | "context"
    | "summary"
    | "custom_sheet"
    | "unknown";
  validation_status: "valid" | "warning" | "error";
  risk_code?: string | null;
  normalized_data?: Record<string, unknown> | null;
  normalized_payload?: Record<string, unknown> | null;
  raw_data?: Record<string, unknown> | null;
  raw_payload?: Record<string, unknown> | null;
}

export interface ImportPreviewData {
  batch: ImportBatchItem;
  row_type_counts: Record<string, number>;
  sheet_row_counts?: Array<{
    source_sheet: string;
    row_type: string;
    total: number;
  }>;
  staging_rows: PaginatedData<ImportStagingRowItem>;
  issues: ImportIssueItem[];
}

export interface DuplicateDetectedPayload {
  file_hash: string;
  existing_batches: Array<{
    id: number;
    file_name: string;
    status: string;
    created_at: string;
    period?: PeriodItem | null;
  }>;
}

export interface SemesterSummary {
  available: boolean;
  period: {
    id: number;
    year: number;
    semester: number;
    period_name: string;
    batch_id?: number | null;
    file_name?: string | null;
  } | null;
  total_records: number;
  unique_risk_codes: number;
  inherent_high: number;
  residual_high: number;
  by_category: Record<string, number>;
  by_function: Record<string, number>;
}

export interface SemesterComparisonData {
  comparison_scope: string;
  notice: string;
  base: SemesterSummary;
  target: SemesterSummary;
  deltas: {
    total_records: number;
    inherent_high: number;
    residual_high: number;
  } | null;
  category_comparison: Array<{
    category: string;
    base_count: number;
    target_count: number;
    delta: number;
  }>;
  function_comparison: Array<{
    function: string;
    base_count: number;
    target_count: number;
    delta: number;
  }>;
}

export interface RiskMovementEntry {
  match_basis: string;
  verified: boolean;
  from_code: string | null;
  to_code: string | null;
  code_changed: boolean;
  risk_event: string | null;
  function_name: string | null;
  from_inherent: number | null;
  to_inherent: number | null;
  from_residual: number | null;
  to_residual: number | null;
  residual_delta: number;
}

export interface RiskMovementData {
  base_period?: string;
  target_period?: string;
  verified_count: number;
  movements?: RiskMovementEntry[];
  suggested_matches?: RiskMovementEntry[];
  code_shift_candidates: RiskMovementEntry[];
  notice: string;
}

export interface ExtraSheetGroup {
  sheet_name: string;
  row_type: string;
  total: number;
  rows: ImportStagingRowItem[];
}

export interface SupportingDataResponse {
  batch_id?: number | null;
  detected_sheets?: Array<{
    sheet_name: string;
    sheet_type: string;
    status: string;
    row_count: number;
  }>;
  reconciliation_summary?: ReconciliationSummary | null;
  rtp: RiskTreatmentPlanItem[];
  control_testings: ControlTestingItem[];
  reviews: RiskReviewItem[];
  positive_risks: PositiveRiskItem[];
  contexts: RiskContextItem[];
  extra_sheets?: ExtraSheetGroup[];
}

export interface DashboardDevelopmentItem {
  period_id: number;
  year: number;
  semester: number;
  label: string;
  short_label: string;
  total_risks: number;
  primary_sheet: string;
  summary_sheet_total: number | null;
  reconciliation_note: string | null;
  batch_id: number | null;
  file_name: string | null;
}

export interface DashboardDevelopmentData {
  year: number;
  sem1_total: number;
  sem2_total: number;
  delta: number;
  delta_percent: number;
  items: DashboardDevelopmentItem[];
  reconciliation_warnings: Array<{
    period_id: number;
    period_name: string;
    primary_sheet: string;
    primary_count: number;
    summary_sheet_total: number;
    differences: string[];
    message: string;
  }>;
}

export interface DashboardFunctionDistributionItem {
  unit_name: string;
  name: string;
  total: number;
  percentage: number;
  inherent_high: number;
  residual_high: number;
}

export interface DashboardFunctionDistributionData {
  period: {
    id: number;
    year: number;
    semester: number;
    period_name: string;
  } | null;
  grand_total: number;
  use_alias_mapping: boolean;
  items: DashboardFunctionDistributionItem[];
}

export interface DashboardCategoryComparisonItem {
  category_id: number | null;
  code: string;
  name: string;
  sem1_total: number;
  sem2_total: number;
  delta: number;
}

export interface DashboardCategoryDistributionData {
  year: number;
  sem1_total: number;
  sem2_total: number;
  items: DashboardCategoryComparisonItem[];
}

export interface DashboardHighRiskTrendItem {
  period_id: number;
  year: number;
  semester: number;
  label: string;
  short_label: string;
  total_records: number;
  inherent_high: number;
  residual_high: number;
  anomalies_count: number;
}

export interface DashboardHighRiskTrendData {
  year: number;
  min_level: number;
  max_level: number;
  level_range_label: string;
  items: DashboardHighRiskTrendItem[];
  anomalies: Array<{
    period_id: number;
    period_name: string;
    sheet_name: string;
    row_number: number | null;
    field_name: string | null;
    message: string;
    raw_value: string | null;
  }>;
}

export interface DashboardHighResidualRiskItem {
  id: number;
  risk_code: string | null;
  normalized_risk_code: string | null;
  risk_event: string | null;
  risk_cause: string | null;
  potential_impact: string | null;
  objective: string | null;
  business_process: string | null;
  raw_unit_name: string;
  function_name: string;
  category_name: string;
  risk_source: string | null;
  inherent_likelihood: number | null;
  inherent_impact: number | null;
  inherent_level: number | null;
  existing_controls: string | null;
  control_effectiveness: string | null;
  residual_likelihood: number | null;
  residual_impact: number | null;
  residual_level: number | null;
  source_sheet: string | null;
  source_row: number | null;
}

export interface DashboardHighResidualRisksData {
  period: {
    id: number;
    year: number;
    semester: number;
    period_name: string;
  } | null;
  min_level: number;
  max_level: number;
  total: number;
  items: DashboardHighResidualRiskItem[];
}

export type RiskRecordStatus = "draft" | "submitted" | "published" | "archived";

export interface FormFieldOptionObject {
  value: string | number;
  label: string;
}

export type FormFieldOption = string | FormFieldOptionObject;

export interface FormFieldValidation {
  max_length?: number;
  min_length?: number;
  min?: number;
  max?: number;
  pattern?: string;
  [key: string]: unknown;
}

export interface FormFieldSchema {
  id: number;
  field_key: string;
  source_header: string;
  parent_header: string | null;
  source_column: string;
  column_index: number;
  display_label: string;
  group_key: string;
  group_label: string;
  data_type: "string" | "text" | "integer" | "select" | "date" | string;
  input_type: "text" | "textarea" | "number" | "select" | "multiselect" | "readonly_calculated" | "date" | string;
  is_required: boolean;
  is_editable: boolean;
  is_visible: boolean;
  is_system_generated: boolean;
  options: FormFieldOption[] | null;
  validation: FormFieldValidation | null;
  help_text: string | null;
  sort_order: number;
}

export interface FormSectionSchema {
  key: string;
  label: string;
  description: string | null;
  order: number;
  fields: FormFieldSchema[];
}

export interface DynamicFormSchemaResponse {
  template: {
    id: number;
    template_name: string;
    version: string;
    year: number;
    effective_date: string | null;
    is_active: boolean;
  };
  period: {
    id: number;
    year: number;
    semester: number;
    period_name: string;
    high_risk_min_level: number;
  };
  sections: FormSectionSchema[];
  scoring_matrix: Record<string, number>;
  master_options: {
    categories: RiskCategoryItem[];
    functions: RiskFunctionItem[];
    sources: string[];
    control_weaknesses: string[];
    control_effectivenesses: string[];
  };
}

export interface DuplicateRiskCandidate {
  id: number;
  risk_code: string;
  risk_event: string;
  function_name: string | null;
  status: string;
}

export interface DuplicateRiskWarning {
  type: string;
  message: string;
  candidate: DuplicateRiskCandidate;
}

export interface RiskRecordEntry {
  id: number;
  period_id: number;
  function_id: number | null;
  risk_category_id: number | null;
  source_row_number?: number | null;
  risk_code: string | null;
  normalized_risk_code?: string | null;
  objective: string | null;
  business_process: string | null;
  risk_event: string | null;
  risk_cause: string | null;
  risk_source: string | null;
  potential_impact: string | null;
  risk_owner: string | null;
  raw_unit_name: string | null;
  raw_category_name: string | null;
  inherent_likelihood: number | null;
  inherent_impact: number | null;
  inherent_level: number | null;
  existing_controls: string | null;
  control_attributes: string | null;
  control_weakness: string | null;
  control_effectiveness: string | null;
  residual_likelihood: number | null;
  residual_impact: number | null;
  residual_level: number | null;
  status: RiskRecordStatus;
  entry_mode: "excel_import" | "web_entry";
  created_by?: string | null;
  updated_by?: string | null;
  created_at?: string;
  updated_at?: string;
  risk_function?: RiskFunctionItem | null;
  risk_category?: RiskCategoryItem | null;
  [key: string]: unknown;
}

export type TestingStatus = "not_started" | "draft" | "completed";

export interface TestingAttachmentItem {
  id: string;
  name: string;
  file_name?: string;
  file_path: string;
  url?: string;
  size: number;
  size_formatted?: string;
  extension: string;
  mime?: string;
  uploaded_at?: string;
}

export interface RiskControlTestingData {
  id?: number;
  sample_count?: number | null;
  compliant_sample_count?: number | null;
  non_compliant_sample_count?: number | null;
  non_compliance_description?: string | null;
  non_compliance_percentage?: number | null;
  control_weakness_assessment?: string | null;
  control_effectiveness_conclusion?: string | null;
  recommendation?: string | null;
  testing_method?: string | null;
  notes?: string | null;
  supporting_link?: string | null;
  supporting_files?: TestingAttachmentItem[] | null;
  status: TestingStatus;
  completed_at?: string | null;
  created_by?: string | null;
  updated_by?: string | null;
  updated_at?: string | null;
}

export interface TestingListItem {
  id: number;
  risk_code: string;
  function_name: string;
  function_id?: number | null;
  category_name?: string | null;
  risk_event: string;
  inherent_likelihood?: number | null;
  inherent_impact?: number | null;
  inherent_level: number;
  existing_controls: string;
  control_attributes?: string | null;
  source_sheet?: string;
  source_row?: number;
  supporting_link?: string | null;
  supporting_files_count?: number;
  can_edit?: boolean;
  testing?: Partial<RiskControlTestingData> | null;
  testing_status: TestingStatus;
}

export interface TestingSummaryData {
  total_eligible: number;
  not_started: number;
  draft: number;
  completed: number;
  completion_percentage: number;
}

export interface TestingListResponse {
  period: PeriodItem | null;
  batch: {
    id: number;
    file_name: string;
    published_at?: string | null;
    is_active: boolean;
  } | null;
  summary: TestingSummaryData;
  records: PaginatedData<TestingListItem>;
  notice?: string;
}

export interface TestingDetailResponse {
  risk_record: {
    id: number;
    risk_code: string;
    risk_event: string;
    objective?: string | null;
    business_process?: string | null;
    risk_cause?: string | null;
    potential_impact?: string | null;
    function_name: string;
    category_name?: string | null;
    risk_owner?: string | null;
    risk_source?: string | null;
    inherent_likelihood?: number | null;
    inherent_impact?: number | null;
    inherent_level: number;
    existing_controls: string;
    control_attributes?: string | null;
    source_sheet?: string;
    source_row?: number;
    period: PeriodItem;
    batch?: {
      id: number;
      file_name: string;
      is_active: boolean;
    } | null;
    is_dataset_outdated?: boolean;
  };
  testing: RiskControlTestingData | null;
  options: {
    weakness_options: string[];
    effectiveness_options: string[];
    method_options: string[];
  };
  can_edit?: boolean;
  user_actor?: {
    id?: string | number | null;
    name?: string | null;
    role?: string | null;
    fungsi_id?: number | null;
    fungsi_name?: string | null;
  };
}

export interface TestingPayload {
  sample_count?: number | null;
  compliant_sample_count?: number | null;
  non_compliant_sample_count?: number | null;
  non_compliance_description?: string | null;
  control_weakness_assessment?: string | null;
  control_effectiveness_conclusion?: string | null;
  recommendation?: string | null;
  testing_method?: string | null;
  notes?: string | null;
  supporting_link?: string | null;
  supporting_files?: TestingAttachmentItem[] | null;
}



// ---------------------------------------------------------------------------
// Fase 1 — Identitas, hak akses, PIC SIMANRIS
// ---------------------------------------------------------------------------

/** Kode izin dari backend (SimanrisAuthorizationService). */
export type SimanrisAbility =
  | "dashboard.view"
  | "risk.view"
  | "import.view"
  | "import.manage"
  | "period.manage"
  | "template.manage"
  | "risk.draft"
  | "risk.publish"
  | "pic.view"
  | "pic.manage"
  | "admin.manage"
  | "testing.view"
  | "testing.edit"
  | "testing.export"
  | "proposal.view"
  | "proposal.create"
  | "proposal.review"
  | "proposal.export"
  | "manris.view"
  | "manris.create"
  | "manris.edit"
  | "manris.verify"
  | "manris.export"
  | "survey.fill"
  | "survey.results"
  | "survey.manage"
  | "testing.entry"
  | "testing.monitor"
  | "user.manage"
  | "team.manage"
  | "katim.manage"
  | "submission_period.manage";

/** Respons GET /api/simanris/me */
export interface SimanrisMe {
  id: string | null;
  name: string | null;
  email: string | null;
  nip: string | null;
  role: "superadmin" | "admin" | "user" | string;
  group_jabatan: string | null;
  is_katim: boolean;
  is_superadmin: boolean;
  is_admin_mr: boolean;
  is_pimpinan: boolean;
  auth_fungsi_name: string | null;
  simanris_function_id: number | null;
  simanris_function_name: string | null;
  is_simanris_pic: boolean;
  pic_function_ids: number[];
  /** Anggota Tim Manris (bbpo_auth.anggotas) dan fungsi SIMANRIS timnya. */
  is_tim_manris?: boolean;
  team_function_ids?: number[];
  is_authenticated: boolean;
  permissions: SimanrisAbility[];
  /** Izin berlingkup fungsi → daftar ID fungsi SIMANRIS yang diizinkan. */
  function_scopes: Partial<Record<SimanrisAbility, number[]>>;
}

export interface SimanrisPicItem {
  id: number;
  auth_user_id: string;
  function_id: number;
  user_name: string;
  user_nip: string | null;
  user_email: string | null;
  role_label: string;
  is_active: boolean;
  assigned_by_name: string | null;
  created_at: string | null;
  updated_at: string | null;
  risk_function?: { id: number; code: string; name: string } | null;
}

export interface SimanrisPicSummaryItem {
  function_id: number;
  code: string;
  name: string;
  active_pic_count: number;
}

export interface SimanrisPicListData {
  items: SimanrisPicItem[];
  summary: SimanrisPicSummaryItem[];
}

export interface SimanrisEmployeeCandidate {
  id: string;
  name: string;
  email: string | null;
  nip: string | null;
  auth_fungsi_id: number | null;
  auth_fungsi_name: string | null;
  group_jabatan: string | null;
  simanris_function_id: number | null;
}

export interface SimanrisAdminItem {
  id: number;
  auth_user_id: string;
  user_name: string;
  user_email: string | null;
  is_active: boolean;
  assigned_by_name: string | null;
  created_at: string | null;
}

/** Respons GET /api/simanris/public/summary (tanpa login, angka agregat saja). */
export interface SimanrisPublicSummary {
  period: {
    id: number;
    year: number;
    semester: number;
    period_name: string;
    high_risk_min_level: number;
  } | null;
  published_at: string | null;
  total_records: number;
  inherent_high: number;
  residual_high: number;
  functions_count: number;
  categories_count: number;
}

// ---------------------------------------------------------------------------
// Survei Pemahaman & Implementasi Manajemen Risiko
// ---------------------------------------------------------------------------

export type SurveyStatus = "draft" | "open" | "closed";
export type SurveyTemplateType = "perka_267_2020" | "likert_5";
export type SurveyQuestionType = "single_choice" | "single_choice_other" | "likert_5" | "textarea";

export interface SurveyCampaignSummary {
  id: number;
  year: number;
  title: string;
  description: string | null;
  template_type: SurveyTemplateType | string;
  status: SurveyStatus;
  starts_at: string | null;
  ends_at: string | null;
  is_accepting_responses: boolean;
  response_count: number;
  has_submitted: boolean;
  /** true bila pegawai sudah mengisi survei mana pun pada periode (tahun) yang sama. */
  has_submitted_in_period: boolean;
}

export interface SurveyQuestionItem {
  id: number;
  number: number;
  text: string;
  type: SurveyQuestionType;
  options: { value: string; label: string }[];
  is_required: boolean;
}

export interface SurveyCampaignDetail extends SurveyCampaignSummary {
  instructions: string | null;
  identity_config: {
    function_options: string[];
    tenure_options: string[];
    position_options: string[] | null;
  };
  prefill: { function_label: string | null };
  sections: { code: string; title: string; questions: SurveyQuestionItem[] }[];
}

export interface SurveyAnswerInput {
  question_id: number;
  value?: string;
  other_text?: string;
  text?: string;
}

export interface SurveySubmitPayload {
  function_label: string;
  tenure_category: string;
  position?: string;
  answers: SurveyAnswerInput[];
}

export interface SurveyCountItem {
  label: string;
  count: number;
  percentage: number;
}

export interface SurveyOptionStat {
  value: string;
  label: string;
  count: number;
  percentage: number;
}

export interface SurveyResultsData {
  campaign: SurveyCampaignSummary;
  filters: Record<string, string>;
  total_responses: number;
  min_group_size: number;
  suppressed: boolean;
  message?: string;
  respondents_by_function?: SurveyCountItem[];
  respondents_by_tenure?: SurveyCountItem[];
  aspects?: {
    key: string;
    title: string;
    question_number: number;
    answered: number;
    buckets: SurveyCountItem[];
  }[];
  questions?: {
    id: number;
    number: number;
    section_code: string;
    section_title: string;
    text: string;
    type: SurveyQuestionType;
    answered: number;
    options: SurveyOptionStat[];
    mean: number | null;
  }[];
  kendala?: { question_number: number; options: SurveyOptionStat[]; other_texts: string[] } | null;
  suggestions?: { text: string; function_label: string }[];
  likert?: {
    overall_mean: number;
    index_percentage: number;
    sections: { code: string; title: string; mean: number }[];
  } | null;
}

export interface SurveyAnonymousResponse {
  /** Selalu "Anonim #n" — identitas pengisi tidak pernah dikirim backend. */
  label: string;
  function_label: string;
  tenure_category: string;
  submitted_date: string | null;
  answers: { number: number; question: string; answer: string | null; other_text: string | null }[];
}

export interface SurveyResponsesData {
  total_responses: number;
  suppressed: boolean;
  message?: string;
  items: SurveyAnonymousResponse[];
}

/** Satu baris riwayat isian milik pegawai sendiri. */
export interface SurveyHistoryItem {
  campaign_id: number;
  year: number;
  title: string;
  template_type: SurveyTemplateType | string;
  campaign_status: SurveyStatus;
  submitted_date: string | null;
  function_label: string | null;
  tenure_category: string | null;
  position: string | null;
  answered_count: number;
  question_count: number;
}

/** Jawaban lengkap milik pegawai sendiri (hanya-baca). */
export interface SurveyMyResponse extends Omit<SurveyHistoryItem, "answered_count" | "question_count"> {
  sections: {
    code: string;
    title: string;
    questions: {
      number: number;
      text: string;
      type: SurveyQuestionType;
      answer_value: string | null;
      answer_label: string | null;
      other_text: string | null;
    }[];
  }[];
}

// ============================================================================
// Fase 3 — Usulan Risiko
// ============================================================================

export type RiskProposalStatus = "submitted" | "reviewed" | "accepted" | "rejected";

export const RISK_PROPOSAL_STATUS_LABELS: Record<RiskProposalStatus, string> = {
  submitted: "Diajukan",
  reviewed: "Ditinjau",
  accepted: "Diterima",
  rejected: "Ditolak",
};

export interface RiskProposalItem {
  id: number;
  period_id: number;
  period_name: string | null;
  function_id: number;
  function_code: string | null;
  function_name: string | null;
  risk_description: string;
  cause_or_reason: string;
  potential_impact: string | null;
  status: RiskProposalStatus;
  status_label: string;
  review_notes: string | null;
  reviewed_by_name: string | null;
  reviewed_at: string | null;
  submitted_by_name: string;
  submitted_by_group_jabatan: string | null;
  submitted_by_function_name: string | null;
  created_at: string | null;
  updated_at: string | null;
  is_mine: boolean;
  can_edit: boolean;
  can_delete: boolean;
  can_review: boolean;
}

export interface RiskProposalSummary {
  total: number;
  mine: number;
  by_status: Record<RiskProposalStatus, number>;
  by_function: {
    function_id: number;
    code: string;
    name: string;
    total: number;
    by_status: Record<RiskProposalStatus, number>;
  }[];
}

export interface SimanrisPagination {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface RiskProposalListData {
  items: RiskProposalItem[];
  pagination: SimanrisPagination;
  summary: RiskProposalSummary;
}

export interface RiskProposalFilters {
  period_id?: number | "";
  function_id?: number | "";
  status?: RiskProposalStatus | "";
  search?: string;
  mine_only?: boolean;
  page?: number;
  per_page?: number;
}

export interface RiskProposalPayload {
  period_id: number;
  function_id: number;
  risk_description: string;
  cause_or_reason: string;
  potential_impact?: string | null;
}

// ============================================================================
// Fase 4 — Usulan Manris
// ============================================================================

export type ManrisChangeType = "same_as_last_year" | "new_only" | "modified_only" | "both";
export type ManrisVerificationStatus = "pending" | "verified" | "revision";

export const MANRIS_VERIFICATION_LABELS: Record<ManrisVerificationStatus, string> = {
  pending: "Menunggu verifikasi",
  verified: "Terverifikasi",
  revision: "Perlu perbaikan",
};

export interface ManrisProposalItem {
  id: number;
  period_id: number;
  period_name: string | null;
  function_id: number;
  function_code: string | null;
  function_name: string | null;
  total_risks: number;
  has_risk_changes: boolean;
  change_type: ManrisChangeType;
  change_type_label: string;
  new_risk_count: number;
  modified_risk_count: number;
  change_summary: string | null;
  supporting_drive_link: string;
  notulensi_text: string | null;
  notulensi_link: string | null;
  notulensi_file: { original_name: string | null; size: number | null; mime: string | null } | null;
  verification_status: ManrisVerificationStatus;
  verification_label: string;
  verification_notes: string | null;
  verified_by_name: string | null;
  verified_at: string | null;
  submitted_by_name: string;
  submitted_by_function_name: string | null;
  updated_by_name: string | null;
  created_at: string | null;
  updated_at: string | null;
  is_mine: boolean;
  can_edit: boolean;
  can_delete: boolean;
  can_verify: boolean;
}

export interface ManrisCompletenessFunction {
  function_id: number;
  code: string;
  name: string;
  reported: boolean;
  proposal_id: number | null;
  total_risks: number | null;
  new_risk_count: number | null;
  modified_risk_count: number | null;
  change_type: ManrisChangeType | null;
  change_type_label: string | null;
  verification_status: ManrisVerificationStatus | null;
  submitted_by_name: string | null;
  updated_at: string | null;
}

export interface ManrisCompleteness {
  period_id: number;
  period_name: string | null;
  functions_total: number;
  functions_reported: number;
  total_risks: number;
  total_new: number;
  total_modified: number;
  functions: ManrisCompletenessFunction[];
}

export interface ManrisProposalListData {
  items: ManrisProposalItem[];
  pagination: SimanrisPagination;
  completeness: ManrisCompleteness | null;
}

export interface ManrisProposalFilters {
  period_id?: number | "";
  function_id?: number | "";
  verification_status?: ManrisVerificationStatus | "";
  search?: string;
  page?: number;
  per_page?: number;
}

export interface ManrisProposalPayload {
  period_id: number;
  function_id: number;
  total_risks: number;
  has_risk_changes: boolean;
  change_type?: Exclude<ManrisChangeType, "same_as_last_year"> | null;
  new_risk_count?: number;
  modified_risk_count?: number;
  change_summary?: string | null;
  supporting_drive_link: string;
  notulensi_text?: string | null;
  notulensi_link?: string | null;
  notulensi_file?: File | null;
  remove_notulensi_file?: boolean;
}

// ===================================================================== Modul PIC SIMANRIS

export type SubmissionType = "survey" | "risk_proposal" | "manris_proposal";
export type SubmissionState = "upcoming" | "open" | "ended" | "closed";

export const SUBMISSION_STATE_STYLES: Record<SubmissionState, string> = {
  upcoming: "border-slate-200 bg-slate-50 text-slate-700",
  open: "border-emerald-200 bg-emerald-50 text-emerald-700",
  ended: "border-amber-200 bg-amber-50 text-amber-800",
  closed: "border-red-200 bg-red-50 text-red-700",
};

export interface SubmissionPeriodItem {
  id: number;
  name: string;
  submission_type: SubmissionType;
  type_label: string;
  year: number;
  semester: number | null;
  period_id: number | null;
  period: { id: number; period_name: string; year: number; semester: number } | null;
  starts_at: string;
  ends_at: string;
  status: "active" | "closed";
  state: SubmissionState;
  state_label: string;
  notes: string | null;
  closed_at: string | null;
  reopened_at: string | null;
  created_by_name: string | null;
  updated_by_name: string | null;
  updated_at: string | null;
  can_delete: boolean;
  can_close: boolean;
  can_reopen: boolean;
}

export interface SubmissionPeriodListData {
  items: SubmissionPeriodItem[];
  types: { value: SubmissionType; label: string }[];
}

export interface SubmissionPeriodPayload {
  name: string;
  submission_type: SubmissionType;
  year: number;
  semester: number | null;
  period_id: number | null;
  /** "YYYY-MM-DDTHH:mm" dalam WITA */
  starts_at: string;
  ends_at: string;
  notes?: string | null;
}

export interface SubmissionStatus {
  submission_type: SubmissionType;
  type_label: string;
  enforced: boolean;
  is_open: boolean;
  current: SubmissionPeriodItem | null;
  next: SubmissionPeriodItem | null;
  message: string | null;
}

export interface ManrisTeamMember {
  id: number;
  user_id: string;
  name: string | null;
  email: string | null;
  nip: string | null;
  is_active: boolean;
  group_jabatan: string | null;
  employee_fungsi_name: string | null;
  cross_function: boolean;
  joined_at: string | null;
}

/** Katim per orang; nomor IKSK = iksks.id (1–28). */
export interface ManrisTeamKatimOption {
  katim_id: number;
  user_id: string;
  name: string;
  iksk_ids: number[];
  /** Contoh: "IKSK 1, 6, 9, 11, 12, 13". */
  iksk_label: string | null;
}

export interface ManrisTeam {
  key: string;
  nama_tim: string;
  fungsi_id: number | null;
  fungsi_name: string | null;
  simanris_function_id: number | null;
  katim: ManrisTeamKatimOption | null;
  katim_inconsistent: boolean;
  member_count: number;
  members: ManrisTeamMember[];
}

export interface ManrisTeamListData {
  schema_ready: boolean;
  message: string | null;
  teams: ManrisTeam[];
  summary: { teams: number; members: number };
  options: {
    fungsis: { id: number; name: string; simanris_function_id: number | null }[];
    katims: ManrisTeamKatimOption[];
    team_names: string[];
  };
}

export interface ManrisTeamHistoryItem {
  id: number;
  action: string;
  by: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string | null;
}

export interface KatimAssignmentKatim {
  katim_id: number;
  user_id: string;
  name: string;
  nip: string | null;
  fungsi_name: string | null;
  is_active: boolean;
  is_primary: boolean;
}

export interface KatimAssignmentItem {
  iksk_id: number;
  nomor: number | null;
  kode: string | null;
  name: string;
  sasaran: string | null;
  katims: KatimAssignmentKatim[];
  function_id: number | null;
  function_name: string | null;
  primary_katim_user_id: string | null;
  primary_katim_name: string | null;
  primary_valid: boolean;
  notes: string | null;
  updated_by_name: string | null;
  updated_at: string | null;
  issues: string[];
}

export interface KatimAssignmentListData {
  items: KatimAssignmentItem[];
  summary: { iksk_total: number; with_function: number; multi_katim: number; needs_attention: number };
  functions: { id: number; code: string; name: string }[];
}

export interface KatimAssignmentHistoryItem {
  id: number;
  by: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  created_at: string | null;
}

export type ManagedUserRole = "pic_simanris" | "tim_manris" | "katim" | "pimpinan" | "staf";

export const MANAGED_USER_ROLE_LABELS: Record<ManagedUserRole, string> = {
  pic_simanris: "PIC SIMANRIS",
  tim_manris: "Tim Manris",
  katim: "Katim",
  pimpinan: "Pimpinan",
  staf: "Staf",
};

export interface ManagedUser {
  id: string;
  name: string;
  email: string | null;
  nip: string | null;
  jabatan: string | null;
  is_active: boolean;
  group_jabatan: string | null;
  auth_fungsi_id: number | null;
  auth_fungsi_name: string | null;
  simanris_function_id: number | null;
  simanris_function_name: string | null;
  roles: ManagedUserRole[];
  is_pic_simanris: boolean;
  admin_record_id: number | null;
  admin_record_active: boolean | null;
  pic_functions: string[];
  teams: { nama_tim: string; fungsi_id: number | null; fungsi_name: string | null }[];
  katim_iksks: { iksk_id: number; label: string; is_primary: boolean }[];
}

export interface ManagedUserListData {
  items: ManagedUser[];
  pagination: SimanrisPagination;
  summary: { total: number; active: number; pic_simanris: number; tim_manris: number; katim: number; without_function: number };
  team_schema_ready: boolean;
  functions: { id: number; code: string; name: string }[];
}

export interface TestingMonitoringRow {
  period_id: number;
  period_name: string;
  year: number;
  semester: number;
  function_id: number | null;
  function_code: string | null;
  function_name: string;
  total_eligible: number;
  not_started: number;
  draft: number;
  completed: number;
  completion_percentage: number;
  last_updated: string | null;
}

export interface TestingMonitoringData {
  rows: TestingMonitoringRow[];
  totals: { total_eligible: number; not_started: number; draft: number; completed: number; completion_percentage: number };
  eligibility_rule: string;
  filters: {
    periods: { id: number; year: number; semester: number; period_name: string }[];
    functions: { id: number; code: string; name: string }[];
  };
}
