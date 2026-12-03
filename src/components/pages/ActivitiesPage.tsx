import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Calendar,
  MapPin,
  Users,
  ChevronRight,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { motion } from 'motion/react';
import { View, Text, Input } from '../../taro';
import { CommonHeader } from '../CommonHeader';
import { listActivities, ChamberActivity } from '../../services/chamberApi';
import { formatUnixRange, formatUnixDateTime } from '../../utils/format';
import { EmptyStateCard, ErrorRetryCard, ResilientImage } from '../ApiStateViews';

interface ActivitiesPageProps {
  onSelectActivity: (activityId: number, preview?: ChamberActivity) => void;
  onBack: () => void;
}

export const ActivitiesPage: React.FC<ActivitiesPageProps> = ({
  onSelectActivity,
  onBack,
}) => {
  const [keywordInput, setKeywordInput] = useState('');
  const [appliedKeyword, setAppliedKeyword] = useState('');

  const [activities, setActivities] = useState<ChamberActivity[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  const fetchActivities = useCallback(
    async (targetPage: number, append: boolean) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError('');

      try {
        const res = await listActivities({
          page: targetPage,
          limit: 10,
          keyword: appliedKeyword || undefined,
        });
        const payload = res.data;
        const rows = Array.isArray(payload.data) ? payload.data : [];
        setActivities((prev) => (append ? [...prev, ...rows] : rows));
        setPage(payload.current_page || targetPage);
        setLastPage(payload.last_page || 1);
        setTotal(payload.total || 0);
      } catch (err) {
        setError(err instanceof Error ? err.message : '活动列表加载失败');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [appliedKeyword]
  );

  useEffect(() => {
    fetchActivities(1, false);
  }, [fetchActivities]);

  const handleSearch = () => {
    setAppliedKeyword(keywordInput.trim());
  };

  return (
    <View className="w-full pb-8 bg-[#EEF3FA] min-h-screen">
      <CommonHeader
        titleLines={['商会活动报名']}
        subtitle="峰会论坛 · 企业走访 · 政企对接"
        verticalPoem={['两汉文化发源地', '千年彭城']}
        showBack
        onBack={onBack}
        compact
      >
        <View className="w-full bg-white/95 backdrop-blur-md rounded-full p-1 pl-3.5 flex items-center justify-between shadow-[0_4px_16px_rgba(15,41,82,0.08)] border border-white">
          <Search className="w-4 h-4 text-slate-400 shrink-0 mr-2" />
          <Input
            type="text"
            value={keywordInput}
            onChange={(e) => setKeywordInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSearch();
            }}
            placeholder="搜索活动主题、地点或主办方"
            className="flex-1 bg-transparent text-[13px] text-slate-800 placeholder:text-slate-400 focus:outline-none min-w-0"
          />
          <button
            type="button"
            onClick={handleSearch}
            className="px-4 py-1.5 min-h-[34px] rounded-full bg-[#154A96] hover:bg-[#103B79] active:scale-95 text-white text-[12.5px] font-medium transition shrink-0"
          >
            搜索
          </button>
        </View>
      </CommonHeader>

      <View className="px-3 -mt-2 relative z-20 flex flex-col gap-3">
        {appliedKeyword && (
          <View className="bg-white rounded-xl px-3.5 py-2 flex items-center justify-between text-[12px] text-slate-500 shadow-2xs">
            <Text>关键词 “{appliedKeyword}” 共找到 {total} 场活动</Text>
            <button
              type="button"
              onClick={() => {
                setKeywordInput('');
                setAppliedKeyword('');
              }}
              className="flex items-center gap-1 text-[#154A96] font-medium"
            >
              <RotateCcw className="w-3 h-3" />
              <Text>清空</Text>
            </button>
          </View>
        )}

        {loading ? (
          <View className="bg-white rounded-2xl py-12 flex flex-col items-center gap-2 text-slate-400 text-[12.5px] shadow-[0_4px_20px_rgba(15,41,82,0.04)]">
            <Loader2 className="w-5 h-5 animate-spin text-[#154A96]" />
            <Text>正在加载商会活动...</Text>
          </View>
        ) : error ? (
          <ErrorRetryCard message={error} onRetry={() => fetchActivities(1, false)} />
        ) : activities.length === 0 ? (
          <EmptyStateCard
            title="暂无已发布活动"
            description="当前没有符合条件的公开活动，请稍后刷新查看。"
            actionLabel={appliedKeyword ? '查看全部活动' : '刷新'}
            onAction={() => {
              if (appliedKeyword) {
                setKeywordInput('');
                setAppliedKeyword('');
              } else {
                fetchActivities(1, false);
              }
            }}
          />
        ) : (
          <View className="flex flex-col gap-3">
            {activities.map((act, idx) => (
              <motion.div
                key={act.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: Math.min(idx * 0.04, 0.2) }}
                onClick={() => onSelectActivity(act.id, act)}
                className="bg-white rounded-2xl overflow-hidden shadow-[0_4px_20px_rgba(15,41,82,0.05)] border border-slate-100/80 hover:border-blue-200 transition cursor-pointer group"
              >
                <View className="relative h-40 w-full bg-slate-100">
                  <ResilientImage
                    src={act.cover_image}
                    alt={act.title}
                    fallbackLabel={act.title}
                    className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                  />
                  <View className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent pointer-events-none" />
                  {act.is_recommend === 1 && (
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10.5px] font-bold shadow-xs">
                      推荐活动
                    </span>
                  )}
                  <span className="absolute bottom-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-black/55 backdrop-blur-xs text-white text-[10.5px] font-medium">
                    {act.capacity > 0 ? `限额 ${act.capacity} 人` : '名额不限'}
                  </span>
                </View>

                <View className="p-3.5">
                  <Text className="font-serif-title text-[16px] font-bold text-[#0A2046] leading-snug block group-hover:text-[#154A96] transition">
                    {act.title}
                  </Text>
                  {act.subtitle && (
                    <Text className="mt-1 text-[12px] text-slate-500 line-clamp-1 block">
                      {act.subtitle}
                    </Text>
                  )}

                  <View className="mt-2.5 flex flex-col gap-1.5 text-[11.5px] text-slate-600">
                    <View className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#154A96] shrink-0" />
                      <Text className="font-mono-num">
                        活动时间：{formatUnixRange(act.activity_start_time, act.activity_end_time)}
                      </Text>
                    </View>
                    {act.location && (
                      <View className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#154A96] shrink-0" />
                        <Text className="truncate">地点：{act.location}</Text>
                      </View>
                    )}
                    {act.organizer && (
                      <View className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <Text className="truncate">主办：{act.organizer}</Text>
                      </View>
                    )}
                  </View>

                  <View className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
                    <Text className="text-[11px] text-slate-400 font-mono-num">
                      {act.signup_end_time > 0
                        ? `报名截止 ${formatUnixDateTime(act.signup_end_time)}`
                        : '点击查看报名详情'}
                    </Text>
                    <span className="px-3.5 py-1.5 rounded-full bg-[#154A96] text-white text-[11.5px] font-semibold flex items-center gap-0.5">
                      查看与报名
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </View>
                </View>
              </motion.div>
            ))}

            {page < lastPage ? (
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => fetchActivities(page + 1, true)}
                className="w-full min-h-[44px] py-2.5 rounded-2xl bg-white hover:bg-blue-50/70 border border-slate-200/80 text-[12.5px] font-semibold text-[#154A96] flex items-center justify-center gap-1.5 transition"
              >
                {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
                <Text>{loadingMore ? '加载中...' : `加载更多活动 (${activities.length}/${total})`}</Text>
              </button>
            ) : (
              <Text className="text-center text-[11.5px] text-slate-400 py-2 block">
                已展示全部 {total} 场活动
              </Text>
            )}
          </View>
        )}
      </View>
    </View>
  );
};
