import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  HeartHandshake,
  Plus,
  Clock,
  ChevronRight,
  ChevronLeft,
  BellRing,
  Paperclip,
  Download,
  Trash2,
  Upload,
  AlertCircle,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { View, Text, Input } from '../../taro';
import { CommonHeader } from '../CommonHeader';
import {
  listMyAidApplications,
  getMyAidApplicationDetail,
  submitAidApplication,
  remindMyAidApplication,
  uploadAidAttachment,
  downloadMyAidAttachment,
  AidApplicationSummary,
  AidApplicationDetail,
  PrivateAttachmentRef,
  AID_STATUS_MAP,
} from '../../services/chamberApi';
import { useAuth } from '../../context/AuthContext';
import {
  formatUnixDateTime,
  CHINA_MOBILE_REGEX,
  formatFileSize,
} from '../../utils/format';
import {
  AuthGateCard,
  EmptyStateCard,
  ErrorRetryCard,
} from '../ApiStateViews';

interface AidPageProps {
  onBack: () => void;
  onRequireLogin: () => void;
  onGoMembershipApply: () => void;
  onShowToast: (msg: string) => void;
}

const AID_PRESET_TYPES = ['法律维权', '融资纾困', '政策协调', '医疗救助', '用工对接', '其他帮扶'];
const AID_ALLOWED_EXT = ['.jpg', '.jpeg', '.png', '.pdf'];
const AID_MAX_BYTES = 5 * 1024 * 1024;
const AID_MAX_FILES = 5;

export const AidPage: React.FC<AidPageProps> = ({
  onBack,
  onRequireLogin,
  onGoMembershipApply,
  onShowToast,
}) => {
  const { isLoggedIn, isChamberMember, memberInfo, membershipStatus } = useAuth();

  const [tab, setTab] = useState<'list' | 'create'>('list');

  // List state
  const [items, setItems] = useState<AidApplicationSummary[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [listError, setListError] = useState('');

  // Detail state
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<AidApplicationDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [reminding, setReminding] = useState(false);
  const [downloadingToken, setDownloadingToken] = useState('');

  // Create form state
  const [realName, setRealName] = useState('');
  const [contactMobile, setContactMobile] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [requestTitle, setRequestTitle] = useState('');
  const [requestType, setRequestType] = useState('政策协调');
  const [requestContent, setRequestContent] = useState('');
  const [attachments, setAttachments] = useState<PrivateAttachmentRef[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!realName) {
      const name = membershipStatus?.profile?.real_name || memberInfo?.nickname || '';
      if (name) setRealName(name);
    }
    if (!contactMobile) {
      const mobile = membershipStatus?.profile?.contact_mobile || memberInfo?.mobile || '';
      if (mobile) setContactMobile(mobile);
    }
    if (!companyName && membershipStatus?.profile?.company_name) {
      setCompanyName(membershipStatus.profile.company_name);
    }
  }, [memberInfo, membershipStatus, realName, contactMobile, companyName]);

  const fetchList = useCallback(
    async (targetPage: number, append: boolean) => {
      if (!isLoggedIn || !isChamberMember) return;
      if (append) setLoadingMore(true);
      else setLoadingList(true);
      setListError('');
      try {
        const res = await listMyAidApplications({ page: targetPage, limit: 10 });
        const payload = res.data;
        const rows = Array.isArray(payload.data) ? payload.data : [];
        setItems((prev) => (append ? [...prev, ...rows] : rows));
        setPage(payload.current_page || targetPage);
        setLastPage(payload.last_page || 1);
        setTotal(payload.total || 0);
      } catch (err) {
        setListError(err instanceof Error ? err.message : '帮扶记录加载失败');
      } finally {
        setLoadingList(false);
        setLoadingMore(false);
      }
    },
    [isLoggedIn, isChamberMember]
  );

  useEffect(() => {
    fetchList(1, false);
  }, [fetchList]);

  const openDetail = useCallback(async (id: number) => {
    setSelectedId(id);
    setDetail(null);
    setDetailError('');
    setLoadingDetail(true);
    try {
      const res = await getMyAidApplicationDetail(id);
      setDetail(res.data);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : '帮扶详情加载失败');
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  const handleRemind = async () => {
    if (!detail) return;
    setReminding(true);
    try {
      const res = await remindMyAidApplication(detail.id);
      onShowToast(res.msg || '催办提醒已发送至商会帮扶专员');
      openDetail(detail.id);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : '催办失败，请稍后再试');
    } finally {
      setReminding(false);
    }
  };

  const handleDownloadAttachment = async (
    aidId: number,
    token: string,
    fileName: string
  ) => {
    setDownloadingToken(token);
    try {
      await downloadMyAidAttachment(aidId, token, fileName);
      onShowToast(`已开始下载：${fileName}`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : '附件下载失败');
    } finally {
      setDownloadingToken('');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (attachments.length >= AID_MAX_FILES) {
      setFormError(`最多支持上传 ${AID_MAX_FILES} 个证明附件`);
      return;
    }

    const lowerName = file.name.toLowerCase();
    const validExt = AID_ALLOWED_EXT.some((ext) => lowerName.endsWith(ext));
    if (!validExt) {
      setFormError('帮扶附件仅支持 JPG、JPEG、PNG、PDF 格式');
      return;
    }
    if (file.size > AID_MAX_BYTES) {
      setFormError('单个附件大小不能超过 5MB');
      return;
    }

    setFormError('');
    setUploadingFile(true);
    try {
      const res = await uploadAidAttachment(file);
      const uploaded = res.data;
      if (!uploaded?.token) {
        throw new Error('附件上传失败：未返回凭证 token');
      }
      setAttachments((prev) => [
        ...prev,
        {
          token: uploaded.token,
          name: uploaded.name || file.name,
          size: uploaded.size || file.size,
        },
      ]);
      onShowToast(`已上传附件：${uploaded.name || file.name}`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '附件上传失败');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const trimmedName = realName.trim();
    const trimmedMobile = contactMobile.trim();
    const trimmedCompany = companyName.trim();
    const trimmedTitle = requestTitle.trim();
    const trimmedType = requestType.trim();
    const trimmedContent = requestContent.trim();

    if (!trimmedName) {
      setFormError('请填写申请人姓名');
      return;
    }
    if (!CHINA_MOBILE_REGEX.test(trimmedMobile)) {
      setFormError('请填写正确的 11 位中国大陆手机号');
      return;
    }
    if (!trimmedTitle) {
      setFormError('请填写帮扶申请标题');
      return;
    }
    if (!trimmedType) {
      setFormError('请选择或填写帮扶类型');
      return;
    }
    if (!trimmedContent) {
      setFormError('请详细描述当前困难及所需帮扶诉求');
      return;
    }

    setSubmitting(true);
    try {
      // Strictly store only { token, name } per OpenAPI schema
      const attachmentList = attachments.map((a) => ({
        token: a.token,
        name: a.name,
      }));
      const res = await submitAidApplication({
        real_name: trimmedName,
        contact_mobile: trimmedMobile,
        company_name: trimmedCompany || undefined,
        request_title: trimmedTitle,
        request_type: trimmedType,
        request_content: trimmedContent,
        attachment_list: attachmentList.length > 0 ? attachmentList : undefined,
      });
      onShowToast(`帮扶申请已提交，单号：${res.data.application_no}`);
      setRequestTitle('');
      setRequestContent('');
      setAttachments([]);
      setTab('list');
      fetchList(1, false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '帮扶申请提交失败');
    } finally {
      setSubmitting(false);
    }
  };

  // Detail View Mode
  if (selectedId !== null) {
    const statusBadge = detail ? AID_STATUS_MAP[detail.status] : null;
    const canRemind = detail && (detail.status === 1 || detail.status === 2);

    return (
      <View className="w-full pb-10 bg-[#EEF3FA] min-h-screen">
        <View className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-3 py-2.5 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setSelectedId(null);
              setDetail(null);
            }}
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
            aria-label="返回列表"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <Text className="font-serif-title text-[15.5px] font-bold text-[#0A2046]">
            帮扶申请进度详情
          </Text>
          <View className="w-9" />
        </View>

        <View className="p-3 flex flex-col gap-3">
          {loadingDetail ? (
            <View className="bg-white rounded-2xl py-14 flex flex-col items-center gap-2 text-slate-400 text-[12.5px]">
              <Loader2 className="w-5 h-5 animate-spin text-[#154A96]" />
              <Text>正在加载帮扶详情与进度时间线...</Text>
            </View>
          ) : detailError ? (
            <ErrorRetryCard message={detailError} onRetry={() => openDetail(selectedId)} />
          ) : detail ? (
            <>
              {/* Header Status Card */}
              <View className="bg-white rounded-2xl p-4 shadow-[0_4px_20px_rgba(15,41,82,0.04)]">
                <View className="flex items-start justify-between gap-2">
                  <View className="min-w-0 flex-1">
                    <Text className="font-serif-title text-[16.5px] font-bold text-[#0A2046] block">
                      {detail.request_title}
                    </Text>
                    <Text className="mt-1 text-[11.5px] text-slate-400 font-mono block">
                      单号：{detail.application_no} · {detail.request_type}
                    </Text>
                  </View>
                  {statusBadge && (
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${statusBadge.bgClass} ${statusBadge.colorClass}`}
                    >
                      {statusBadge.label}
                    </span>
                  )}
                </View>

                <View className="mt-3 pt-3 border-t border-slate-100 flex flex-col gap-1.5 text-[12px] text-slate-600">
                  <Text>
                    申请人：{detail.real_name}（{detail.contact_mobile}）
                  </Text>
                  {detail.company_name && <Text>所属企业：{detail.company_name}</Text>}
                  <Text className="font-mono-num">
                    提交时间：{formatUnixDateTime(detail.create_time)}
                  </Text>
                  {detail.due_time > 0 && (
                    <Text className="font-mono-num">
                      预计响应时限：{formatUnixDateTime(detail.due_time)}
                    </Text>
                  )}
                  {detail.completed_time > 0 && (
                    <Text className="font-mono-num text-emerald-700">
                      办结时间：{formatUnixDateTime(detail.completed_time)}
                    </Text>
                  )}
                </View>

                {/* Remind button strictly for status 1 or 2 */}
                {canRemind && (
                  <button
                    type="button"
                    disabled={reminding}
                    onClick={handleRemind}
                    className="mt-3.5 w-full min-h-[42px] rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-800 text-[12.5px] font-bold flex items-center justify-center gap-1.5 transition"
                  >
                    {reminding ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <BellRing className="w-4 h-4" />
                    )}
                    <Text>{reminding ? '正在发送催办...' : '发起进度催办（24小时内限1次）'}</Text>
                  </button>
                )}
              </View>

              {/* Request Content & Secretariat Feedback */}
              <View className="bg-white rounded-2xl p-4 shadow-[0_4px_20px_rgba(15,41,82,0.04)] flex flex-col gap-3">
                <View>
                  <Text className="text-[12.5px] font-bold text-[#0A2046] block mb-1">
                    申请诉求说明
                  </Text>
                  <Text className="text-[13px] text-slate-700 leading-relaxed whitespace-pre-line block">
                    {detail.request_content}
                  </Text>
                </View>

                {detail.private_summary && (
                  <View className="p-3 rounded-xl bg-[#F4F8FF] border border-blue-100">
                    <Text className="text-[11.5px] font-bold text-[#154A96] block mb-1">
                      进度摘要反馈
                    </Text>
                    <Text className="text-[12.5px] text-slate-700 leading-relaxed whitespace-pre-line block">
                      {detail.private_summary}
                    </Text>
                  </View>
                )}

                {detail.audit_remark && (
                  <View className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80">
                    <Text className="text-[11.5px] font-bold text-amber-900 block mb-1">
                      审核/处理意见
                    </Text>
                    <Text className="text-[12.5px] text-amber-900 leading-relaxed whitespace-pre-line block">
                      {detail.audit_remark}
                    </Text>
                    {detail.audit_time > 0 && (
                      <Text className="mt-1 text-[11px] text-amber-700 font-mono-num block">
                        审核时间：{formatUnixDateTime(detail.audit_time)}
                      </Text>
                    )}
                  </View>
                )}
              </View>

              {/* Protected Private Attachments (Authenticated Binary Download) */}
              {detail.attachments && detail.attachments.length > 0 && (
                <View className="bg-white rounded-2xl p-4 shadow-[0_4px_20px_rgba(15,41,82,0.04)]">
                  <View className="flex items-center gap-1.5 mb-2.5">
                    <Paperclip className="w-4 h-4 text-[#154A96]" />
                    <Text className="text-[13px] font-bold text-[#0A2046]">
                      证明材料附件 ({detail.attachments.length})
                    </Text>
                  </View>
                  <View className="flex flex-col gap-2">
                    {detail.attachments.map((att) => (
                      <View
                        key={att.token}
                        className="p-2.5 rounded-xl bg-[#F6F9FE] border border-slate-200/80 flex items-center justify-between gap-2"
                      >
                        <Text className="text-[12px] text-slate-700 truncate flex-1">
                          {att.name}
                        </Text>
                        <button
                          type="button"
                          disabled={downloadingToken === att.token}
                          onClick={() =>
                            handleDownloadAttachment(detail.id, att.token, att.name)
                          }
                          className="px-3 py-1.5 rounded-full bg-[#154A96] text-white text-[11px] font-semibold flex items-center gap-1 shrink-0"
                        >
                          {downloadingToken === att.token ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Download className="w-3.5 h-3.5" />
                          )}
                          <Text>下载</Text>
                        </button>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* Status Timeline */}
              {detail.timeline && detail.timeline.length > 0 && (
                <View className="bg-white rounded-2xl p-4 shadow-[0_4px_20px_rgba(15,41,82,0.04)]">
                  <Text className="text-[13px] font-bold text-[#0A2046] block mb-3">
                    流转进度时间线
                  </Text>
                  <View className="flex flex-col gap-3 pl-2 border-l-2 border-blue-100">
                    {detail.timeline.map((step, idx) => {
                      const badge = AID_STATUS_MAP[step.to_status];
                      return (
                        <View key={`${step.to_status}-${step.create_time}-${idx}`} className="relative pl-3">
                          <span className="absolute -left-[15px] top-1 w-2.5 h-2.5 rounded-full bg-[#154A96] border-2 border-white shadow-xs" />
                          <Text className="text-[12.5px] font-bold text-[#0A2046] block">
                            状态变更为：{badge?.label || `状态 ${step.to_status}`}
                          </Text>
                          <Text className="text-[11px] text-slate-400 font-mono-num block mt-0.5">
                            {formatUnixDateTime(step.create_time)}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </View>
              )}
            </>
          ) : null}
        </View>
      </View>
    );
  }

  return (
    <View className="w-full pb-10 bg-[#EEF3FA] min-h-screen">
      <CommonHeader
        titleLines={['会员困难帮扶']}
        subtitle="隐私保护 · 专班跟进 · 进度透明可催办"
        verticalPoem={['两汉文化发源地', '千年彭城']}
        showBack
        onBack={onBack}
        compact
      />

      <View className="px-3 -mt-2 relative z-20 flex flex-col gap-3">
        {!isLoggedIn ? (
          <AuthGateCard
            mode="login-required"
            onPrimaryAction={onRequireLogin}
          />
        ) : !isChamberMember ? (
          <AuthGateCard
            mode="chamber-member-required"
            onPrimaryAction={onGoMembershipApply}
          />
        ) : (
          <>
            {/* Segmented Mode Switcher */}
            <View className="bg-white rounded-2xl p-1.5 shadow-[0_4px_20px_rgba(15,41,82,0.04)] grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setTab('list')}
                className={`min-h-[40px] rounded-xl text-[13px] font-bold transition flex items-center justify-center gap-1.5 ${
                  tab === 'list'
                    ? 'bg-[#154A96] text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <HeartHandshake className="w-4 h-4" />
                <Text>我的帮扶记录 {total > 0 ? `(${total})` : ''}</Text>
              </button>
              <button
                type="button"
                onClick={() => setTab('create')}
                className={`min-h-[40px] rounded-xl text-[13px] font-bold transition flex items-center justify-center gap-1.5 ${
                  tab === 'create'
                    ? 'bg-[#154A96] text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Plus className="w-4 h-4" />
                <Text>发起困难帮扶</Text>
              </button>
            </View>

            {tab === 'list' ? (
              loadingList ? (
                <View className="bg-white rounded-2xl py-12 flex flex-col items-center gap-2 text-slate-400 text-[12.5px]">
                  <Loader2 className="w-5 h-5 animate-spin text-[#154A96]" />
                  <Text>正在加载您的帮扶记录...</Text>
                </View>
              ) : listError ? (
                <ErrorRetryCard message={listError} onRetry={() => fetchList(1, false)} />
              ) : items.length === 0 ? (
                <EmptyStateCard
                  title="暂无帮扶申请记录"
                  description="如企业经营或个人遇到突发困难，可随时向商会发起私密帮扶申请。"
                  actionLabel="发起困难帮扶"
                  onAction={() => setTab('create')}
                />
              ) : (
                <View className="flex flex-col gap-2.5">
                  {items.map((item) => {
                    const badge = AID_STATUS_MAP[item.status];
                    return (
                      <motion.div
                        key={item.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        onClick={() => openDetail(item.id)}
                        className="bg-white rounded-2xl p-3.5 shadow-[0_4px_20px_rgba(15,41,82,0.04)] border border-slate-100/80 hover:border-blue-200 transition cursor-pointer"
                      >
                        <View className="flex items-start justify-between gap-2">
                          <Text className="text-[14px] font-bold text-[#0A2046] line-clamp-1 flex-1">
                            {item.request_title}
                          </Text>
                          {badge && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold border shrink-0 ${badge.bgClass} ${badge.colorClass}`}
                            >
                              {badge.label}
                            </span>
                          )}
                        </View>
                        <Text className="mt-1 text-[11.5px] text-slate-500 block">
                          {item.request_type} · 单号 {item.application_no}
                        </Text>
                        {item.private_summary && (
                          <Text className="mt-2 p-2 rounded-lg bg-[#F6F9FE] text-[11.5px] text-slate-600 line-clamp-2 block">
                            {item.private_summary}
                          </Text>
                        )}
                        <View className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                          <View className="flex items-center gap-1 font-mono-num">
                            <Clock className="w-3 h-3" />
                            <Text>{formatUnixDateTime(item.create_time)}</Text>
                          </View>
                          <View className="flex items-center gap-0.5 text-[#154A96] font-semibold">
                            <Text>查看进度与催办</Text>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </View>
                        </View>
                      </motion.div>
                    );
                  })}

                  {page < lastPage && (
                    <button
                      type="button"
                      disabled={loadingMore}
                      onClick={() => fetchList(page + 1, true)}
                      className="w-full min-h-[42px] rounded-2xl bg-white border border-slate-200 text-[#154A96] text-[12.5px] font-semibold flex items-center justify-center gap-1.5"
                    >
                      {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
                      <Text>{loadingMore ? '加载中...' : '加载更多记录'}</Text>
                    </button>
                  )}
                </View>
              )
            ) : (
              /* Create Aid Application Form */
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-2xl p-4 shadow-[0_4px_20px_rgba(15,41,82,0.04)]"
              >
                <form onSubmit={handleSubmit} className="flex flex-col gap-3">
                  {formError && (
                    <View className="p-3 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2 text-[12px] text-red-700">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <Text>{formError}</Text>
                    </View>
                  )}

                  <View className="grid grid-cols-2 gap-2.5">
                    <View>
                      <label className="text-[12px] font-semibold text-slate-700 mb-1 block">
                        申请人姓名 <span className="text-red-500">*</span>
                      </label>
                      <Input
                        type="text"
                        maxLength={50}
                        value={realName}
                        onChange={(e) => setRealName(e.target.value)}
                        placeholder="真实姓名"
                        className="w-full h-11 px-3 rounded-xl bg-[#F6F9FE] border border-slate-200 text-[13px] text-slate-800 focus:outline-none focus:border-[#154A96]"
                      />
                    </View>
                    <View>
                      <label className="text-[12px] font-semibold text-slate-700 mb-1 block">
                        联系电话 <span className="text-red-500">*</span>
                      </label>
                      <Input
                        type="tel"
                        maxLength={11}
                        value={contactMobile}
                        onChange={(e) => setContactMobile(e.target.value)}
                        placeholder="11位手机号"
                        className="w-full h-11 px-3 rounded-xl bg-[#F6F9FE] border border-slate-200 text-[13px] text-slate-800 focus:outline-none focus:border-[#154A96]"
                      />
                    </View>
                  </View>

                  <View>
                    <label className="text-[12px] font-semibold text-slate-700 mb-1 block">
                      所属企业名称（选填）
                    </label>
                    <Input
                      type="text"
                      maxLength={120}
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="如有企业背景请填写"
                      className="w-full h-11 px-3.5 rounded-xl bg-[#F6F9FE] border border-slate-200 text-[13px] text-slate-800 focus:outline-none focus:border-[#154A96]"
                    />
                  </View>

                  <View>
                    <label className="text-[12px] font-semibold text-slate-700 mb-1.5 block">
                      帮扶类型 <span className="text-red-500">*</span>
                    </label>
                    <View className="flex flex-wrap gap-1.5 mb-2">
                      {AID_PRESET_TYPES.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setRequestType(t)}
                          className={`px-3 py-1 rounded-lg text-[11.5px] font-semibold transition ${
                            requestType === t
                              ? 'bg-[#154A96] text-white'
                              : 'bg-[#F3F7FD] text-slate-600 hover:bg-[#E7F0FC]'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </View>
                    <Input
                      type="text"
                      maxLength={50}
                      value={requestType}
                      onChange={(e) => setRequestType(e.target.value)}
                      placeholder="也可自定义输入帮扶类别"
                      className="w-full h-10 px-3 rounded-xl bg-[#F6F9FE] border border-slate-200 text-[12.5px] text-slate-800 focus:outline-none focus:border-[#154A96]"
                    />
                  </View>

                  <View>
                    <label className="text-[12px] font-semibold text-slate-700 mb-1 block">
                      帮扶申请标题 <span className="text-red-500">*</span>
                    </label>
                    <Input
                      type="text"
                      maxLength={100}
                      value={requestTitle}
                      onChange={(e) => setRequestTitle(e.target.value)}
                      placeholder="简要概括需帮扶事项"
                      className="w-full h-11 px-3.5 rounded-xl bg-[#F6F9FE] border border-slate-200 text-[13px] text-slate-800 focus:outline-none focus:border-[#154A96]"
                    />
                  </View>

                  <View>
                    <label className="text-[12px] font-semibold text-slate-700 mb-1 block">
                      困难情况与帮扶诉求 <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      rows={4}
                      maxLength={2000}
                      value={requestContent}
                      onChange={(e) => setRequestContent(e.target.value)}
                      placeholder="请详述当前遇到的实际困难及希望商会协助协调的方向（严格保密）"
                      className="w-full p-3 rounded-xl bg-[#F6F9FE] border border-slate-200 text-[13px] text-slate-800 focus:outline-none focus:border-[#154A96]"
                    />
                  </View>

                  {/* Private Attachment Upload (JPG/JPEG/PNG/PDF, <=5MB, max 5) */}
                  <View>
                    <View className="flex items-center justify-between mb-1.5">
                      <label className="text-[12px] font-semibold text-slate-700">
                        证明材料附件（选填，最多 {AID_MAX_FILES} 个）
                      </label>
                      <Text className="text-[11px] text-slate-400">
                        {attachments.length}/{AID_MAX_FILES}
                      </Text>
                    </View>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                      onChange={handleFileUpload}
                      className="hidden"
                    />

                    {attachments.length > 0 && (
                      <View className="flex flex-col gap-1.5 mb-2">
                        {attachments.map((att) => (
                          <View
                            key={att.token}
                            className="px-3 py-2 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-2 text-[12px]"
                          >
                            <View className="flex items-center gap-1.5 min-w-0">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <Text className="text-slate-700 truncate">{att.name}</Text>
                              {att.size ? (
                                <Text className="text-[10.5px] text-slate-400 shrink-0">
                                  ({formatFileSize(att.size)})
                                </Text>
                              ) : null}
                            </View>
                            <button
                              type="button"
                              onClick={() =>
                                setAttachments((prev) =>
                                  prev.filter((item) => item.token !== att.token)
                                )
                              }
                              className="text-slate-400 hover:text-red-500 p-1"
                              aria-label="删除附件"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </View>
                        ))}
                      </View>
                    )}

                    {attachments.length < AID_MAX_FILES && (
                      <button
                        type="button"
                        disabled={uploadingFile}
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full py-3.5 rounded-xl border border-dashed border-blue-200 bg-[#F6F9FE] hover:bg-[#EDF4FE] transition flex items-center justify-center gap-2 text-[12.5px] font-semibold text-[#154A96]"
                      >
                        {uploadingFile ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Upload className="w-4 h-4" />
                        )}
                        <Text>
                          {uploadingFile
                            ? '正在安全上传私有附件...'
                            : '上传附件 (JPG/PNG/PDF, ≤5MB)'}
                        </Text>
                      </button>
                    )}
                  </View>

                  <button
                    type="submit"
                    disabled={submitting || uploadingFile}
                    className="mt-1 w-full min-h-[46px] rounded-full bg-gradient-to-r from-[#1A509B] to-[#123D7D] text-white text-[14px] font-bold shadow-sm hover:brightness-110 active:scale-[0.98] disabled:opacity-60 transition flex items-center justify-center gap-2"
                  >
                    {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    <Text>{submitting ? '正在提交申请...' : '提交困难帮扶申请'}</Text>
                  </button>
                </form>
              </motion.div>
            )}
          </>
        )}
      </View>
    </View>
  );
};
