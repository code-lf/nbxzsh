import React, { useState, useEffect, useCallback } from 'react';
import {
  Briefcase,
  Phone,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Send,
  FileText,
  Sparkles,
  HelpCircle,
  Clock,
} from 'lucide-react';
import { motion } from 'motion/react';
import { View, Text, Input } from '../../taro';
import { CommonHeader } from '../CommonHeader';
import {
  getInvestmentContent,
  submitInvestmentApplication,
  InvestmentContent,
} from '../../services/chamberApi';
import { useAuth } from '../../context/AuthContext';
import {
  formatUnixDate,
  parseStructuredJsonBlocks,
  CHINA_MOBILE_REGEX,
} from '../../utils/format';
import {
  EmptyStateCard,
  ErrorRetryCard,
  ResilientImage,
  SafeRichText,
} from '../ApiStateViews';

interface InvestmentPageProps {
  onBack: () => void;
  onShowToast: (msg: string) => void;
}

type SectionTab = 'policy' | 'industry' | 'condition' | 'resource' | 'process' | 'cases' | 'faq';

export const InvestmentPage: React.FC<InvestmentPageProps> = ({
  onBack,
  onShowToast,
}) => {
  const { memberInfo, membershipStatus } = useAuth();

  const [content, setContent] = useState<InvestmentContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<SectionTab>('policy');

  // Investment application form state
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactMobile, setContactMobile] = useState('');
  const [cooperationDirection, setCooperationDirection] = useState('');
  const [demandDesc, setDemandDesc] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [applicationNo, setApplicationNo] = useState('');

  // Pre-fill authenticated member info when blank
  useEffect(() => {
    if (!companyName && membershipStatus?.profile?.company_name) {
      setCompanyName(membershipStatus.profile.company_name);
    }
    if (!contactName) {
      const name = membershipStatus?.profile?.real_name || memberInfo?.nickname || '';
      if (name) setContactName(name);
    }
    if (!contactMobile) {
      const mobile = membershipStatus?.profile?.contact_mobile || memberInfo?.mobile || '';
      if (mobile) setContactMobile(mobile);
    }
  }, [memberInfo, membershipStatus, companyName, contactName, contactMobile]);

  const fetchContent = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getInvestmentContent();
      const data = res.data;
      if (data && Object.keys(data).length > 0) {
        setContent(data);
      } else {
        setContent(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '招商服务内容加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchContent();
  }, [fetchContent]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    const cName = companyName.trim();
    const pName = contactName.trim();
    const mobile = contactMobile.trim();
    const direction = cooperationDirection.trim();
    const desc = demandDesc.trim();

    if (!cName) {
      setSubmitError('请填写企业或机构名称');
      return;
    }
    if (!pName) {
      setSubmitError('请填写联系人姓名');
      return;
    }
    if (!CHINA_MOBILE_REGEX.test(mobile)) {
      setSubmitError('请填写正确的 11 位中国大陆手机号');
      return;
    }
    if (!direction) {
      setSubmitError('请填写拟合作方向（如产业落地、园区入驻、投融资对接等）');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitInvestmentApplication({
        company_name: cName,
        contact_name: pName,
        contact_mobile: mobile,
        cooperation_direction: direction,
        demand_desc: desc || undefined,
      });
      setApplicationNo(res.data.application_no);
      onShowToast(`招商合作意向已提交，单号：${res.data.application_no}`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : '招商合作意向提交失败');
    } finally {
      setSubmitting(false);
    }
  };

  const tabs: Array<{ key: SectionTab; label: string }> = [
    { key: 'policy', label: '招商政策' },
    { key: 'industry', label: '重点产业' },
    { key: 'condition', label: '入驻条件' },
    { key: 'resource', label: '资源配套' },
    { key: 'process', label: '落地流程' },
    { key: 'cases', label: '合作案例' },
    { key: 'faq', label: '常见问答' },
  ];

  const renderStructuredSection = (raw?: string, emptyLabel = '暂无相关公开信息') => {
    const { blocks, fallbackHtml } = parseStructuredJsonBlocks(raw);
    if (blocks.length > 0) {
      return (
        <View className="flex flex-col gap-2.5">
          {blocks.map((item, idx) => {
            const heading =
              item.title || item.question || item.name || `事项 ${idx + 1}`;
            const body =
              item.content || item.answer || item.desc || item.description || item.summary || '';
            return (
              <View
                key={`${heading}-${idx}`}
                className="p-3 rounded-xl bg-[#F6F9FE] border border-blue-100/80"
              >
                <View className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-md bg-[#154A96] text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 font-mono-num">
                    {item.step ?? idx + 1}
                  </span>
                  <View className="min-w-0 flex-1">
                    <Text className="text-[13.5px] font-bold text-[#0A2046] block">
                      {heading}
                    </Text>
                    {body && (
                      <Text className="mt-1 text-[12.5px] text-slate-600 leading-relaxed whitespace-pre-line block">
                        {body}
                      </Text>
                    )}
                    {item.image && (
                      <View className="mt-2 h-32 w-full rounded-lg overflow-hidden">
                        <ResilientImage
                          src={item.image}
                          alt={heading}
                          className="w-full h-full"
                        />
                      </View>
                    )}
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      );
    }
    return <SafeRichText html={fallbackHtml} emptyText={emptyLabel} />;
  };

  return (
    <View className="w-full pb-10 bg-[#EEF3FA] min-h-screen">
      <CommonHeader
        titleLines={[content?.title || '甬徐招商引资服务']}
        subtitle={content?.subtitle || '政策对接 · 产业落地 · 资源赋能'}
        verticalPoem={['两汉文化发源地', '千年彭城']}
        showBack
        onBack={onBack}
        compact
      />

      <View className="px-3 -mt-2 relative z-20 flex flex-col gap-3">
        {loading ? (
          <View className="bg-white rounded-2xl py-12 flex flex-col items-center gap-2 text-slate-400 text-[12.5px]">
            <Loader2 className="w-5 h-5 animate-spin text-[#154A96]" />
            <Text>正在加载招商专题内容...</Text>
          </View>
        ) : error ? (
          <ErrorRetryCard message={error} onRetry={fetchContent} />
        ) : !content ? (
          <EmptyStateCard
            title="招商专题筹备中"
            description="暂未发布公开的招商政策介绍，您仍可通过下方通道提交合作意向。"
          />
        ) : (
          <>
            {/* Banner + Contact Overview Card */}
            <View className="bg-white rounded-2xl overflow-hidden shadow-[0_4px_20px_rgba(15,41,82,0.05)] border border-slate-100/80">
              {content.banner_image && (
                <View className="h-40 w-full bg-slate-100">
                  <ResilientImage
                    src={content.banner_image}
                    alt={content.title || '招商服务'}
                    className="w-full h-full"
                  />
                </View>
              )}

              <View className="p-3.5">
                <View className="flex items-center justify-between gap-2">
                  <View className="flex items-center gap-1.5">
                    <Briefcase className="w-4 h-4 text-[#154A96]" />
                    <Text className="font-serif-title text-[15px] font-bold text-[#0A2046]">
                      招商专题详情
                    </Text>
                  </View>
                  {content.update_time ? (
                    <View className="flex items-center gap-1 text-[11px] text-slate-400 font-mono-num">
                      <Clock className="w-3 h-3" />
                      <Text>更新于 {formatUnixDate(content.update_time)}</Text>
                    </View>
                  ) : null}
                </View>

                {(content.contact_name || content.contact_mobile) && (
                  <View className="mt-3 p-3 rounded-xl bg-[#F4F8FF] border border-blue-100 flex items-center justify-between gap-2">
                    <View className="flex items-center gap-2 min-w-0">
                      <Phone className="w-4 h-4 text-[#154A96] shrink-0" />
                      <View className="min-w-0">
                        <Text className="text-[12px] font-semibold text-[#0A2046] block truncate">
                          招商专员：{content.contact_name || '秘书处招商部'}
                        </Text>
                        {content.contact_mobile && (
                          <Text className="text-[12px] font-mono text-[#154A96] block">
                            {content.contact_mobile}
                          </Text>
                        )}
                      </View>
                    </View>
                    {content.contact_mobile && (
                      <a
                        href={`tel:${content.contact_mobile}`}
                        onClick={() => onShowToast(`已呼起招商专线：${content.contact_mobile}`)}
                        className="px-3.5 py-1.5 rounded-full bg-[#154A96] text-white text-[11.5px] font-semibold shrink-0"
                      >
                        拨打咨询
                      </a>
                    )}
                  </View>
                )}
              </View>
            </View>

            {/* Section Tabs & Content */}
            <View className="bg-white rounded-2xl p-3.5 shadow-[0_4px_20px_rgba(15,41,82,0.04)]">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2.5 border-b border-slate-100">
                {tabs.map((tab) => {
                  const active = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveTab(tab.key)}
                      className={`px-3 py-1.5 min-h-[34px] rounded-xl text-[12px] font-semibold transition whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#154A96] text-white shadow-2xs'
                          : 'bg-[#F3F7FD] text-slate-600 hover:bg-[#E7F0FC]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <View className="pt-3.5">
                {activeTab === 'policy' && (
                  <SafeRichText
                    html={content.policy_content}
                    emptyText="暂未发布招商政策说明"
                  />
                )}
                {activeTab === 'industry' && (
                  <SafeRichText
                    html={content.industry_content}
                    emptyText="暂未发布重点产业介绍"
                  />
                )}
                {activeTab === 'condition' && (
                  <SafeRichText
                    html={content.condition_content}
                    emptyText="暂未发布入驻条件说明"
                  />
                )}
                {activeTab === 'resource' && (
                  <SafeRichText
                    html={content.resource_content}
                    emptyText="暂未发布资源配套说明"
                  />
                )}
                {activeTab === 'process' && (
                  <View>
                    <View className="flex items-center gap-1.5 mb-2.5 text-[#154A96]">
                      <FileText className="w-4 h-4" />
                      <Text className="text-[13px] font-bold">项目对接与落地流程</Text>
                    </View>
                    {renderStructuredSection(content.process_content, '暂未发布落地流程')}
                  </View>
                )}
                {activeTab === 'cases' && (
                  <View>
                    <View className="flex items-center gap-1.5 mb-2.5 text-[#154A96]">
                      <Sparkles className="w-4 h-4" />
                      <Text className="text-[13px] font-bold">代表性合作落地案例</Text>
                    </View>
                    {renderStructuredSection(content.case_content, '暂未发布合作案例')}
                  </View>
                )}
                {activeTab === 'faq' && (
                  <View>
                    <View className="flex items-center gap-1.5 mb-2.5 text-[#154A96]">
                      <HelpCircle className="w-4 h-4" />
                      <Text className="text-[13px] font-bold">招商政策常见问答</Text>
                    </View>
                    {renderStructuredSection(content.faq_content, '暂未发布常见问答')}
                  </View>
                )}
              </View>
            </View>
          </>
        )}

        {/* Investment Application Form (POST /chamber/investment/application) */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-2xl p-4 shadow-[0_4px_20px_rgba(15,41,82,0.05)] border border-blue-100/80"
        >
          <View className="flex items-center gap-1.5 mb-1">
            <span className="w-1 h-4 rounded-full bg-[#154A96]" />
            <Text className="font-serif-title text-[15.5px] font-bold text-[#0A2046]">
              提交招商合作意向
            </Text>
          </View>
          <Text className="text-[11.5px] text-slate-500 block mb-3.5">
            填写企业及项目意向后，商会招商专班将尽快与您对接联系。
          </Text>

          {applicationNo ? (
            <View className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center flex flex-col items-center gap-2">
              <CheckCircle2 className="w-9 h-9 text-emerald-600" />
              <Text className="text-[15px] font-bold text-emerald-900">
                招商合作申请已提交
              </Text>
              <Text className="text-[12.5px] font-mono text-emerald-800">
                申请单号：{applicationNo}
              </Text>
              <button
                type="button"
                onClick={() => {
                  setApplicationNo('');
                  setCooperationDirection('');
                  setDemandDesc('');
                }}
                className="mt-1 px-4 py-1.5 rounded-full bg-white border border-emerald-300 text-emerald-800 text-[12px] font-semibold"
              >
                继续提交新意向
              </button>
            </View>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-3">
              {submitError && (
                <View className="p-3 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2 text-[12px] text-red-700">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <Text>{submitError}</Text>
                </View>
              )}

              <View>
                <label className="text-[12px] font-semibold text-slate-700 mb-1 block">
                  企业/机构名称 <span className="text-red-500">*</span>
                </label>
                <Input
                  type="text"
                  maxLength={100}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="请输入拟对接企业或机构全称"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#F6F9FE] border border-slate-200 text-[13.5px] text-slate-800 focus:outline-none focus:border-[#154A96]"
                />
              </View>

              <View className="grid grid-cols-2 gap-2.5">
                <View>
                  <label className="text-[12px] font-semibold text-slate-700 mb-1 block">
                    联系人 <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="text"
                    maxLength={50}
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="联系人姓名"
                    className="w-full h-11 px-3 rounded-xl bg-[#F6F9FE] border border-slate-200 text-[13.5px] text-slate-800 focus:outline-none focus:border-[#154A96]"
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
                    className="w-full h-11 px-3 rounded-xl bg-[#F6F9FE] border border-slate-200 text-[13.5px] text-slate-800 focus:outline-none focus:border-[#154A96]"
                  />
                </View>
              </View>

              <View>
                <label className="text-[12px] font-semibold text-slate-700 mb-1 block">
                  合作方向 <span className="text-red-500">*</span>
                </label>
                <Input
                  type="text"
                  maxLength={100}
                  value={cooperationDirection}
                  onChange={(e) => setCooperationDirection(e.target.value)}
                  placeholder="如：智能制造落地、园区厂房选址、跨境贸易合作"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#F6F9FE] border border-slate-200 text-[13.5px] text-slate-800 focus:outline-none focus:border-[#154A96]"
                />
              </View>

              <View>
                <label className="text-[12px] font-semibold text-slate-700 mb-1 block">
                  需求补充说明（选填）
                </label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={demandDesc}
                  onChange={(e) => setDemandDesc(e.target.value)}
                  placeholder="可简要描述项目规模、用地/政策需求或期望对接时间"
                  className="w-full p-3 rounded-xl bg-[#F6F9FE] border border-slate-200 text-[13px] text-slate-800 focus:outline-none focus:border-[#154A96]"
                />
              </View>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[46px] rounded-full bg-gradient-to-r from-[#1A509B] to-[#123D7D] text-white text-[14px] font-bold shadow-sm hover:brightness-110 active:scale-[0.98] disabled:opacity-60 transition flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <Text>{submitting ? '正在提交...' : '提交招商合作意向'}</Text>
              </button>
            </form>
          )}
        </motion.div>
      </View>
    </View>
  );
};
