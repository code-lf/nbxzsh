import React, { useState, useEffect, useCallback } from 'react';
import {
  ChevronRight,
  Crown,
  Users,
  Building2,
  Loader2,
  UserPlus,
} from 'lucide-react';
import { motion } from 'motion/react';
import { View, Text } from '../../taro';
import { CommonHeader } from '../CommonHeader';
import {
  getMemberArchitecture,
  MemberArchitectureData,
  MemberPositionNode,
  MemberPerson,
} from '../../services/chamberApi';
import { EmptyStateCard, ErrorRetryCard, ResilientImage } from '../ApiStateViews';

interface OrgStructurePageProps {
  onNavigate: (page: string, param?: string) => void;
  onSelectPerson: (person: MemberPerson) => void;
  onBack?: () => void;
}

function countSubtreeMembers(node: MemberPositionNode): number {
  return (
    (node.members?.length || 0) +
    (node.children || []).reduce((acc, child) => acc + countSubtreeMembers(child), 0)
  );
}

export const OrgStructurePage: React.FC<OrgStructurePageProps> = ({
  onNavigate,
  onSelectPerson,
  onBack,
}) => {
  const [data, setData] = useState<MemberArchitectureData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchArchitecture = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getMemberArchitecture();
      setData(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : '组织架构加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchArchitecture();
  }, [fetchArchitecture]);

  const renderPositionNode = (node: MemberPositionNode, depth = 0) => {
    const totalInBranch = countSubtreeMembers(node);
    const isTop = depth === 0;

    return (
      <View key={node.id} className={depth > 0 ? 'mt-3 pl-3 border-l border-blue-100' : ''}>
        <View className="flex items-center justify-between mb-2">
          <View className="flex items-center gap-1.5">
            {isTop ? (
              <Crown className="w-4 h-4 text-[#D99B43] fill-[#EAB664] shrink-0" />
            ) : (
              <Users className="w-3.5 h-3.5 text-[#154A96] shrink-0" />
            )}
            <Text className="font-serif-title text-[15px] font-bold text-[#0D2346]">
              {node.position_name}
            </Text>
            <Text className="text-[11.5px] text-slate-400 font-mono-num">
              ({totalInBranch}人)
            </Text>
          </View>
          <button
            type="button"
            onClick={() => onNavigate('directory', node.position_name)}
            className="flex items-center gap-0.5 text-[11.5px] text-slate-500 hover:text-[#154A96]"
          >
            <Text>全部</Text>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </View>

        {node.members && node.members.length > 0 ? (
          <View className="flex flex-col gap-2">
            {node.members.map((person) => (
              <div
                key={person.member_profile_id}
                onClick={() => onSelectPerson(person)}
                className="p-2.5 rounded-xl border border-slate-100 bg-[#FAFBFD] hover:border-blue-200 transition cursor-pointer flex items-center gap-3 group"
              >
                <View className="w-12 h-12 rounded-xl overflow-hidden bg-slate-200 shrink-0">
                  <ResilientImage
                    src={person.avatar}
                    alt={person.real_name}
                    className="w-full h-full group-hover:scale-105 transition-transform"
                  />
                </View>

                <View className="flex-1 min-w-0">
                  <View className="flex items-center gap-2 flex-wrap">
                    <Text className="text-[14.5px] font-bold text-slate-900">
                      {person.real_name}
                    </Text>
                    <Text className="text-[11px] font-semibold text-[#9A6418]">
                      {person.position_name}
                    </Text>
                  </View>

                  <View className="mt-0.5 flex items-center gap-1 text-[11.5px] text-slate-600 truncate">
                    <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                    <Text className="truncate">
                      {person.company_name}
                      {person.job_title ? ` · ${person.job_title}` : ''}
                    </Text>
                  </View>

                  {person.profile_intro && (
                    <Text className="mt-1 text-[11px] text-slate-500 line-clamp-1 block">
                      {person.profile_intro}
                    </Text>
                  )}
                </View>

                <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
              </div>
            ))}
          </View>
        ) : (
          (!node.children || node.children.length === 0) && (
            <Text className="text-[11.5px] text-slate-400 block py-1">
              该职务暂未发布公开人物卡片
            </Text>
          )
        )}

        {node.children && node.children.length > 0 && (
          <View className="mt-2">
            {node.children.map((child) => renderPositionNode(child, depth + 1))}
          </View>
        )}
      </View>
    );
  };

  return (
    <View className="w-full pb-6 bg-[#EEF3FA]">
      <CommonHeader
        titleLines={['会员架构']}
        subtitle="商会组织职务树与已发布会员风采"
        verticalPoem={['两汉文化发源地', '千年彭城']}
        showBack={Boolean(onBack)}
        onBack={onBack}
      />

      <View className="px-3 -mt-3 relative z-20 flex flex-col gap-3">
        {loading ? (
          <View className="bg-white rounded-2xl p-8 flex flex-col items-center justify-center gap-2 text-slate-400 text-[12.5px]">
            <Loader2 className="w-5 h-5 animate-spin text-[#154A96]" />
            <Text>正在加载商会组织职务架构...</Text>
          </View>
        ) : error ? (
          <ErrorRetryCard message={error} onRetry={fetchArchitecture} />
        ) : !data || !data.positions || data.positions.length === 0 ? (
          <EmptyStateCard
            title="暂无已发布的组织架构"
            description="后台发布商会职务与有效会员卡片后将在此实时展示。"
            actionLabel="刷新重试"
            onAction={fetchArchitecture}
          />
        ) : (
          <>
            {/* Top Summary Banner */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="bg-white rounded-2xl p-3.5 shadow-[0_4px_20px_rgba(15,41,82,0.04)] flex items-center justify-between gap-3"
            >
              <View>
                <Text className="text-[12px] text-slate-500 block">
                  已发布商会架构成员
                </Text>
                <View className="mt-0.5 flex items-baseline gap-1">
                  <Text className="font-serif-title text-[26px] font-bold text-[#0A2046] tabular-nums leading-none">
                    {data.total_members}
                  </Text>
                  <Text className="text-[12px] text-slate-500">位有效会员</Text>
                </View>
              </View>
              <button
                type="button"
                onClick={() => onNavigate('directory', '全部')}
                className="px-4 py-2 min-h-[40px] rounded-full bg-[#154A96] hover:bg-[#103B79] text-white text-[12px] font-semibold transition flex items-center gap-1 shrink-0"
              >
                <Text>查看会员名录</Text>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </motion.div>

            {/* Position Tree Sections */}
            {data.positions.map((pos) => (
              <motion.div
                key={pos.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="bg-white rounded-2xl p-3.5 shadow-[0_4px_20px_rgba(15,41,82,0.04)]"
              >
                {renderPositionNode(pos, 0)}
              </motion.div>
            ))}
          </>
        )}

        {/* Join Chamber CTA Card -> Navigates to real MembershipApplicationPage */}
        <div
          onClick={() => onNavigate('membership-apply')}
          className="rounded-2xl bg-gradient-to-r from-[#DCE9FA] via-[#E5EFFC] to-[#D4E4FA] p-3.5 flex items-center justify-between gap-3 cursor-pointer border border-white/80 shadow-xs"
        >
          <View className="flex items-center gap-2.5 min-w-0">
            <View className="w-10 h-10 rounded-xl bg-white text-[#154A96] flex items-center justify-center shrink-0 shadow-2xs">
              <UserPlus className="w-5 h-5" />
            </View>
            <View className="min-w-0">
              <Text className="text-[14.5px] font-bold text-[#0D2346] block truncate">
                申请加入宁波市徐州商会
              </Text>
              <Text className="text-[11px] text-[#3B5987] block truncate">
                凭有效邀请码在线提交入会资料
              </Text>
            </View>
          </View>
          <span className="px-3.5 py-2 rounded-full bg-[#154A96] text-white text-[12px] font-semibold shrink-0 whitespace-nowrap">
            申请入会
          </span>
        </div>
      </View>
    </View>
  );
};
