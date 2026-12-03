import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Search, Crown, ChevronRight, Building2, Phone, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import { View, Text, Input } from '../../taro';
import { CommonHeader } from '../CommonHeader';
import {
  getMemberArchitecture,
  MemberPositionNode,
  MemberPerson,
} from '../../services/chamberApi';
import { EmptyStateCard, ErrorRetryCard, ResilientImage } from '../ApiStateViews';

interface MemberDirectoryPageProps {
  initialPosition?: string;
  onSelectPerson: (person: MemberPerson) => void;
  onBack?: () => void;
}

function flattenPositions(
  nodes: MemberPositionNode[]
): { positionNames: string[]; persons: MemberPerson[] } {
  const positionNames: string[] = [];
  const personMap = new Map<number, MemberPerson>();

  const walk = (list: MemberPositionNode[]) => {
    for (const node of list) {
      if (node.position_name && !positionNames.includes(node.position_name)) {
        positionNames.push(node.position_name);
      }
      for (const m of node.members || []) {
        if (!personMap.has(m.member_profile_id)) {
          personMap.set(m.member_profile_id, m);
        }
      }
      if (node.children && node.children.length > 0) {
        walk(node.children);
      }
    }
  };

  walk(nodes);
  return { positionNames, persons: Array.from(personMap.values()) };
}

export const MemberDirectoryPage: React.FC<MemberDirectoryPageProps> = ({
  initialPosition = '全部',
  onSelectPerson,
  onBack,
}) => {
  const [searchKeyword, setSearchKeyword] = useState('');
  const [selectedPosition, setSelectedPosition] = useState(initialPosition || '全部');
  const [positions, setPositions] = useState<string[]>([]);
  const [allPersons, setAllPersons] = useState<MemberPerson[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setSelectedPosition(initialPosition || '全部');
  }, [initialPosition]);

  const fetchDirectory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getMemberArchitecture();
      const flattened = flattenPositions(res.data?.positions || []);
      setPositions(flattened.positionNames);
      setAllPersons(flattened.persons);
    } catch (err) {
      setError(err instanceof Error ? err.message : '会员名录加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDirectory();
  }, [fetchDirectory]);

  const filteredPersons = useMemo(() => {
    const kw = searchKeyword.trim().toLowerCase();
    return allPersons.filter((p) => {
      const matchPos = selectedPosition === '全部' || p.position_name === selectedPosition;
      const matchKw =
        !kw ||
        p.real_name.toLowerCase().includes(kw) ||
        (p.company_name || '').toLowerCase().includes(kw) ||
        (p.job_title || '').toLowerCase().includes(kw) ||
        (p.position_name || '').toLowerCase().includes(kw);
      return matchPos && matchKw;
    });
  }, [allPersons, selectedPosition, searchKeyword]);

  return (
    <View className="w-full pb-6 bg-[#EEF3FA]">
      <CommonHeader
        titleLines={['会员名录']}
        subtitle="查看已发布商会会员人物档案"
        verticalPoem={['两汉文化发源地', '千年彭城']}
        showBack={Boolean(onBack)}
        onBack={onBack}
      >
        <View className="w-full bg-white/95 backdrop-blur-md rounded-full p-1 pl-3.5 flex items-center justify-between shadow-[0_4px_16px_rgba(15,41,82,0.08)] border border-white">
          <Search className="w-4 h-4 text-slate-400 shrink-0 mr-2" />
          <Input
            type="text"
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            placeholder="搜索会员姓名、企业名称或职务"
            className="flex-1 bg-transparent text-[13px] text-slate-800 placeholder:text-slate-400 focus:outline-none min-w-0"
          />
          {searchKeyword && (
            <button
              type="button"
              onClick={() => setSearchKeyword('')}
              className="px-3 py-1 text-[12px] text-slate-400 hover:text-slate-600"
            >
              清空
            </button>
          )}
        </View>
      </CommonHeader>

      <View className="px-3 -mt-2 relative z-20 flex flex-col gap-2.5">
        {/* Scrollable Position Filter Tabs derived strictly from API positions */}
        <View className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          <button
            type="button"
            onClick={() => setSelectedPosition('全部')}
            className={`py-1.5 px-3 rounded-full text-[11.5px] font-medium transition whitespace-nowrap shrink-0 ${
              selectedPosition === '全部'
                ? 'bg-[#154A96] text-white shadow-xs font-semibold'
                : 'bg-white/90 text-slate-700 hover:bg-white'
            }`}
          >
            全部 ({allPersons.length})
          </button>
          {positions.map((posName) => {
            const count = allPersons.filter((p) => p.position_name === posName).length;
            const active = selectedPosition === posName;
            return (
              <button
                key={posName}
                type="button"
                onClick={() => setSelectedPosition(posName)}
                className={`py-1.5 px-3 rounded-full text-[11.5px] font-medium transition whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#154A96] text-white shadow-xs font-semibold'
                    : 'bg-white/90 text-slate-700 hover:bg-white'
                }`}
              >
                {posName} ({count})
              </button>
            );
          })}
        </View>

        <View className="flex items-center justify-between px-1 text-[12px] text-slate-500">
          <Text>
            共 <strong className="text-slate-800 font-mono-num">{filteredPersons.length}</strong> 位已发布会员
          </Text>
        </View>

        {loading ? (
          <View className="bg-white rounded-2xl p-8 flex flex-col items-center justify-center gap-2 text-slate-400 text-[12.5px]">
            <Loader2 className="w-5 h-5 animate-spin text-[#154A96]" />
            <Text>正在加载会员名录...</Text>
          </View>
        ) : error ? (
          <ErrorRetryCard message={error} onRetry={fetchDirectory} />
        ) : filteredPersons.length === 0 ? (
          <EmptyStateCard
            title="暂无符合条件的会员"
            description="请切换职务筛选或清空关键词后重新查看。"
            actionLabel="查看全部"
            onAction={() => {
              setSelectedPosition('全部');
              setSearchKeyword('');
            }}
          />
        ) : (
          <View className="flex flex-col gap-2.5">
            {filteredPersons.map((person, index) => (
              <motion.div
                key={person.member_profile_id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16, delay: Math.min(index * 0.025, 0.2) }}
                onClick={() => onSelectPerson(person)}
                className="bg-white rounded-2xl p-3 shadow-[0_2px_12px_rgba(15,41,82,0.04)] border border-white hover:border-blue-200 transition flex items-center gap-3 cursor-pointer group"
              >
                <View className="w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-slate-200">
                  <ResilientImage
                    src={person.avatar}
                    alt={person.real_name}
                    className="w-full h-full group-hover:scale-105 transition-transform"
                  />
                </View>

                <View className="flex-1 min-w-0">
                  <View className="flex items-center gap-2 flex-wrap">
                    <Text className="text-[15px] font-bold text-slate-900">
                      {person.real_name}
                    </Text>
                    {person.position_name && (
                      <span className="px-1.5 py-0.5 rounded bg-[#FDF1D6] text-[#9A6418] text-[10px] font-semibold inline-flex items-center gap-0.5">
                        <Crown className="w-2.5 h-2.5 text-[#D99B43] fill-[#EAB664]" />
                        {person.position_name}
                      </span>
                    )}
                  </View>

                  <View className="mt-1 flex items-center gap-1 text-[11.5px] text-slate-600">
                    <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                    <Text className="truncate">
                      {person.company_name}
                      {person.job_title ? ` · ${person.job_title}` : ''}
                    </Text>
                  </View>

                  {person.contact_mobile && (
                    <View className="mt-1 flex items-center gap-1 text-[11px] text-emerald-700 font-mono">
                      <Phone className="w-3 h-3 shrink-0" />
                      <Text>{person.contact_mobile}</Text>
                    </View>
                  )}
                </View>

                <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
              </motion.div>
            ))}
          </View>
        )}
      </View>
    </View>
  );
};
