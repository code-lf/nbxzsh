import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  ChevronRight,
  MapPin,
  Phone,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { motion } from 'motion/react';
import { View, Text, Input } from '../../taro';
import { CommonHeader } from '../CommonHeader';
import {
  listMemberCompanies,
  MemberCompanyCard,
  MemberCompanyFilters,
} from '../../services/chamberApi';
import { EmptyStateCard, ErrorRetryCard, ResilientImage } from '../ApiStateViews';

interface EnterprisesPageProps {
  initialKeyword?: string;
  onSelectCompany: (company: MemberCompanyCard) => void;
}

export const EnterprisesPage: React.FC<EnterprisesPageProps> = ({
  initialKeyword = '',
  onSelectCompany,
}) => {
  const [keywordInput, setKeywordInput] = useState(initialKeyword);
  const [appliedKeyword, setAppliedKeyword] = useState(initialKeyword);
  const [selectedIndustry, setSelectedIndustry] = useState('');
  const [selectedProvince, setSelectedProvince] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('');

  const [companies, setCompanies] = useState<MemberCompanyCard[]>([]);
  const [filters, setFilters] = useState<MemberCompanyFilters>({
    industries: [],
    provinces: [],
    cities: [],
    districts: [],
  });
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setKeywordInput(initialKeyword);
    setAppliedKeyword(initialKeyword);
  }, [initialKeyword]);

  const fetchCompanies = useCallback(
    async (targetPage: number, append: boolean) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError('');
      try {
        const res = await listMemberCompanies({
          page: targetPage,
          limit: 12,
          keyword: appliedKeyword || undefined,
          industry: selectedIndustry || undefined,
          province: selectedProvince || undefined,
          city: selectedCity || undefined,
          district: selectedDistrict || undefined,
        });
        const data = res.data;
        setCompanies((prev) => (append ? [...prev, ...(data.data || [])] : data.data || []));
        setTotal(data.total || 0);
        setPage(data.current_page || targetPage);
        setLastPage(data.last_page || 1);
        if (data.filters) {
          setFilters({
            industries: data.filters.industries || [],
            provinces: data.filters.provinces || [],
            cities: data.filters.cities || [],
            districts: data.filters.districts || [],
          });
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : '会员企业加载失败');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [appliedKeyword, selectedIndustry, selectedProvince, selectedCity, selectedDistrict]
  );

  useEffect(() => {
    fetchCompanies(1, false);
  }, [fetchCompanies]);

  const handleResetFilters = () => {
    setKeywordInput('');
    setAppliedKeyword('');
    setSelectedIndustry('');
    setSelectedProvince('');
    setSelectedCity('');
    setSelectedDistrict('');
  };

  const hasActiveFilter = Boolean(
    appliedKeyword || selectedIndustry || selectedProvince || selectedCity || selectedDistrict
  );

  return (
    <View className="w-full pb-6 bg-[#EEF3FA]">
      <CommonHeader
        titleLines={['会员企业']}
        subtitle="已发布会员企业资料与荣誉展示"
        verticalPoem={['两汉文化发源地', '千年彭城']}
      >
        <View className="w-full bg-white/95 backdrop-blur-md rounded-full p-1 pl-3.5 flex items-center justify-between shadow-[0_4px_16px_rgba(15,41,82,0.08)] border border-white">
          <Search className="w-4 h-4 text-slate-400 shrink-0 mr-2" />
          <Input
            type="text"
            value={keywordInput}
            onChange={(e) => setKeywordInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') setAppliedKeyword(keywordInput.trim());
            }}
            placeholder="搜索企业名称、主营业务或关键词"
            className="flex-1 bg-transparent text-[13px] text-slate-800 placeholder:text-slate-400 focus:outline-none min-w-0"
          />
          <button
            type="button"
            onClick={() => setAppliedKeyword(keywordInput.trim())}
            className="px-4 sm:px-5 py-1.5 min-h-[34px] rounded-full bg-[#154A96] hover:bg-[#103B79] active:scale-95 text-white text-[13px] font-medium transition shrink-0 shadow-xs"
          >
            搜索
          </button>
        </View>
      </CommonHeader>

      <View className="px-3 -mt-2 relative z-20 flex flex-col gap-2.5">
        {/* Dynamic Industry Filter from API filters.industries */}
        {filters.industries.length > 0 && (
          <View className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            <button
              type="button"
              onClick={() => setSelectedIndustry('')}
              className={`px-3 py-1.5 rounded-full text-[11.5px] font-medium transition whitespace-nowrap shrink-0 ${
                !selectedIndustry
                  ? 'bg-[#154A96] text-white font-semibold shadow-2xs'
                  : 'bg-white/90 text-slate-700 hover:bg-white'
              }`}
            >
              全部行业
            </button>
            {filters.industries.map((ind) => {
              const active = selectedIndustry === ind;
              return (
                <button
                  key={ind}
                  type="button"
                  onClick={() => setSelectedIndustry(active ? '' : ind)}
                  className={`px-3 py-1.5 rounded-full text-[11.5px] font-medium transition whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#154A96] text-white font-semibold shadow-2xs'
                      : 'bg-white/90 text-slate-700 hover:bg-white'
                  }`}
                >
                  {ind}
                </button>
              );
            })}
          </View>
        )}

        {/* Dynamic Region Filters (Province / City / District) */}
        {(filters.cities.length > 0 || filters.districts.length > 0 || filters.provinces.length > 0) && (
          <View className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            <button
              type="button"
              onClick={() => {
                setSelectedProvince('');
                setSelectedCity('');
                setSelectedDistrict('');
              }}
              className={`px-3 py-1 rounded-full text-[11px] font-medium transition whitespace-nowrap shrink-0 ${
                !selectedProvince && !selectedCity && !selectedDistrict
                  ? 'bg-[#D6E6FB] text-[#154A96] font-semibold'
                  : 'bg-white/80 text-slate-600'
              }`}
            >
              全部地区
            </button>

            {filters.cities.map((c) => {
              const active = selectedCity === c;
              return (
                <button
                  key={`city-${c}`}
                  type="button"
                  onClick={() => {
                    setSelectedCity(active ? '' : c);
                    setSelectedDistrict('');
                  }}
                  className={`px-3 py-1 rounded-full text-[11px] font-medium transition whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#D6E6FB] text-[#154A96] font-semibold'
                      : 'bg-white/80 text-slate-600'
                  }`}
                >
                  {c}
                </button>
              );
            })}

            {filters.districts.map((d) => {
              const active = selectedDistrict === d;
              return (
                <button
                  key={`dist-${d}`}
                  type="button"
                  onClick={() => setSelectedDistrict(active ? '' : d)}
                  className={`px-3 py-1 rounded-full text-[11px] font-medium transition whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#D6E6FB] text-[#154A96] font-semibold'
                      : 'bg-white/80 text-slate-600'
                  }`}
                >
                  {d}
                </button>
              );
            })}
          </View>
        )}

        {/* Result Summary Bar */}
        <View className="flex items-center justify-between px-1 text-[12px] text-slate-500">
          <Text>
            共 <strong className="text-slate-800 font-mono-num">{total}</strong> 家已发布企业
          </Text>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="flex items-center gap-1 text-[#154A96] font-medium"
            >
              <RotateCcw className="w-3 h-3" />
              <Text>重置筛选</Text>
            </button>
          )}
        </View>

        {/* Loading / Error / Empty / Data List */}
        {loading ? (
          <View className="bg-white rounded-2xl p-8 flex flex-col items-center justify-center gap-2 text-slate-400 text-[12.5px]">
            <Loader2 className="w-5 h-5 animate-spin text-[#154A96]" />
            <Text>正在加载会员企业列表...</Text>
          </View>
        ) : error ? (
          <ErrorRetryCard message={error} onRetry={() => fetchCompanies(1, false)} />
        ) : companies.length === 0 ? (
          <EmptyStateCard
            title="未找到匹配的会员企业"
            description="请尝试调整搜索关键词、行业或地区筛选条件。"
            actionLabel={hasActiveFilter ? '重置筛选条件' : '重新刷新'}
            onAction={hasActiveFilter ? handleResetFilters : () => fetchCompanies(1, false)}
          />
        ) : (
          <View className="flex flex-col gap-2.5">
            {companies.map((comp, idx) => {
              const regionText = [comp.province, comp.city, comp.district]
                .filter(Boolean)
                .join(' · ');
              return (
                <motion.div
                  key={comp.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, delay: Math.min(idx * 0.025, 0.2) }}
                  onClick={() => onSelectCompany(comp)}
                  className="bg-white rounded-2xl p-3 shadow-[0_2px_12px_rgba(15,41,82,0.04)] border border-white hover:border-blue-200 transition cursor-pointer group"
                >
                  <View className="flex items-start gap-3">
                    <View className="w-16 h-16 rounded-xl overflow-hidden bg-slate-50 border border-slate-100 shrink-0">
                      <ResilientImage
                        src={comp.company_logo}
                        alt={comp.company_name}
                        className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                      />
                    </View>

                    <View className="flex-1 min-w-0">
                      <View className="flex items-center justify-between gap-2">
                        <Text className="text-[14.5px] font-bold text-[#0D2346] truncate group-hover:text-[#154A96] transition">
                          {comp.company_name}
                        </Text>
                        <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
                      </View>

                      <View className="mt-1 flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                        {comp.industry && (
                          <Text className="text-[#154A96] font-medium">{comp.industry}</Text>
                        )}
                        {comp.is_recommend === 1 && (
                          <>
                            <Text aria-hidden="true">·</Text>
                            <Text className="text-[#9A6418] font-semibold">推荐企业</Text>
                          </>
                        )}
                        {regionText && (
                          <>
                            <Text aria-hidden="true">·</Text>
                            <View className="inline-flex items-center gap-0.5">
                              <MapPin className="w-3 h-3 text-slate-400" />
                              <Text>{regionText}</Text>
                            </View>
                          </>
                        )}
                      </View>

                      {comp.company_intro && (
                        <Text className="mt-1.5 text-[11.5px] text-slate-600 line-clamp-2 leading-relaxed block">
                          {comp.company_intro}
                        </Text>
                      )}

                      {comp.is_contact_public === 1 && comp.public_contact_mobile && (
                        <View className="mt-1.5 flex items-center gap-1.5 text-[11px] text-emerald-700">
                          <Phone className="w-3 h-3 shrink-0" />
                          <Text className="truncate">
                            {comp.public_contact_name ? `${comp.public_contact_name} · ` : ''}
                            {comp.public_contact_mobile}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                </motion.div>
              );
            })}

            {/* Pagination Control */}
            <View className="pt-2 flex justify-center">
              {page < lastPage ? (
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => fetchCompanies(page + 1, true)}
                  className="px-5 py-2 min-h-[40px] rounded-full bg-white border border-blue-100 text-[#154A96] text-[12px] font-semibold shadow-2xs flex items-center gap-1.5 disabled:opacity-60"
                >
                  {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <Text>{loadingMore ? '加载中...' : `加载更多 (${companies.length}/${total})`}</Text>
                </button>
              ) : (
                <Text className="text-[11.5px] text-slate-400">
                  已显示全部 {total} 家已发布企业
                </Text>
              )}
            </View>
          </View>
        )}
      </View>
    </View>
  );
};
