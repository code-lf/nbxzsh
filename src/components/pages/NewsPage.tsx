import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Clock,
  ChevronRight,
  Flame,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { motion } from 'motion/react';
import { View, Text, Input } from '../../taro';
import { CommonHeader } from '../CommonHeader';
import {
  getContentCategories,
  listContentArticles,
  ContentCategory,
  ContentArticleCard,
} from '../../services/chamberApi';
import { formatUnixDate } from '../../utils/format';
import { EmptyStateCard, ErrorRetryCard, ResilientImage } from '../ApiStateViews';

interface NewsPageProps {
  onSelectArticle: (article: ContentArticleCard) => void;
  onNavigateParty: () => void;
}

export const NewsPage: React.FC<NewsPageProps> = ({
  onSelectArticle,
  onNavigateParty,
}) => {
  const [categories, setCategories] = useState<ContentCategory[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | undefined>(undefined);
  const [keywordInput, setKeywordInput] = useState('');
  const [appliedKeyword, setAppliedKeyword] = useState('');

  const [articles, setArticles] = useState<ContentArticleCard[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  // Load categories once
  useEffect(() => {
    let active = true;
    getContentCategories()
      .then((res) => {
        if (active && Array.isArray(res.data)) {
          setCategories(res.data);
        }
      })
      .catch(() => {
        // Categories may also come back inside listContentArticles response
      });
    return () => {
      active = false;
    };
  }, []);

  const fetchArticles = useCallback(
    async (targetPage: number, append: boolean) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError('');

      try {
        const res = await listContentArticles({
          page: targetPage,
          limit: 10,
          category_id: selectedCategoryId,
          keyword: appliedKeyword || undefined,
        });
        const payload = res.data;
        const rows = Array.isArray(payload.data) ? payload.data : [];
        setArticles((prev) => (append ? [...prev, ...rows] : rows));
        setPage(payload.current_page || targetPage);
        setLastPage(payload.last_page || 1);
        setTotal(payload.total || 0);
        if (payload.categories && payload.categories.length > 0 && categories.length === 0) {
          setCategories(payload.categories);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : '商会资讯加载失败');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [selectedCategoryId, appliedKeyword, categories.length]
  );

  useEffect(() => {
    fetchArticles(1, false);
  }, [fetchArticles]);

  const handleSearch = () => {
    setAppliedKeyword(keywordInput.trim());
  };

  const handleReset = () => {
    setKeywordInput('');
    setAppliedKeyword('');
    setSelectedCategoryId(undefined);
  };

  return (
    <View className="w-full pb-6 bg-[#EEF3FA] min-h-screen">
      <CommonHeader
        titleLines={['商会资讯中心']}
        subtitle="新闻动态 · 政策传达 · 党建专题"
        verticalPoem={['两汉文化发源地', '千年彭城']}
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
            placeholder="搜索资讯标题、摘要或关键词"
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
        {/* Party Building Entry Banner */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onNavigateParty}
          className="rounded-2xl bg-gradient-to-r from-[#B91C1C] via-[#C81E1E] to-[#991B1B] p-3.5 text-white shadow-sm flex items-center justify-between cursor-pointer active:scale-[0.99] transition"
        >
          <View className="flex items-center gap-2.5 min-w-0">
            <View className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5 text-amber-200" />
            </View>
            <View className="min-w-0">
              <Text className="font-serif-title text-[15px] font-bold block truncate">
                商会党建专题专栏
              </Text>
              <Text className="text-[11px] text-red-100/90 block truncate">
                党建引领 · 专题导语、图集与党建动态文章
              </Text>
            </View>
          </View>
          <span className="px-2.5 py-1 rounded-full bg-white text-[#B91C1C] text-[11px] font-bold flex items-center gap-0.5 shrink-0">
            进入
            <ChevronRight className="w-3.5 h-3.5" />
          </span>
        </motion.div>

        {/* Category Filter Tabs (Dynamic from GET /chamber/content/categories) */}
        <View className="bg-white rounded-2xl p-2.5 shadow-[0_4px_20px_rgba(15,41,82,0.04)]">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedCategoryId(undefined)}
              className={`px-3.5 py-1.5 min-h-[34px] rounded-xl text-[12px] font-semibold transition whitespace-nowrap shrink-0 ${
                selectedCategoryId === undefined
                  ? 'bg-[#154A96] text-white shadow-xs'
                  : 'bg-[#F3F7FD] text-slate-600 hover:bg-[#E7F0FC]'
              }`}
            >
              全部资讯
            </button>
            {categories.map((cat) => {
              const active = selectedCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`px-3.5 py-1.5 min-h-[34px] rounded-xl text-[12px] font-semibold transition whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#154A96] text-white shadow-xs'
                      : 'bg-[#F3F7FD] text-slate-600 hover:bg-[#E7F0FC]'
                  }`}
                >
                  {cat.category_name}
                </button>
              );
            })}
          </div>
          {(appliedKeyword || selectedCategoryId !== undefined) && (
            <View className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[11.5px] text-slate-500">
              <Text>共找到 {total} 篇已发布资讯</Text>
              <button
                type="button"
                onClick={handleReset}
                className="flex items-center gap-1 text-[#154A96] font-medium"
              >
                <RotateCcw className="w-3 h-3" />
                <Text>重置筛选</Text>
              </button>
            </View>
          )}
        </View>

        {/* Article List */}
        {loading ? (
          <View className="bg-white rounded-2xl py-12 flex flex-col items-center gap-2 text-slate-400 text-[12.5px] shadow-[0_4px_20px_rgba(15,41,82,0.04)]">
            <Loader2 className="w-5 h-5 animate-spin text-[#154A96]" />
            <Text>正在加载商会资讯...</Text>
          </View>
        ) : error ? (
          <ErrorRetryCard message={error} onRetry={() => fetchArticles(1, false)} />
        ) : articles.length === 0 ? (
          <EmptyStateCard
            title="暂无符合条件的资讯"
            description="当前栏目或搜索条件下暂无已发布的公开资讯文章。"
            actionLabel={appliedKeyword || selectedCategoryId ? '查看全部资讯' : '重新刷新'}
            onAction={
              appliedKeyword || selectedCategoryId
                ? handleReset
                : () => fetchArticles(1, false)
            }
          />
        ) : (
          <View className="flex flex-col gap-2.5">
            {articles.map((article, idx) => (
              <motion.div
                key={article.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, delay: Math.min(idx * 0.03, 0.18) }}
                onClick={() => onSelectArticle(article)}
                className="bg-white rounded-2xl p-3 shadow-[0_4px_20px_rgba(15,41,82,0.04)] border border-slate-100/80 hover:border-blue-200 transition cursor-pointer flex items-start gap-3 group"
              >
                <View className="w-[104px] h-[78px] rounded-xl overflow-hidden bg-slate-100 shrink-0 relative">
                  <ResilientImage
                    src={article.cover_image}
                    alt={article.title}
                    fallbackLabel={article.category_name || '资讯'}
                    className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                  />
                  {article.is_recommend === 1 && (
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9.5px] font-bold">
                      推荐
                    </span>
                  )}
                </View>

                <View className="flex-1 min-w-0 flex flex-col justify-between min-h-[78px]">
                  <View>
                    <Text className="text-[14px] font-bold text-[#0D2346] leading-snug line-clamp-2 group-hover:text-[#154A96] transition block">
                      {article.title}
                    </Text>
                    {article.summary && (
                      <Text className="mt-1 text-[11.5px] text-slate-500 line-clamp-1 block">
                        {article.summary}
                      </Text>
                    )}
                  </View>

                  <View className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                    <View className="flex items-center gap-2 min-w-0">
                      {article.category_name && (
                        <Text className="text-[#154A96] font-medium truncate max-w-[100px]">
                          {article.category_name}
                        </Text>
                      )}
                      {article.source_name && (
                        <Text className="truncate max-w-[80px] hidden sm:inline">
                          {article.source_name}
                        </Text>
                      )}
                    </View>
                    <View className="flex items-center gap-1 font-mono-num shrink-0">
                      <Clock className="w-3 h-3" />
                      <Text>{formatUnixDate(article.publish_time)}</Text>
                    </View>
                  </View>
                </View>
              </motion.div>
            ))}

            {/* Pagination Load More */}
            {page < lastPage ? (
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => fetchArticles(page + 1, true)}
                className="w-full min-h-[44px] py-2.5 rounded-2xl bg-white hover:bg-blue-50/70 border border-slate-200/80 text-[12.5px] font-semibold text-[#154A96] flex items-center justify-center gap-1.5 transition"
              >
                {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
                <Text>{loadingMore ? '正在加载更多...' : `加载更多资讯 (${articles.length}/${total})`}</Text>
              </button>
            ) : (
              <Text className="text-center text-[11.5px] text-slate-400 py-2 block">
                已展示全部 {total} 篇资讯
              </Text>
            )}
          </View>
        )}
      </View>
    </View>
  );
};
