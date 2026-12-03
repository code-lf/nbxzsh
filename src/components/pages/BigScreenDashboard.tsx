import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Building2,
  Users,
  Newspaper,
  Calendar,
  RefreshCw,
  ArrowUpRight,
  MapPin,
  Clock,
  Crown,
  Loader2,
} from 'lucide-react';
import { View, Text, Image } from '../../taro';
import { ASSETS } from '../../data/chamberData';
import {
  listMemberCompanies,
  getMemberArchitecture,
  listContentArticles,
  listActivities,
  MemberCompanyCard,
  MemberArchitectureData,
  MemberPositionNode,
  ContentArticleCard,
  ChamberActivity,
} from '../../services/chamberApi';
import { formatUnixDate, formatUnixRange } from '../../utils/format';
import { EmptyStateCard, ErrorRetryCard, ResilientImage } from '../ApiStateViews';

interface BigScreenDashboardProps {
  onSwitchToMiniProgramPage: (page: string, param?: string) => void;
  onSelectCompany: (company: MemberCompanyCard) => void;
  onSelectArticle: (article: ContentArticleCard) => void;
  onSelectActivity: (activityId: number, preview?: ChamberActivity) => void;
}

const CHART_COLORS = ['#154A96', '#2563EB', '#3B82F6', '#0EA5E9', '#6366F1', '#D99B43'];

function countNodeMembers(node: MemberPositionNode): number {
  return (
    (node.members?.length || 0) +
    (node.children || []).reduce((sum, child) => sum + countNodeMembers(child), 0)
  );
}

export const BigScreenDashboard: React.FC<BigScreenDashboardProps> = ({
  onSwitchToMiniProgramPage,
  onSelectCompany,
  onSelectArticle,
  onSelectActivity,
}) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState<string>('');

  const [companies, setCompanies] = useState<MemberCompanyCard[]>([]);
  const [totalCompanies, setTotalCompanies] = useState(0);
  const [industryCount, setIndustryCount] = useState(0);

  const [architecture, setArchitecture] = useState<MemberArchitectureData | null>(null);
  const [articles, setArticles] = useState<ContentArticleCard[]>([]);
  const [totalArticles, setTotalArticles] = useState(0);

  const [activities, setActivities] = useState<ChamberActivity[]>([]);
  const [totalActivities, setTotalActivities] = useState(0);

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [compRes, archRes, artRes, actRes] = await Promise.allSettled([
        listMemberCompanies({ page: 1, limit: 50 }),
        getMemberArchitecture(),
        listContentArticles({ page: 1, limit: 6 }),
        listActivities({ page: 1, limit: 6 }),
      ]);

      let anyOk = false;

      if (compRes.status === 'fulfilled') {
        const d = compRes.value.data;
        setCompanies(d.data || []);
        setTotalCompanies(d.total || 0);
        setIndustryCount(d.filters?.industries?.length || 0);
        anyOk = true;
      }

      if (archRes.status === 'fulfilled') {
        setArchitecture(archRes.value.data);
        anyOk = true;
      }

      if (artRes.status === 'fulfilled') {
        setArticles(artRes.value.data.data || []);
        setTotalArticles(artRes.value.data.total || 0);
        anyOk = true;
      }

      if (actRes.status === 'fulfilled') {
        setActivities(actRes.value.data.data || []);
        setTotalActivities(actRes.value.data.total || 0);
        anyOk = true;
      }

      if (!anyOk) {
        setError('无法获取商会汇总接口数据，请检查网络连接后重试。');
      } else {
        const now = new Date();
        setLastUpdated(
          `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(
            2,
            '0'
          )}:${String(now.getSeconds()).padStart(2, '0')}`
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  // Compute industry breakdown strictly from returned live companies
  const industryChartData = useMemo(() => {
    const map = new Map<string, number>();
    companies.forEach((c) => {
      const key = c.industry?.trim() || '未分类行业';
      map.set(key, (map.get(key) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [companies]);

  // Compute position counts strictly from returned live architecture tree
  const positionChartData = useMemo(() => {
    return (architecture?.positions || []).map((node) => ({
      name: node.position_name,
      count: countNodeMembers(node),
    }));
  }, [architecture]);

  const kpis = [
    {
      label: '公开会员企业',
      value: totalCompanies,
      unit: '家',
      sub: industryCount > 0 ? `覆盖 ${industryCount} 个行业分类` : '实时同步企业库',
      icon: Building2,
      action: () => onSwitchToMiniProgramPage('enterprises'),
    },
    {
      label: '架构在册会员',
      value: architecture?.total_members ?? 0,
      unit: '人',
      sub: `${architecture?.positions?.length ?? 0} 个一级职务层级`,
      icon: Users,
      action: () => onSwitchToMiniProgramPage('org'),
    },
    {
      label: '已发布资讯',
      value: totalArticles,
      unit: '篇',
      sub: '含新闻动态与商会公告',
      icon: Newspaper,
      action: () => onSwitchToMiniProgramPage('news'),
    },
    {
      label: '已发布活动',
      value: totalActivities,
      unit: '场',
      sub: '支持在线动态报名',
      icon: Calendar,
      action: () => onSwitchToMiniProgramPage('activities'),
    },
  ];

  return (
    <View className="w-full min-h-screen bg-[#EEF4FC] p-4 lg:p-6">
      <View className="max-w-[1640px] mx-auto flex flex-col gap-5">
        {/* Top Summary Header */}
        <View className="rounded-3xl bg-gradient-to-r from-[#0B2554] via-[#133D7C] to-[#1A56AC] text-white px-6 py-5 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
          <View className="flex items-center gap-3.5">
            <Image
              src={ASSETS.logoEmblem}
              alt="宁波市徐州商会"
              className="w-12 h-12 rounded-full bg-white p-1 shrink-0"
            />
            <View>
              <Text className="font-serif-title text-[22px] lg:text-[24px] font-bold tracking-wide block">
                宁波市徐州商会 · 实时汇总视图
              </Text>
              <Text className="text-[12.5px] text-blue-100/90 block">
                数据全部来源于商会小程序真实公开接口聚合（无模拟估算数据）
              </Text>
            </View>
          </View>

          <View className="flex items-center gap-3">
            {lastUpdated && (
              <Text className="text-[12px] text-blue-100/80 font-mono-num">
                同步时间 {lastUpdated}
              </Text>
            )}
            <button
              type="button"
              onClick={fetchSummary}
              disabled={loading}
              className="px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-[12.5px] font-semibold flex items-center gap-1.5 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <Text>刷新实时数据</Text>
            </button>
          </View>
        </View>

        {error && <ErrorRetryCard message={error} onRetry={fetchSummary} />}

        {/* 4 Live KPI Summary Cards */}
        <View className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {kpis.map((kpi) => {
            const IconComp = kpi.icon;
            return (
              <button
                key={kpi.label}
                type="button"
                onClick={kpi.action}
                className="bg-white rounded-2xl p-5 shadow-[0_6px_24px_rgba(15,41,82,0.05)] border border-slate-100 hover:border-blue-200 text-left transition group"
              >
                <View className="flex items-center justify-between">
                  <Text className="text-[13px] font-semibold text-slate-500">
                    {kpi.label}
                  </Text>
                  <View className="w-9 h-9 rounded-xl bg-[#EEF4FC] text-[#154A96] flex items-center justify-center group-hover:bg-[#154A96] group-hover:text-white transition">
                    <IconComp className="w-4.5 h-4.5" />
                  </View>
                </View>
                <View className="mt-3 flex items-baseline gap-1">
                  <Text className="font-serif-title text-[32px] font-bold text-[#0A2046] tabular-nums leading-none">
                    {loading ? '—' : kpi.value}
                  </Text>
                  <Text className="text-[13px] text-slate-500 font-medium">
                    {kpi.unit}
                  </Text>
                </View>
                <View className="mt-2 flex items-center justify-between text-[11.5px] text-slate-400">
                  <Text className="truncate">{kpi.sub}</Text>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#154A96] shrink-0" />
                </View>
              </button>
            );
          })}
        </View>

        {/* Charts Row: Live Industry Distribution + Live Architecture Breakdown */}
        <View className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <View className="lg:col-span-6 bg-white rounded-2xl p-5 shadow-[0_6px_24px_rgba(15,41,82,0.05)] border border-slate-100">
            <View className="flex items-center justify-between mb-4">
              <View className="flex items-center gap-2">
                <span className="w-1.5 h-4 rounded-full bg-[#154A96]" />
                <Text className="font-serif-title text-[16px] font-bold text-[#0A2046]">
                  已发布企业行业分布
                </Text>
              </View>
              <Text className="text-[12px] text-slate-400">
                样本 {companies.length} / {totalCompanies} 家
              </Text>
            </View>

            {loading ? (
              <View className="h-60 flex items-center justify-center text-slate-400 gap-2 text-[13px]">
                <Loader2 className="w-5 h-5 animate-spin text-[#154A96]" />
                <Text>聚合行业统计中...</Text>
              </View>
            ) : industryChartData.length === 0 ? (
              <EmptyStateCard
                title="暂无企业行业统计数据"
                description="发布公开会员企业后将自动生成实时行业分布柱状图。"
              />
            ) : (
              <View className="flex flex-col gap-3.5 py-1">
                {(() => {
                  const maxVal = Math.max(...industryChartData.map((d) => d.count), 1);
                  return industryChartData.map((item, idx) => {
                    const pct = Math.max(Math.round((item.count / maxVal) * 100), 6);
                    return (
                      <View key={item.name} className="flex flex-col gap-1">
                        <View className="flex items-center justify-between text-[12.5px]">
                          <Text className="font-semibold text-[#0A2046] truncate pr-2">
                            {item.name}
                          </Text>
                          <Text className="font-mono-num font-bold text-[#154A96] shrink-0">
                            {item.count} 家
                          </Text>
                        </View>
                        <View className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: CHART_COLORS[idx % CHART_COLORS.length],
                            }}
                          />
                        </View>
                      </View>
                    );
                  });
                })()}
              </View>
            )}
          </View>

          <View className="lg:col-span-6 bg-white rounded-2xl p-5 shadow-[0_6px_24px_rgba(15,41,82,0.05)] border border-slate-100">
            <View className="flex items-center justify-between mb-4">
              <View className="flex items-center gap-2">
                <Crown className="w-4 h-4 text-[#D99B43]" />
                <Text className="font-serif-title text-[16px] font-bold text-[#0A2046]">
                  商会职务层级人员分布
                </Text>
              </View>
              <button
                type="button"
                onClick={() => onSwitchToMiniProgramPage('org')}
                className="text-[12px] text-[#154A96] font-semibold hover:underline"
              >
                查看完整架构
              </button>
            </View>

            {loading ? (
              <View className="h-60 flex items-center justify-center text-slate-400 gap-2 text-[13px]">
                <Loader2 className="w-5 h-5 animate-spin text-[#154A96]" />
                <Text>同步组织架构中...</Text>
              </View>
            ) : positionChartData.length === 0 ? (
              <EmptyStateCard
                title="暂无架构层级数据"
                description="后台维护会员架构职务后将实时展示各层级分布。"
              />
            ) : (
              <View className="flex flex-col gap-3.5 py-1">
                {(() => {
                  const maxVal = Math.max(...positionChartData.map((d) => d.count), 1);
                  return positionChartData.map((item, idx) => {
                    const pct = Math.max(Math.round((item.count / maxVal) * 100), 6);
                    return (
                      <View key={item.name} className="flex flex-col gap-1">
                        <View className="flex items-center justify-between text-[12.5px]">
                          <Text className="font-semibold text-[#0A2046] truncate pr-2">
                            {item.name}
                          </Text>
                          <Text className="font-mono-num font-bold text-[#154A96] shrink-0">
                            {item.count} 人
                          </Text>
                        </View>
                        <View className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: CHART_COLORS[(idx + 1) % CHART_COLORS.length],
                            }}
                          />
                        </View>
                      </View>
                    );
                  });
                })()}
              </View>
            )}
          </View>
        </View>

        {/* Bottom Live Feeds: Companies + News + Activities */}
        <View className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Live Enterprises List */}
          <View className="lg:col-span-4 bg-white rounded-2xl p-5 shadow-[0_6px_24px_rgba(15,41,82,0.05)] border border-slate-100">
            <View className="flex items-center justify-between mb-3.5">
              <Text className="font-serif-title text-[16px] font-bold text-[#0A2046]">
                公开会员企业 ({totalCompanies})
              </Text>
              <button
                type="button"
                onClick={() => onSwitchToMiniProgramPage('enterprises')}
                className="text-[12px] text-[#154A96] font-semibold"
              >
                全部企业
              </button>
            </View>
            {companies.length === 0 ? (
              <EmptyStateCard title="暂无公开企业" description="等待后台发布会员企业资料。" />
            ) : (
              <View className="flex flex-col divide-y divide-slate-100">
                {companies.slice(0, 5).map((comp) => (
                  <div
                    key={comp.id}
                    onClick={() => onSelectCompany(comp)}
                    className="py-2.5 flex items-center gap-3 cursor-pointer hover:bg-slate-50 rounded-xl px-1.5 transition"
                  >
                    <View className="w-10 h-10 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                      <ResilientImage
                        src={comp.company_logo}
                        alt={comp.company_name}
                        className="w-full h-full"
                      />
                    </View>
                    <View className="min-w-0 flex-1">
                      <Text className="text-[13.5px] font-bold text-[#0A2046] truncate block">
                        {comp.company_name}
                      </Text>
                      <Text className="text-[11.5px] text-slate-500 truncate block">
                        {[comp.industry, comp.city, comp.district].filter(Boolean).join(' · ')}
                      </Text>
                    </View>
                  </div>
                ))}
              </View>
            )}
          </View>

          {/* Live News List */}
          <View className="lg:col-span-4 bg-white rounded-2xl p-5 shadow-[0_6px_24px_rgba(15,41,82,0.05)] border border-slate-100">
            <View className="flex items-center justify-between mb-3.5">
              <Text className="font-serif-title text-[16px] font-bold text-[#0A2046]">
                最新商会资讯 ({totalArticles})
              </Text>
              <button
                type="button"
                onClick={() => onSwitchToMiniProgramPage('news')}
                className="text-[12px] text-[#154A96] font-semibold"
              >
                全部资讯
              </button>
            </View>
            {articles.length === 0 ? (
              <EmptyStateCard title="暂无已发布资讯" description="等待后台发布商会新闻资讯。" />
            ) : (
              <View className="flex flex-col divide-y divide-slate-100">
                {articles.slice(0, 5).map((art) => (
                  <div
                    key={art.id}
                    onClick={() => onSelectArticle(art)}
                    className="py-2.5 cursor-pointer hover:bg-slate-50 rounded-xl px-1.5 transition"
                  >
                    <Text className="text-[13.5px] font-bold text-[#0A2046] line-clamp-1 block">
                      {art.title}
                    </Text>
                    <View className="mt-1 flex items-center justify-between text-[11.5px] text-slate-400">
                      <Text className="text-[#154A96] font-medium truncate">
                        {art.category_name || '商会资讯'}
                      </Text>
                      <View className="flex items-center gap-1 font-mono-num shrink-0">
                        <Clock className="w-3 h-3" />
                        <Text>{formatUnixDate(art.publish_time)}</Text>
                      </View>
                    </View>
                  </div>
                ))}
              </View>
            )}
          </View>

          {/* Live Activities List */}
          <View className="lg:col-span-4 bg-white rounded-2xl p-5 shadow-[0_6px_24px_rgba(15,41,82,0.05)] border border-slate-100">
            <View className="flex items-center justify-between mb-3.5">
              <Text className="font-serif-title text-[16px] font-bold text-[#0A2046]">
                商会活动日程 ({totalActivities})
              </Text>
              <button
                type="button"
                onClick={() => onSwitchToMiniProgramPage('activities')}
                className="text-[12px] text-[#154A96] font-semibold"
              >
                全部活动
              </button>
            </View>
            {activities.length === 0 ? (
              <EmptyStateCard title="暂无已发布活动" description="等待后台发布商会公开活动。" />
            ) : (
              <View className="flex flex-col divide-y divide-slate-100">
                {activities.slice(0, 5).map((act) => (
                  <div
                    key={act.id}
                    onClick={() => onSelectActivity(act.id, act)}
                    className="py-2.5 cursor-pointer hover:bg-slate-50 rounded-xl px-1.5 transition"
                  >
                    <Text className="text-[13.5px] font-bold text-[#0A2046] line-clamp-1 block">
                      {act.title}
                    </Text>
                    <View className="mt-1 flex items-center gap-2 text-[11.5px] text-slate-500">
                      <Calendar className="w-3.5 h-3.5 text-[#154A96] shrink-0" />
                      <Text className="truncate font-mono-num">
                        {formatUnixRange(act.activity_start_time, act.activity_end_time)}
                      </Text>
                    </View>
                    {act.location && (
                      <View className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <Text className="truncate">{act.location}</Text>
                      </View>
                    )}
                  </div>
                ))}
              </View>
            )}
          </View>
        </View>
      </View>
    </View>
  );
};
