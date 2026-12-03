import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  MessageSquarePlus,
  ListChecks,
  Clock,
  ChevronRight,
  ChevronLeft,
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
  listMyFeedbackApplications,
  getMyFeedbackApplicationDetail,
  submitFeedbackApplication,
  uploadFeedbackAttachment,
  downloadMyFeedbackAttachment,
  FeedbackSummary,
  FeedbackDetail,
  FeedbackType,
  PrivateAttachmentRef,
  FEEDBACK_STATUS_MAP,
  FEEDBACK_TYPE_LABELS,
} from '../../services/chamberApi';
import { useAuth } from '../../context/AuthContext';
import { formatUnixDateTime, formatFileSize } from '../../utils/format';
import {
  AuthGateCard,
  EmptyStateCard,
  ErrorRetryCard,
} from '../ApiStateViews';

interface FeedbackPageProps {
  onBack: () => void;
  onRequireLogin: () => void;
  onGoMembershipApply: () => void;
  onShowToast: (msg: string) => void;
}

const FEEDBACK_ALLOWED_EXT = [
  '.jpg',
  '.jpeg',
  '.png',
  '.gif',
  '.webp',
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
];
const FEEDBACK_MAX_BYTES = 10 * 1024 * 1024; // 10 MiB
const FEEDBACK_MAX_FILES = 5;

export const FeedbackPage: React.FC<FeedbackPageProps> = ({
  onBack,
  onRequireLogin,
  onGoMembershipApply,
  onShowToast,
}) => {
  const { isLoggedIn, isChamberMember } = useAuth();

  const [tab, setTab] = useState<'list' | 'create'>('list');

  // List state
  const [items, setItems] = useState<FeedbackSummary[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [listError, setListError] = useState('');

  // Detail state
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<FeedbackDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [downloadingToken, setDownloadingToken] = useState('');

  // Form state
  const [feedbackType, setFeedbackType] = useState<FeedbackType>('suggestion');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [attachments, setAttachments] = useState<PrivateAttachmentRef[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchList = useCallback(
    async (targetPage: number, append: boolean) => {
      if (!isLoggedIn || !isChamberMember) return;
      if (append) setLoadingMore(true);
      else setLoadingList(true);
      setListError('');
      try {
        const res = await listMyFeedbackApplications({ page: targetPage, limit: 10 });
        const payload = res.data;
        const rows = Array.isArray(payload.data) ? payload.data : [];
        setItems((prev) => (append ? [...prev, ...rows] : rows));
        setPage(payload.current_page || payload.page || targetPage);
        setLastPage(payload.last_page || 1);
        setTotal(payload.total || 0);
      } catch (err) {
        setListError(err instanceof Error ? err.message : '反馈记录加载失败');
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
      const res = await getMyFeedbackApplicationDetail(id);
      setDetail(res.data);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : '反馈详情加载失败');
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  const handleDownloadAttachment = async (
    feedbackId: number,
    token: string,
    fileName: string
  ) => {
    setDownloadingToken(token);
    try {
      await downloadMyFeedbackAttachment(feedbackId, token, fileName);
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

    if (attachments.length >= FEEDBACK_MAX_FILES) {
      setFormError(`最多支持上传 ${FEEDBACK_MAX_FILES} 个附件`);
      return;
    }

    const lowerName = file.name.toLowerCase();
    const validExt = FEEDBACK_ALLOWED_EXT.some((ext) => lowerName.endsWith(ext));
    if (!validExt) {
      setFormError('仅支持 JPG/PNG/GIF/WEBP/PDF/DOC/DOCX/XLS/XLSX 格式附件');
      return;
    }
    if (file.size > FEEDBACK_MAX_BYTES) {
      setFormError('单个附件大小不能超过 10MB');
      return;
    }

    setFormError('');
    setUploadingFile(true);
    try {
      const res = await uploadFeedbackAttachment(file);
      const uploaded = res.data;
      if (!uploaded?.token) {
        throw new Error('附件上传失败：未返回有效 token');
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

    const trimmedTitle = title.trim();
    const trimmedContent = content.trim();

    if (!trimmedTitle) {
      setFormError('请填写建议或反馈标题');
      return;
    }
    if (!trimmedContent) {
      setFormError('请填写具体内容说明');
      return;
    }

    setSubmitting(true);
    try {
      const attachmentList = attachments.map((a) => ({
        token: a.token,
        name: a.name,
      }));
      const res = await submitFeedbackApplication({
        feedback_type: feedbackType,
        title: trimmedTitle,
        content: trimmedContent,
        attachment_list: attachmentList.length > 0 ? attachmentList : undefined,
      });
      onShowToast(`反馈已提交，单号：${res.data.feedback_no}`);
      setTitle('');
      setContent('');
      setAttachments([]);
      setTab('list');
      fetchList(1, false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '建议反馈提交失败');
    } finally {
      setSubmitting(false);
    }
  };

  // Detail View Mode (Strictly without online reply UI or internal backend notes per OpenAPI spec)
  if (selectedId !== null) {
    const statusBadge = detail ? FEEDBACK_STATUS_MAP[detail.status] : null;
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
            建议与反馈详情
          </Text>
          <View className="w-9" />
        </View>

        <View className="p-3 flex flex-col gap-3">
          {loadingDetail ? (
            <View className="bg-white rounded-2xl py-14 flex flex-col items-center gap-2 text-slate-400 text-[12.5px]">
              <Loader2 className="w-5 h-5 animate-spin text-[#154A96]" />
              <Text>正在加载反馈详情...</Text>
            </View>
          ) : detailError ? (
            <ErrorRetryCard message={detailError} onRetry={() => openDetail(selectedId)} />
          ) : detail ? (
            <>
              <View className="bg-white rounded-2xl p-4 shadow-[0_4px_20px_rgba(15,41,82,0.04)]">
                <View className="flex items-start justify-between gap-2">
                  <View className="min-w-0 flex-1">
                    <Text className="font-serif-title text-[16.5px] font-bold text-[#0A2046] block">
                      {detail.title}
                    </Text>
                    <Text className="mt-1 text-[11.5px] text-slate-400 font-mono block">
                      单号：{detail.feedback_no} ·{' '}
                      {FEEDBACK_TYPE_LABELS[detail.feedback_type] || detail.feedback_type}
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

                <View className="mt-3 pt-3 border-t border-slate-100 flex flex-col gap-1 text-[12px] text-slate-500 font-mono-num">
                  <Text>提交时间：{formatUnixDateTime(detail.create_time)}</Text>
                  <Text>最近更新：{formatUnixDateTime(detail.update_time)}</Text>
                </View>
              </View>

              <View className="bg-white rounded-2xl p-4 shadow-[0_4px_20px_rgba(15,41,82,0.04)]">
                <Text className="text-[12.5px] font-bold text-[#0A2046] block mb-1.5">
                  反馈内容正文
                </Text>
                <Text className="text-[13px] text-slate-700 leading-relaxed whitespace-pre-line block">
                  {detail.content}
                </Text>
              </View>

              {detail.attachments && detail.attachments.length > 0 && (
                <View className="bg-white rounded-2xl p-4 shadow-[0_4px_20px_rgba(15,41,82,0.04)]">
                  <View className="flex items-center gap-1.5 mb-2.5">
                    <Paperclip className="w-4 h-4 text-[#154A96]" />
                    <Text className="text-[13px] font-bold text-[#0A2046]">
                      已提交附件 ({detail.attachments.length})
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
            </>
          ) : null}
        </View>
      </View>
    );
  }

  return (
    <View className="w-full pb-10 bg-[#EEF3FA] min-h-screen">
      <CommonHeader
        titleLines={['会员建议与反馈']}
        subtitle="倾听徐商心声 · 持续提升商会服务质效"
        verticalPoem={['两汉文化发源地', '千年彭城']}
        showBack
        onBack={onBack}
        compact
      />

      <View className="px-3 -mt-2 relative z-20 flex flex-col gap-3">
        {!isLoggedIn ? (
          <AuthGateCard mode="login-required" onPrimaryAction={onRequireLogin} />
        ) : !isChamberMember ? (
          <AuthGateCard
            mode="chamber-member-required"
            onPrimaryAction={onGoMembershipApply}
          />
        ) : (
          <>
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
                <ListChecks className="w-4 h-4" />
                <Text>我的反馈记录 {total > 0 ? `(${total})` : ''}</Text>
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
                <MessageSquarePlus className="w-4 h-4" />
                <Text>提交建议反馈</Text>
              </button>
            </View>

            {tab === 'list' ? (
              loadingList ? (
                <View className="bg-white rounded-2xl py-12 flex flex-col items-center gap-2 text-slate-400 text-[12.5px]">
                  <Loader2 className="w-5 h-5 animate-spin text-[#154A96]" />
                  <Text>正在加载反馈记录...</Text>
                </View>
              ) : listError ? (
                <ErrorRetryCard message={listError} onRetry={() => fetchList(1, false)} />
              ) : items.length === 0 ? (
                <EmptyStateCard
                  title="暂无建议与反馈记录"
                  description="欢迎您就商会活动组织、会员服务或平台体验提出宝贵意见。"
                  actionLabel="立即提交反馈"
                  onAction={() => setTab('create')}
                />
              ) : (
                <View className="flex flex-col gap-2.5">
                  {items.map((item) => {
                    const badge = FEEDBACK_STATUS_MAP[item.status];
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
                            {item.title}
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
                          {FEEDBACK_TYPE_LABELS[item.feedback_type] || item.feedback_type} · 单号{' '}
                          {item.feedback_no}
                        </Text>
                        <View className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                          <View className="flex items-center gap-1 font-mono-num">
                            <Clock className="w-3 h-3" />
                            <Text>{formatUnixDateTime(item.create_time)}</Text>
                          </View>
                          <View className="flex items-center gap-0.5 text-[#154A96] font-semibold">
                            <Text>查看详情</Text>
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
              /* Create Feedback Form */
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

                  <View>
                    <label className="text-[12px] font-semibold text-slate-700 mb-1.5 block">
                      反馈类型 <span className="text-red-500">*</span>
                    </label>
                    <View className="grid grid-cols-3 gap-2">
                      {(['suggestion', 'feedback', 'other'] as FeedbackType[]).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setFeedbackType(t)}
                          className={`min-h-[38px] rounded-xl text-[12px] font-semibold transition ${
                            feedbackType === t
                              ? 'bg-[#154A96] text-white shadow-2xs'
                              : 'bg-[#F3F7FD] text-slate-600 hover:bg-[#E7F0FC]'
                          }`}
                        >
                          {FEEDBACK_TYPE_LABELS[t]}
                        </button>
                      ))}
                    </View>
                  </View>

                  <View>
                    <label className="text-[12px] font-semibold text-slate-700 mb-1 block">
                      反馈标题 <span className="text-red-500">*</span>
                    </label>
                    <Input
                      type="text"
                      maxLength={100}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="请简明扼要填写反馈主题"
                      className="w-full h-11 px-3.5 rounded-xl bg-[#F6F9FE] border border-slate-200 text-[13px] text-slate-800 focus:outline-none focus:border-[#154A96]"
                    />
                  </View>

                  <View>
                    <label className="text-[12px] font-semibold text-slate-700 mb-1 block">
                      详细说明 <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      rows={4}
                      maxLength={2000}
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      placeholder="请详细描述您的意见建议或发现的问题"
                      className="w-full p-3 rounded-xl bg-[#F6F9FE] border border-slate-200 text-[13px] text-slate-800 focus:outline-none focus:border-[#154A96]"
                    />
                  </View>

                  {/* Private Attachment Upload (<=10MiB, max 5) */}
                  <View>
                    <View className="flex items-center justify-between mb-1.5">
                      <label className="text-[12px] font-semibold text-slate-700">
                        补充附件（选填，最多 {FEEDBACK_MAX_FILES} 个）
                      </label>
                      <Text className="text-[11px] text-slate-400">
                        {attachments.length}/{FEEDBACK_MAX_FILES}
                      </Text>
                    </View>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".jpg,.jpeg,.png,.gif,.webp,.pdf,.doc,.docx,.xls,.xlsx"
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

                    {attachments.length < FEEDBACK_MAX_FILES && (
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
                            ? '正在上传附件...'
                            : '上传附件 (图片/PDF/Office, ≤10MB)'}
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
                    <Text>{submitting ? '正在提交...' : '提交建议与反馈'}</Text>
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
