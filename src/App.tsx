/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  Home,
  Building2,
  Newspaper,
  User,
  Monitor,
  Smartphone,
  Wifi,
  Columns,
  Code2,
  CheckCircle2,
  Network,
  Users,
  Flame,
  Calendar,
  Briefcase,
  UserPlus,
  HeartHandshake,
  MessageSquarePlus,
  LogIn,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { View, Text, Image } from './taro';
import { ASSETS } from './data/chamberData';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  MemberCompanyCard,
  MemberPerson,
  ContentArticleCard,
  ChamberActivity,
} from './services/chamberApi';
import { SkeletonScreen } from './components/SkeletonViews';
import { HomePage } from './components/pages/HomePage';
import { EnterprisesPage } from './components/pages/EnterprisesPage';
import { OrgStructurePage } from './components/pages/OrgStructurePage';
import { MemberDirectoryPage } from './components/pages/MemberDirectoryPage';
import { NewsPage } from './components/pages/NewsPage';
import { ActivitiesPage } from './components/pages/ActivitiesPage';
import { ActivityDetailPage } from './components/pages/ActivityDetailPage';
import { PartyBuildingPage } from './components/pages/PartyBuildingPage';
import { InvestmentPage } from './components/pages/InvestmentPage';
import { MembershipApplyPage } from './components/pages/MembershipApplyPage';
import { AidPage } from './components/pages/AidPage';
import { FeedbackPage } from './components/pages/FeedbackPage';
import { LoginPage } from './components/pages/LoginPage';
import { ProfilePage } from './components/pages/ProfilePage';
import { BigScreenDashboard } from './components/pages/BigScreenDashboard';
import {
  EnterpriseDetailModal,
  MemberDetailModal,
  ArticleDetailModal,
  TaroExportModal,
} from './components/InteractiveModals';

export type MiniProgramPageKey =
  | 'home'
  | 'enterprises'
  | 'org'
  | 'directory'
  | 'news'
  | 'activities'
  | 'activity-detail'
  | 'party'
  | 'investment'
  | 'membership-apply'
  | 'aid'
  | 'feedback'
  | 'login'
  | 'profile';

export type ViewportDisplayMode = 'responsive-mp' | 'bigscreen' | 'dual';

function AppShell() {
  const { isLoggedIn, isChamberMember } = useAuth();

  // Active Mini-Program page & navigation back history
  const [activePage, setActivePage] = useState<MiniProgramPageKey>('home');
  const [pageHistory, setPageHistory] = useState<MiniProgramPageKey[]>([]);
  const [enterpriseKeyword, setEnterpriseKeyword] = useState<string>('');
  const [directoryPositionFilter, setDirectoryPositionFilter] = useState<string>('全部');
  const [selectedActivityId, setSelectedActivityId] = useState<number | null>(null);
  const [selectedActivityPreview, setSelectedActivityPreview] =
    useState<ChamberActivity | null>(null);

  // Viewport mode: Mini-Program Responsive | PC Big Screen | Dual-Screen Sync
  const [displayMode, setDisplayMode] = useState<ViewportDisplayMode>('responsive-mp');
  const [mpFrameStyle, setMpFrameStyle] = useState<
    'iphone15' | 'iphone-promax' | 'fluid-responsive'
  >('iphone15');

  // Skeleton loading state for weak network simulation
  const [isLoadingSkeleton, setIsLoadingSkeleton] = useState<boolean>(false);
  const [weakNetMode, setWeakNetMode] = useState<boolean>(false);

  // Live API Detail Modals State
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | null>(null);
  const [selectedCompanyPreview, setSelectedCompanyPreview] =
    useState<MemberCompanyCard | null>(null);

  const [selectedPersonId, setSelectedPersonId] = useState<number | null>(null);
  const [selectedPersonPreview, setSelectedPersonPreview] =
    useState<MemberPerson | null>(null);

  const [selectedArticleId, setSelectedArticleId] = useState<number | null>(null);
  const [selectedArticleType, setSelectedArticleType] = useState<'news' | 'party'>('news');
  const [selectedArticlePreview, setSelectedArticlePreview] =
    useState<ContentArticleCard | null>(null);

  const [showTaroExportModal, setShowTaroExportModal] = useState<boolean>(false);

  // Toast Notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  // Listen for auth-required events emitted by AuthProvider
  useEffect(() => {
    const handler = (ev: Event) => {
      const custom = ev as CustomEvent<string>;
      showToast(custom.detail || '登录状态已失效，请重新登录');
      setDisplayMode('responsive-mp');
      setActivePage('login');
    };
    window.addEventListener('chamber:require-login', handler);
    return () => window.removeEventListener('chamber:require-login', handler);
  }, [showToast]);

  // Navigate between Mini-Program pages
  const handleNavigatePage = useCallback(
    (targetPage: string, subParam?: string) => {
      const pageKey = targetPage as MiniProgramPageKey;

      if (pageKey === 'directory') {
        setDirectoryPositionFilter(subParam || '全部');
      }
      if (pageKey === 'enterprises') {
        setEnterpriseKeyword(subParam || '');
      }

      setPageHistory((prev) => {
        if (['home', 'enterprises', 'news', 'profile'].includes(pageKey)) {
          return [];
        }
        return activePage !== pageKey ? [...prev.slice(-8), activePage] : prev;
      });

      if (weakNetMode) {
        setIsLoadingSkeleton(true);
        setTimeout(() => {
          setActivePage(pageKey);
          setIsLoadingSkeleton(false);
        }, 550);
      } else {
        setActivePage(pageKey);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [activePage, weakNetMode]
  );

  // Smart back navigation inside Mini-Program
  const handleBackPage = useCallback(
    (fallbackPage: MiniProgramPageKey = 'home') => {
      if (pageHistory.length > 0) {
        const prev = pageHistory[pageHistory.length - 1];
        setPageHistory((h) => h.slice(0, -1));
        setActivePage(prev);
      } else {
        setActivePage(fallbackPage);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [pageHistory]
  );

  const handleSelectCompany = useCallback((company: MemberCompanyCard) => {
    setSelectedCompanyPreview(company);
    setSelectedCompanyId(company.id);
  }, []);

  const handleSelectCompanyById = useCallback((companyId: number) => {
    setSelectedCompanyPreview(null);
    setSelectedCompanyId(companyId);
  }, []);

  const handleSelectPerson = useCallback((person: MemberPerson) => {
    setSelectedPersonPreview(person);
    setSelectedPersonId(person.member_profile_id);
  }, []);

  const handleSelectNewsArticle = useCallback((article: ContentArticleCard) => {
    setSelectedArticleType('news');
    setSelectedArticlePreview(article);
    setSelectedArticleId(article.id);
  }, []);

  const handleSelectPartyArticle = useCallback((article: ContentArticleCard) => {
    setSelectedArticleType('party');
    setSelectedArticlePreview(article);
    setSelectedArticleId(article.id);
  }, []);

  const handleOpenActivityDetail = useCallback(
    (activityId: number, preview?: ChamberActivity) => {
      setSelectedActivityId(activityId);
      setSelectedActivityPreview(preview || null);
      handleNavigatePage('activity-detail');
    },
    [handleNavigatePage]
  );

  const handleToggleSkeletonDemo = () => {
    if (!isLoadingSkeleton) {
      setWeakNetMode(true);
      setIsLoadingSkeleton(true);
    } else {
      setIsLoadingSkeleton(false);
      setWeakNetMode(false);
    }
  };

  // Bottom 4 Tab Bar Items (Shown ONLY on the 4 root pages)
  const bottomTabs: {
    key: MiniProgramPageKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { key: 'home', label: '首页', icon: Home },
    { key: 'enterprises', label: '会员企业', icon: Building2 },
    { key: 'news', label: '商会资讯', icon: Newspaper },
    { key: 'profile', label: '个人中心', icon: User },
  ];

  const showBottomTabBar =
    activePage === 'home' ||
    activePage === 'enterprises' ||
    activePage === 'news' ||
    activePage === 'profile';

  const allPagesNav: { key: MiniProgramPageKey; label: string }[] = [
    { key: 'home', label: '1. 商会首页' },
    { key: 'enterprises', label: '2. 会员企业' },
    { key: 'news', label: '3. 商会资讯' },
    { key: 'profile', label: '4. 个人中心' },
    { key: 'org', label: '会员架构' },
    { key: 'directory', label: '会员名录' },
    { key: 'activities', label: '活动报名' },
    { key: 'party', label: '党建专题' },
    { key: 'investment', label: '招商服务' },
    { key: 'membership-apply', label: '入会申请' },
    { key: 'aid', label: '困难帮扶' },
    { key: 'feedback', label: '建议反馈' },
    { key: 'login', label: isLoggedIn ? '切换账号' : '会员登录' },
  ];

  const renderMiniProgramContent = () => {
    if (isLoadingSkeleton) {
      return (
        <SkeletonScreen
          pageType={activePage}
          weakNetworkSimulated={weakNetMode}
        />
      );
    }

    switch (activePage) {
      case 'home':
        return (
          <HomePage
            onNavigate={handleNavigatePage}
            onSelectCompany={handleSelectCompany}
            onSelectArticle={handleSelectNewsArticle}
            onSelectActivity={handleOpenActivityDetail}
          />
        );
      case 'enterprises':
        return (
          <EnterprisesPage
            initialKeyword={enterpriseKeyword}
            onSelectCompany={handleSelectCompany}
          />
        );
      case 'org':
        return (
          <OrgStructurePage
            onNavigate={handleNavigatePage}
            onSelectPerson={handleSelectPerson}
            onBack={() => handleBackPage('home')}
          />
        );
      case 'directory':
        return (
          <MemberDirectoryPage
            initialPosition={directoryPositionFilter}
            onSelectPerson={handleSelectPerson}
            onBack={() => handleBackPage('org')}
          />
        );
      case 'news':
        return (
          <NewsPage
            onSelectArticle={handleSelectNewsArticle}
            onNavigateParty={() => handleNavigatePage('party')}
          />
        );
      case 'party':
        return (
          <PartyBuildingPage
            onSelectPartyArticle={handleSelectPartyArticle}
            onBack={() => handleBackPage('news')}
          />
        );
      case 'activities':
        return (
          <ActivitiesPage
            onSelectActivity={handleOpenActivityDetail}
            onBack={() => handleBackPage('home')}
          />
        );
      case 'activity-detail':
        return (
          <ActivityDetailPage
            activityId={selectedActivityId}
            previewActivity={selectedActivityPreview}
            onBack={() => handleBackPage('activities')}
            onShowToast={showToast}
          />
        );
      case 'investment':
        return (
          <InvestmentPage
            onBack={() => handleBackPage('home')}
            onShowToast={showToast}
          />
        );
      case 'membership-apply':
        return (
          <MembershipApplyPage
            onBack={() => handleBackPage('profile')}
            onRequireLogin={() => handleNavigatePage('login')}
            onShowToast={showToast}
          />
        );
      case 'aid':
        return (
          <AidPage
            onBack={() => handleBackPage('profile')}
            onRequireLogin={() => handleNavigatePage('login')}
            onGoMembershipApply={() => handleNavigatePage('membership-apply')}
            onShowToast={showToast}
          />
        );
      case 'feedback':
        return (
          <FeedbackPage
            onBack={() => handleBackPage('profile')}
            onRequireLogin={() => handleNavigatePage('login')}
            onGoMembershipApply={() => handleNavigatePage('membership-apply')}
            onShowToast={showToast}
          />
        );
      case 'login':
        return (
          <LoginPage
            onBack={() => handleBackPage('profile')}
            onSuccess={() => handleBackPage('profile')}
            onShowToast={showToast}
          />
        );
      case 'profile':
        return (
          <ProfilePage
            onNavigate={handleNavigatePage}
            onShowToast={showToast}
          />
        );
      default:
        return null;
    }
  };

  const renderMiniProgramInternalOverlays = () => (
    <>
      <EnterpriseDetailModal
        companyId={selectedCompanyId}
        previewCard={selectedCompanyPreview}
        onClose={() => {
          setSelectedCompanyId(null);
          setSelectedCompanyPreview(null);
        }}
        onShowToast={showToast}
        scope="mini-program"
      />
      <MemberDetailModal
        memberProfileId={selectedPersonId}
        previewPerson={selectedPersonPreview}
        onClose={() => {
          setSelectedPersonId(null);
          setSelectedPersonPreview(null);
        }}
        onOpenCompany={handleSelectCompanyById}
        onShowToast={showToast}
        scope="mini-program"
      />
      <ArticleDetailModal
        articleId={selectedArticleId}
        articleType={selectedArticleType}
        previewArticle={selectedArticlePreview}
        onClose={() => {
          setSelectedArticleId(null);
          setSelectedArticlePreview(null);
        }}
        scope="mini-program"
      />

      {/* Mini-Program Scoped Toast */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="sticky bottom-20 z-50 mx-auto w-[calc(100%-24px)] max-w-[380px] pointer-events-none pb-2"
          >
            <View className="px-3.5 py-2.5 rounded-2xl bg-slate-900/90 backdrop-blur-md text-white text-[12.5px] font-medium shadow-xl flex items-center gap-2 border border-white/15">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <Text className="leading-snug">{toastMessage}</Text>
            </View>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );

  const renderBottomTabBar = () => (
    <nav className="sticky bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/80 px-2 pt-1.5 pb-2">
      <View className="grid grid-cols-4 items-center">
        {bottomTabs.map((tab) => {
          const IconComp = tab.icon;
          const isSelected = activePage === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleNavigatePage(tab.key)}
              className="flex flex-col items-center justify-center py-1 transition active:scale-95"
            >
              <View
                className={`w-7 h-7 rounded-xl flex items-center justify-center transition-colors ${
                  isSelected
                    ? 'bg-[#154A96] text-white shadow-2xs'
                    : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                <IconComp className="w-4 h-4" />
              </View>
              <Text
                className={`text-[11px] mt-0.5 tracking-tight ${
                  isSelected
                    ? 'text-[#154A96] font-bold'
                    : 'text-slate-500 font-medium'
                }`}
              >
                {tab.label}
              </Text>
            </button>
          );
        })}
      </View>
      <View className="w-28 h-1 bg-slate-300/90 rounded-full mx-auto mt-1.5" />
    </nav>
  );

  return (
    <View className="min-h-screen bg-[#E4ECF7] text-slate-800 flex flex-col">
      {/* Top Cross-Platform Switcher Header */}
      <header className="md:sticky md:top-0 z-40 bg-[#0A224E]/95 backdrop-blur-md text-white border-b border-white/10 px-2.5 sm:px-4 lg:px-6 py-1.5 md:py-2 shadow-sm">
        <View className="max-w-[1680px] mx-auto flex items-center justify-between gap-2 md:gap-3">
          <View className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <Image
              src={ASSETS.logoEmblem}
              alt="宁波市徐州商会"
              className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white p-0.5 shrink-0"
            />
            <Text className="font-serif-title text-[13px] sm:text-[15px] md:text-[16px] font-bold tracking-wide text-white whitespace-nowrap truncate">
              宁波市徐州商会
            </Text>
          </View>

          <View className="flex items-center gap-0.5 sm:gap-1 bg-white/10 p-0.5 sm:p-1 rounded-lg sm:rounded-xl shrink-0">
            <button
              type="button"
              onClick={() => setDisplayMode('responsive-mp')}
              className={`px-2 sm:px-3 py-1 rounded-md sm:rounded-lg text-[11px] sm:text-[12px] font-medium flex items-center gap-1 transition whitespace-nowrap ${
                displayMode === 'responsive-mp'
                  ? 'bg-white text-[#0A224E] font-bold shadow-2xs'
                  : 'text-blue-100 hover:bg-white/10'
              }`}
            >
              <Smartphone className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <Text className="hidden sm:inline">微信小程序端</Text>
              <Text className="sm:hidden">小程序</Text>
            </button>

            <button
              type="button"
              onClick={() => setDisplayMode('bigscreen')}
              className={`px-2 sm:px-3 py-1 rounded-md sm:rounded-lg text-[11px] sm:text-[12px] font-medium flex items-center gap-1 transition whitespace-nowrap ${
                displayMode === 'bigscreen'
                  ? 'bg-white text-[#0A224E] font-bold shadow-2xs'
                  : 'text-blue-100 hover:bg-white/10'
              }`}
            >
              <Monitor className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <Text className="hidden sm:inline">PC汇总视图</Text>
              <Text className="sm:hidden">大屏</Text>
            </button>

            <button
              type="button"
              onClick={() => setDisplayMode('dual')}
              className={`hidden xl:flex px-3 py-1 rounded-lg text-[12px] font-medium items-center gap-1.5 transition whitespace-nowrap ${
                displayMode === 'dual'
                  ? 'bg-white text-[#0A224E] font-bold shadow-2xs'
                  : 'text-blue-100 hover:bg-white/10'
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              <Text>双端同屏</Text>
            </button>
          </View>

          <View className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {displayMode === 'responsive-mp' && (
              <button
                type="button"
                onClick={() =>
                  setMpFrameStyle((prev) =>
                    prev === 'iphone15'
                      ? 'iphone-promax'
                      : prev === 'iphone-promax'
                      ? 'fluid-responsive'
                      : 'iphone15'
                  )
                }
                className="hidden md:flex px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11.5px] text-blue-100 items-center gap-1 transition whitespace-nowrap"
              >
                <Text>
                  {mpFrameStyle === 'iphone15'
                    ? '视口: iPhone (390×844)'
                    : mpFrameStyle === 'iphone-promax'
                    ? '视口: Pro Max (430×932)'
                    : '视口: 宽屏自适应'}
                </Text>
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleSkeletonDemo}
              className={`px-2 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-[11.5px] font-medium flex items-center gap-1 transition whitespace-nowrap ${
                isLoadingSkeleton
                  ? 'bg-amber-400 text-slate-950 font-bold shadow-xs'
                  : 'bg-white/10 text-blue-100 hover:bg-white/20'
              }`}
            >
              <Wifi className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <Text className="hidden sm:inline">
                {isLoadingSkeleton ? '关闭骨架屏' : '骨架屏预览'}
              </Text>
              <Text className="sm:hidden">{isLoadingSkeleton ? '关骨架' : '骨架'}</Text>
            </button>

            <button
              type="button"
              onClick={() => setShowTaroExportModal(true)}
              className="flex px-2 sm:px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-[11px] sm:text-[11.5px] text-emerald-100 items-center gap-1 transition whitespace-nowrap"
            >
              <Code2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-300" />
              <Text className="hidden sm:inline">导出小程序</Text>
              <Text className="sm:hidden">导出</Text>
            </button>
          </View>
        </View>

        {/* Sub-Bar: Direct 1-Click Page Switcher (Desktop/Tablet preview only) */}
        {displayMode !== 'bigscreen' && (
          <View className="hidden md:flex max-w-[1680px] mx-auto pt-2 mt-2 border-t border-white/10 items-center gap-1.5 overflow-x-auto no-scrollbar">
            <Text className="text-[11px] text-blue-200/80 mr-1 shrink-0">
              页面直达:
            </Text>
            {allPagesNav.map((p) => {
              const active = activePage === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => handleNavigatePage(p.key)}
                  className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium transition whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#2563EB] text-white font-semibold shadow-2xs'
                      : 'bg-white/5 text-blue-100 hover:bg-white/15'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </View>
        )}
      </header>

      {/* Main Viewport Area */}
      <main className="flex-1 w-full">
        {/* MODE A: PC Big Screen Live Summary View */}
        {displayMode === 'bigscreen' && (
          <AnimatePresence mode="wait">
            <motion.div
              key="bigscreen-view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              {isLoadingSkeleton ? (
                <SkeletonScreen
                  pageType="bigscreen"
                  weakNetworkSimulated={weakNetMode}
                />
              ) : (
                <BigScreenDashboard
                  onSwitchToMiniProgramPage={(page, subParam) => {
                    setDisplayMode('responsive-mp');
                    handleNavigatePage(page, subParam);
                  }}
                  onSelectCompany={handleSelectCompany}
                  onSelectArticle={handleSelectNewsArticle}
                  onSelectActivity={(id, preview) => {
                    setDisplayMode('responsive-mp');
                    handleOpenActivityDetail(id, preview);
                  }}
                />
              )}
            </motion.div>
          </AnimatePresence>
        )}

        {/* MODE B: Responsive Mini-Program View */}
        {displayMode === 'responsive-mp' && (
          <View className="max-w-[1440px] mx-auto py-0 md:py-5 px-0 md:px-4 flex items-start justify-center gap-6">
            <View
              className={`w-full ${
                mpFrameStyle === 'iphone15'
                  ? 'md:max-w-[402px] md:h-[844px]'
                  : mpFrameStyle === 'iphone-promax'
                  ? 'md:max-w-[442px] md:h-[932px]'
                  : 'md:max-w-[860px]'
              } bg-[#EEF3FA] md:rounded-[38px] md:shadow-[0_18px_54px_rgba(10,34,78,0.18)] md:border-[6px] md:border-white overflow-hidden relative flex flex-col transition-all duration-300`}
            >
              <View className="flex-1 md:overflow-y-auto no-scrollbar">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${activePage}-${isLoadingSkeleton}`}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18 }}
                    className="min-h-full"
                  >
                    {renderMiniProgramContent()}
                  </motion.div>
                </AnimatePresence>
              </View>

              {showBottomTabBar && renderBottomTabBar()}
              {renderMiniProgramInternalOverlays()}
            </View>

            {/* Right Desktop Companion Navigation Panel */}
            {mpFrameStyle !== 'fluid-responsive' && (
              <aside className="hidden lg:flex flex-col gap-4 w-[360px] shrink-0 sticky top-24">
                <View className="bg-white rounded-3xl p-5 shadow-[0_8px_30px_rgba(15,41,82,0.06)] border border-white">
                  <View className="flex items-center gap-3 pb-3.5 border-b border-slate-100">
                    <Image
                      src={ASSETS.logoEmblem}
                      alt="宁波市徐州商会"
                      className="w-11 h-11 rounded-full bg-slate-50 p-0.5"
                    />
                    <View className="min-w-0">
                      <Text className="font-serif-title text-[17px] font-bold text-[#0A2046] block">
                        宁波市徐州商会
                      </Text>
                      <Text className="text-[11px] text-slate-400 block truncate">
                        {isLoggedIn
                          ? isChamberMember
                            ? '当前状态：已登录 · 正式商会会员'
                            : '当前状态：已登录 · 待入会认证'
                          : '当前状态：公开浏览（未登录）'}
                      </Text>
                    </View>
                  </View>

                  <Text className="mt-3.5 mb-2 block text-[12px] font-bold text-slate-700">
                    真实接口业务页面导航
                  </Text>

                  <View className="grid grid-cols-2 gap-2">
                    {[
                      { key: 'home', title: '商会首页', sub: '实时聚合首页', icon: Home },
                      { key: 'enterprises', title: '会员企业', sub: '筛选分页+荣誉', icon: Building2 },
                      { key: 'news', title: '商会资讯', sub: '动态栏目+正文', icon: Newspaper },
                      { key: 'profile', title: '个人中心', sub: '会员身份+业务', icon: User },
                      { key: 'org', title: '会员架构', sub: '职务树状视图', icon: Network },
                      { key: 'directory', title: '会员名录', sub: '按职务筛人物', icon: Users },
                      { key: 'activities', title: '活动报名', sub: '动态字段报名', icon: Calendar },
                      { key: 'party', title: '党建专题', sub: '专题图集+文章', icon: Flame },
                      { key: 'investment', title: '招商服务', sub: '政策+合作申报', icon: Briefcase },
                      { key: 'membership-apply', title: '会员入会', sub: '邀请码+执照上传', icon: UserPlus },
                      { key: 'aid', title: '困难帮扶', sub: '进度+催办+附件', icon: HeartHandshake },
                      { key: 'feedback', title: '建议反馈', sub: '记录+私密附件', icon: MessageSquarePlus },
                    ].map((item) => {
                      const IconComp = item.icon;
                      const isCurr = activePage === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => handleNavigatePage(item.key)}
                          className={`p-2.5 rounded-xl border text-left transition flex items-start gap-2 ${
                            isCurr
                              ? 'bg-[#EEF5FF] border-[#154A96] text-[#0A2046] shadow-2xs'
                              : 'bg-slate-50/70 border-slate-100 text-slate-600 hover:bg-white hover:border-blue-200'
                          }`}
                        >
                          <IconComp
                            className={`w-4 h-4 mt-0.5 shrink-0 ${
                              item.key === 'party'
                                ? 'text-[#C81E1E]'
                                : isCurr
                                ? 'text-[#154A96]'
                                : 'text-slate-400'
                            }`}
                          />
                          <View className="min-w-0">
                            <Text className="text-[12.5px] font-bold block truncate">
                              {item.title}
                            </Text>
                            <Text className="text-[10px] text-slate-400 block truncate">
                              {item.sub}
                            </Text>
                          </View>
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => handleNavigatePage('login')}
                      className="p-2.5 rounded-xl border border-slate-200 bg-white hover:border-[#154A96] text-[#0A2046] text-left transition flex items-center justify-center gap-1.5"
                    >
                      <LogIn className="w-4 h-4 text-[#154A96]" />
                      <Text className="text-[12px] font-bold">
                        {isLoggedIn ? '切换登录账号' : '会员账号登录'}
                      </Text>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDisplayMode('bigscreen')}
                      className="p-2.5 rounded-xl border border-blue-200 bg-gradient-to-br from-[#154A96] to-[#0D2E63] text-white text-left transition flex items-center justify-center gap-1.5 hover:brightness-110 shadow-xs"
                    >
                      <Monitor className="w-4 h-4 text-blue-200" />
                      <Text className="text-[12px] font-bold">PC汇总大屏</Text>
                    </button>
                  </View>
                </View>
              </aside>
            )}
          </View>
        )}

        {/* MODE C: Dual-Screen Synchronized View */}
        {displayMode === 'dual' && (
          <View className="max-w-[1760px] mx-auto p-4 grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            <View className="xl:col-span-4 flex flex-col items-center">
              <View className="w-full max-w-[430px] bg-[#EEF3FA] rounded-[32px] shadow-xl border-[5px] border-white overflow-hidden relative">
                {renderMiniProgramContent()}
                {showBottomTabBar && renderBottomTabBar()}
                {renderMiniProgramInternalOverlays()}
              </View>
            </View>

            <View className="xl:col-span-8 rounded-3xl overflow-hidden shadow-xl border-4 border-white">
              <BigScreenDashboard
                onSwitchToMiniProgramPage={(page, subParam) => {
                  handleNavigatePage(page, subParam);
                }}
                onSelectCompany={handleSelectCompany}
                onSelectArticle={handleSelectNewsArticle}
                onSelectActivity={handleOpenActivityDetail}
              />
            </View>
          </View>
        )}
      </main>

      {/* Fullscreen Modals ONLY for PC BigScreen mode */}
      {displayMode === 'bigscreen' && (
        <>
          <EnterpriseDetailModal
            companyId={selectedCompanyId}
            previewCard={selectedCompanyPreview}
            onClose={() => {
              setSelectedCompanyId(null);
              setSelectedCompanyPreview(null);
            }}
            onShowToast={showToast}
            scope="fullscreen"
          />
          <MemberDetailModal
            memberProfileId={selectedPersonId}
            previewPerson={selectedPersonPreview}
            onClose={() => {
              setSelectedPersonId(null);
              setSelectedPersonPreview(null);
            }}
            onOpenCompany={handleSelectCompanyById}
            onShowToast={showToast}
            scope="fullscreen"
          />
          <ArticleDetailModal
            articleId={selectedArticleId}
            articleType={selectedArticleType}
            previewArticle={selectedArticlePreview}
            onClose={() => {
              setSelectedArticleId(null);
              setSelectedArticlePreview(null);
            }}
            scope="fullscreen"
          />
        </>
      )}

      {/* Taro / WeChat Mini-Program Export Modal */}
      <TaroExportModal
        open={showTaroExportModal}
        onClose={() => setShowTaroExportModal(false)}
        onShowToast={showToast}
      />

      {/* Global Toast ONLY when in BigScreen mode */}
      {displayMode === 'bigscreen' && (
        <AnimatePresence>
          {toastMessage && (
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              className="fixed bottom-10 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-slate-900/90 backdrop-blur-md text-white text-[13px] font-medium shadow-xl flex items-center gap-2 border border-white/15 max-w-md w-[90%] sm:w-auto"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <Text>{toastMessage}</Text>
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </View>
  );
}

export default function App() {
  const handleRequireLogin = useCallback((reason?: string) => {
    window.dispatchEvent(new CustomEvent('chamber:require-login', { detail: reason }));
  }, []);

  return (
    <AuthProvider onRequireLogin={handleRequireLogin}>
      <AppShell />
    </AuthProvider>
  );
}
