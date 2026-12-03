/**
 * Ningbo Xuzhou Chamber of Commerce Mini-Program & NiuCloud API Client
 * Strictly conforms to:
 * - docs/swagger/chamber-mini-program.yaml (宁波商会小程序 API.openapi.json)
 * - niucloud-admin standard client auth/member/upload APIs
 */

import { request, uploadFile, downloadProtectedFile } from './request';

// ============================================================================
// 1. NiuCloud Auth, Member Profile & Public Image Upload Types & APIs
// ============================================================================

export interface NiuCloudLoginConfig {
  is_username: number;
  is_mobile: number;
  is_auth_register: number;
  is_force_access_user_info?: number;
  is_bind_mobile: number;
  agreement_show: number;
  bg_url?: string;
  desc?: string;
}

export interface NiuCloudCaptcha {
  captcha_key: string;
  img: string;
}

export interface NiuCloudLoginResult {
  token?: string;
  openid?: string;
  unionid?: string;
  mobile?: string;
  member_id?: number;
}

export interface NiuCloudMemberInfo {
  member_id: number;
  member_no?: string;
  username?: string;
  nickname?: string;
  headimg?: string;
  mobile?: string;
  sex?: number;
  create_time?: string | number;
}

export interface NiuCloudAgreement {
  agreement_key: string;
  agreement_key_name?: string;
  title?: string;
  content?: string;
}

export function getLoginConfig() {
  return request<NiuCloudLoginConfig>('login/config');
}

export function getCaptcha() {
  return request<NiuCloudCaptcha>('captcha');
}

export function sendMobileSmsCode(
  type: 'login' | 'register' | 'bind_mobile',
  payload: {
    mobile: string;
    captcha_key?: string;
    captcha_code?: string;
  }
) {
  return request<{ key: string }>(`send/mobile/${type}`, {
    method: 'POST',
    body: payload,
  });
}

export function loginWithMobileSms(payload: {
  mobile: string;
  mobile_code: string;
  mobile_key: string;
}) {
  return request<NiuCloudLoginResult>('login/mobile', {
    method: 'POST',
    body: payload,
  });
}

export function loginWithUsername(payload: {
  username: string;
  password: string;
  captcha_key?: string;
  captcha_code?: string;
}) {
  return request<NiuCloudLoginResult>('login', {
    method: 'GET',
    params: payload,
  });
}

export function registerWithUsername(payload: {
  username: string;
  password: string;
  captcha_key?: string;
  captcha_code?: string;
  mobile?: string;
  mobile_code?: string;
  mobile_key?: string;
}) {
  return request<NiuCloudLoginResult>('register', {
    method: 'POST',
    body: payload,
  });
}

export function loginWithWeappCode(payload: {
  code: string;
  nickname?: string;
  headimg?: string;
  mobile_code?: string;
}) {
  return request<NiuCloudLoginResult>('weapp/login', {
    method: 'POST',
    body: payload,
  });
}

export function registerWithWeapp(payload: {
  openid: string;
  mobile?: string;
  mobile_code?: string;
  mobile_key?: string;
  nickname?: string;
  headimg?: string;
}) {
  return request<NiuCloudLoginResult>('weapp/register', {
    method: 'POST',
    body: payload,
  });
}

export function getAgreement(key: 'service' | 'privacy') {
  return request<NiuCloudAgreement>(`agreement/${key}`);
}

export function getNiuCloudMemberInfo(silentUnauthorized = false) {
  return request<NiuCloudMemberInfo>('member/member', {
    silentUnauthorized,
  });
}

export function logoutMember() {
  return request<Record<string, unknown>>('auth/logout', {
    method: 'PUT',
    silentUnauthorized: true,
  });
}

export function uploadPublicImage(file: File) {
  return uploadFile<{ url: string }>('file/image', file);
}

// ============================================================================
// 2. Chamber Investment Service (招商服务)
// ============================================================================

export interface InvestmentContent {
  title?: string;
  subtitle?: string;
  banner_image?: string;
  policy_content?: string;
  industry_content?: string;
  condition_content?: string;
  resource_content?: string;
  process_content?: string;
  case_content?: string;
  faq_content?: string;
  contact_name?: string;
  contact_mobile?: string;
  update_time?: number;
}

export interface InvestmentApplicationInput {
  company_name: string;
  contact_name: string;
  contact_mobile: string;
  cooperation_direction: string;
  demand_desc?: string;
}

export interface InvestmentApplicationResult {
  application_no: string;
  status: number;
}

export function getInvestmentContent() {
  return request<InvestmentContent>('chamber/investment/content');
}

export function submitInvestmentApplication(payload: InvestmentApplicationInput) {
  return request<InvestmentApplicationResult>('chamber/investment/application', {
    method: 'POST',
    body: payload,
  });
}

// ============================================================================
// 3. Chamber Membership Application (会员入会)
// ============================================================================

export interface ChamberMemberProfile {
  real_name?: string;
  contact_mobile?: string;
  company_name?: string;
  position?: string;
  main_business?: string;
  status?: number;
}

export interface ChamberMemberApplicationRecord {
  id?: number;
  application_no?: string;
  invite_code?: string;
  real_name?: string;
  contact_mobile?: string;
  company_name?: string;
  position?: string;
  main_business?: string;
  business_license_image?: string;
  status?: 1 | 2 | 3; // 1待审核，2已通过，3已驳回
  audit_remark?: string;
  create_time?: number;
  audit_time?: number;
}

export interface MembershipApplicationStatus {
  is_member: 0 | 1;
  member_time: number;
  profile: ChamberMemberProfile;
  application: ChamberMemberApplicationRecord;
}

export interface MembershipApplicationInput {
  invite_code: string;
  real_name: string;
  contact_mobile: string;
  company_name: string;
  position: string;
  main_business: string;
  business_license_image: string;
}

export function getMyMembershipStatus(silentUnauthorized = false) {
  return request<MembershipApplicationStatus>('chamber/member/application', {
    silentUnauthorized,
  });
}

export function submitMembershipApplication(payload: MembershipApplicationInput) {
  return request<{
    id: number;
    application_no: string;
    status: 1;
    create_time: number;
  }>('chamber/member/application', {
    method: 'POST',
    body: payload,
  });
}

// ============================================================================
// 4. Chamber Member Companies & Honors (会员企业与荣誉)
// ============================================================================

export interface MemberCompanyCard {
  id: number;
  company_name: string;
  industry: string;
  province: string;
  city: string;
  district: string;
  company_logo: string;
  company_intro: string;
  main_business: string;
  is_recommend: number;
  is_contact_public: number;
  public_contact_name?: string;
  public_contact_mobile?: string;
}

export interface MemberCompanyHonor {
  id: number;
  honor_title: string;
  issuing_organization: string;
  honor_year: number;
  cover_image: string;
  honor_images: string[];
  description: string;
  sort: number;
}

export interface MemberCompanyDetail extends MemberCompanyCard {
  company_images: string[];
  company_address: string;
  website: string;
  honors: MemberCompanyHonor[];
}

export interface MemberCompanyFilters {
  industries: string[];
  provinces: string[];
  cities: string[];
  districts: string[];
}

export interface MemberCompanyPage {
  total: number;
  per_page: number;
  current_page: number;
  last_page: number;
  data: MemberCompanyCard[];
  filters: MemberCompanyFilters;
}

export function listMemberCompanies(params?: {
  page?: number;
  limit?: number;
  industry?: string;
  province?: string;
  city?: string;
  district?: string;
  keyword?: string;
}) {
  return request<MemberCompanyPage>('chamber/member/company', { params });
}

export function getMemberCompanyDetail(id: number) {
  return request<MemberCompanyDetail>(`chamber/member/company/${id}`);
}

// ============================================================================
// 5. Chamber Member Architecture (会员架构)
// ============================================================================

export interface MemberPerson {
  member_profile_id: number;
  real_name: string;
  avatar: string;
  company_name: string;
  job_title: string;
  position_id: number;
  position_name: string;
  profile_intro: string;
  is_recommend: number;
  company_id: number;
  published_company_name?: string;
  contact_mobile?: string;
  main_business?: string;
}

export interface MemberPositionNode {
  id: number;
  position_key: string;
  position_name: string;
  members: MemberPerson[];
  children: MemberPositionNode[];
}

export interface MemberArchitectureData {
  positions: MemberPositionNode[];
  total_members: number;
}

export function getMemberArchitecture() {
  return request<MemberArchitectureData>('chamber/member/architecture');
}

export function getMemberPersonDetail(memberProfileId: number) {
  return request<MemberPerson>(`chamber/member/architecture/member/${memberProfileId}`);
}

// ============================================================================
// 6. Chamber News & Party Building (商会资讯与党建专题)
// ============================================================================

export interface ContentCategory {
  id: number;
  category_key: string;
  category_name: string;
  description: string;
}

export interface ContentArticleCard {
  id: number;
  category_id: number;
  category_name: string;
  title: string;
  subtitle: string;
  summary: string;
  cover_image: string;
  author: string;
  source_name: string;
  is_recommend: 0 | 1;
  sort: number;
  publish_time: number;
}

export interface ContentArticleDetail extends ContentArticleCard {
  content: string;
}

export interface ContentArticlePage {
  data: ContentArticleCard[];
  total: number;
  per_page: number;
  current_page: number;
  last_page: number;
  categories?: ContentCategory[];
}

export interface PartyTopic {
  id?: number;
  title?: string;
  subtitle?: string;
  intro_content?: string;
  cover_image?: string;
  gallery_images?: string[];
  article_count?: number;
  articles?: ContentArticleCard[];
}

export function getContentCategories() {
  return request<ContentCategory[]>('chamber/content/categories');
}

export function listContentArticles(params?: {
  page?: number;
  limit?: number;
  category_id?: number;
  keyword?: string;
}) {
  return request<ContentArticlePage>('chamber/content/articles', { params });
}

export function getContentArticleDetail(id: number) {
  return request<ContentArticleDetail>(`chamber/content/article/${id}`);
}

export function getPartyTopic() {
  return request<PartyTopic>('chamber/party/topic');
}

export function listPartyArticles(params?: {
  page?: number;
  limit?: number;
  keyword?: string;
}) {
  return request<ContentArticlePage>('chamber/party/articles', { params });
}

export function getPartyArticleDetail(id: number) {
  return request<ContentArticleDetail>(`chamber/party/article/${id}`);
}

// ============================================================================
// 7. Chamber Activities & Dynamic Registration (活动报名)
// ============================================================================

export interface ChamberActivity {
  id: number;
  title: string;
  subtitle: string;
  summary: string;
  cover_image: string;
  location: string;
  organizer: string;
  activity_start_time: number;
  activity_end_time: number;
  signup_start_time: number;
  signup_end_time: number;
  capacity: number;
  is_recommend: 0 | 1;
}

export interface ActivitySignupField {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'select';
  required: boolean;
  options?: string[];
}

export interface ChamberActivityDetail extends ChamberActivity {
  content: string | null;
  contact_name: string;
  contact_mobile: string;
  can_register: boolean;
  remaining: number | null;
  signup_fields: ActivitySignupField[];
}

export interface ActivityPage {
  total: number;
  per_page: number;
  current_page: number;
  last_page: number;
  data: ChamberActivity[];
}

export function listActivities(params?: {
  page?: number;
  limit?: number;
  keyword?: string;
}) {
  return request<ActivityPage>('chamber/activity', { params });
}

export function getActivityDetail(id: number) {
  return request<ChamberActivityDetail>(`chamber/activity/${id}`);
}

export function submitActivityRegistration(
  id: number,
  payload: {
    real_name: string;
    contact_mobile: string;
    signup_data?: Record<string, string>;
  }
) {
  return request<{ registration_no: string }>(`chamber/activity/${id}/registration`, {
    method: 'POST',
    body: payload,
  });
}

// ============================================================================
// 8. Chamber Aid Applications (困难帮扶)
// ============================================================================

export interface PrivateAttachmentRef {
  token: string;
  name: string;
  size?: number;
}

export interface AidApplicationInput {
  real_name: string;
  contact_mobile: string;
  company_name?: string;
  request_title: string;
  request_type: string;
  request_content: string;
  attachment_list?: Array<{ token: string; name: string }>;
}

export interface AidApplicationSummary {
  id: number;
  application_no: string;
  request_title: string;
  request_type: string;
  status: 1 | 2 | 3 | 4 | 5;
  private_summary: string;
  due_time: number;
  create_time: number;
  update_time: number;
}

export interface AidTimelineItem {
  to_status: 1 | 2 | 3 | 4 | 5;
  create_time: number;
}

export interface AidApplicationDetail extends AidApplicationSummary {
  real_name: string;
  contact_mobile: string;
  company_name: string;
  request_content: string;
  audit_remark: string;
  audit_time: number;
  completed_time: number;
  attachments: Array<{ token: string; name: string }>;
  timeline: AidTimelineItem[];
}

export interface AidApplicationPage {
  data: AidApplicationSummary[];
  total: number;
  current_page: number;
  last_page: number;
}

export function uploadAidAttachment(file: File) {
  return uploadFile<PrivateAttachmentRef>('chamber/aid/application/attachment', file);
}

export function submitAidApplication(payload: AidApplicationInput) {
  return request<{ id: number; application_no: string; status: number }>(
    'chamber/aid/application',
    {
      method: 'POST',
      body: payload,
    }
  );
}

export function listMyAidApplications(params?: { page?: number; limit?: number }) {
  return request<AidApplicationPage>('chamber/aid/application', { params });
}

export function getMyAidApplicationDetail(id: number) {
  return request<AidApplicationDetail>(`chamber/aid/application/${id}`);
}

export function remindMyAidApplication(id: number) {
  return request<Record<string, unknown>>(`chamber/aid/application/${id}/remind`, {
    method: 'POST',
  });
}

export function downloadMyAidAttachment(id: number, token: string, fileName: string) {
  return downloadProtectedFile(
    `chamber/aid/application/${id}/attachment/${encodeURIComponent(token)}`,
    fileName
  );
}

// ============================================================================
// 9. Chamber Feedback Applications (建议与反馈)
// ============================================================================

export type FeedbackType = 'suggestion' | 'feedback' | 'other';

export interface FeedbackSubmitInput {
  feedback_type: FeedbackType;
  title: string;
  content: string;
  attachment_list?: Array<{ token: string; name: string }>;
}

export interface FeedbackSummary {
  id: number;
  feedback_no: string;
  feedback_type: FeedbackType;
  title: string;
  status: 1 | 2 | 3 | 4; // 1待处理、2处理中、3已处理、4已关闭
  create_time: number;
  update_time: number;
}

export interface FeedbackDetail extends FeedbackSummary {
  content: string;
  attachments: Array<{ token: string; name: string }>;
}

export interface FeedbackPage {
  data: FeedbackSummary[];
  total: number;
  page?: number;
  current_page?: number;
  limit?: number;
  last_page: number;
}

export function uploadFeedbackAttachment(file: File) {
  return uploadFile<PrivateAttachmentRef>('chamber/feedback/application/attachment', file);
}

export function submitFeedbackApplication(payload: FeedbackSubmitInput) {
  return request<{ id: number; feedback_no: string; status: 1 }>(
    'chamber/feedback/application',
    {
      method: 'POST',
      body: payload,
    }
  );
}

export function listMyFeedbackApplications(params?: { page?: number; limit?: number }) {
  return request<FeedbackPage>('chamber/feedback/application', { params });
}

export function getMyFeedbackApplicationDetail(id: number) {
  return request<FeedbackDetail>(`chamber/feedback/application/${id}`);
}

export function downloadMyFeedbackAttachment(id: number, token: string, fileName: string) {
  return downloadProtectedFile(
    `chamber/feedback/application/${id}/attachment/${encodeURIComponent(token)}`,
    fileName
  );
}

// ============================================================================
// Status Label Dictionaries (Aligned with OpenAPI Enums)
// ============================================================================

export const AID_STATUS_MAP: Record<
  number,
  { label: string; colorClass: string; bgClass: string }
> = {
  1: { label: '待审核', colorClass: 'text-amber-700', bgClass: 'bg-amber-50 border-amber-200' },
  2: { label: '处理中', colorClass: 'text-blue-700', bgClass: 'bg-blue-50 border-blue-200' },
  3: { label: '已办结', colorClass: 'text-emerald-700', bgClass: 'bg-emerald-50 border-emerald-200' },
  4: { label: '已驳回', colorClass: 'text-red-700', bgClass: 'bg-red-50 border-red-200' },
  5: { label: '已关闭', colorClass: 'text-slate-600', bgClass: 'bg-slate-100 border-slate-200' },
};

export const FEEDBACK_STATUS_MAP: Record<
  number,
  { label: string; colorClass: string; bgClass: string }
> = {
  1: { label: '待处理', colorClass: 'text-amber-700', bgClass: 'bg-amber-50 border-amber-200' },
  2: { label: '处理中', colorClass: 'text-blue-700', bgClass: 'bg-blue-50 border-blue-200' },
  3: { label: '已处理', colorClass: 'text-emerald-700', bgClass: 'bg-emerald-50 border-emerald-200' },
  4: { label: '已关闭', colorClass: 'text-slate-600', bgClass: 'bg-slate-100 border-slate-200' },
};

export const FEEDBACK_TYPE_LABELS: Record<FeedbackType, string> = {
  suggestion: '意见建议',
  feedback: '问题反馈',
  other: '其他事项',
};

export const MEMBERSHIP_APP_STATUS_MAP: Record<
  number,
  { label: string; colorClass: string; bgClass: string }
> = {
  1: { label: '待审核', colorClass: 'text-amber-700', bgClass: 'bg-amber-50 border-amber-200' },
  2: { label: '已通过', colorClass: 'text-emerald-700', bgClass: 'bg-emerald-50 border-emerald-200' },
  3: { label: '已驳回', colorClass: 'text-red-700', bgClass: 'bg-red-50 border-red-200' },
};
