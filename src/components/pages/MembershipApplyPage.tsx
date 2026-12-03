import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  ShieldCheck,
  Clock,
  AlertTriangle,
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Building2,
  KeyRound,
  RefreshCw,
} from 'lucide-react';
import { motion } from 'motion/react';
import { View, Text, Input } from '../../taro';
import { CommonHeader } from '../CommonHeader';
import {
  getMyMembershipStatus,
  submitMembershipApplication,
  uploadPublicImage,
  MembershipApplicationStatus,
  MEMBERSHIP_APP_STATUS_MAP,
} from '../../services/chamberApi';
import { useAuth } from '../../context/AuthContext';
import { formatUnixDateTime, CHINA_MOBILE_REGEX } from '../../utils/format';
import {
  AuthGateCard,
  ErrorRetryCard,
  ResilientImage,
} from '../ApiStateViews';

interface MembershipApplyPageProps {
  onBack: () => void;
  onRequireLogin: () => void;
  onShowToast: (msg: string) => void;
}

export const MembershipApplyPage: React.FC<MembershipApplyPageProps> = ({
  onBack,
  onRequireLogin,
  onShowToast,
}) => {
  const { isLoggedIn, memberInfo, refreshMemberContext } = useAuth();

  const [statusData, setStatusData] = useState<MembershipApplicationStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Form fields
  const [inviteCode, setInviteCode] = useState('');
  const [realName, setRealName] = useState('');
  const [contactMobile, setContactMobile] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [position, setPosition] = useState('');
  const [mainBusiness, setMainBusiness] = useState('');
  const [licenseImageUrl, setLicenseImageUrl] = useState('');

  const [uploadingImage, setUploadingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchStatus = useCallback(async () => {
    if (!isLoggedIn) return;
    setLoading(true);
    setError('');
    try {
      const res = await getMyMembershipStatus(false);
      const data = res.data;
      setStatusData(data);

      // Pre-fill form from rejected application or member info
      const prevApp = data?.application;
      if (prevApp && prevApp.status === 3) {
        setInviteCode(prevApp.invite_code || '');
        setRealName(prevApp.real_name || '');
        setContactMobile(prevApp.contact_mobile || memberInfo?.mobile || '');
        setCompanyName(prevApp.company_name || '');
        setPosition(prevApp.position || '');
        setMainBusiness(prevApp.main_business || '');
        setLicenseImageUrl(prevApp.business_license_image || '');
      } else if (!contactMobile && memberInfo?.mobile) {
        setContactMobile(memberInfo.mobile);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '入会状态加载失败');
    } finally {
      setLoading(false);
    }
  }, [isLoggedIn, memberInfo?.mobile, contactMobile]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const handleLicenseFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setFormError('营业执照仅支持 JPG、PNG、WEBP 图片格式');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setFormError('营业执照图片大小不能超过 10MB');
      return;
    }

    setFormError('');
    setUploadingImage(true);
    try {
      const res = await uploadPublicImage(file);
      const uploadedUrl = res.data?.url || '';
      if (!uploadedUrl) {
        throw new Error('图片上传成功但未返回有效地址');
      }
      setLicenseImageUrl(uploadedUrl);
      onShowToast('营业执照已上传成功');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '营业执照上传失败，请重试');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const trimmedInvite = inviteCode.trim();
    const trimmedName = realName.trim();
    const trimmedMobile = contactMobile.trim();
    const trimmedCompany = companyName.trim();
    const trimmedPos = position.trim();
    const trimmedBusiness = mainBusiness.trim();
    const trimmedLicense = licenseImageUrl.trim();

    if (!trimmedInvite) {
      setFormError('请输入有效的商会入会邀请码');
      return;
    }
    if (!trimmedName) {
      setFormError('请输入申请人真实姓名');
      return;
    }
    if (!CHINA_MOBILE_REGEX.test(trimmedMobile)) {
      setFormError('请输入正确的 11 位中国大陆手机号');
      return;
    }
    if (!trimmedCompany) {
      setFormError('请输入企业全称');
      return;
    }
    if (!trimmedPos) {
      setFormError('请输入在企业中担任的职务');
      return;
    }
    if (!trimmedBusiness) {
      setFormError('请简要介绍企业主营业务');
      return;
    }
    if (!trimmedLicense) {
      setFormError('请先上传企业营业执照照片');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitMembershipApplication({
        invite_code: trimmedInvite,
        real_name: trimmedName,
        contact_mobile: trimmedMobile,
        company_name: trimmedCompany,
        position: trimmedPos,
        main_business: trimmedBusiness,
        business_license_image: trimmedLicense,
      });
      onShowToast(`入会申请已提交，单号：${res.data.application_no}`);
      await Promise.all([fetchStatus(), refreshMemberContext()]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '入会申请提交失败');
    } finally {
      setSubmitting(false);
    }
  };

  const appRecord = statusData?.application;
  const appStatus = appRecord?.status;
  const appStatusBadge = appStatus ? MEMBERSHIP_APP_STATUS_MAP[appStatus] : null;

  return (
    <View className="w-full pb-10 bg-[#EEF3FA] min-h-screen">
      <CommonHeader
        titleLines={['申请加入商会']}
        subtitle="宁波市徐州商会 · 会员身份认证与入会审核"
        verticalPoem={['两汉文化发源地', '千年彭城']}
        showBack
        onBack={onBack}
        compact
      />

      <View className="px-3 -mt-2 relative z-20 flex flex-col gap-3">
        {!isLoggedIn ? (
          <AuthGateCard
            mode="login-required"
            title="请先登录会员账号"
            description="查询个人入会审核进度或提交新的入会申请，需要先登录您的 NiuCloud 会员账号。"
            onPrimaryAction={onRequireLogin}
          />
        ) : loading && !statusData ? (
          <View className="bg-white rounded-2xl py-12 flex flex-col items-center gap-2 text-slate-400 text-[12.5px]">
            <Loader2 className="w-5 h-5 animate-spin text-[#154A96]" />
            <Text>正在查询您的入会认证状态...</Text>
          </View>
        ) : error ? (
          <ErrorRetryCard message={error} onRetry={fetchStatus} />
        ) : statusData?.is_member === 1 ? (
          /* Official Certified Chamber Member Card */
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-2xl overflow-hidden shadow-[0_6px_24px_rgba(15,41,82,0.06)] border border-emerald-200/80"
          >
            <View className="bg-gradient-to-r from-[#0F3C7C] to-[#1A56AC] p-5 text-white">
              <View className="flex items-center justify-between">
                <View className="flex items-center gap-2">
                  <ShieldCheck className="w-6 h-6 text-emerald-300" />
                  <Text className="font-serif-title text-[17px] font-bold">
                    宁波市徐州商会正式会员
                  </Text>
                </View>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/40 text-emerald-200 text-[11px] font-semibold">
                  已认证有效
                </span>
              </View>
              <Text className="mt-2 text-[12px] text-blue-100 font-mono-num block">
                入会生效时间：{formatUnixDateTime(statusData.member_time)}
              </Text>
            </View>

            <View className="p-4 flex flex-col gap-2.5 text-[13px]">
              <View className="flex justify-between py-2 border-b border-slate-100">
                <Text className="text-slate-500">会员姓名</Text>
                <Text className="font-semibold text-[#0A2046]">
                  {statusData.profile?.real_name || '—'}
                </Text>
              </View>
              <View className="flex justify-between py-2 border-b border-slate-100">
                <Text className="text-slate-500">联系电话</Text>
                <Text className="font-mono text-slate-800">
                  {statusData.profile?.contact_mobile || '—'}
                </Text>
              </View>
              <View className="flex justify-between py-2 border-b border-slate-100 gap-4">
                <Text className="text-slate-500 shrink-0">所在企业</Text>
                <Text className="font-semibold text-[#0A2046] text-right">
                  {statusData.profile?.company_name || '—'}
                </Text>
              </View>
              <View className="flex justify-between py-2 border-b border-slate-100">
                <Text className="text-slate-500">企业职务</Text>
                <Text className="text-slate-800">
                  {statusData.profile?.position || '—'}
                </Text>
              </View>
              {statusData.profile?.main_business && (
                <View className="pt-1">
                  <Text className="text-[11.5px] text-slate-500 block mb-1">主营业务</Text>
                  <Text className="text-[12.5px] text-slate-700 leading-relaxed bg-[#F6F9FE] p-3 rounded-xl block">
                    {statusData.profile.main_business}
                  </Text>
                </View>
              )}
              <Text className="mt-2 text-[11.5px] text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl p-2.5 block">
                您已具备正式商会会员资格，可正常使用困难帮扶申请及建议反馈通道。
              </Text>
            </View>
          </motion.div>
        ) : appStatus === 1 ? (
          /* Pending Review Card (Read-only) */
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-2xl p-4 shadow-[0_4px_20px_rgba(15,41,82,0.05)] border border-amber-200/80"
          >
            <View className="flex items-center justify-between pb-3 border-b border-slate-100">
              <View className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-amber-600" />
                <Text className="font-serif-title text-[16px] font-bold text-[#0A2046]">
                  入会申请审核中
                </Text>
              </View>
              {appStatusBadge && (
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${appStatusBadge.bgClass} ${appStatusBadge.colorClass}`}
                >
                  {appStatusBadge.label}
                </span>
              )}
            </View>

            <View className="mt-3 flex flex-col gap-2 text-[12.5px]">
              <View className="flex justify-between">
                <Text className="text-slate-500">申请单号</Text>
                <Text className="font-mono font-semibold text-slate-800">
                  {appRecord?.application_no || '—'}
                </Text>
              </View>
              <View className="flex justify-between">
                <Text className="text-slate-500">提交时间</Text>
                <Text className="font-mono text-slate-700">
                  {formatUnixDateTime(appRecord?.create_time)}
                </Text>
              </View>
              <View className="flex justify-between">
                <Text className="text-slate-500">申请人</Text>
                <Text className="font-medium text-slate-800">
                  {appRecord?.real_name} · {appRecord?.contact_mobile}
                </Text>
              </View>
              <View className="flex justify-between gap-3">
                <Text className="text-slate-500 shrink-0">申请企业</Text>
                <Text className="font-medium text-slate-800 text-right">
                  {appRecord?.company_name}（{appRecord?.position}）
                </Text>
              </View>
              {appRecord?.business_license_image && (
                <View className="mt-2">
                  <Text className="text-[11.5px] text-slate-500 mb-1 block">已提交营业执照</Text>
                  <View className="h-36 w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                    <ResilientImage
                      src={appRecord.business_license_image}
                      alt="营业执照"
                      className="w-full h-full object-contain"
                    />
                  </View>
                </View>
              )}
            </View>

            <View className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
              <Text className="text-[11.5px] text-slate-500">
                秘书处正在审核您的入会材料，请耐心等待。
              </Text>
              <button
                type="button"
                onClick={fetchStatus}
                className="px-3 py-1.5 rounded-full bg-[#EEF5FF] text-[#154A96] text-[11.5px] font-semibold flex items-center gap-1 shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <Text>刷新进度</Text>
              </button>
            </View>
          </motion.div>
        ) : (
          /* Fresh Application or Rejected Resubmission Form */
          <>
            {appStatus === 3 && (
              <View className="bg-red-50 rounded-2xl p-3.5 border border-red-200 flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <View className="min-w-0 flex-1">
                  <Text className="text-[13.5px] font-bold text-red-900 block">
                    上次入会申请未通过，请修改后重新提交
                  </Text>
                  {appRecord?.audit_remark && (
                    <Text className="mt-1 text-[12px] text-red-700 leading-relaxed block">
                      驳回原因：{appRecord.audit_remark}
                    </Text>
                  )}
                  {appRecord?.audit_time ? (
                    <Text className="mt-1 text-[11px] text-red-500 font-mono-num block">
                      审核时间：{formatUnixDateTime(appRecord.audit_time)}
                    </Text>
                  ) : null}
                </View>
              </View>
            )}

            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-2xl p-4 shadow-[0_4px_20px_rgba(15,41,82,0.05)] border border-slate-100/80"
            >
              <View className="flex items-center gap-1.5 mb-1">
                <Building2 className="w-4 h-4 text-[#154A96]" />
                <Text className="font-serif-title text-[15.5px] font-bold text-[#0A2046]">
                  填写会员入会资料
                </Text>
              </View>
              <Text className="text-[11.5px] text-slate-500 block mb-3.5">
                需凭商会有效邀请码并上传企业营业执照，审核通过后即正式生效。
              </Text>

              <form onSubmit={handleSubmit} className="flex flex-col gap-3">
                {formError && (
                  <View className="p-3 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2 text-[12px] text-red-700">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <Text>{formError}</Text>
                  </View>
                )}

                <View>
                  <label className="text-[12px] font-semibold text-slate-700 mb-1 flex items-center gap-1">
                    <KeyRound className="w-3.5 h-3.5 text-[#154A96]" />
                    <span>商会邀请码</span>
                    <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="text"
                    maxLength={64}
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    placeholder="请输入秘书处或推荐人提供的有效邀请码"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F6F9FE] border border-slate-200 text-[13.5px] text-slate-800 focus:outline-none focus:border-[#154A96]"
                  />
                </View>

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
                    企业全称 <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="text"
                    maxLength={120}
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="与营业执照一致的企业全称"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F6F9FE] border border-slate-200 text-[13.5px] text-slate-800 focus:outline-none focus:border-[#154A96]"
                  />
                </View>

                <View>
                  <label className="text-[12px] font-semibold text-slate-700 mb-1 block">
                    企业职务 <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="text"
                    maxLength={60}
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    placeholder="如：董事长、总经理、合伙人"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F6F9FE] border border-slate-200 text-[13.5px] text-slate-800 focus:outline-none focus:border-[#154A96]"
                  />
                </View>

                <View>
                  <label className="text-[12px] font-semibold text-slate-700 mb-1 block">
                    企业主营业务 <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={mainBusiness}
                    onChange={(e) => setMainBusiness(e.target.value)}
                    placeholder="请简述企业核心产品、服务领域及所属行业"
                    className="w-full p-3 rounded-xl bg-[#F6F9FE] border border-slate-200 text-[13px] text-slate-800 focus:outline-none focus:border-[#154A96]"
                  />
                </View>

                {/* Business License Upload via POST /api/file/image */}
                <View>
                  <label className="text-[12px] font-semibold text-slate-700 mb-1.5 block">
                    营业执照照片 <span className="text-red-500">*</span>
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleLicenseFileChange}
                    className="hidden"
                  />

                  {licenseImageUrl ? (
                    <View className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-2.5">
                      <View className="h-36 w-full rounded-lg overflow-hidden bg-white border border-slate-100">
                        <ResilientImage
                          src={licenseImageUrl}
                          alt="营业执照预览"
                          className="w-full h-full object-contain"
                        />
                      </View>
                      <View className="mt-2 flex items-center justify-between text-[11.5px]">
                        <View className="flex items-center gap-1 text-emerald-700 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <Text>已上传营业执照</Text>
                        </View>
                        <button
                          type="button"
                          disabled={uploadingImage}
                          onClick={() => fileInputRef.current?.click()}
                          className="text-[#154A96] font-semibold"
                        >
                          重新上传
                        </button>
                      </View>
                    </View>
                  ) : (
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full py-6 rounded-xl border-2 border-dashed border-blue-200 bg-[#F6F9FE] hover:bg-[#EDF4FE] transition flex flex-col items-center justify-center gap-1.5 text-slate-600"
                    >
                      {uploadingImage ? (
                        <Loader2 className="w-6 h-6 animate-spin text-[#154A96]" />
                      ) : (
                        <Upload className="w-6 h-6 text-[#154A96]" />
                      )}
                      <Text className="text-[12.5px] font-semibold text-[#0A2046]">
                        {uploadingImage ? '正在上传至服务器...' : '点击上传企业营业执照'}
                      </Text>
                      <Text className="text-[11px] text-slate-400">
                        支持 JPG / PNG / WEBP，大小不超过 10MB
                      </Text>
                    </button>
                  )}
                </View>

                <button
                  type="submit"
                  disabled={submitting || uploadingImage}
                  className="mt-1 w-full min-h-[46px] rounded-full bg-gradient-to-r from-[#1A509B] to-[#123D7D] text-white text-[14px] font-bold shadow-sm hover:brightness-110 active:scale-[0.98] disabled:opacity-60 transition flex items-center justify-center gap-2"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <Text>{submitting ? '正在提交审核...' : '提交入会申请'}</Text>
                </button>
              </form>
            </motion.div>
          </>
        )}
      </View>
    </View>
  );
};
