import React, { useState } from 'react';
import {
  Inbox,
  RefreshCw,
  AlertCircle,
  Lock,
  ShieldCheck,
  ImageOff,
} from 'lucide-react';
import { View, Text } from '../taro';
import { resolveAssetUrl, sanitizeRichHtml } from '../utils/format';

export const EmptyStateCard: React.FC<{
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({
  title = '暂无已发布内容',
  description = '当前模块暂无可展示的公开数据，请稍后刷新查看。',
  actionLabel,
  onAction,
}) => (
  <View className="bg-white rounded-2xl p-6 text-center shadow-[0_4px_20px_rgba(15,41,82,0.04)] border border-slate-100/80 flex flex-col items-center">
    <View className="w-12 h-12 rounded-2xl bg-[#EEF4FC] text-[#154A96] flex items-center justify-center mb-3">
      <Inbox className="w-6 h-6" />
    </View>
    <Text className="text-[14px] font-bold text-[#0D2346] block">{title}</Text>
    <Text className="mt-1 text-[12px] text-slate-500 leading-relaxed max-w-[260px] block">
      {description}
    </Text>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-3.5 px-4 py-2 min-h-[40px] rounded-full bg-[#154A96] hover:bg-[#103B79] text-white text-[12px] font-semibold transition active:scale-95"
      >
        {actionLabel}
      </button>
    )}
  </View>
);

export const ErrorRetryCard: React.FC<{
  message: string;
  onRetry?: () => void;
}> = ({ message, onRetry }) => (
  <View className="bg-white rounded-2xl p-5 text-center shadow-[0_4px_20px_rgba(15,41,82,0.04)] border border-red-100 flex flex-col items-center">
    <View className="w-11 h-11 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mb-2.5">
      <AlertCircle className="w-5 h-5" />
    </View>
    <Text className="text-[13.5px] font-bold text-slate-900 block">数据加载未成功</Text>
    <Text className="mt-1 text-[12px] text-slate-500 leading-relaxed max-w-[280px] block">
      {message}
    </Text>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 px-4 py-2 min-h-[40px] rounded-full bg-[#154A96] hover:bg-[#103B79] text-white text-[12px] font-semibold flex items-center gap-1.5 transition active:scale-95"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        <Text>重新加载</Text>
      </button>
    )}
  </View>
);

export const AuthGateCard: React.FC<{
  mode: 'login-required' | 'chamber-member-required';
  title?: string;
  description?: string;
  onPrimaryAction: () => void;
}> = ({ mode, title, description, onPrimaryAction }) => {
  const isLogin = mode === 'login-required';
  return (
    <View className="bg-white rounded-2xl p-6 text-center shadow-[0_4px_20px_rgba(15,41,82,0.05)] border border-blue-100/80 flex flex-col items-center">
      <View
        className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-3 ${
          isLogin ? 'bg-[#EEF4FC] text-[#154A96]' : 'bg-amber-50 text-amber-700'
        }`}
      >
        {isLogin ? <Lock className="w-6 h-6" /> : <ShieldCheck className="w-6 h-6" />}
      </View>
      <Text className="text-[15px] font-bold text-[#0A2046] block">
        {title || (isLogin ? '请先登录会员账号' : '需认证为有效商会会员')}
      </Text>
      <Text className="mt-1.5 text-[12px] text-slate-500 leading-relaxed max-w-[270px] block">
        {description ||
          (isLogin
            ? '当前功能需要验证会员身份，请使用手机号、账号或微信登录后继续办理。'
            : '困难帮扶与建议反馈仅面向宁波市徐州商会有效会员开放，请先提交入会申请并通过审核。')}
      </Text>
      <button
        type="button"
        onClick={onPrimaryAction}
        className="mt-4 w-full max-w-[220px] min-h-[44px] px-5 py-2.5 rounded-full bg-gradient-to-r from-[#1A509B] to-[#123D7D] text-white text-[13px] font-semibold shadow-sm hover:brightness-110 active:scale-[0.98] transition"
      >
        {isLogin ? '前往登录' : '查看 / 申请入会'}
      </button>
    </View>
  );
};

export const SafeRichText: React.FC<{
  html?: string | null;
  className?: string;
  emptyText?: string;
}> = ({ html, className = '', emptyText }) => {
  const clean = sanitizeRichHtml(html);
  if (!clean) {
    if (!emptyText) return null;
    return <Text className="text-[12.5px] text-slate-400 block">{emptyText}</Text>;
  }
  return (
    <div
      className={`text-[13px] text-slate-700 leading-[1.75] space-y-2 break-words [&_p]:mb-2 [&_h1]:font-bold [&_h2]:font-bold [&_h3]:font-bold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 ${className}`}
      dangerouslySetInnerHTML={{ __html: clean }}
    />
  );
};

export const ResilientImage: React.FC<{
  src?: string | null;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}> = ({ src, alt, className = '', fallbackLabel }) => {
  const [failed, setFailed] = useState(false);
  const resolved = resolveAssetUrl(src);

  if (!resolved || failed) {
    return (
      <View
        className={`bg-gradient-to-br from-[#E6EFFA] to-[#D4E3F6] text-[#3B5E92] flex flex-col items-center justify-center p-2 text-center select-none ${className}`}
      >
        <ImageOff className="w-4 h-4 opacity-60 shrink-0" />
        {fallbackLabel && (
          <Text className="mt-1 text-[10px] font-medium line-clamp-2 opacity-80 leading-tight">
            {fallbackLabel}
          </Text>
        )}
      </View>
    );
  }

  return (
    <img
      src={resolved}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
};
