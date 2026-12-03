import React, { useState } from 'react';
import {
  ShieldCheck,
  UserPlus,
  HeartHandshake,
  MessageSquarePlus,
  Briefcase,
  Network,
  Users,
  Building2,
  Calendar,
  Flame,
  ChevronRight,
  LogIn,
  LogOut,
  RefreshCw,
  Crown,
  Clock,
  Loader2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { View, Text } from '../../taro';
import { CommonHeader } from '../CommonHeader';
import { useAuth } from '../../context/AuthContext';
import { MEMBERSHIP_APP_STATUS_MAP } from '../../services/chamberApi';
import { formatUnixDate, maskMobile } from '../../utils/format';
import { ResilientImage } from '../ApiStateViews';

interface ProfilePageProps {
  onNavigate: (page: string, param?: string) => void;
  onShowToast: (msg: string) => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  onNavigate,
  onShowToast,
}) => {
  const {
    isLoggedIn,
    isChamberMember,
    memberInfo,
    membershipStatus,
    loadingAuth,
    refreshMemberContext,
    logout,
  } = useAuth();

  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      onShowToast('已安全退出当前登录账号');
    } finally {
      setLoggingOut(false);
    }
  };

  const handleRefresh = async () => {
    await refreshMemberContext();
    onShowToast('已同步最新会员认证状态');
  };

  const displayName =
    membershipStatus?.profile?.real_name ||
    memberInfo?.nickname ||
    memberInfo?.username ||
    '未登录访客';

  const displayMobile =
    membershipStatus?.profile?.contact_mobile || memberInfo?.mobile || '';

  const appStatus = membershipStatus?.application?.status;
  const appStatusBadge = appStatus ? MEMBERSHIP_APP_STATUS_MAP[appStatus] : null;

  const memberBusinessEntries = [
    {
      key: 'membership-apply',
      title: isChamberMember ? '我的商会会籍' : '会员入会申请',
      subtitle: isChamberMember
        ? `已认证正式会员${membershipStatus?.member_time ? ` · ${formatUnixDate(membershipStatus.member_time)}` : ''}`
        : appStatus === 1
        ? '审核中 · 点击查看最新审批进度'
        : appStatus === 3
        ? '已驳回 · 点击查看原因并重新提交'
        : '凭邀请码上传营业执照认证正式会员',
      icon: isChamberMember ? ShieldCheck : UserPlus,
      accentClass: 'bg-[#EEF5FF] text-[#154A96]',
      badgeText: isChamberMember
        ? '正式会员'
        : appStatusBadge?.label || (isLoggedIn ? '去申请' : '需登录'),
    },
    {
      key: 'aid',
      title: '会员困难帮扶',
      subtitle: '私密提交帮扶诉求、进度催办与附件下载',
      icon: HeartHandshake,
      accentClass: 'bg-amber-50 text-amber-700',
      badgeText: isChamberMember ? '可办理' : '会员专享',
    },
    {
      key: 'feedback',
      title: '建议与反馈',
      subtitle: '提交商会意见建议、记录查询与附件留档',
      icon: MessageSquarePlus,
      accentClass: 'bg-emerald-50 text-emerald-700',
      badgeText: isChamberMember ? '可办理' : '会员专享',
    },
  ];

  const publicServiceEntries = [
    { key: 'investment', label: '招商服务', icon: Briefcase, color: 'text-[#154A96] bg-[#EEF5FF]' },
    { key: 'org', label: '会员架构', icon: Network, color: 'text-[#154A96] bg-[#EEF5FF]' },
    { key: 'directory', label: '会员名录', icon: Users, color: 'text-[#154A96] bg-[#EEF5FF]' },
    { key: 'enterprises', label: '会员企业', icon: Building2, color: 'text-[#154A96] bg-[#EEF5FF]' },
    { key: 'activities', label: '活动报名', icon: Calendar, color: 'text-[#154A96] bg-[#EEF5FF]' },
    { key: 'party', label: '党建专题', icon: Flame, color: 'text-[#C81E1E] bg-red-50' },
  ];

  return (
    <View className="w-full pb-8 bg-[#EEF3FA] min-h-screen">
      <CommonHeader
        titleLines={['会员个人中心']}
        subtitle="宁波市徐州商会 · 会员服务与业务办理"
        verticalPoem={['两汉文化发源地', '千年彭城']}
        compact
      />

      <View className="px-3 -mt-2 relative z-20 flex flex-col gap-3">
        {/* 1. Identity Card (NiuCloud Member + Chamber Membership Status) */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-2xl p-4 shadow-[0_6px_24px_rgba(15,41,82,0.06)] border border-slate-100/80"
        >
          {!isLoggedIn ? (
            <View className="flex items-center justify-between gap-3">
              <View className="flex items-center gap-3 min-w-0">
                <View className="w-14 h-14 rounded-2xl bg-[#EEF4FC] text-[#154A96] flex items-center justify-center shrink-0">
                  <LogIn className="w-6 h-6" />
                </View>
                <View className="min-w-0">
                  <Text className="font-serif-title text-[16px] font-bold text-[#0A2046] block">
                    登录会员账号
                  </Text>
                  <Text className="mt-0.5 text-[11.5px] text-slate-500 block">
                    登录后可办理入会认证、困难帮扶与建议反馈
                  </Text>
                </View>
              </View>
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="px-4 py-2 min-h-[40px] rounded-full bg-gradient-to-r from-[#1A509B] to-[#123D7D] text-white text-[12.5px] font-bold shrink-0 shadow-xs active:scale-95 transition"
              >
                去登录
              </button>
            </View>
          ) : (
            <View className="flex flex-col gap-3">
              <View className="flex items-center gap-3.5">
                <View className="w-15 h-15 rounded-2xl overflow-hidden border-2 border-[#DCE8F8] bg-[#EEF4FC] shrink-0">
                  <ResilientImage
                    src={memberInfo?.headimg}
                    alt={displayName}
                    fallbackLabel={displayName.slice(0, 2)}
                    className="w-full h-full"
                  />
                </View>
                <View className="min-w-0 flex-1">
                  <View className="flex items-center gap-2 flex-wrap">
                    <Text className="font-serif-title text-[17px] font-bold text-[#0A2046] truncate">
                      {displayName}
                    </Text>
                    {isChamberMember ? (
                      <span className="px-2 py-0.5 rounded bg-[#FDF1D6] text-[#9A6418] text-[10.5px] font-bold flex items-center gap-1">
                        <Crown className="w-3 h-3 text-[#D99B43] fill-[#EAB664]" />
                        正式商会会员
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10.5px] font-semibold">
                        普通注册用户
                      </span>
                    )}
                  </View>

                  {membershipStatus?.profile?.company_name && (
                    <Text className="mt-1 text-[12px] text-slate-600 truncate block">
                      {membershipStatus.profile.company_name}
                      {membershipStatus.profile.position
                        ? ` · ${membershipStatus.profile.position}`
                        : ''}
                    </Text>
                  )}

                  <View className="mt-1 flex items-center gap-3 text-[11px] text-slate-400 font-mono-num">
                    {displayMobile && <Text>{maskMobile(displayMobile)}</Text>}
                    {memberInfo?.member_no && <Text>编号 {memberInfo.member_no}</Text>}
                  </View>
                </View>
              </View>

              <View className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={loadingAuth}
                  onClick={handleRefresh}
                  className="px-3 py-1.5 rounded-full bg-[#F3F7FD] hover:bg-[#E7F0FC] text-[#154A96] text-[11.5px] font-semibold flex items-center gap-1 transition"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingAuth ? 'animate-spin' : ''}`} />
                  <Text>同步会员状态</Text>
                </button>
                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={handleLogout}
                  className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-600 text-[11.5px] font-semibold flex items-center gap-1 transition"
                >
                  {loggingOut ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <LogOut className="w-3.5 h-3.5" />
                  )}
                  <Text>退出登录</Text>
                </button>
              </View>
            </View>
          )}
        </motion.div>

        {/* 2. Member Core Business Loops (Live Authenticated APIs) */}
        <View className="bg-white rounded-2xl p-3.5 shadow-[0_4px_20px_rgba(15,41,82,0.04)]">
          <View className="flex items-center gap-1.5 mb-2.5">
            <span className="w-1 h-4 rounded-full bg-[#154A96]" />
            <Text className="font-serif-title text-[15px] font-bold text-[#0D2346]">
              会员专属业务办理
            </Text>
          </View>

          <View className="flex flex-col divide-y divide-slate-100">
            {memberBusinessEntries.map((item) => {
              const IconComp = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onNavigate(item.key)}
                  className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3 text-left group active:opacity-80 transition"
                >
                  <View className="flex items-center gap-3 min-w-0 flex-1">
                    <View
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.accentClass}`}
                    >
                      <IconComp className="w-5 h-5" />
                    </View>
                    <View className="min-w-0 flex-1">
                      <View className="flex items-center gap-2">
                        <Text className="text-[13.5px] font-bold text-[#0A2046] group-hover:text-[#154A96] transition">
                          {item.title}
                        </Text>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                          {item.badgeText}
                        </span>
                      </View>
                      <Text className="mt-0.5 text-[11.5px] text-slate-500 truncate block">
                        {item.subtitle}
                      </Text>
                    </View>
                  </View>
                  <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
                </button>
              );
            })}
          </View>
        </View>

        {/* 3. Chamber Public Services Shortcuts */}
        <View className="bg-white rounded-2xl p-3.5 shadow-[0_4px_20px_rgba(15,41,82,0.04)]">
          <View className="flex items-center gap-1.5 mb-3">
            <span className="w-1 h-4 rounded-full bg-[#154A96]" />
            <Text className="font-serif-title text-[15px] font-bold text-[#0D2346]">
              商会公共服务直达
            </Text>
          </View>

          <View className="grid grid-cols-3 gap-2">
            {publicServiceEntries.map((entry) => {
              const IconComp = entry.icon;
              return (
                <button
                  key={entry.key}
                  type="button"
                  onClick={() => onNavigate(entry.key)}
                  className="p-3 rounded-xl bg-[#F8FAFE] hover:bg-[#EDF4FE] border border-slate-100 flex flex-col items-center justify-center gap-1.5 transition active:scale-95"
                >
                  <View
                    className={`w-9 h-9 rounded-xl flex items-center justify-center ${entry.color}`}
                  >
                    <IconComp className="w-4.5 h-4.5" />
                  </View>
                  <Text className="text-[12px] font-semibold text-[#0D2346]">
                    {entry.label}
                  </Text>
                </button>
              );
            })}
          </View>
        </View>

        {/* Membership Audit Hint Footer */}
        {isLoggedIn && !isChamberMember && appStatus === 1 && (
          <View className="rounded-2xl bg-amber-50 border border-amber-200/80 p-3 flex items-center gap-2 text-[12px] text-amber-800">
            <Clock className="w-4 h-4 shrink-0 text-amber-600" />
            <Text>您的入会申请正在审核中，审核通过后将自动开通困难帮扶与建议反馈权限。</Text>
          </View>
        )}
      </View>
    </View>
  );
};
