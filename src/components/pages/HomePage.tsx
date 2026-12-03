import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  ChevronRight,
  Clock,
  MapPin,
  Crown,
  Users,
  User,
  Calendar,
  Building2,
  Flame,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { motion } from 'motion/react';
import { View, Text, Image, Input } from '../../taro';
import { CommonHeader } from '../CommonHeader';
import { ASSETS } from '../../data/chamberData';
import {
  getMemberArchitecture,
  listMemberCompanies,
  listContentArticles,
  listActivities,
  MemberArchitectureData,
  MemberCompanyCard,
  ContentArticleCard,
  ChamberActivity,
  MemberPositionNode,
} from '../../services/chamberApi';
import { formatUnixDate, formatUnixRange } from '../../utils/format';
import { EmptyStateCard, ErrorRetryCard, ResilientImage } from '../ApiStateViews';

interface HomePageProps {
  onNavigate: (page: string, param?: string) => void;
  onSelectCompany: (company: MemberCompanyCard) => void;
  onSelectArticle: (article: ContentArticleCard) => void;
  onSelectActivity: (activityId: number, preview?: ChamberActivity) => void;
}

function countPositionMembers(node: MemberPositionNode): number {
  const selfCount = node.members?.length || 0;
  const childCount = (node.children || []).reduce(
    (sum, child) => sum + countPositionMembers(child),
    0
  );
  return selfCount + childCount;
}

export const HomePage: React.FC<HomePageProps> = ({
  onNavigate,
  onSelectCompany,
  onSelectArticle,
  onSelectActivity,
}) => {
  const [searchKeyword, setSearchKeyword] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [architecture, setArchitecture] = useState<MemberArchitectureData | null>(null);
  const [companies, setCompanies] = useState<MemberCompanyCard[]>([]);
  const [totalCompanies, setTotalCompanies] = useState(0);
  const [articles, setArticles] = useState<ContentArticleCard[]>([]);
  const [activities, setActivities] = useState<ChamberActivity[]>([]);

  const fetchHomeData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [archRes, compRes, artRes, actRes] = await Promise.allSettled([
        getMemberArchitecture(),
        listMemberCompanies({ page: 1, limit: 8 }),
        listContentArticles({ page: 1, limit: 6 }),
        listActivities({ page: 1, limit: 4 }),
      ]);

      let anySucceeded = false;

      if (archRes.status === 'fulfilled') {
        setArchitecture(archRes.value.data);
        anySucceeded = true;
      }
      if (compRes.status === 'fulfilled') {
        setCompanies(compRes.value.data.data || []);
        setTotalCompanies(compRes.value.data.total || 0);
        anySucceeded = true;
      }
      if (artRes.status === 'fulfilled') {
        setArticles(artRes.value.data.data || []);
        anySucceeded = true;
      }
      if (actRes.status === 'fulfilled') {
        setActivities(actRes.value.data.data || []);
        anySucceeded = true;
      }

      if (!anySucceeded) {
        setError('无法连接到商会后端服务，请检查网络后重试。');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHomeData();
  }, [fetchHomeData]);

  const handleSearchSubmit = () => {
    const kw = searchKeyword.trim();
    onNavigate('enterprises', kw);
  };

  // Prioritize recommended companies/articles, otherwise show latest published
  const recommendedCompanies = companies.filter((c) => c.is_recommend === 1);
  const featuredCompanies = (recommendedCompanies.length > 0 ? recommendedCompanies : companies).slice(0, 6);

  const recommendedArticles = articles.filter((a) => a.is_recommend === 1);
  const focusArticles = (recommendedArticles.length > 0 ? recommendedArticles : articles).slice(0, 4);

  // Build top 4 architecture counters dynamically from live positions + total_members
  const topPositionStats = (() => {
    const nodes = architecture?.positions || [];
    const items: Array<{ label: string; count: number; filterKey: string; isCrown?: boolean }> = [];
    nodes.slice(0, 3).forEach((node, idx) => {
      items.push({
        label: node.position_name,
        count: countPositionMembers(node),
        filterKey: node.position_name,
        isCrown: idx === 0,
      });
    });
    items.push({
      label: '全部会员',
      count: architecture?.total_members ?? 0,
      filterKey: '全部',
    });
    return items;
  })();

  // 6 Main 3D Function Icons mapped strictly to real API modules
  const navIcons = [
    { label: '会员架构', icon: ASSETS.iconOrgStructure, action: () => onNavigate('org') },
    { label: '会员企业', icon: ASSETS.iconEnterprise, action: () => onNavigate('enterprises') },
    { label: '招商服务', icon: ASSETS.iconInvestment, action: () => onNavigate('investment') },
    { label: '商会资讯', icon: ASSETS.iconNews, action: () => onNavigate('news') },
    { label: '困难帮扶', icon: ASSETS.iconAssistance, action: () => onNavigate('aid') },
    { label: '活动报名', icon: ASSETS.iconActivity, action: () => onNavigate('activities') },
  ];

  return (
    <View className="w-full pb-6 bg-[#EEF3FA]">
      <CommonHeader
        titleLines={['凝聚徐商力量', '共建甬徐未来']}
        subtitle="传承汉风 · 携手同行 · 共创共赢"
        verticalPoem={['两汉文化发源地', '千年彭城']}
      >
        <View className="w-full bg-white/95 backdrop-blur-md rounded-full p-1 pl-3.5 flex items-center justify-between shadow-[0_4px_16px_rgba(15,41,82,0.08)] border border-white">
          <Search className="w-4 h-4 text-slate-400 shrink-0 mr-2" />
          <Input
            type="text"
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSearchSubmit();
            }}
            placeholder="搜索已发布会员企业、行业或地区"
            className="flex-1 bg-transparent text-[13px] text-slate-800 placeholder:text-slate-400 focus:outline-none min-w-0"
          />
          <button
            type="button"
            onClick={handleSearchSubmit}
            className="px-4 sm:px-5 py-1.5 min-h-[34px] rounded-full bg-[#154A96] hover:bg-[#103B79] active:scale-95 text-white text-[13px] font-medium transition shrink-0 shadow-xs"
          >
            搜索
          </button>
        </View>
      </CommonHeader>

      <View className="px-3 -mt-2 relative z-20 flex flex-col gap-3">
        {/* 1. 6-Item 3D Icon Grid */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="bg-white/95 backdrop-blur-md rounded-2xl px-1.5 sm:px-2 py-3 shadow-[0_4px_20px_rgba(15,41,82,0.04)] grid grid-cols-6 gap-1"
        >
          {navIcons.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.action}
              className="flex flex-col items-center justify-center gap-1 group active:scale-95 transition min-w-0"
            >
              <View className="w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center">
                <Image
                  src={item.icon}
                  alt={item.label}
                  mode="aspectFit"
                  className="w-full h-full object-contain drop-shadow-[0_4px_6px_rgba(30,78,140,0.18)] group-hover:-translate-y-0.5 transition-transform"
                />
              </View>
              <Text className="text-[11px] min-[400px]:text-[12px] font-medium text-[#1D2D44] tracking-tight whitespace-nowrap">
                {item.label}
              </Text>
            </button>
          ))}
        </motion.div>

        {error && <ErrorRetryCard message={error} onRetry={fetchHomeData} />}

        {/* 2. Live Architecture Counters Strip */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.03 }}
          className="bg-white rounded-2xl px-2 py-2.5 shadow-[0_4px_20px_rgba(15,41,82,0.04)]"
        >
          <View className="flex items-center justify-between px-1.5 mb-2">
            <View className="flex items-center gap-1.5">
              <span className="w-1 h-3.5 rounded-full bg-[#154A96]" />
              <Text className="font-serif-title text-[14.5px] font-bold text-[#0D2346]">
                商会组织概况
              </Text>
            </View>
            <button
              type="button"
              onClick={() => onNavigate('org')}
              className="flex items-center gap-0.5 text-[11.5px] text-slate-500 hover:text-[#154A96]"
            >
              <Text>架构树</Text>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </View>

          {loading ? (
            <View className="py-4 flex items-center justify-center gap-2 text-slate-400 text-[12px]">
              <Loader2 className="w-4 h-4 animate-spin text-[#154A96]" />
              <Text>正在同步商会架构数据...</Text>
            </View>
          ) : (
            <View
              className={`grid gap-1.5 ${
                topPositionStats.length >= 4
                  ? 'grid-cols-4'
                  : topPositionStats.length === 3
                  ? 'grid-cols-3'
                  : 'grid-cols-2'
              }`}
            >
              {topPositionStats.map((stat, idx) => (
                <button
                  key={`${stat.label}-${idx}`}
                  type="button"
                  onClick={() => onNavigate('directory', stat.filterKey)}
                  className="bg-[#F6F9FE] hover:bg-[#EDF4FE] rounded-xl py-2 px-1.5 flex flex-col items-center justify-center transition active:scale-95"
                >
                  <View className="flex items-center gap-1">
                    {stat.isCrown ? (
                      <Crown className="w-3.5 h-3.5 text-[#D99B43] fill-[#EAB664] shrink-0" />
                    ) : idx === 1 ? (
                      <User className="w-3.5 h-3.5 text-[#4E74B2] shrink-0" />
                    ) : (
                      <Users className="w-3.5 h-3.5 text-[#4E74B2] shrink-0" />
                    )}
                    <Text className="text-[11px] font-medium text-slate-600 truncate max-w-[66px]">
                      {stat.label}
                    </Text>
                  </View>
                  <View className="mt-1 flex items-baseline gap-0.5">
                    <Text className="font-serif-title text-[18px] font-bold text-[#0A2046] tabular-nums leading-none">
                      {stat.count}
                    </Text>
                    <Text className="text-[10px] text-slate-500">人</Text>
                  </View>
                </button>
              ))}
            </View>
          )}
        </motion.div>

        {/* 3. 近期活动预告 (Live GET /chamber/activity) */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.05 }}
          className="bg-white rounded-2xl p-3.5 shadow-[0_4px_20px_rgba(15,41,82,0.04)]"
        >
          <View className="flex items-center justify-between mb-2.5">
            <View className="flex items-center gap-1.5">
              <span className="w-1 h-4 rounded-full bg-[#154A96]" />
              <Text className="font-serif-title text-[15.5px] font-bold text-[#0D2346]">
                近期活动预告
              </Text>
            </View>
            <button
              type="button"
              onClick={() => onNavigate('activities')}
              className="flex items-center gap-0.5 text-[12px] text-slate-500 hover:text-[#154A96]"
            >
              <Text>全部活动</Text>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </View>

          {loading ? (
            <View className="py-6 flex items-center justify-center gap-2 text-slate-400 text-[12px]">
              <Loader2 className="w-4 h-4 animate-spin text-[#154A96]" />
              <Text>加载活动中...</Text>
            </View>
          ) : activities.length === 0 ? (
            <EmptyStateCard
              title="暂无近期活动"
              description="商会暂未发布新的公开活动，敬请期待。"
            />
          ) : (
            <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1 snap-x">
              {activities.map((act) => (
                <div
                  key={act.id}
                  onClick={() => onSelectActivity(act.id, act)}
                  className="w-[248px] shrink-0 snap-start rounded-2xl border border-slate-100 bg-[#FAFBFD] overflow-hidden cursor-pointer hover:border-blue-200 transition group flex flex-col"
                >
                  <View className="relative h-[106px] w-full bg-slate-100">
                    <ResilientImage
                      src={act.cover_image}
                      alt={act.title}
                      fallbackLabel={act.title}
                      className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                    />
                    {act.is_recommend === 1 && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#154A96]/90 text-white text-[10px] font-semibold">
                        推荐活动
                      </span>
                    )}
                  </View>
                  <View className="p-2.5 flex-1 flex flex-col justify-between">
                    <View>
                      <Text className="text-[13.5px] font-bold text-[#0D2346] line-clamp-2 leading-snug block">
                        {act.title}
                      </Text>
                      <View className="mt-1.5 flex items-center gap-1 text-[11px] text-slate-500">
                        <Calendar className="w-3 h-3 text-[#154A96] shrink-0" />
                        <Text className="truncate font-mono-num">
                          {formatUnixRange(act.activity_start_time, act.activity_end_time)}
                        </Text>
                      </View>
                      {act.location && (
                        <View className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                          <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                          <Text className="truncate">{act.location}</Text>
                        </View>
                      )}
                    </View>

                    <View className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                      <Text className="text-slate-400">
                        {act.capacity > 0 ? `限额 ${act.capacity} 人` : '名额不限'}
                      </Text>
                      <Text className="text-[#154A96] font-semibold flex items-center gap-0.5">
                        查看报名
                        <ChevronRight className="w-3 h-3" />
                      </Text>
                    </View>
                  </View>
                </div>
              ))}
            </div>
          )}
        </motion.div>

        {/* 4. 知名会员企业推荐 (Live GET /chamber/member/company) */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.07 }}
          className="bg-white rounded-2xl p-3.5 shadow-[0_4px_20px_rgba(15,41,82,0.04)]"
        >
          <View className="flex items-center justify-between mb-2.5">
            <View className="flex items-center gap-1.5">
              <span className="w-1 h-4 rounded-full bg-[#154A96]" />
              <Text className="font-serif-title text-[15.5px] font-bold text-[#0D2346]">
                会员企业推荐
              </Text>
              {totalCompanies > 0 && (
                <Text className="text-[11px] text-slate-400 font-mono-num">
                  ({totalCompanies})
                </Text>
              )}
            </View>
            <button
              type="button"
              onClick={() => onNavigate('enterprises')}
              className="flex items-center gap-0.5 text-[12px] text-slate-500 hover:text-[#154A96]"
            >
              <Text>全部企业</Text>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </View>

          {loading ? (
            <View className="py-6 flex items-center justify-center gap-2 text-slate-400 text-[12px]">
              <Loader2 className="w-4 h-4 animate-spin text-[#154A96]" />
              <Text>加载推荐企业...</Text>
            </View>
          ) : featuredCompanies.length === 0 ? (
            <EmptyStateCard
              title="暂无已发布企业"
              description="当前暂无公开展示的会员企业资料。"
            />
          ) : (
            <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1 snap-x">
              {featuredCompanies.map((comp) => (
                <div
                  key={comp.id}
                  onClick={() => onSelectCompany(comp)}
                  className="w-[210px] shrink-0 snap-start rounded-2xl border border-slate-100 bg-[#FAFBFD] p-3 cursor-pointer hover:border-blue-200 transition flex flex-col justify-between"
                >
                  <View>
                    <View className="flex items-center gap-2.5">
                      <View className="w-11 h-11 rounded-xl overflow-hidden bg-white border border-slate-100 shrink-0">
                        <ResilientImage
                          src={comp.company_logo}
                          alt={comp.company_name}
                          className="w-full h-full"
                        />
                      </View>
                      <View className="min-w-0 flex-1">
                        <Text className="text-[13px] font-bold text-[#0D2346] line-clamp-1 block">
                          {comp.company_name}
                        </Text>
                        <Text className="mt-0.5 text-[10.5px] text-slate-500 truncate block">
                          {[comp.industry, comp.city].filter(Boolean).join(' · ') || '会员企业'}
                        </Text>
                      </View>
                    </View>
                    {comp.company_intro && (
                      <Text className="mt-2 text-[11.5px] text-slate-600 line-clamp-2 leading-relaxed block">
                        {comp.company_intro}
                      </Text>
                    )}
                  </View>
                  <View className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-[#154A96] font-medium">
                    <View className="flex items-center gap-1 text-slate-400">
                      <Building2 className="w-3 h-3" />
                      <Text className="truncate max-w-[100px]">{comp.district || comp.city || '宁波'}</Text>
                    </View>
                    <Text>查看详情</Text>
                  </View>
                </div>
              ))}
            </div>
          )}
        </motion.div>

        {/* 5. 商会焦点资讯 (Live GET /chamber/content/articles) */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.26, delay: 0.09 }}
          className="bg-white rounded-2xl p-3.5 shadow-[0_4px_20px_rgba(15,41,82,0.04)]"
        >
          <View className="flex items-center justify-between mb-2.5">
            <View className="flex items-center gap-1.5">
              <span className="w-1 h-4 rounded-full bg-[#154A96]" />
              <Text className="font-serif-title text-[15.5px] font-bold text-[#0D2346]">
                商会最新资讯
              </Text>
            </View>
            <button
              type="button"
              onClick={() => onNavigate('news')}
              className="flex items-center gap-0.5 text-[12px] text-slate-500 hover:text-[#154A96]"
            >
              <Text>全部资讯</Text>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </View>

          {loading ? (
            <View className="py-6 flex items-center justify-center gap-2 text-slate-400 text-[12px]">
              <Loader2 className="w-4 h-4 animate-spin text-[#154A96]" />
              <Text>加载资讯中...</Text>
            </View>
          ) : focusArticles.length === 0 ? (
            <EmptyStateCard
              title="暂无已发布资讯"
              description="当前暂无公开的商会资讯文章。"
            />
          ) : (
            <View className="flex flex-col divide-y divide-slate-100">
              {focusArticles.map((article) => (
                <div
                  key={article.id}
                  onClick={() => onSelectArticle(article)}
                  className="py-2.5 first:pt-0.5 last:pb-0.5 flex items-center gap-3 cursor-pointer group"
                >
                  <View className="w-24 h-[68px] rounded-xl overflow-hidden bg-slate-100 shrink-0">
                    <ResilientImage
                      src={article.cover_image}
                      alt={article.title}
                      className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                    />
                  </View>
                  <View className="flex-1 min-w-0">
                    <Text className="text-[13.5px] font-bold text-[#0D2346] line-clamp-2 leading-snug group-hover:text-[#154A96] transition block">
                      {article.title}
                    </Text>
                    <View className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-400">
                      {article.category_name && (
                        <Text className="text-[#154A96] font-medium truncate max-w-[110px]">
                          {article.category_name}
                        </Text>
                      )}
                      <View className="flex items-center gap-0.5 font-mono-num shrink-0">
                        <Clock className="w-3 h-3" />
                        <Text>{formatUnixDate(article.publish_time)}</Text>
                      </View>
                    </View>
                  </View>
                  <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
                </div>
              ))}
            </View>
          )}
        </motion.div>

        {/* 6. 党建专题快捷入口 */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.11 }}
          onClick={() => onNavigate('party')}
          className="rounded-2xl bg-gradient-to-r from-[#FDF2F2] via-[#FCE8E8] to-[#FAE2E2] p-3.5 border border-red-100 shadow-xs flex items-center justify-between cursor-pointer group"
        >
          <View className="flex items-center gap-2.5 min-w-0">
            <View className="w-10 h-10 rounded-xl bg-[#C81E1E] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Flame className="w-5 h-5" />
            </View>
            <View className="min-w-0">
              <Text className="font-serif-title text-[15px] font-bold text-[#991B1B] block truncate">
                宁波市徐州商会党建专题
              </Text>
              <Text className="text-[11px] text-slate-600 block truncate">
                党建引领发展 · 专题导语、图集与党建文章
              </Text>
            </View>
          </View>
          <span className="px-3 py-1.5 rounded-full bg-[#C81E1E] text-white text-[11.5px] font-semibold flex items-center gap-0.5 shrink-0 whitespace-nowrap">
            进入专题
            <ChevronRight className="w-3.5 h-3.5" />
          </span>
        </motion.div>

        {/* Refresh Footer */}
        <View className="flex justify-center pt-1">
          <button
            type="button"
            onClick={fetchHomeData}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11.5px] text-slate-400 hover:text-[#154A96] transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <Text>刷新实时数据</Text>
          </button>
        </View>
      </View>
    </View>
  );
};
