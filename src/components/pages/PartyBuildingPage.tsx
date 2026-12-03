import React, { useState, useEffect, useCallback } from 'react';
import {
  ChevronLeft,
  Flame,
  Clock,
  Search,
  Loader2,
  Image as ImageIcon,
  RotateCcw,
} from 'lucide-react';
import { motion } from 'motion/react';
import { View, Text, Input } from '../../taro';
import {
  getPartyTopic,
  listPartyArticles,
  PartyTopic,
  ContentArticleCard,
} from '../../services/chamberApi';
import { formatUnixDate } from '../../utils/format';
import {
  EmptyStateCard,
  ErrorRetryCard,
  ResilientImage,
  SafeRichText,
} from '../ApiStateViews';

interface PartyBuildingPageProps {
  onSelectPartyArticle: (article: ContentArticleCard) => void;
  onBack: () => void;
}

export const PartyBuildingPage: React.FC<PartyBuildingPageProps> = ({
  onSelectPartyArticle,
  onBack,
}) => {
  const [topic, setTopic] = useState<PartyTopic | null>(null);
  const [topicLoading, setTopicLoading] = useState(true);
  const [topicError, setTopicError] = useState('');

  const [articles, setArticles] = useState<ContentArticleCard[]>([]);
  const [articlesLoading, setArticlesLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [articlesError, setArticlesError] = useState('');

  const [keywordInput, setKeywordInput] = useState('');
  const [appliedKeyword, setAppliedKeyword] = useState('');
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);

  const fetchTopic = useCallback(async () => {
    setTopicLoading(true);
    setTopicError('');
    try {
      const res = await getPartyTopic();
      const data = res.data;
      // Backend returns {} when no published party topic exists
      if (data && (data.id || data.title || data.intro_content)) {
        setTopic(data);
      } else {
        setTopic(null);
      }
    } catch (err) {
      setTopicError(err instanceof Error ? err.message : '党建专题加载失败');
    } finally {
      setTopicLoading(false);
    }
  }, []);

  const fetchPartyArticles = useCallback(
    async (targetPage: number, append: boolean) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setArticlesLoading(true);
      }
      setArticlesError('');
      try {
        const res = await listPartyArticles({
          page: targetPage,
          limit: 10,
          keyword: appliedKeyword || undefined,
        });
        const payload = res.data;
        const rows = Array.isArray(payload.data) ? payload.data : [];
        setArticles((prev) => (append ? [...prev, ...rows] : rows));
        setPage(payload.current_page || targetPage);
        setLastPage(payload.last_page || 1);
        setTotal(payload.total || 0);
      } catch (err) {
        setArticlesError(err instanceof Error ? err.message : '党建文章加载失败');
      } finally {
        setArticlesLoading(false);
        setLoadingMore(false);
      }
    },
    [appliedKeyword]
  );

  useEffect(() => {
    fetchTopic();
  }, [fetchTopic]);

  useEffect(() => {
    fetchPartyArticles(1, false);
  }, [fetchPartyArticles]);

  const handleSearch = () => {
    setAppliedKeyword(keywordInput.trim());
  };

  return (
    <View className="w-full pb-8 bg-[#FDF6F6] min-h-screen">
      {/* Red Party Building Top Header */}
      <View className="bg-gradient-to-br from-[#991B1B] via-[#B91C1C] to-[#C81E1E] text-white px-3.5 pt-4 pb-5 relative overflow-hidden">
        <View className="flex items-center justify-between relative z-10">
          <button
            type="button"
            onClick={onBack}
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition"
            aria-label="返回"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <View className="flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-amber-200" />
            <Text className="font-serif-title text-[16px] font-bold tracking-wide">
              商会党建专题
            </Text>
          </View>
          <View className="w-9" />
        </View>

        <View className="mt-4 relative z-10">
          <Text className="font-serif-title text-[21px] font-bold leading-snug block">
            {topic?.title || '党建引领商会高质量发展'}
          </Text>
          <Text className="mt-1 text-[12px] text-red-100/90 block">
            {topic?.subtitle || '宁波市徐州商会党支部 · 红色引擎 · 凝聚乡情'}
          </Text>
        </View>

        {/* Search Party Articles */}
        <View className="mt-4 bg-white/95 rounded-full p-1 pl-3.5 flex items-center justify-between shadow-sm relative z-10">
          <Search className="w-4 h-4 text-slate-400 shrink-0 mr-2" />
          <Input
            type="text"
            value={keywordInput}
            onChange={(e) => setKeywordInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSearch();
            }}
            placeholder="搜索党建专题文章"
            className="flex-1 bg-transparent text-[13px] text-slate-800 placeholder:text-slate-400 focus:outline-none min-w-0"
          />
          <button
            type="button"
            onClick={handleSearch}
            className="px-4 py-1.5 min-h-[34px] rounded-full bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[12.5px] font-semibold transition shrink-0"
          >
            搜索
          </button>
        </View>
      </View>

      <View className="px-3 mt-3 flex flex-col gap-3">
        {/* Topic Detail Card */}
        {topicLoading ? (
          <View className="bg-white rounded-2xl py-8 flex items-center justify-center gap-2 text-slate-400 text-[12px] border border-red-100">
            <Loader2 className="w-4 h-4 animate-spin text-[#B91C1C]" />
            <Text>正在加载党建专题信息...</Text>
          </View>
        ) : topicError ? (
          <ErrorRetryCard message={topicError} onRetry={fetchTopic} />
        ) : !topic ? (
          <EmptyStateCard
            title="党建专题筹备中"
            description="商会暂未发布公开的党建专题介绍，您可以浏览下方党建文章或稍后再来。"
          />
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-2xl overflow-hidden shadow-xs border border-red-100/90"
          >
            {topic.cover_image && (
              <View className="h-44 w-full bg-red-50">
                <ResilientImage
                  src={topic.cover_image}
                  alt={topic.title || '党建专题封面'}
                  className="w-full h-full"
                />
              </View>
            )}
            <View className="p-4">
              <View className="flex items-center gap-1.5 mb-2">
                <span className="w-1 h-4 rounded-full bg-[#C81E1E]" />
                <Text className="font-serif-title text-[15px] font-bold text-[#7F1D1D]">
                  专题导语
                </Text>
              </View>
              <SafeRichText
                html={topic.intro_content}
                emptyText="暂无专题导语内容"
              />

              {/* Gallery Images */}
              {topic.gallery_images && topic.gallery_images.length > 0 && (
                <View className="mt-4 pt-3.5 border-t border-red-50">
                  <View className="flex items-center gap-1.5 mb-2">
                    <ImageIcon className="w-4 h-4 text-[#C81E1E]" />
                    <Text className="text-[13px] font-bold text-[#7F1D1D]">
                      党建风采图集 ({topic.gallery_images.length})
                    </Text>
                  </View>
                  <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                    {topic.gallery_images.map((img, idx) => (
                      <View
                        key={`${img}-${idx}`}
                        className="w-40 h-26 rounded-xl overflow-hidden shrink-0 border border-red-100 bg-red-50"
                      >
                        <ResilientImage
                          src={img}
                          alt={`党建图集 ${idx + 1}`}
                          className="w-full h-full"
                        />
                      </View>
                    ))}
                  </div>
                </View>
              )}
            </View>
          </motion.div>
        )}

        {/* Party Articles List */}
        <View className="bg-white rounded-2xl p-3.5 shadow-xs border border-red-100/80">
          <View className="flex items-center justify-between mb-2.5">
            <View className="flex items-center gap-1.5">
              <span className="w-1 h-4 rounded-full bg-[#C81E1E]" />
              <Text className="font-serif-title text-[15.5px] font-bold text-[#7F1D1D]">
                党建学习与动态
              </Text>
              {total > 0 && (
                <Text className="text-[11px] text-slate-400 font-mono-num">
                  ({total})
                </Text>
              )}
            </View>
            {appliedKeyword && (
              <button
                type="button"
                onClick={() => {
                  setKeywordInput('');
                  setAppliedKeyword('');
                }}
                className="flex items-center gap-1 text-[11.5px] text-[#B91C1C] font-medium"
              >
                <RotateCcw className="w-3 h-3" />
                <Text>清空搜索</Text>
              </button>
            )}
          </View>

          {articlesLoading ? (
            <View className="py-10 flex flex-col items-center gap-2 text-slate-400 text-[12px]">
              <Loader2 className="w-5 h-5 animate-spin text-[#B91C1C]" />
              <Text>正在加载党建文章...</Text>
            </View>
          ) : articlesError ? (
            <ErrorRetryCard
              message={articlesError}
              onRetry={() => fetchPartyArticles(1, false)}
            />
          ) : articles.length === 0 ? (
            <EmptyStateCard
              title="暂无党建文章"
              description="当前暂未发布相关党建动态文章，请稍后刷新查看。"
            />
          ) : (
            <View className="flex flex-col divide-y divide-red-50">
              {articles.map((article) => (
                <div
                  key={article.id}
                  onClick={() => onSelectPartyArticle(article)}
                  className="py-3 first:pt-1 last:pb-1 flex items-start gap-3 cursor-pointer group"
                >
                  {article.cover_image && (
                    <View className="w-24 h-[68px] rounded-xl overflow-hidden bg-red-50 shrink-0">
                      <ResilientImage
                        src={article.cover_image}
                        alt={article.title}
                        className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                      />
                    </View>
                  )}
                  <View className="flex-1 min-w-0">
                    <Text className="text-[13.5px] font-bold text-slate-900 line-clamp-2 leading-snug group-hover:text-[#B91C1C] transition block">
                      {article.title}
                    </Text>
                    {article.summary && (
                      <Text className="mt-1 text-[11.5px] text-slate-500 line-clamp-1 block">
                        {article.summary}
                      </Text>
                    )}
                    <View className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-400">
                      {article.author && <Text>{article.author}</Text>}
                      <View className="flex items-center gap-1 font-mono-num">
                        <Clock className="w-3 h-3" />
                        <Text>{formatUnixDate(article.publish_time)}</Text>
                      </View>
                    </View>
                  </View>
                </div>
              ))}

              {page < lastPage && (
                <View className="pt-3">
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() => fetchPartyArticles(page + 1, true)}
                    className="w-full min-h-[42px] rounded-xl bg-red-50 hover:bg-red-100/70 text-[#B91C1C] text-[12.5px] font-semibold flex items-center justify-center gap-1.5 transition"
                  >
                    {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
                    <Text>{loadingMore ? '加载中...' : `加载更多 (${articles.length}/${total})`}</Text>
                  </button>
                </View>
              )}
            </View>
          )}
        </View>
      </View>
    </View>
  );
};
