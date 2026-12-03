import React, { useState, useEffect, useCallback } from 'react';
import {
  ChevronLeft,
  Calendar,
  MapPin,
  Users,
  Phone,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Send,
} from 'lucide-react';
import { motion } from 'motion/react';
import { View, Text, Input } from '../../taro';
import {
  getActivityDetail,
  submitActivityRegistration,
  ChamberActivity,
  ChamberActivityDetail,
} from '../../services/chamberApi';
import { useAuth } from '../../context/AuthContext';
import {
  formatUnixRange,
  formatUnixDateTime,
  CHINA_MOBILE_REGEX,
} from '../../utils/format';
import {
  ErrorRetryCard,
  ResilientImage,
  SafeRichText,
} from '../ApiStateViews';

interface ActivityDetailPageProps {
  activityId: number | null;
  previewActivity?: ChamberActivity | null;
  onBack: () => void;
  onShowToast: (msg: string) => void;
}

export const ActivityDetailPage: React.FC<ActivityDetailPageProps> = ({
  activityId,
  previewActivity,
  onBack,
  onShowToast,
}) => {
  const { memberInfo, membershipStatus } = useAuth();

  const [detail, setDetail] = useState<ChamberActivityDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Fixed required fields + dynamic signup_fields values
  const [realName, setRealName] = useState('');
  const [contactMobile, setContactMobile] = useState('');
  const [dynamicValues, setDynamicValues] = useState<Record<string, string>>({});

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [registrationNo, setRegistrationNo] = useState('');

  // Pre-fill name/mobile from authenticated profile if available
  useEffect(() => {
    if (!realName) {
      const candidateName =
        membershipStatus?.profile?.real_name || memberInfo?.nickname || '';
      if (candidateName) setRealName(candidateName);
    }
    if (!contactMobile) {
      const candidateMobile =
        membershipStatus?.profile?.contact_mobile || memberInfo?.mobile || '';
      if (candidateMobile) setContactMobile(candidateMobile);
    }
  }, [memberInfo, membershipStatus, realName, contactMobile]);

  const fetchDetail = useCallback(async () => {
    if (!activityId) {
      setError('未指定活动 ID');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await getActivityDetail(activityId);
      setDetail(res.data);
      // Initialize dynamic field defaults
      const initVals: Record<string, string> = {};
      (res.data.signup_fields || []).forEach((field) => {
        initVals[field.key] = '';
      });
      setDynamicValues(initVals);
    } catch (err) {
      setError(err instanceof Error ? err.message : '活动详情加载失败');
    } finally {
      setLoading(false);
    }
  }, [activityId]);

  useEffect(() => {
    setRegistrationNo('');
    setSubmitError('');
    fetchDetail();
  }, [fetchDetail]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setSubmitError('');

    const trimmedName = realName.trim();
    const trimmedMobile = contactMobile.trim();

    if (!trimmedName || trimmedName.length > 50) {
      setSubmitError('请填写 1-50 字以内的真实姓名');
      return;
    }
    if (!CHINA_MOBILE_REGEX.test(trimmedMobile)) {
      setSubmitError('请填写正确的 11 位中国大陆手机号');
      return;
    }

    const signupData: Record<string, string> = {};
    for (const field of detail.signup_fields || []) {
      const val = (dynamicValues[field.key] || '').trim();
      if (field.required && !val) {
        setSubmitError(`请填写必填项：${field.label}`);
        return;
      }
      if (val) {
        signupData[field.key] = val;
      }
    }

    setSubmitting(true);
    try {
      const res = await submitActivityRegistration(detail.id, {
        real_name: trimmedName,
        contact_mobile: trimmedMobile,
        signup_data: Object.keys(signupData).length > 0 ? signupData : undefined,
      });
      setRegistrationNo(res.data.registration_no);
      onShowToast(`报名成功！报名单号：${res.data.registration_no}`);
      // Refresh detail so remaining capacity updates immediately
      fetchDetail();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : '报名提交失败，请检查填写内容');
    } finally {
      setSubmitting(false);
    }
  };

  const info = detail || previewActivity;

  return (
    <View className="w-full pb-10 bg-[#EEF3FA] min-h-screen">
      {/* Top Bar */}
      <View className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-3 py-2.5 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 transition"
          aria-label="返回"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <Text className="font-serif-title text-[15.5px] font-bold text-[#0A2046] truncate px-2">
          活动详情与报名
        </Text>
        <View className="w-9" />
      </View>

      {loading && !detail ? (
        <View className="p-4">
          <View className="bg-white rounded-2xl py-16 flex flex-col items-center gap-2 text-slate-400 text-[12.5px]">
            <Loader2 className="w-6 h-6 animate-spin text-[#154A96]" />
            <Text>正在加载活动详情与报名配置...</Text>
          </View>
        </View>
      ) : error && !info ? (
        <View className="p-4">
          <ErrorRetryCard message={error} onRetry={fetchDetail} />
        </View>
      ) : (
        <View className="flex flex-col gap-3">
          {/* Cover Image */}
          <View className="relative h-52 w-full bg-slate-200">
            <ResilientImage
              src={info?.cover_image}
              alt={info?.title || '活动封面'}
              fallbackLabel={info?.title}
              className="w-full h-full"
            />
            <View className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent pointer-events-none" />
            <View className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between gap-2">
              <View className="min-w-0">
                {detail && (
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-md text-[11px] font-bold mb-1.5 ${
                      detail.can_register
                        ? 'bg-emerald-500 text-white'
                        : 'bg-slate-700 text-slate-100'
                    }`}
                  >
                    {detail.can_register ? '正在报名中' : '暂不可报名'}
                  </span>
                )}
                <Text className="font-serif-title text-[18px] font-bold text-white leading-snug block drop-shadow-xs">
                  {info?.title}
                </Text>
              </View>
            </View>
          </View>

          <View className="px-3 flex flex-col gap-3">
            {error && (
              <View className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[12px] text-amber-800">
                {error}
              </View>
            )}

            {/* Key Activity Metadata Card */}
            <View className="bg-white rounded-2xl p-4 shadow-[0_4px_20px_rgba(15,41,82,0.04)] flex flex-col gap-2.5">
              {info?.subtitle && (
                <Text className="text-[12.5px] text-slate-500 leading-relaxed block">
                  {info.subtitle}
                </Text>
              )}

              <View className="grid grid-cols-1 gap-2 text-[12.5px] text-slate-700 pt-1">
                <View className="flex items-start gap-2">
                  <Calendar className="w-4 h-4 text-[#154A96] shrink-0 mt-0.5" />
                  <View>
                    <Text className="text-[11px] text-slate-400 block">活动时间</Text>
                    <Text className="font-medium font-mono-num">
                      {formatUnixRange(info?.activity_start_time, info?.activity_end_time)}
                    </Text>
                  </View>
                </View>

                <View className="flex items-start gap-2">
                  <Clock className="w-4 h-4 text-[#154A96] shrink-0 mt-0.5" />
                  <View>
                    <Text className="text-[11px] text-slate-400 block">报名窗口</Text>
                    <Text className="font-medium font-mono-num">
                      {formatUnixDateTime(info?.signup_start_time)} 至{' '}
                      {formatUnixDateTime(info?.signup_end_time)}
                    </Text>
                  </View>
                </View>

                {info?.location && (
                  <View className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-[#154A96] shrink-0 mt-0.5" />
                    <View>
                      <Text className="text-[11px] text-slate-400 block">活动地点</Text>
                      <Text className="font-medium">{info.location}</Text>
                    </View>
                  </View>
                )}

                <View className="flex items-start gap-2">
                  <Users className="w-4 h-4 text-[#154A96] shrink-0 mt-0.5" />
                  <View>
                    <Text className="text-[11px] text-slate-400 block">名额与主办方</Text>
                    <Text className="font-medium">
                      {detail
                        ? detail.remaining === null
                          ? '名额不限'
                          : `剩余名额 ${detail.remaining} / ${detail.capacity || detail.remaining} 人`
                        : info?.capacity && info.capacity > 0
                        ? `总限额 ${info.capacity} 人`
                        : '名额不限'}
                      {info?.organizer ? ` · ${info.organizer}` : ''}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Public Activity Contact */}
              {detail && (detail.contact_name || detail.contact_mobile) && (
                <View className="mt-1 p-3 rounded-xl bg-[#F5F9FF] border border-blue-100 flex items-center justify-between gap-2">
                  <View className="flex items-center gap-2 min-w-0">
                    <Phone className="w-4 h-4 text-[#154A96] shrink-0" />
                    <View className="min-w-0">
                      <Text className="text-[12px] font-semibold text-[#0A2046] block truncate">
                        活动咨询：{detail.contact_name || '会务联系人'}
                      </Text>
                      {detail.contact_mobile && (
                        <Text className="text-[12px] font-mono text-[#154A96] block">
                          {detail.contact_mobile}
                        </Text>
                      )}
                    </View>
                  </View>
                  {detail.contact_mobile && (
                    <a
                      href={`tel:${detail.contact_mobile}`}
                      onClick={() => onShowToast(`已呼起联系电话：${detail.contact_mobile}`)}
                      className="px-3 py-1.5 rounded-full bg-[#154A96] text-white text-[11.5px] font-semibold shrink-0"
                    >
                      拨打
                    </a>
                  )}
                </View>
              )}
            </View>

            {/* Activity Rich Content */}
            <View className="bg-white rounded-2xl p-4 shadow-[0_4px_20px_rgba(15,41,82,0.04)]">
              <View className="flex items-center gap-1.5 mb-2.5">
                <span className="w-1 h-4 rounded-full bg-[#154A96]" />
                <Text className="font-serif-title text-[15px] font-bold text-[#0A2046]">
                  活动详情介绍
                </Text>
              </View>
              <SafeRichText
                html={detail?.content}
                emptyText={info?.summary || '暂无详细图文说明'}
              />
            </View>

            {/* Dynamic Online Registration Form (POST /chamber/activity/{id}/registration) */}
            {detail && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-2xl p-4 shadow-[0_4px_20px_rgba(15,41,82,0.05)] border border-blue-100/80"
              >
                <View className="flex items-center justify-between mb-3">
                  <View className="flex items-center gap-1.5">
                    <span className="w-1 h-4 rounded-full bg-[#154A96]" />
                    <Text className="font-serif-title text-[15.5px] font-bold text-[#0A2046]">
                      在线报名通道
                    </Text>
                  </View>
                  <Text className="text-[11px] text-slate-400">
                    {detail.remaining === null ? '名额不限' : `余 ${detail.remaining} 位`}
                  </Text>
                </View>

                {registrationNo ? (
                  <View className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center flex flex-col items-center gap-2">
                    <CheckCircle2 className="w-9 h-9 text-emerald-600" />
                    <Text className="text-[15px] font-bold text-emerald-900">
                      活动报名提交成功
                    </Text>
                    <Text className="text-[12.5px] text-emerald-800 font-mono">
                      报名单号：{registrationNo}
                    </Text>
                    <Text className="text-[11.5px] text-emerald-700 leading-relaxed">
                      请妥善保存报名单号，活动当天凭手机号及姓名签到入场。
                    </Text>
                  </View>
                ) : !detail.can_register ? (
                  <View className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
                    <Text className="text-[13px] font-semibold text-slate-700 block">
                      当前活动暂不可报名
                    </Text>
                    <Text className="mt-1 text-[11.5px] text-slate-500 block">
                      可能尚未开始报名、已过报名截止时间或名额已满。
                    </Text>
                  </View>
                ) : (
                  <form onSubmit={handleSubmit} className="flex flex-col gap-3">
                    {submitError && (
                      <View className="p-3 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2 text-[12px] text-red-700">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <Text>{submitError}</Text>
                      </View>
                    )}

                    {/* Fixed Required Field 1: real_name */}
                    <View>
                      <label className="text-[12px] font-semibold text-slate-700 mb-1 block">
                        姓名 <span className="text-red-500">*</span>
                      </label>
                      <Input
                        type="text"
                        maxLength={50}
                        value={realName}
                        onChange={(e) => setRealName(e.target.value)}
                        placeholder="请输入真实姓名（1-50字）"
                        className="w-full h-11 px-3.5 rounded-xl bg-[#F6F9FE] border border-slate-200 text-[13.5px] text-slate-800 focus:outline-none focus:border-[#154A96]"
                      />
                    </View>

                    {/* Fixed Required Field 2: contact_mobile */}
                    <View>
                      <label className="text-[12px] font-semibold text-slate-700 mb-1 block">
                        联系电话 <span className="text-red-500">*</span>
                      </label>
                      <Input
                        type="tel"
                        maxLength={11}
                        value={contactMobile}
                        onChange={(e) => setContactMobile(e.target.value)}
                        placeholder="请输入 11 位中国大陆手机号"
                        className="w-full h-11 px-3.5 rounded-xl bg-[#F6F9FE] border border-slate-200 text-[13.5px] text-slate-800 focus:outline-none focus:border-[#154A96]"
                      />
                    </View>

                    {/* Dynamic Fields from signup_fields */}
                    {(detail.signup_fields || []).map((field) => (
                      <View key={field.key}>
                        <label className="text-[12px] font-semibold text-slate-700 mb-1 block">
                          {field.label}{' '}
                          {field.required && <span className="text-red-500">*</span>}
                        </label>

                        {field.type === 'textarea' ? (
                          <textarea
                            rows={3}
                            value={dynamicValues[field.key] || ''}
                            onChange={(e) =>
                              setDynamicValues((prev) => ({
                                ...prev,
                                [field.key]: e.target.value,
                              }))
                            }
                            placeholder={`请输入${field.label}`}
                            className="w-full p-3 rounded-xl bg-[#F6F9FE] border border-slate-200 text-[13px] text-slate-800 focus:outline-none focus:border-[#154A96]"
                          />
                        ) : field.type === 'select' ? (
                          <select
                            value={dynamicValues[field.key] || ''}
                            onChange={(e) =>
                              setDynamicValues((prev) => ({
                                ...prev,
                                [field.key]: e.target.value,
                              }))
                            }
                            className="w-full h-11 px-3 rounded-xl bg-[#F6F9FE] border border-slate-200 text-[13px] text-slate-800 focus:outline-none focus:border-[#154A96]"
                          >
                            <option value="">请选择{field.label}</option>
                            {(field.options || []).map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <Input
                            type="text"
                            value={dynamicValues[field.key] || ''}
                            onChange={(e) =>
                              setDynamicValues((prev) => ({
                                ...prev,
                                [field.key]: e.target.value,
                              }))
                            }
                            placeholder={`请输入${field.label}`}
                            className="w-full h-11 px-3.5 rounded-xl bg-[#F6F9FE] border border-slate-200 text-[13.5px] text-slate-800 focus:outline-none focus:border-[#154A96]"
                          />
                        )}
                      </View>
                    ))}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="mt-1 w-full min-h-[46px] rounded-full bg-gradient-to-r from-[#1A509B] to-[#123D7D] text-white text-[14px] font-bold shadow-sm hover:brightness-110 active:scale-[0.98] disabled:opacity-60 transition flex items-center justify-center gap-2"
                    >
                      {submitting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                      <Text>{submitting ? '正在提交报名...' : '确认提交报名'}</Text>
                    </button>
                  </form>
                )}
              </motion.div>
            )}
          </View>
        </View>
      )}
    </View>
  );
};
