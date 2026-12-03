import React, { useState, useEffect } from 'react';
import {
  X,
  MapPin,
  Phone,
  Globe,
  Award,
  Crown,
  Calendar,
  Building2,
  Code2,
  Loader2,
  ExternalLink,
  Copy,
  Check,
  User,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { View, Text, TARO_APP_CONFIG } from '../taro';
import {
  getMemberCompanyDetail,
  getMemberPersonDetail,
  getContentArticleDetail,
  getPartyArticleDetail,
  MemberCompanyCard,
  MemberCompanyDetail,
  MemberPerson,
  ContentArticleCard,
  ContentArticleDetail,
} from '../services/chamberApi';
import { formatUnixDate, getSafeExternalUrl } from '../utils/format';
import { ResilientImage, SafeRichText, ErrorRetryCard } from './ApiStateViews';

export type ModalScope = 'mini-program' | 'fullscreen';

const getBackdropClass = (scope: ModalScope) =>
  scope === 'mini-program'
    ? 'absolute inset-0 z-50 bg-slate-900/55 backdrop-blur-[2px]'
    : 'fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4';

const getViewportSlotClass = (scope: ModalScope) =>
  scope === 'mini-program'
    ? 'sticky top-0 left-0 right-0 h-[100dvh] md:h-full max-h-full flex items-end sm:items-center justify-center p-2.5 sm:p-3'
    : 'w-full flex items-center justify-center';

// ============================================================================
// 1. Live Enterprise Detail Modal (GET /chamber/member/company/{id})
// ============================================================================

interface EnterpriseDetailModalProps {
  companyId: number | null;
  previewCard?: MemberCompanyCard | null;
  onClose: () => void;
  onShowToast: (msg: string) => void;
  scope?: ModalScope;
}

export const EnterpriseDetailModal: React.FC<EnterpriseDetailModalProps> = ({
  companyId,
  previewCard,
  onClose,
  onShowToast,
  scope = 'mini-program',
}) => {
  const [detail, setDetail] = useState<MemberCompanyDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!companyId) {
      setDetail(null);
      setError('');
      return;
    }
    let active = true;
    setLoading(true);
    setError('');
    getMemberCompanyDetail(companyId)
      .then((res) => {
        if (active) setDetail(res.data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : '企业详情加载失败');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [companyId]);

  if (!companyId) return null;

  const info = detail || previewCard;
  const regionText = [info?.province, info?.city, info?.district].filter(Boolean).join(' · ');
  const safeWebsite = getSafeExternalUrl(detail?.website);

  return (
    <AnimatePresence>
      <View onClick={onClose} className={getBackdropClass(scope)}>
        <View className={getViewportSlotClass(scope)}>
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 18 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className={`bg-white rounded-3xl w-full overflow-hidden shadow-2xl border border-slate-100 max-h-[86vh] overflow-y-auto ${
              scope === 'mini-program' ? 'max-w-[420px]' : 'max-w-xl'
            }`}
          >
            {/* Header Cover */}
            <View className="relative h-40 w-full bg-[#DCE8F8]">
              <ResilientImage
                src={detail?.company_images?.[0] || info?.company_logo}
                alt={info?.company_name || '会员企业'}
                fallbackLabel={info?.company_name}
                className="w-full h-full"
              />
              <View className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-black/20 pointer-events-none" />
              <button
                type="button"
                onClick={onClose}
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 transition"
                aria-label="关闭"
              >
                <X className="w-4 h-4" />
              </button>
              {info?.is_recommend === 1 && (
                <span className="absolute bottom-3 left-3 px-2.5 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[11px] font-bold">
                  推荐企业
                </span>
              )}
            </View>

            <View className="p-4 sm:p-5">
              {loading && !detail ? (
                <View className="py-10 flex flex-col items-center gap-2 text-slate-500 text-[12.5px]">
                  <Loader2 className="w-5 h-5 animate-spin text-[#154A96]" />
                  <Text>正在加载企业资料与荣誉...</Text>
                </View>
              ) : error && !info ? (
                <ErrorRetryCard message={error} onRetry={onClose} />
              ) : (
                <>
                  <View className="flex items-start gap-3">
                    <View className="w-12 h-12 rounded-xl overflow-hidden border border-slate-200 bg-slate-50 shrink-0">
                      <ResilientImage
                        src={info?.company_logo}
                        alt={info?.company_name || '企业Logo'}
                        className="w-full h-full"
                      />
                    </View>
                    <View className="min-w-0 flex-1">
                      <Text className="font-serif-title text-[17px] sm:text-[18px] font-bold text-[#0A2046] leading-snug block">
                        {info?.company_name}
                      </Text>
                      <View className="mt-1 flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[11.5px] text-slate-500">
                        {info?.industry && <Text className="text-[#154A96] font-medium">{info.industry}</Text>}
                        {regionText && (
                          <>
                            <Text aria-hidden="true">·</Text>
                            <Text>{regionText}</Text>
                          </>
                        )}
                      </View>
                    </View>
                  </View>

                  {error && (
                    <View className="mt-3 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11.5px] text-amber-800">
                      {error}
                    </View>
                  )}

                  {info?.company_intro && (
                    <View className="mt-3.5">
                      <Text className="text-[12px] font-bold text-[#0A2046] block mb-1">
                        企业简介
                      </Text>
                      <Text className="text-[12.5px] text-slate-600 leading-relaxed block whitespace-pre-line">
                        {info.company_intro}
                      </Text>
                    </View>
                  )}

                  {info?.main_business && (
                    <View className="mt-3 p-3 rounded-2xl bg-[#F6F9FE] border border-blue-100/70">
                      <Text className="text-[11.5px] font-bold text-[#154A96] block mb-1">
                        主营业务
                      </Text>
                      <Text className="text-[12.5px] text-slate-700 leading-relaxed block whitespace-pre-line">
                        {info.main_business}
                      </Text>
                    </View>
                  )}

                  {/* Address, Website & Public Contact (ONLY when is_contact_public === 1) */}
                  <View className="mt-3.5 flex flex-col gap-2 text-[12px] text-slate-600">
                    {detail?.company_address && (
                      <View className="flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-[#154A96] shrink-0 mt-0.5" />
                        <Text>{detail.company_address}</Text>
                      </View>
                    )}

                    {safeWebsite && (
                      <View className="flex items-center gap-2">
                        <Globe className="w-4 h-4 text-[#154A96] shrink-0" />
                        <a
                          href={safeWebsite}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#154A96] underline flex items-center gap-1 break-all"
                        >
                          <span>{detail?.website}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      </View>
                    )}

                    {info?.is_contact_public === 1 &&
                      (info.public_contact_name || info.public_contact_mobile) && (
                        <View className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-100 flex items-center justify-between gap-2">
                          <View className="flex items-center gap-2 min-w-0">
                            <Phone className="w-4 h-4 text-emerald-700 shrink-0" />
                            <View className="min-w-0">
                              <Text className="text-[12px] font-semibold text-slate-800 block truncate">
                                公开联系人：{info.public_contact_name || '企业联系人'}
                              </Text>
                              {info.public_contact_mobile && (
                                <Text className="text-[12px] font-mono text-emerald-800 block">
                                  {info.public_contact_mobile}
                                </Text>
                              )}
                            </View>
                          </View>
                          {info.public_contact_mobile && (
                            <a
                              href={`tel:${info.public_contact_mobile}`}
                              onClick={() => onShowToast(`已呼起联系电话：${info.public_contact_mobile}`)}
                              className="px-3 py-1.5 rounded-full bg-emerald-600 text-white text-[11.5px] font-semibold shrink-0"
                            >
                              拨打
                            </a>
                          )}
                        </View>
                      )}
                  </View>

                  {/* Company Gallery Images */}
                  {detail?.company_images && detail.company_images.length > 1 && (
                    <View className="mt-4">
                      <Text className="text-[12px] font-bold text-[#0A2046] block mb-2">
                        企业图集 ({detail.company_images.length})
                      </Text>
                      <View className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                        {detail.company_images.map((img, idx) => (
                          <View
                            key={`${img}-${idx}`}
                            className="w-32 h-22 rounded-xl overflow-hidden shrink-0 border border-slate-100"
                          >
                            <ResilientImage src={img} alt={`企业实景 ${idx + 1}`} className="w-full h-full" />
                          </View>
                        ))}
                      </View>
                    </View>
                  )}

                  {/* Published Honors */}
                  {detail?.honors && detail.honors.length > 0 && (
                    <View className="mt-4 pt-3.5 border-t border-slate-100">
                      <View className="flex items-center gap-1.5 mb-2.5">
                        <Award className="w-4 h-4 text-[#D99B43]" />
                        <Text className="text-[13px] font-bold text-[#0A2046]">
                          企业荣誉资质 ({detail.honors.length})
                        </Text>
                      </View>
                      <View className="flex flex-col gap-2">
                        {detail.honors.map((honor) => (
                          <View
                            key={honor.id}
                            className="p-2.5 rounded-xl bg-[#FAFBFD] border border-slate-100 flex items-start gap-2.5"
                          >
                            {honor.cover_image && (
                              <View className="w-14 h-12 rounded-lg overflow-hidden shrink-0">
                                <ResilientImage
                                  src={honor.cover_image}
                                  alt={honor.honor_title}
                                  className="w-full h-full"
                                />
                              </View>
                            )}
                            <View className="min-w-0 flex-1">
                              <Text className="text-[12.5px] font-bold text-slate-900 block">
                                {honor.honor_title}
                              </Text>
                              <Text className="mt-0.5 text-[11px] text-slate-500 block">
                                {honor.honor_year ? `${honor.honor_year}年` : ''}
                                {honor.honor_year && honor.issuing_organization ? ' · ' : ''}
                                {honor.issuing_organization}
                              </Text>
                              {honor.description && (
                                <Text className="mt-1 text-[11.5px] text-slate-600 leading-snug block">
                                  {honor.description}
                                </Text>
                              )}
                            </View>
                          </View>
                        ))}
                      </View>
                    </View>
                  )}
                </>
              )}
            </View>
          </motion.div>
        </View>
      </View>
    </AnimatePresence>
  );
};

// ============================================================================
// 2. Live Member Person Detail Modal (GET /chamber/member/architecture/member/{id})
// ============================================================================

interface MemberDetailModalProps {
  memberProfileId: number | null;
  previewPerson?: MemberPerson | null;
  onClose: () => void;
  onOpenCompany?: (companyId: number) => void;
  onShowToast: (msg: string) => void;
  scope?: ModalScope;
}

export const MemberDetailModal: React.FC<MemberDetailModalProps> = ({
  memberProfileId,
  previewPerson,
  onClose,
  onOpenCompany,
  onShowToast,
  scope = 'mini-program',
}) => {
  const [person, setPerson] = useState<MemberPerson | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!memberProfileId) {
      setPerson(null);
      setError('');
      return;
    }
    let active = true;
    setLoading(true);
    setError('');
    getMemberPersonDetail(memberProfileId)
      .then((res) => {
        if (active) setPerson(res.data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : '人物详情加载失败');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [memberProfileId]);

  if (!memberProfileId) return null;

  const info = person || previewPerson;

  return (
    <AnimatePresence>
      <View onClick={onClose} className={getBackdropClass(scope)}>
        <View className={getViewportSlotClass(scope)}>
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 18 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className={`bg-white rounded-3xl w-full overflow-hidden shadow-2xl border border-slate-100 max-h-[85vh] overflow-y-auto ${
              scope === 'mini-program' ? 'max-w-[400px]' : 'max-w-md'
            }`}
          >
            <View className="bg-gradient-to-r from-[#133D7C] to-[#1D59AD] p-5 text-white relative">
              <button
                type="button"
                onClick={onClose}
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25 transition"
                aria-label="关闭"
              >
                <X className="w-4 h-4" />
              </button>

              <View className="flex items-center gap-3.5">
                <View className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-white/60 shadow-md shrink-0 bg-white/10">
                  <ResilientImage
                    src={info?.avatar}
                    alt={info?.real_name || '商会会员'}
                    className="w-full h-full"
                  />
                </View>
                <View className="min-w-0 flex-1 pr-6">
                  <View className="flex items-center gap-2 flex-wrap">
                    <Text className="font-serif-title text-[20px] font-bold">
                      {info?.real_name || '加载中...'}
                    </Text>
                    {info?.position_name && (
                      <span className="px-2 py-0.5 rounded bg-[#FDF1D6] text-[#9A6418] text-[10.5px] font-semibold flex items-center gap-1">
                        <Crown className="w-3 h-3 text-[#D99B43] fill-[#EAB664]" />
                        {info.position_name}
                      </span>
                    )}
                  </View>
                  <Text className="mt-1 block text-[12px] text-blue-100 truncate">
                    {info?.company_name}
                    {info?.job_title ? ` · ${info.job_title}` : ''}
                  </Text>
                </View>
              </View>
            </View>

            <View className="p-4 sm:p-5 flex flex-col gap-3">
              {loading && !person && (
                <View className="py-4 flex items-center justify-center gap-2 text-slate-500 text-[12px]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#154A96]" />
                  <Text>正在加载人物档案...</Text>
                </View>
              )}

              {error && (
                <View className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11.5px] text-amber-800">
                  {error}
                </View>
              )}

              {info?.profile_intro && (
                <View className="p-3.5 rounded-2xl bg-[#F5F9FF] border border-blue-100/80">
                  <Text className="text-[11px] font-semibold text-[#23589C] block mb-1">
                    个人简介
                  </Text>
                  <Text className="text-[13px] text-[#0F2A56] leading-relaxed whitespace-pre-line block">
                    {info.profile_intro}
                  </Text>
                </View>
              )}

              {info?.main_business && (
                <View className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <Text className="text-[11px] font-semibold text-slate-500 block mb-0.5">
                    主营业务方向
                  </Text>
                  <Text className="text-[12.5px] text-slate-700 leading-relaxed block">
                    {info.main_business}
                  </Text>
                </View>
              )}

              {/* Linked Published Enterprise */}
              {info?.company_id && info.company_id > 0 && onOpenCompany && (
                <button
                  type="button"
                  onClick={() => {
                    const cid = info.company_id;
                    onClose();
                    onOpenCompany(cid);
                  }}
                  className="p-3 rounded-xl bg-[#EEF5FF] hover:bg-[#E1EEFF] border border-blue-200/70 flex items-center justify-between text-left transition"
                >
                  <View className="flex items-center gap-2 min-w-0">
                    <Building2 className="w-4 h-4 text-[#154A96] shrink-0" />
                    <View className="min-w-0">
                      <Text className="text-[11px] text-slate-500 block">关联会员企业</Text>
                      <Text className="text-[12.5px] font-bold text-[#0A2046] block truncate">
                        {info.published_company_name || info.company_name}
                      </Text>
                    </View>
                  </View>
                  <Text className="text-[11.5px] font-semibold text-[#154A96] shrink-0">
                    查看企业
                  </Text>
                </button>
              )}

              {/* Contact mobile ONLY if returned by API (public toggle on) */}
              {info?.contact_mobile && (
                <a
                  href={`tel:${info.contact_mobile}`}
                  onClick={() => onShowToast(`已拨打联系电话：${info.contact_mobile}`)}
                  className="w-full min-h-[44px] py-2.5 rounded-full bg-gradient-to-r from-[#1A509B] to-[#123D7D] text-white text-[13px] font-semibold shadow-sm hover:brightness-110 transition flex items-center justify-center gap-2"
                >
                  <Phone className="w-4 h-4" />
                  <Text>联系公开电话 ({info.contact_mobile})</Text>
                </a>
              )}
            </View>
          </motion.div>
        </View>
      </View>
    </AnimatePresence>
  );
};

// ============================================================================
// 3. Live Article Detail Modal (News & Party Article)
// ============================================================================

interface ArticleDetailModalProps {
  articleId: number | null;
  articleType: 'news' | 'party';
  previewArticle?: ContentArticleCard | null;
  onClose: () => void;
  scope?: ModalScope;
}

export const ArticleDetailModal: React.FC<ArticleDetailModalProps> = ({
  articleId,
  articleType,
  previewArticle,
  onClose,
  scope = 'mini-program',
}) => {
  const [detail, setDetail] = useState<ContentArticleDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!articleId) {
      setDetail(null);
      setError('');
      return;
    }
    let active = true;
    setLoading(true);
    setError('');
    const fetcher =
      articleType === 'party'
        ? getPartyArticleDetail(articleId)
        : getContentArticleDetail(articleId);

    fetcher
      .then((res) => {
        if (active) setDetail(res.data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : '文章加载失败');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [articleId, articleType]);

  if (!articleId) return null;

  const info = detail || previewArticle;

  return (
    <AnimatePresence>
      <View onClick={onClose} className={getBackdropClass(scope)}>
        <View className={getViewportSlotClass(scope)}>
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 18 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className={`bg-white rounded-3xl w-full overflow-hidden shadow-2xl border border-slate-100 max-h-[86vh] overflow-y-auto ${
              scope === 'mini-program' ? 'max-w-[420px]' : 'max-w-xl'
            }`}
          >
            {info?.cover_image && (
              <View className="relative h-44 w-full bg-slate-100">
                <ResilientImage
                  src={info.cover_image}
                  alt={info.title}
                  className="w-full h-full"
                />
                <button
                  type="button"
                  onClick={onClose}
                  className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 transition"
                  aria-label="关闭"
                >
                  <X className="w-4 h-4" />
                </button>
              </View>
            )}

            <View className="p-4 sm:p-5">
              {!info?.cover_image && (
                <View className="flex justify-end mb-1">
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center"
                    aria-label="关闭"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </View>
              )}

              <Text className="font-serif-title text-[18px] sm:text-[19px] font-bold text-[#0A2046] leading-snug block">
                {info?.title || '文章详情'}
              </Text>

              {info?.subtitle && (
                <Text className="mt-1 text-[12.5px] text-slate-500 block">
                  {info.subtitle}
                </Text>
              )}

              <View className="mt-2.5 flex items-center flex-wrap gap-x-2.5 gap-y-1 text-[11.5px] text-slate-400 pb-3 border-b border-slate-100">
                {info?.category_name && (
                  <Text
                    className={`font-semibold ${
                      articleType === 'party' ? 'text-[#C81E1E]' : 'text-[#154A96]'
                    }`}
                  >
                    {info.category_name}
                  </Text>
                )}
                {info?.publish_time ? (
                  <View className="flex items-center gap-1 font-mono-num">
                    <Calendar className="w-3 h-3" />
                    <Text>{formatUnixDate(info.publish_time)}</Text>
                  </View>
                ) : null}
                {info?.author && (
                  <View className="flex items-center gap-1">
                    <User className="w-3 h-3" />
                    <Text>{info.author}</Text>
                  </View>
                )}
                {info?.source_name && <Text>来源：{info.source_name}</Text>}
              </View>

              {loading && !detail ? (
                <View className="py-10 flex flex-col items-center gap-2 text-slate-500 text-[12.5px]">
                  <Loader2 className="w-5 h-5 animate-spin text-[#154A96]" />
                  <Text>正在加载正文内容...</Text>
                </View>
              ) : error ? (
                <View className="mt-4">
                  <ErrorRetryCard message={error} onRetry={onClose} />
                </View>
              ) : (
                <View className="mt-3.5">
                  <SafeRichText
                    html={detail?.content}
                    emptyText={info?.summary || '暂无正文内容'}
                  />
                </View>
              )}
            </View>
          </motion.div>
        </View>
      </View>
    </AnimatePresence>
  );
};

// ============================================================================
// 4. Taro / WeChat Mini-Program Export Modal
// ============================================================================

export const TaroExportModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onShowToast: (msg: string) => void;
}> = ({ open, onClose, onShowToast }) => {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const envSnippet = `VITE_APP_BASE_URL=https://nbxzsh.flair.pub/api
VITE_APP_IMG_DOMAIN=https://nbxzsh.flair.pub
VITE_REQUEST_HEADER_CHANNEL_KEY=channel
VITE_REQUEST_HEADER_TOKEN_KEY=token`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(envSnippet);
    setCopied(true);
    onShowToast('已复制微信小程序生产环境变量配置');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <AnimatePresence>
      <View
        onClick={onClose}
        className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 16 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => e.stopPropagation()}
          className="bg-white rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl border border-slate-100 max-h-[86vh] overflow-y-auto"
        >
          <View className="px-5 py-4 bg-gradient-to-r from-[#133D7C] to-[#1D59AD] text-white flex items-center justify-between">
            <View className="flex items-center gap-2">
              <Code2 className="w-5 h-5 text-blue-200" />
              <Text className="font-serif-title text-[16px] font-bold">
                导出微信小程序（对接 nbxzsh.flair.pub）
              </Text>
            </View>
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25"
            >
              <X className="w-4 h-4" />
            </button>
          </View>

          <View className="p-5 flex flex-col gap-3.5 text-[12.5px] text-slate-600">
            <View className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 leading-relaxed">
              <Text className="font-bold block mb-1">
                真实 API 已全量对接 `https://nbxzsh.flair.pub/api`
              </Text>
              <Text className="text-[12px] block">
                Web 预览通过同源 `/api` 安全代理访问；导出微信小程序包时，请将 `https://nbxzsh.flair.pub` 加入微信公众平台 request / uploadFile / downloadFile 合法域名白名单。
              </Text>
            </View>

            <View>
              <View className="flex items-center justify-between mb-1.5">
                <Text className="font-bold text-[#0A2046]">生产环境构建配置 (.env.production)</Text>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex items-center gap-1 text-[11.5px] text-[#154A96] font-semibold"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <Text>{copied ? '已复制' : '复制配置'}</Text>
                </button>
              </View>
              <pre className="p-3 rounded-xl bg-slate-900 text-emerald-300 text-[11px] font-mono overflow-x-auto leading-relaxed">
                {envSnippet}
              </pre>
            </View>

            <View>
              <Text className="font-bold text-[#0A2046] block mb-1.5">
                小程序注册页面路由 ({TARO_APP_CONFIG.pages.length} 页)
              </Text>
              <pre className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-[11px] font-mono overflow-x-auto max-h-40">
                {JSON.stringify(TARO_APP_CONFIG.pages, null, 2)}
              </pre>
            </View>
          </View>
        </motion.div>
      </View>
    </AnimatePresence>
  );
};
