import api from "@/utils/api";
import type { AxiosProgressEvent } from "axios";
import type {
  CategoryDistributionItem,
  DashboardCategoryDistributionData,
  DashboardDevelopmentData,
  DashboardFunctionDistributionData,
  DashboardHighResidualRisksData,
  DashboardHighRiskTrendData,
  DataQualityData,
  DuplicateRiskWarning,
  DynamicFormSchemaResponse,
  FunctionDistributionItem,
  ImportBatchItem,
  ImportPreviewData,
  InherentVsResidualItem,
  MasterOptionsData,
  OverviewData,
  PaginatedData,
  PeriodItem,
  ResidualLevelItem,
  RiskDetailData,
  RiskListData,
  RiskMatrixData,
  RiskMovementData,
  RiskPriorityItem,
  RiskRecordEntry,
  RiskSourceItem,
  SemesterComparisonData,
  SimanrisAdminItem,
  SimanrisEmployeeCandidate,
  SimanrisMe,
  SimanrisPicItem,
  SimanrisPicListData,
  SimanrisPublicSummary,
  ManrisProposalFilters,
  ManrisProposalItem,
  ManrisProposalListData,
  ManrisProposalPayload,
  ManrisVerificationStatus,
  RiskProposalFilters,
  RiskProposalItem,
  RiskProposalListData,
  RiskProposalPayload,
  RiskProposalStatus,
  SurveyCampaignDetail,
  SurveyCampaignSummary,
  SurveyHistoryItem,
  SurveyMyResponse,
  SurveyResponsesData,
  SurveyResultsData,
  SurveySubmitPayload,
  SurveyTemplateType,
  SurveyStatus,
  SimanrisApiResponse,
  SimanrisDashboardFilters,
  SupportingDataResponse,
  TemplateVersionItem,
  TestingAttachmentItem,
  KatimAssignmentHistoryItem,
  KatimAssignmentListData,
  ManagedUserListData,
  ManrisTeamHistoryItem,
  ManrisTeamListData,
  SubmissionPeriodItem,
  SubmissionPeriodListData,
  SubmissionPeriodPayload,
  SubmissionStatus,
  SubmissionType,
  TestingMonitoringData,
  TestingDetailResponse,
  TestingListResponse,
  TestingPayload,
  TestingSummaryData,
} from "../types";

export const SIMANRIS_API_BASE =
  process.env.NEXT_PUBLIC_BACKEND_URL_SIMANRIS || "http://localhost:8002";

const simanrisUrl = (path: string) => `${SIMANRIS_API_BASE}/api/simanris${path}`;

/**
 * Header X-Actor-* hanya dibaca backend di APP_ENV=local/testing dengan SIMANRIS_AUTH_REQUIRED=false
 * (mode pengembangan). Di produksi identitas SELALU diambil dari cookie JWT Auth-BPOM.
 */
export function setSimanrisActorHeaders(actor?: {
  id?: string | number | null;
  name?: string | null;
  email?: string | null;
  fungsi_id?: string | number | null;
  fungsi_name?: string | null;
}) {
  if (actor?.name) {
    api.defaults.headers.common["X-Actor-Name"] = actor.name;
  }
  if (actor?.email) {
    api.defaults.headers.common["X-Actor-Email"] = actor.email;
  }
  if (actor?.id !== undefined && actor?.id !== null) {
    api.defaults.headers.common["X-Actor-Id"] = String(actor.id);
  }
  if (actor?.fungsi_id !== undefined && actor?.fungsi_id !== null) {
    api.defaults.headers.common["X-Actor-Function-Id"] = String(actor.fungsi_id);
  }
  if (actor?.fungsi_name) {
    api.defaults.headers.common["X-Actor-Function-Name"] = actor.fungsi_name;
  }
}

function compactParams(params: Record<string, unknown> = {}) {
  const cleaned: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") {
      cleaned[k] = v as string | number | boolean;
    }
  }
  return cleaned;
}

export function extractApiErrorMessage(err: unknown, fallback = "Terjadi kesalahan koneksi ke server SIMANRIS."): string {
  if (typeof err === "object" && err !== null) {
    const anyErr = err as {
      response?: { data?: { message?: string; errors?: Record<string, string[]> } };
      message?: string;
    };
    if (anyErr.response?.data?.errors) {
      const firstField = Object.values(anyErr.response.data.errors)[0];
      if (firstField?.[0]) return firstField[0];
    }
    if (anyErr.response?.data?.message) return anyErr.response.data.message;
    if (anyErr.message) return anyErr.message;
  }
  return fallback;
}

/** Buang parameter kosong agar query string bersih. */
function cleanParams(params: Record<string, unknown>): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "" || value === false) continue;
    out[key] = typeof value === "number" ? value : String(value);
  }
  return out;
}

/** Unduh berkas biner dari API SIMANRIS (cookie sesi ikut terkirim). */
async function downloadBlob(path: string, params: Record<string, string | number>, fallbackName: string): Promise<void> {
  const res = await api.get(simanrisUrl(path), { params, responseType: "blob" });
  const disposition = String(res.headers?.["content-disposition"] ?? "");
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
  const fileName = match ? decodeURIComponent(match[1]) : fallbackName;
  const url = URL.createObjectURL(res.data as Blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const MULTIPART = { headers: { "Content-Type": "multipart/form-data" } };

function toManrisFormData(payload: ManrisProposalPayload): FormData {
  const fd = new FormData();
  const put = (key: string, value: string | number | boolean | null | undefined) => {
    if (value === undefined || value === null) return;
    fd.append(key, typeof value === "boolean" ? (value ? "1" : "0") : String(value));
  };
  put("period_id", payload.period_id);
  put("function_id", payload.function_id);
  put("total_risks", payload.total_risks);
  put("has_risk_changes", payload.has_risk_changes);
  if (payload.has_risk_changes) {
    put("change_type", payload.change_type ?? "");
    put("new_risk_count", payload.new_risk_count ?? 0);
    put("modified_risk_count", payload.modified_risk_count ?? 0);
    put("change_summary", payload.change_summary ?? "");
  }
  put("supporting_drive_link", payload.supporting_drive_link);
  put("notulensi_text", payload.notulensi_text ?? "");
  put("notulensi_link", payload.notulensi_link ?? "");
  if (payload.notulensi_file) fd.append("notulensi_file", payload.notulensi_file);
  if (payload.remove_notulensi_file) put("remove_notulensi_file", true);
  return fd;
}

export const simanrisApi = {
  // ---------------------------------------------------------------------
  // Identitas & hak akses (Fase 1)
  // ---------------------------------------------------------------------
  async getMe(): Promise<SimanrisMe> {
    const res = await api.get<SimanrisApiResponse<SimanrisMe>>(simanrisUrl("/me"));
    return res.data.data;
  },

  /** Ringkasan angka agregat untuk landing page (tanpa login). */
  async getPublicSummary(): Promise<SimanrisPublicSummary> {
    const res = await api.get<SimanrisApiResponse<SimanrisPublicSummary>>(
      simanrisUrl("/public/summary")
    );
    return res.data.data;
  },

  async listPics(params: { function_id?: number; is_active?: boolean } = {}): Promise<SimanrisPicListData> {
    const res = await api.get<SimanrisApiResponse<SimanrisPicListData>>(simanrisUrl("/pics"), {
      params: compactParams(params),
    });
    return res.data.data;
  },

  async searchPicCandidates(search: string): Promise<SimanrisEmployeeCandidate[]> {
    const res = await api.get<SimanrisApiResponse<SimanrisEmployeeCandidate[]>>(
      simanrisUrl("/pics/candidates"),
      { params: compactParams({ search }) }
    );
    return res.data.data;
  },

  async assignPic(payload: { auth_user_id: string; function_ids: number[] }): Promise<SimanrisPicItem[]> {
    const res = await api.post<SimanrisApiResponse<SimanrisPicItem[]>>(simanrisUrl("/pics"), payload);
    return res.data.data;
  },

  async togglePic(id: number): Promise<SimanrisPicItem> {
    const res = await api.patch<SimanrisApiResponse<SimanrisPicItem>>(simanrisUrl(`/pics/${id}/toggle`));
    return res.data.data;
  },

  async deletePic(id: number): Promise<void> {
    await api.delete(simanrisUrl(`/pics/${id}`));
  },

  // ---------------------------------------------------------------------
  // Survei MR
  // ---------------------------------------------------------------------
  async listSurveys(): Promise<SurveyCampaignSummary[]> {
    const res = await api.get<SimanrisApiResponse<SurveyCampaignSummary[]>>(simanrisUrl("/surveys"));
    return res.data.data;
  },

  // ------------------------------------------------------------------ Usulan Risiko (Fase 3)

  async listRiskProposals(filters: RiskProposalFilters = {}): Promise<RiskProposalListData> {
    const res = await api.get<SimanrisApiResponse<RiskProposalListData>>(simanrisUrl("/risk-proposals"), {
      params: cleanParams({ ...filters, mine_only: filters.mine_only ? 1 : undefined }),
    });
    return res.data.data;
  },

  async createRiskProposal(payload: RiskProposalPayload): Promise<RiskProposalItem> {
    const res = await api.post<SimanrisApiResponse<RiskProposalItem>>(simanrisUrl("/risk-proposals"), payload);
    return res.data.data;
  },

  async updateRiskProposal(id: number, payload: RiskProposalPayload): Promise<RiskProposalItem> {
    const res = await api.put<SimanrisApiResponse<RiskProposalItem>>(simanrisUrl(`/risk-proposals/${id}`), payload);
    return res.data.data;
  },

  async reviewRiskProposal(id: number, status: RiskProposalStatus, review_notes?: string | null): Promise<RiskProposalItem> {
    const res = await api.patch<SimanrisApiResponse<RiskProposalItem>>(simanrisUrl(`/risk-proposals/${id}/status`), {
      status,
      review_notes: review_notes || null,
    });
    return res.data.data;
  },

  async deleteRiskProposal(id: number): Promise<void> {
    await api.delete(simanrisUrl(`/risk-proposals/${id}`));
  },

  async downloadRiskProposalsExcel(filters: RiskProposalFilters = {}): Promise<void> {
    await downloadBlob("/risk-proposals/export", cleanParams({ ...filters, page: undefined, per_page: undefined, mine_only: filters.mine_only ? 1 : undefined }), "SIMANRIS_Usulan_Risiko.xlsx");
  },

  // ------------------------------------------------------------------ Usulan Manris (Fase 4)

  async listManrisProposals(filters: ManrisProposalFilters = {}): Promise<ManrisProposalListData> {
    const res = await api.get<SimanrisApiResponse<ManrisProposalListData>>(simanrisUrl("/manris-proposals"), {
      params: cleanParams({ ...filters }),
    });
    return res.data.data;
  },

  async createManrisProposal(payload: ManrisProposalPayload): Promise<ManrisProposalItem> {
    const res = await api.post<SimanrisApiResponse<ManrisProposalItem>>(simanrisUrl("/manris-proposals"), toManrisFormData(payload), MULTIPART);
    return res.data.data;
  },

  /** POST (bukan PUT) karena PHP tidak mem-parsing multipart pada PUT. */
  async updateManrisProposal(id: number, payload: ManrisProposalPayload): Promise<ManrisProposalItem> {
    const res = await api.post<SimanrisApiResponse<ManrisProposalItem>>(simanrisUrl(`/manris-proposals/${id}`), toManrisFormData(payload), MULTIPART);
    return res.data.data;
  },

  async verifyManrisProposal(id: number, verification_status: ManrisVerificationStatus, verification_notes?: string | null): Promise<ManrisProposalItem> {
    const res = await api.patch<SimanrisApiResponse<ManrisProposalItem>>(simanrisUrl(`/manris-proposals/${id}/verify`), {
      verification_status,
      verification_notes: verification_notes || null,
    });
    return res.data.data;
  },

  async deleteManrisProposal(id: number): Promise<void> {
    await api.delete(simanrisUrl(`/manris-proposals/${id}`));
  },

  async downloadManrisNotulensi(id: number, fileName: string): Promise<void> {
    await downloadBlob(`/manris-proposals/${id}/notulensi`, {}, fileName);
  },

  async downloadManrisProposalsExcel(filters: ManrisProposalFilters = {}): Promise<void> {
    await downloadBlob("/manris-proposals/export", cleanParams({ ...filters, page: undefined, per_page: undefined }), "SIMANRIS_Usulan_Manris.xlsx");
  },

  /** Survei yang masih perlu diisi pegawai ini (null bila tidak ada) — untuk pop-up pengingat. */
  async getPendingSurvey(): Promise<SurveyCampaignSummary | null> {
    const res = await api.get<SimanrisApiResponse<SurveyCampaignSummary | null>>(simanrisUrl("/surveys/pending"));
    return res.data.data ?? null;
  },

  async getMySurveyHistory(): Promise<SurveyHistoryItem[]> {
    const res = await api.get<SimanrisApiResponse<SurveyHistoryItem[]>>(simanrisUrl("/surveys/my-history"));
    return res.data.data;
  },

  async getMySurveyResponse(id: number): Promise<SurveyMyResponse> {
    const res = await api.get<SimanrisApiResponse<SurveyMyResponse>>(simanrisUrl(`/surveys/${id}/my-response`));
    return res.data.data;
  },

  async getSurvey(id: number): Promise<SurveyCampaignDetail> {
    const res = await api.get<SimanrisApiResponse<SurveyCampaignDetail>>(simanrisUrl(`/surveys/${id}`));
    return res.data.data;
  },

  async submitSurvey(id: number, payload: SurveySubmitPayload): Promise<{ submitted_at: string | null }> {
    const res = await api.post<SimanrisApiResponse<{ submitted_at: string | null }>>(
      simanrisUrl(`/surveys/${id}/submit`),
      payload,
    );
    return res.data.data;
  },

  async getSurveyResults(
    id: number,
    filters: { function_label?: string; tenure_category?: string } = {},
  ): Promise<SurveyResultsData> {
    const res = await api.get<SimanrisApiResponse<SurveyResultsData>>(simanrisUrl(`/surveys/${id}/results`), {
      params: compactParams(filters),
    });
    return res.data.data;
  },

  async getSurveyResponses(
    id: number,
    filters: { function_label?: string; tenure_category?: string } = {},
  ): Promise<SurveyResponsesData> {
    const res = await api.get<SimanrisApiResponse<SurveyResponsesData>>(simanrisUrl(`/surveys/${id}/responses`), {
      params: compactParams(filters),
    });
    return res.data.data;
  },

  async downloadSurveyExcel(id: number, year: number): Promise<void> {
    const res = await api.get(simanrisUrl(`/surveys/${id}/export-excel`), { responseType: "blob" });
    const url = URL.createObjectURL(res.data as Blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `SIMANRIS_Hasil_Survei_MR_${year}.xlsx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  async createSurvey(payload: {
    template_type: SurveyTemplateType;
    year: number;
    title?: string;
    starts_at?: string;
    ends_at?: string;
  }): Promise<SurveyCampaignSummary> {
    const res = await api.post<SimanrisApiResponse<SurveyCampaignSummary>>(simanrisUrl("/surveys"), payload);
    return res.data.data;
  },

  async updateSurveySchedule(id: number, payload: { starts_at?: string; ends_at: string }): Promise<SurveyCampaignSummary> {
    const res = await api.patch<SimanrisApiResponse<SurveyCampaignSummary>>(simanrisUrl(`/surveys/${id}/schedule`), payload);
    return res.data.data;
  },

  async updateSurveyStatus(id: number, status: SurveyStatus): Promise<SurveyCampaignSummary> {
    const res = await api.patch<SimanrisApiResponse<SurveyCampaignSummary>>(simanrisUrl(`/surveys/${id}/status`), {
      status,
    });
    return res.data.data;
  },

  async listAdmins(): Promise<SimanrisAdminItem[]> {
    const res = await api.get<SimanrisApiResponse<SimanrisAdminItem[]>>(simanrisUrl("/admins"));
    return res.data.data;
  },

  async assignAdmin(authUserId: string): Promise<SimanrisAdminItem> {
    const res = await api.post<SimanrisApiResponse<SimanrisAdminItem>>(simanrisUrl("/admins"), {
      auth_user_id: authUserId,
    });
    return res.data.data;
  },

  async toggleAdmin(id: number): Promise<SimanrisAdminItem> {
    const res = await api.patch<SimanrisApiResponse<SimanrisAdminItem>>(simanrisUrl(`/admins/${id}/toggle`));
    return res.data.data;
  },

  async getMasterOptions(): Promise<MasterOptionsData> {
    const res = await api.get<SimanrisApiResponse<MasterOptionsData>>(
      simanrisUrl("/master-options")
    );
    return res.data.data;
  },

  async createPeriod(payload: {
    year: number;
    semester: 1 | 2;
    period_name?: string;
    high_risk_min_level?: number;
  }): Promise<PeriodItem> {
    const res = await api.post<SimanrisApiResponse<PeriodItem>>(
      simanrisUrl("/periods"),
      payload
    );
    return res.data.data;
  },

  async activatePeriodBatch(periodId: number, batchId: number): Promise<PeriodItem> {
    const res = await api.post<SimanrisApiResponse<PeriodItem>>(
      simanrisUrl(`/periods/${periodId}/activate-batch`),
      { batch_id: batchId }
    );
    return res.data.data;
  },

  async getOverview(filters: SimanrisDashboardFilters): Promise<OverviewData> {
    const res = await api.get<SimanrisApiResponse<OverviewData>>(
      simanrisUrl("/dashboard/overview"),
      { params: compactParams(filters as Record<string, unknown>) }
    );
    return res.data.data;
  },

  async getDashboardDevelopment(
    filters: SimanrisDashboardFilters
  ): Promise<DashboardDevelopmentData> {
    const res = await api.get<SimanrisApiResponse<DashboardDevelopmentData>>(
      simanrisUrl("/dashboard/development"),
      { params: compactParams(filters as Record<string, unknown>) }
    );
    return res.data.data;
  },

  async getDashboardFunctionDistribution(
    filters: SimanrisDashboardFilters
  ): Promise<DashboardFunctionDistributionData> {
    const res = await api.get<
      SimanrisApiResponse<DashboardFunctionDistributionData>
    >(simanrisUrl("/dashboard/function-distribution"), {
      params: compactParams(filters as Record<string, unknown>),
    });
    return res.data.data;
  },

  async getDashboardCategoryDistribution(
    filters: SimanrisDashboardFilters
  ): Promise<DashboardCategoryDistributionData> {
    const res = await api.get<
      SimanrisApiResponse<DashboardCategoryDistributionData>
    >(simanrisUrl("/dashboard/category-distribution"), {
      params: compactParams(filters as Record<string, unknown>),
    });
    return res.data.data;
  },

  async getDashboardHighRiskTrend(
    filters: SimanrisDashboardFilters
  ): Promise<DashboardHighRiskTrendData> {
    const res = await api.get<SimanrisApiResponse<DashboardHighRiskTrendData>>(
      simanrisUrl("/dashboard/high-risk-trend"),
      { params: compactParams(filters as Record<string, unknown>) }
    );
    return res.data.data;
  },

  async getDashboardHighResidualRisks(
    filters: SimanrisDashboardFilters
  ): Promise<DashboardHighResidualRisksData> {
    const res = await api.get<
      SimanrisApiResponse<DashboardHighResidualRisksData>
    >(simanrisUrl("/dashboard/high-residual-risks"), {
      params: compactParams(filters as Record<string, unknown>),
    });
    return res.data.data;
  },

  async getRiskByCategory(
    filters: SimanrisDashboardFilters
  ): Promise<CategoryDistributionItem[]> {
    const res = await api.get<SimanrisApiResponse<CategoryDistributionItem[]>>(
      simanrisUrl("/dashboard/risk-category"),
      { params: compactParams(filters as Record<string, unknown>) }
    );
    return res.data.data;
  },

  async getRiskByFunction(
    filters: SimanrisDashboardFilters
  ): Promise<FunctionDistributionItem[]> {
    const res = await api.get<SimanrisApiResponse<FunctionDistributionItem[]>>(
      simanrisUrl("/dashboard/risk-function"),
      { params: compactParams(filters as Record<string, unknown>) }
    );
    return res.data.data;
  },

  async getRiskByLevel(filters: SimanrisDashboardFilters): Promise<ResidualLevelItem[]> {
    const res = await api.get<SimanrisApiResponse<ResidualLevelItem[]>>(
      simanrisUrl("/dashboard/risk-level"),
      { params: compactParams(filters as Record<string, unknown>) }
    );
    return res.data.data;
  },

  async getInherentVsResidual(
    filters: SimanrisDashboardFilters
  ): Promise<InherentVsResidualItem[]> {
    const res = await api.get<SimanrisApiResponse<InherentVsResidualItem[]>>(
      simanrisUrl("/dashboard/inherent-vs-residual"),
      { params: compactParams(filters as Record<string, unknown>) }
    );
    return res.data.data;
  },

  async getRiskBySource(filters: SimanrisDashboardFilters): Promise<RiskSourceItem[]> {
    const res = await api.get<SimanrisApiResponse<RiskSourceItem[]>>(
      simanrisUrl("/dashboard/risk-source"),
      { params: compactParams(filters as Record<string, unknown>) }
    );
    return res.data.data;
  },

  async getRiskMatrix(filters: SimanrisDashboardFilters): Promise<RiskMatrixData> {
    const res = await api.get<SimanrisApiResponse<RiskMatrixData>>(
      simanrisUrl("/dashboard/risk-matrix"),
      { params: compactParams(filters as Record<string, unknown>) }
    );
    return res.data.data;
  },

  async getRiskPriority(
    filters: SimanrisDashboardFilters & { page?: number; per_page?: number }
  ): Promise<PaginatedData<RiskPriorityItem>> {
    const res = await api.get<SimanrisApiResponse<PaginatedData<RiskPriorityItem>>>(
      simanrisUrl("/dashboard/risk-priority"),
      { params: compactParams(filters as Record<string, unknown>) }
    );
    return res.data.data;
  },

  async getDataQuality(
    filters: SimanrisDashboardFilters & { issue_code?: string; severity?: string }
  ): Promise<DataQualityData> {
    const res = await api.get<SimanrisApiResponse<DataQualityData>>(
      simanrisUrl("/dashboard/data-quality"),
      { params: compactParams(filters as Record<string, unknown>) }
    );
    return res.data.data;
  },

  async listRisks(
    filters: SimanrisDashboardFilters & {
      sort_by?: string;
      sort_dir?: "asc" | "desc";
      per_page?: number;
      page?: number;
    }
  ): Promise<RiskListData> {
    const res = await api.get<SimanrisApiResponse<RiskListData>>(
      simanrisUrl("/risks"),
      { params: compactParams(filters as Record<string, unknown>) }
    );
    return res.data.data;
  },

  async getRisks(
    filters: SimanrisDashboardFilters & {
      sort_by?: string;
      sort_dir?: "asc" | "desc";
      per_page?: number;
      page?: number;
    }
  ): Promise<RiskListData> {
    return this.listRisks(filters);
  },

  async getRiskDetail(id: number): Promise<RiskDetailData> {
    const res = await api.get<SimanrisApiResponse<RiskDetailData>>(
      simanrisUrl(`/risks/${id}`)
    );
    return res.data.data;
  },

  async getSupportingData(filters: {
    period_id?: number | "";
    batch_id?: number | "";
  }): Promise<SupportingDataResponse> {
    const res = await api.get<SimanrisApiResponse<SupportingDataResponse>>(
      simanrisUrl("/supporting-data"),
      { params: compactParams(filters as Record<string, unknown>) }
    );
    return res.data.data;
  },

  async uploadImport(
    formData: FormData,
    onProgress?: (percent: number) => void
  ): Promise<ImportBatchItem> {
    const res = await api.post<SimanrisApiResponse<ImportBatchItem>>(
      simanrisUrl("/imports"),
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (evt: AxiosProgressEvent) => {
          if (evt.total && onProgress) {
            onProgress(Math.round((evt.loaded * 100) / evt.total));
          }
        },
      }
    );
    return res.data.data;
  },

  async listImports(params?: {
    period_id?: number | "";
    year?: number | "";
    semester?: number | "";
    status?: string;
    source_type?: string;
    per_page?: number;
    page?: number;
  }): Promise<PaginatedData<ImportBatchItem>> {
    const res = await api.get<SimanrisApiResponse<PaginatedData<ImportBatchItem>>>(
      simanrisUrl("/import-history"),
      { params: compactParams((params || {}) as Record<string, unknown>) }
    );
    return res.data.data;
  },

  async getImportPreview(
    batchId: number,
    params?: {
      row_type?: string;
      source_sheet?: string;
      validation_status?: string;
      severity?: string;
      per_page?: number;
      page?: number;
    }
  ): Promise<ImportPreviewData> {
    const res = await api.get<SimanrisApiResponse<ImportPreviewData>>(
      simanrisUrl(`/imports/${batchId}/preview`),
      { params: compactParams((params || {}) as Record<string, unknown>) }
    );
    return res.data.data;
  },

  getImportDownloadUrl(batchId: number): string {
    return simanrisUrl(`/imports/${batchId}/download`);
  },

  async downloadImportExcel(
    batchId: number,
    fallbackFileName = `SIMANRIS_Import_${batchId}.xlsx`
  ): Promise<void> {
    const res = await api.get(simanrisUrl(`/imports/${batchId}/download`), {
      responseType: "blob",
    });

    let fileName = fallbackFileName;
    const disposition = res.headers?.["content-disposition"];
    if (typeof disposition === "string") {
      const match = disposition.match(/filename\*?=(?:UTF-8'')?["']?([^"';\n]+)["']?/i);
      if (match?.[1]) {
        try {
          fileName = decodeURIComponent(match[1]);
        } catch {
          fileName = match[1];
        }
      }
    }

    const blob = new Blob([res.data], {
      type:
        res.headers?.["content-type"] ||
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  },

  async revalidateImport(batchId: number): Promise<ImportBatchItem> {
    const res = await api.post<SimanrisApiResponse<ImportBatchItem>>(
      simanrisUrl(`/imports/${batchId}/validate`)
    );
    return res.data.data;
  },

  async publishImport(
    batchId: number,
    activateDataset = true
  ): Promise<ImportBatchItem> {
    const res = await api.post<SimanrisApiResponse<ImportBatchItem>>(
      simanrisUrl(`/imports/${batchId}/publish`),
      { activate_dataset: activateDataset }
    );
    return res.data.data;
  },

  async cancelImport(batchId: number): Promise<ImportBatchItem> {
    const res = await api.post<SimanrisApiResponse<ImportBatchItem>>(
      simanrisUrl(`/imports/${batchId}/cancel`)
    );
    return res.data.data;
  },

  async getSemesterComparison(
    filters: {
      base_period_id?: number | "";
      target_period_id?: number | "";
    } & Omit<SimanrisDashboardFilters, "period_id" | "batch_id" | "search">
  ): Promise<SemesterComparisonData> {
    const res = await api.get<SimanrisApiResponse<SemesterComparisonData>>(
      simanrisUrl("/analytics/semester-comparison"),
      { params: compactParams(filters as Record<string, unknown>) }
    );
    return res.data.data;
  },

  async getRiskMovement(filters: {
    base_period_id?: number | "";
    target_period_id?: number | "";
  }): Promise<RiskMovementData> {
    const res = await api.get<SimanrisApiResponse<RiskMovementData>>(
      simanrisUrl("/analytics/risk-movement"),
      { params: compactParams(filters as Record<string, unknown>) }
    );
    return res.data.data;
  },

  /* -------------------------------------------------------------------------- */
  /* Dynamic Entry Risiko & Form Schema API                                     */
  /* -------------------------------------------------------------------------- */
  async getEntryFormSchema(params?: {
    period_id?: number;
    function_id?: number;
    template_id?: number;
  }): Promise<DynamicFormSchemaResponse> {
    const res = await api.get<SimanrisApiResponse<DynamicFormSchemaResponse>>(
      simanrisUrl("/entry-form/schema"),
      { params: compactParams((params || {}) as Record<string, unknown>) }
    );
    return res.data.data;
  },

  async validateRiskEntry(payload: Record<string, unknown>): Promise<{
    has_duplicate_warning: boolean;
    duplicate_warning: DuplicateRiskWarning | null;
  }> {
    const res = await api.post<
      SimanrisApiResponse<{
        has_duplicate_warning: boolean;
        duplicate_warning: DuplicateRiskWarning | null;
      }>
    >(simanrisUrl("/risks/validate"), payload);
    return res.data.data;
  },

  async createRiskRecord(payload: Record<string, unknown>): Promise<RiskRecordEntry> {
    const res = await api.post<SimanrisApiResponse<RiskRecordEntry>>(
      simanrisUrl("/risks"),
      payload
    );
    return res.data.data;
  },

  async updateRiskRecord(
    id: number,
    payload: Record<string, unknown>
  ): Promise<RiskRecordEntry> {
    const res = await api.put<SimanrisApiResponse<RiskRecordEntry>>(
      simanrisUrl(`/risks/${id}`),
      payload
    );
    return res.data.data;
  },

  async submitRiskRecord(id: number): Promise<RiskRecordEntry> {
    const res = await api.post<SimanrisApiResponse<RiskRecordEntry>>(
      simanrisUrl(`/risks/${id}/submit`)
    );
    return res.data.data;
  },

  async publishRiskRecord(id: number): Promise<RiskRecordEntry> {
    const res = await api.post<SimanrisApiResponse<RiskRecordEntry>>(
      simanrisUrl(`/risks/${id}/publish`)
    );
    return res.data.data;
  },

  async archiveRiskRecord(id: number): Promise<RiskRecordEntry> {
    const res = await api.post<SimanrisApiResponse<RiskRecordEntry>>(
      simanrisUrl(`/risks/${id}/archive`)
    );
    return res.data.data;
  },

  async deleteRiskRecord(id: number): Promise<void> {
    await api.delete<SimanrisApiResponse<null>>(simanrisUrl(`/risks/${id}`));
  },

  getExportExcelUrl(params?: {
    period_id?: number;
    function_id?: number;
    status?: string;
  }): string {
    const search = new URLSearchParams();
    if (params?.period_id) search.set("period_id", String(params.period_id));
    if (params?.function_id) search.set("function_id", String(params.function_id));
    if (params?.status) search.set("status", params.status);
    const qs = search.toString();
    return simanrisUrl(`/risks/export${qs ? `?${qs}` : ""}`);
  },

  async getTemplates(): Promise<TemplateVersionItem[]> {
    const res = await api.get<SimanrisApiResponse<TemplateVersionItem[]>>(
      simanrisUrl("/templates")
    );
    return res.data.data;
  },

  async getActiveTemplate(): Promise<TemplateVersionItem> {
    const res = await api.get<SimanrisApiResponse<TemplateVersionItem>>(
      simanrisUrl("/templates/active")
    );
    return res.data.data;
  },

  async activateTemplate(id: number): Promise<TemplateVersionItem> {
    const res = await api.post<SimanrisApiResponse<TemplateVersionItem>>(
      simanrisUrl(`/templates/${id}/activate`)
    );
    return res.data.data;
  },

  /* ------------------------------------------------------------------
   * Entry Data Pengujian Aktivitas Pengendalian
   * ------------------------------------------------------------------ */
  async getTestingList(params: {
    period_id?: number | "";
    batch_id?: number | "";
    year?: number | "";
    semester?: number | "";
    function_id?: number | "";
    function_name?: string;
    status?: string;
    search?: string;
    page?: number;
    per_page?: number;
    sort_by?: string;
    sort_dir?: string;
  }): Promise<TestingListResponse> {
    const res = await api.get<SimanrisApiResponse<TestingListResponse>>(
      simanrisUrl("/testing"),
      { params: compactParams(params) }
    );
    return res.data.data;
  },

  async getTestingProgress(params: {
    period_id?: number | "";
    batch_id?: number | "";
    year?: number | "";
    semester?: number | "";
    function_id?: number | "";
    function_name?: string;
  }): Promise<{ period: any; batch: any; summary: TestingSummaryData }> {
    const res = await api.get<
      SimanrisApiResponse<{ period: any; batch: any; summary: TestingSummaryData }>
    >(simanrisUrl("/testing/progress"), { params: compactParams(params) });
    return res.data.data;
  },

  async getTestingDetail(riskRecordId: number): Promise<TestingDetailResponse> {
    const res = await api.get<SimanrisApiResponse<TestingDetailResponse>>(
      simanrisUrl(`/testing/${riskRecordId}`)
    );
    return res.data.data;
  },

  async saveTestingDraft(
    riskRecordId: number,
    payload: TestingPayload
  ): Promise<any> {
    const res = await api.put<SimanrisApiResponse<any>>(
      simanrisUrl(`/testing/${riskRecordId}`),
      payload
    );
    return res.data.data;
  },

  async completeTesting(
    riskRecordId: number,
    payload: TestingPayload
  ): Promise<any> {
    const res = await api.post<SimanrisApiResponse<any>>(
      simanrisUrl(`/testing/${riskRecordId}/complete`),
      payload
    );
    return res.data.data;
  },

  /** risk_record_id wajib: backend memeriksa hak edit pengujian risiko tersebut. */
  async uploadTestingAttachment(file: File, riskRecordId: number): Promise<TestingAttachmentItem> {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("risk_record_id", String(riskRecordId));
    const res = await api.post<SimanrisApiResponse<TestingAttachmentItem>>(
      simanrisUrl("/testing/upload-attachment"),
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      }
    );
    return res.data.data;
  },

  async downloadTestingExcel(params: Record<string, any>): Promise<void> {
    const res = await api.get(simanrisUrl("/testing/export"), {
      params: compactParams(params),
      responseType: "blob",
    });

    const disposition = (res.headers && res.headers["content-disposition"]) || "";
    let filename = "SIMANRIS_Kertas_Kerja_Pengujian.xlsx";
    const match = disposition.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i);
    if (match && match[1]) {
      filename = decodeURIComponent(match[1]);
    }

    const blob = new Blob([res.data], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(downloadUrl);
  },

  async deleteTestingAttachment(fileName: string, riskRecordId: number): Promise<void> {
    await api.delete(simanrisUrl("/testing/attachments"), {
      data: { file: fileName, risk_record_id: riskRecordId },
    });
  },

  getAttachmentDownloadUrl(fileName: string, originalName?: string): string {
    const query = new URLSearchParams({ file: fileName });
    if (originalName) query.set("name", originalName);
    return `${simanrisUrl("/testing/attachments/download")}?${query.toString()}`;
  },

  // ------------------------------------------------------------------ Kelola Tanggal Pengisian

  async getSubmissionStatus(type: SubmissionType, periodId?: number | null): Promise<SubmissionStatus> {
    const res = await api.get<SimanrisApiResponse<SubmissionStatus>>(simanrisUrl("/submission-periods/status"), {
      params: cleanParams({ type, period_id: periodId ?? undefined }),
    });
    return res.data.data;
  },

  async listSubmissionPeriods(filters: { submission_type?: string; year?: number | string; state?: string } = {}): Promise<SubmissionPeriodListData> {
    const res = await api.get<SimanrisApiResponse<SubmissionPeriodListData>>(simanrisUrl("/submission-periods"), {
      params: cleanParams(filters),
    });
    return res.data.data;
  },

  async createSubmissionPeriod(payload: SubmissionPeriodPayload): Promise<SubmissionPeriodItem> {
    const res = await api.post<SimanrisApiResponse<SubmissionPeriodItem>>(simanrisUrl("/submission-periods"), payload);
    return res.data.data;
  },

  async updateSubmissionPeriod(id: number, payload: SubmissionPeriodPayload): Promise<SubmissionPeriodItem> {
    const res = await api.put<SimanrisApiResponse<SubmissionPeriodItem>>(simanrisUrl(`/submission-periods/${id}`), payload);
    return res.data.data;
  },

  async closeSubmissionPeriod(id: number, notes?: string | null): Promise<SubmissionPeriodItem> {
    const res = await api.post<SimanrisApiResponse<SubmissionPeriodItem>>(simanrisUrl(`/submission-periods/${id}/close`), { notes: notes || null });
    return res.data.data;
  },

  async reopenSubmissionPeriod(id: number, endsAt: string, reason: string): Promise<SubmissionPeriodItem> {
    const res = await api.post<SimanrisApiResponse<SubmissionPeriodItem>>(simanrisUrl(`/submission-periods/${id}/reopen`), {
      ends_at: endsAt,
      reason,
    });
    return res.data.data;
  },

  async deleteSubmissionPeriod(id: number): Promise<void> {
    await api.delete(simanrisUrl(`/submission-periods/${id}`));
  },

  // ------------------------------------------------------------------ Kelola Tim Manris

  async listManrisTeams(filters: { fungsi_id?: number | string; search?: string } = {}): Promise<ManrisTeamListData> {
    const res = await api.get<SimanrisApiResponse<ManrisTeamListData>>(simanrisUrl("/manris-teams"), {
      params: cleanParams(filters),
    });
    return res.data.data;
  },

  async searchTeamCandidates(search: string): Promise<SimanrisEmployeeCandidate[]> {
    const res = await api.get<SimanrisApiResponse<SimanrisEmployeeCandidate[]>>(simanrisUrl("/manris-teams/candidates"), {
      params: cleanParams({ search }),
    });
    return res.data.data;
  },

  async addManrisTeamMembers(payload: {
    nama_tim: string;
    fungsi_id: number;
    katim_id: number | null;
    user_ids: string[];
    allow_cross_function: boolean;
  }): Promise<{ message: string }> {
    const res = await api.post<{ status: string; message: string }>(simanrisUrl("/manris-teams/members"), payload);
    return { message: res.data.message };
  },

  async updateManrisTeam(payload: {
    old_nama_tim: string;
    old_fungsi_id: number;
    nama_tim: string;
    fungsi_id: number;
    katim_id: number | null;
    allow_cross_function: boolean;
  }): Promise<{ message: string }> {
    const res = await api.put<{ status: string; message: string }>(simanrisUrl("/manris-teams"), payload);
    return { message: res.data.message };
  },

  async removeManrisTeamMember(id: number): Promise<{ message: string }> {
    const res = await api.delete<{ status: string; message: string }>(simanrisUrl(`/manris-teams/members/${id}`));
    return { message: res.data.message };
  },

  async getManrisTeamHistory(): Promise<ManrisTeamHistoryItem[]> {
    const res = await api.get<SimanrisApiResponse<ManrisTeamHistoryItem[]>>(simanrisUrl("/manris-teams/history"));
    return res.data.data;
  },

  // ------------------------------------------------------------------ Kelola Katim

  async listKatimAssignments(filters: { search?: string; function_id?: number | string; needs_attention?: boolean } = {}): Promise<KatimAssignmentListData> {
    const res = await api.get<SimanrisApiResponse<KatimAssignmentListData>>(simanrisUrl("/katim-assignments"), {
      params: cleanParams({ ...filters, needs_attention: filters.needs_attention ? 1 : undefined }),
    });
    return res.data.data;
  },

  async updateKatimAssignment(
    ikskId: number,
    payload: { function_id: number | null; primary_katim_user_id: string | null; notes: string | null },
  ): Promise<{ message: string }> {
    const res = await api.put<{ status: string; message: string }>(simanrisUrl(`/katim-assignments/${ikskId}`), payload);
    return { message: res.data.message };
  },

  async getKatimAssignmentHistory(ikskId: number): Promise<KatimAssignmentHistoryItem[]> {
    const res = await api.get<SimanrisApiResponse<KatimAssignmentHistoryItem[]>>(simanrisUrl(`/katim-assignments/${ikskId}/history`));
    return res.data.data;
  },

  // ------------------------------------------------------------------ Kelola User

  async listManagedUsers(filters: {
    search?: string;
    role?: string;
    function_id?: number | string;
    status?: string;
    page?: number;
    per_page?: number;
  } = {}): Promise<ManagedUserListData> {
    const res = await api.get<SimanrisApiResponse<ManagedUserListData>>(simanrisUrl("/users"), {
      params: cleanParams(filters),
    });
    return res.data.data;
  },

  // ------------------------------------------------------------------ Daftar Entry Data Pengujian

  async getTestingMonitoring(filters: {
    period_id?: number | string;
    year?: number | string;
    semester?: number | string;
    function_id?: number | string;
    search?: string;
  } = {}): Promise<TestingMonitoringData> {
    const res = await api.get<SimanrisApiResponse<TestingMonitoringData>>(simanrisUrl("/testing-monitoring"), {
      params: cleanParams(filters),
    });
    return res.data.data;
  },
};
