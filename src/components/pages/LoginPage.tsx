import React, { useState, useEffect, useCallback } from 'react';
import {
  Smartphone,
  User,
  Lock,
  ShieldCheck,
  RefreshCw,
  CheckSquare,
  Square,
  KeyRound,
  ChevronLeft,
  MessageCircle,
  Loader2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { View, Text, Image, Input } from '../../taro';
import { ASSETS } from '../../data/chamberData';
import {
  getLoginConfig,
  getCaptcha,
  sendMobileSmsCode,
  loginWithMobileSms,
  loginWithUsername,
  registerWithUsername,
  loginWithWeappCode,
  getAgreement,
  NiuCloudLoginConfig,
  NiuCloudCaptcha,
} from '../../services/chamberApi';
import { ApiBusinessError } from '../../services/request';
import { CHINA_MOBILE_REGEX } from '../../utils/format';
import { useAuth } from '../../context/AuthContext';
import { SafeRichText } from '../ApiStateViews';

interface LoginPageProps {
  onBack: () => void;
  onSuccess: () => void;
  onShowToast: (msg: string) => void;
}

type AuthTab = 'mobile' | 'username' | 'register' | 'token';

export const LoginPage: React.FC<LoginPageProps> = ({
  onBack,
  onSuccess,
  onShowToast,
}) => {
  const { applySessionToken } = useAuth();

  const [config, setConfig] = useState<NiuCloudLoginConfig | null>(null);
  const [activeTab, setActiveTab] = useState<AuthTab>('username');
  const [captcha, setCaptcha] = useState<NiuCloudCaptcha | null>(null);
  const [loadingCaptcha, setLoadingCaptcha] = useState(false);

  // Mobile SMS login state
  const [mobile, setMobile] = useState('');
  const [captchaCode, setCaptchaCode] = useState('');
  const [smsCode, setSmsCode] = useState('');
  const [mobileKey, setMobileKey] = useState('');
  const [smsCountdown, setSmsCountdown] = useState(0);
  const [sendingSms, setSendingSms] = useState(false);

  // Username login / register state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Weapp code / Debug Token state
  const [weappCodeInput, setWeappCodeInput] = useState('');
  const [showWeappManualInput, setShowWeappManualInput] = useState(false);
  const [manualToken, setManualToken] = useState('');

  // Agreement & UI state
  const [agreed, setAgreed] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [agreementModal, setAgreementModal] = useState<{
    title: string;
    content: string;
  } | null>(null);

  const loadCaptcha = useCallback(async () => {
    setLoadingCaptcha(true);
    try {
      const res = await getCaptcha();
      setCaptcha(res.data || null);
      setCaptchaCode('');
    } catch {
      // Captcha may be optional on some endpoints
    } finally {
      setLoadingCaptcha(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await getLoginConfig();
        if (!active) return;
        const cfg = res.data;
        setConfig(cfg);
        if (cfg.is_mobile === 1) {
          setActiveTab('mobile');
        } else if (cfg.is_username === 1) {
          setActiveTab('username');
        }
        if (cfg.agreement_show === 1) {
          setAgreed(false);
        }
      } catch {
        // Fallback default tab remains username
      }
    })();
    loadCaptcha();
    return () => {
      active = false;
    };
  }, [loadCaptcha]);

  useEffect(() => {
    if (smsCountdown <= 0) return;
    const timer = setTimeout(() => setSmsCountdown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [smsCountdown]);

  const handleOpenAgreement = async (key: 'service' | 'privacy') => {
    try {
      const res = await getAgreement(key);
      setAgreementModal({
        title: res.data?.title || (key === 'service' ? '用户服务协议' : '隐私保护政策'),
        content: res.data?.content || '<p>请遵守宁波市徐州商会会员平台相关服务与隐私保护约定。</p>',
      });
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : '协议加载失败');
    }
  };

  const handleSendSms = async () => {
    setErrorMsg('');
    if (!CHINA_MOBILE_REGEX.test(mobile.trim())) {
      setErrorMsg('请输入正确的 11 位中国大陆手机号');
      return;
    }
    if (captcha && !captchaCode.trim()) {
      setErrorMsg('请先输入图形验证码后再获取短信验证码');
      return;
    }
    setSendingSms(true);
    try {
      const res = await sendMobileSmsCode('login', {
        mobile: mobile.trim(),
        captcha_key: captcha?.captcha_key,
        captcha_code: captchaCode.trim(),
      });
      if (res.data?.key) {
        setMobileKey(res.data.key);
      }
      setSmsCountdown(60);
      onShowToast('短信验证码已发送，请注意查收');
    } catch (err) {
      const msg = err instanceof ApiBusinessError ? err.message : '短信发送失败，请重试';
      setErrorMsg(msg);
      loadCaptcha();
    } finally {
      setSendingSms(false);
    }
  };

  const handleSubmitMobileLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!agreed) {
      setErrorMsg('请先阅读并同意用户服务协议与隐私政策');
      return;
    }
    if (!CHINA_MOBILE_REGEX.test(mobile.trim())) {
      setErrorMsg('请输入正确的 11 位手机号');
      return;
    }
    if (!smsCode.trim()) {
      setErrorMsg('请输入短信验证码');
      return;
    }

    setSubmitting(true);
    try {
      const res = await loginWithMobileSms({
        mobile: mobile.trim(),
        mobile_code: smsCode.trim(),
        mobile_key: mobileKey,
      });
      const token = res.data?.token;
      if (!token) {
        throw new ApiBusinessError('登录成功但未返回有效凭证，请联系管理员');
      }
      await applySessionToken(token);
      onShowToast('登录成功，欢迎回到宁波市徐州商会');
      onSuccess();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '手机号登录失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitUsernameLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!agreed) {
      setErrorMsg('请先阅读并同意用户服务协议与隐私政策');
      return;
    }
    if (!username.trim() || !password) {
      setErrorMsg('请输入用户名和密码');
      return;
    }

    setSubmitting(true);
    try {
      const res = await loginWithUsername({
        username: username.trim(),
        password,
        captcha_key: captcha?.captcha_key,
        captcha_code: captchaCode.trim() || undefined,
      });
      const token = res.data?.token;
      if (!token) {
        throw new ApiBusinessError('登录未返回有效 Token');
      }
      await applySessionToken(token);
      onShowToast('账号登录成功');
      onSuccess();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '账号或密码错误');
      loadCaptcha();
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!agreed) {
      setErrorMsg('请先阅读并同意用户服务协议与隐私政策');
      return;
    }
    if (username.trim().length < 3) {
      setErrorMsg('用户名至少需要 3 个字符');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('登录密码长度至少 6 位');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('两次输入的密码不一致');
      return;
    }

    setSubmitting(true);
    try {
      const res = await registerWithUsername({
        username: username.trim(),
        password,
        captcha_key: captcha?.captcha_key,
        captcha_code: captchaCode.trim() || undefined,
      });
      const token = res.data?.token;
      if (!token) {
        throw new ApiBusinessError('注册成功，请使用账号密码登录');
      }
      await applySessionToken(token);
      onShowToast('会员账号注册并登录成功');
      onSuccess();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '注册失败，请检查输入信息');
      loadCaptcha();
    } finally {
      setSubmitting(false);
    }
  };

  const handleWechatOneTapLogin = async () => {
    setErrorMsg('');
    if (!agreed) {
      setErrorMsg('请先阅读并同意用户服务协议与隐私政策');
      return;
    }

    // Check if running inside real WeChat Mini-Program runtime (wx.login)
    const wxObj = (window as unknown as { wx?: { login?: (opts: { success: (r: { code: string }) => void; fail: () => void }) => void } }).wx;
    if (wxObj && typeof wxObj.login === 'function') {
      setSubmitting(true);
      wxObj.login({
        success: async ({ code }) => {
          try {
            const res = await loginWithWeappCode({ code });
            if (res.data?.token) {
              await applySessionToken(res.data.token);
              onShowToast('微信授权登录成功');
              onSuccess();
            } else {
              setErrorMsg('当前微信账号尚未完成注册绑定，请使用手机号登录绑定');
            }
          } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : '微信登录失败');
          } finally {
            setSubmitting(false);
          }
        },
        fail: () => {
          setSubmitting(false);
          setErrorMsg('获取微信登录凭证失败，请重试');
        },
      });
      return;
    }

    // In browser preview, allow submitting a real weapp js_code if provided
    if (!showWeappManualInput) {
      setShowWeappManualInput(true);
      setErrorMsg('当前为 H5/浏览器预览环境，无法直接调用 wx.login。您可输入微信开发者工具获取的 code 调用 /api/weapp/login，或直接使用账号/手机号登录。');
      return;
    }

    if (!weappCodeInput.trim()) {
      setErrorMsg('请输入微信 wx.login 获取的临时 code');
      return;
    }
    setSubmitting(true);
    try {
      const res = await loginWithWeappCode({ code: weappCodeInput.trim() });
      if (res.data?.token) {
        await applySessionToken(res.data.token);
        onShowToast('微信小程序登录成功');
        onSuccess();
      } else {
        setErrorMsg('后端未返回 Token，可能需要进一步绑定手机号');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '微信 code 登录失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitManualToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!manualToken.trim()) {
      setErrorMsg('请输入 NiuCloud 会员 API Token（非 Admin Token）');
      return;
    }
    setSubmitting(true);
    try {
      await applySessionToken(manualToken.trim());
      onShowToast('会员 Token 验证通过，已进入登录态');
      onSuccess();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : '会员 Token 无效或已过期，请确认使用的是会员端 Token'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View className="w-full min-h-full pb-8 bg-[#EEF3FA] relative">
      {/* Compact Brand Header */}
      <View className="relative overflow-hidden bg-gradient-to-b from-[#0E326B] via-[#154A96] to-[#2363B8] text-white px-4 pt-4 pb-10">
        <View className="flex items-center justify-between mb-5">
          <button
            type="button"
            onClick={onBack}
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition active:scale-95"
            aria-label="返回"
          >
            <ChevronLeft className="w-5 h-5 text-white" />
          </button>
          <Text className="text-[14px] font-semibold tracking-wide text-blue-100">
            会员登录与授权
          </Text>
          <View className="w-9" />
        </View>

        <View className="flex items-center gap-3">
          <Image
            src={ASSETS.logoEmblem}
            alt="宁波市徐州商会"
            className="w-12 h-12 rounded-full bg-white p-0.5 shadow-md shrink-0"
          />
          <View className="min-w-0">
            <Text className="font-serif-title text-[21px] font-bold tracking-wider block leading-tight">
              宁波市徐州商会
            </Text>
            <Text className="mt-1 text-[11.5px] text-blue-100/90 block">
              NiuCloud 会员统一认证 · 商会服务直通
            </Text>
          </View>
        </View>
      </View>

      <View className="px-3.5 -mt-6 relative z-20 flex flex-col gap-3">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="bg-white rounded-3xl p-4 shadow-[0_8px_28px_rgba(15,41,82,0.08)] border border-white"
        >
          {/* Auth Mode Tabs */}
          <View className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-[#F2F6FC] mb-4">
            {[
              { key: 'username' as const, label: '账号登录' },
              { key: 'mobile' as const, label: '手机登录' },
              { key: 'register' as const, label: '新会员注册' },
              { key: 'token' as const, label: 'Token联调' },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setActiveTab(t.key);
                  setErrorMsg('');
                }}
                className={`py-2 px-1 rounded-xl text-[11.5px] font-medium transition whitespace-nowrap ${
                  activeTab === t.key
                    ? 'bg-white text-[#0A2046] font-bold shadow-2xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {t.label}
              </button>
            ))}
          </View>

          {/* Config Hint when mobile login is disabled on backend */}
          {activeTab === 'mobile' && config && config.is_mobile === 0 && (
            <View className="mb-3 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200/80 text-[11.5px] text-amber-800 leading-relaxed">
              当前后台登录配置未开启短信快捷登录（is_mobile=0），建议优先使用「账号登录」或微信一键登录。
            </View>
          )}

          {errorMsg && (
            <View className="mb-3 px-3 py-2.5 rounded-xl bg-red-50 border border-red-200 text-[12px] text-red-700 leading-relaxed">
              {errorMsg}
            </View>
          )}

          {/* TAB 1: Username Login (GET /api/login) */}
          {activeTab === 'username' && (
            <form onSubmit={handleSubmitUsernameLogin} className="flex flex-col gap-3">
              <View>
                <Text className="text-[12px] font-semibold text-slate-700 block mb-1">
                  会员用户名 / 手机号
                </Text>
                <View className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 min-h-[44px] focus-within:border-[#154A96] focus-within:bg-white transition">
                  <User className="w-4 h-4 text-slate-400 shrink-0" />
                  <Input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="请输入会员账号"
                    className="flex-1 bg-transparent text-[13px] text-slate-900 focus:outline-none"
                  />
                </View>
              </View>

              <View>
                <Text className="text-[12px] font-semibold text-slate-700 block mb-1">
                  登录密码
                </Text>
                <View className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 min-h-[44px] focus-within:border-[#154A96] focus-within:bg-white transition">
                  <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="请输入登录密码"
                    className="flex-1 bg-transparent text-[13px] text-slate-900 focus:outline-none"
                  />
                </View>
              </View>

              {captcha && (
                <View>
                  <Text className="text-[12px] font-semibold text-slate-700 block mb-1">
                    图形验证码（如后台开启校验请填写）
                  </Text>
                  <View className="flex items-center gap-2">
                    <View className="flex-1 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 min-h-[44px]">
                      <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
                      <Input
                        type="text"
                        value={captchaCode}
                        onChange={(e) => setCaptchaCode(e.target.value)}
                        placeholder="选填 / 图形码"
                        className="w-full bg-transparent text-[13px] text-slate-900 focus:outline-none"
                      />
                    </View>
                    <button
                      type="button"
                      onClick={loadCaptcha}
                      className="h-[44px] w-[108px] rounded-xl border border-slate-200 bg-slate-50 overflow-hidden shrink-0 flex items-center justify-center"
                      title="点击刷新验证码"
                    >
                      {loadingCaptcha ? (
                        <RefreshCw className="w-4 h-4 animate-spin text-slate-400" />
                      ) : (
                        <img
                          src={captcha.img}
                          alt="图形验证码"
                          className="w-full h-full object-contain"
                        />
                      )}
                    </button>
                  </View>
                </View>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-1 w-full min-h-[46px] rounded-full bg-gradient-to-r from-[#1A509B] to-[#123D7D] text-white text-[14px] font-semibold shadow-md hover:brightness-110 active:scale-[0.98] disabled:opacity-60 transition flex items-center justify-center gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <Text>{submitting ? '正在登录...' : '立即登录'}</Text>
              </button>
            </form>
          )}

          {/* TAB 2: Mobile SMS Login (POST /api/send/mobile/login + POST /api/login/mobile) */}
          {activeTab === 'mobile' && (
            <form onSubmit={handleSubmitMobileLogin} className="flex flex-col gap-3">
              <View>
                <Text className="text-[12px] font-semibold text-slate-700 block mb-1">
                  中国大陆手机号
                </Text>
                <View className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 min-h-[44px] focus-within:border-[#154A96] focus-within:bg-white transition">
                  <Smartphone className="w-4 h-4 text-slate-400 shrink-0" />
                  <Input
                    type="tel"
                    maxLength={11}
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="请输入 11 位手机号"
                    className="flex-1 bg-transparent text-[13px] text-slate-900 focus:outline-none"
                  />
                </View>
              </View>

              {captcha && (
                <View>
                  <Text className="text-[12px] font-semibold text-slate-700 block mb-1">
                    图形验证码
                  </Text>
                  <View className="flex items-center gap-2">
                    <View className="flex-1 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 min-h-[44px]">
                      <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
                      <Input
                        type="text"
                        value={captchaCode}
                        onChange={(e) => setCaptchaCode(e.target.value)}
                        placeholder="请输入右侧字符"
                        className="w-full bg-transparent text-[13px] text-slate-900 focus:outline-none"
                      />
                    </View>
                    <button
                      type="button"
                      onClick={loadCaptcha}
                      className="h-[44px] w-[108px] rounded-xl border border-slate-200 bg-slate-50 overflow-hidden shrink-0 flex items-center justify-center"
                    >
                      {loadingCaptcha ? (
                        <RefreshCw className="w-4 h-4 animate-spin text-slate-400" />
                      ) : (
                        <img
                          src={captcha.img}
                          alt="图形验证码"
                          className="w-full h-full object-contain"
                        />
                      )}
                    </button>
                  </View>
                </View>
              )}

              <View>
                <Text className="text-[12px] font-semibold text-slate-700 block mb-1">
                  短信验证码
                </Text>
                <View className="flex items-center gap-2">
                  <View className="flex-1 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 min-h-[44px]">
                    <KeyRound className="w-4 h-4 text-slate-400 shrink-0" />
                    <Input
                      type="text"
                      value={smsCode}
                      onChange={(e) => setSmsCode(e.target.value)}
                      placeholder="请输入短信验证码"
                      className="w-full bg-transparent text-[13px] text-slate-900 focus:outline-none"
                    />
                  </View>
                  <button
                    type="button"
                    disabled={sendingSms || smsCountdown > 0}
                    onClick={handleSendSms}
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#EAF2FE] hover:bg-[#DCEAFE] text-[#154A96] text-[12px] font-semibold disabled:opacity-50 transition whitespace-nowrap shrink-0"
                  >
                    {smsCountdown > 0
                      ? `${smsCountdown}s 后重发`
                      : sendingSms
                      ? '发送中...'
                      : '获取验证码'}
                  </button>
                </View>
              </View>

              <button
                type="submit"
                disabled={submitting}
                className="mt-1 w-full min-h-[46px] rounded-full bg-gradient-to-r from-[#1A509B] to-[#123D7D] text-white text-[14px] font-semibold shadow-md hover:brightness-110 active:scale-[0.98] disabled:opacity-60 transition flex items-center justify-center gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <Text>{submitting ? '正在登录...' : '手机号一键登录'}</Text>
              </button>
            </form>
          )}

          {/* TAB 3: Username Register (POST /api/register) */}
          {activeTab === 'register' && (
            <form onSubmit={handleSubmitRegister} className="flex flex-col gap-3">
              <View>
                <Text className="text-[12px] font-semibold text-slate-700 block mb-1">
                  设置用户名 *
                </Text>
                <View className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 min-h-[44px]">
                  <User className="w-4 h-4 text-slate-400 shrink-0" />
                  <Input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="字母或数字组合，至少 3 位"
                    className="flex-1 bg-transparent text-[13px] text-slate-900 focus:outline-none"
                  />
                </View>
              </View>

              <View>
                <Text className="text-[12px] font-semibold text-slate-700 block mb-1">
                  设置密码 *
                </Text>
                <View className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 min-h-[44px]">
                  <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="至少 6 位登录密码"
                    className="flex-1 bg-transparent text-[13px] text-slate-900 focus:outline-none"
                  />
                </View>
              </View>

              <View>
                <Text className="text-[12px] font-semibold text-slate-700 block mb-1">
                  确认密码 *
                </Text>
                <View className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 min-h-[44px]">
                  <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                  <Input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="请再次输入密码"
                    className="flex-1 bg-transparent text-[13px] text-slate-900 focus:outline-none"
                  />
                </View>
              </View>

              {captcha && (
                <View className="flex items-center gap-2">
                  <View className="flex-1 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 min-h-[44px]">
                    <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
                    <Input
                      type="text"
                      value={captchaCode}
                      onChange={(e) => setCaptchaCode(e.target.value)}
                      placeholder="请输入图形验证码"
                      className="w-full bg-transparent text-[13px] text-slate-900 focus:outline-none"
                    />
                  </View>
                  <button
                    type="button"
                    onClick={loadCaptcha}
                    className="h-[44px] w-[108px] rounded-xl border border-slate-200 bg-slate-50 overflow-hidden shrink-0"
                  >
                    <img
                      src={captcha.img}
                      alt="图形验证码"
                      className="w-full h-full object-contain"
                    />
                  </button>
                </View>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-1 w-full min-h-[46px] rounded-full bg-gradient-to-r from-[#1A509B] to-[#123D7D] text-white text-[14px] font-semibold shadow-md hover:brightness-110 active:scale-[0.98] disabled:opacity-60 transition flex items-center justify-center gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <Text>{submitting ? '正在注册...' : '注册并登录'}</Text>
              </button>
            </form>
          )}

          {/* TAB 4: Direct Member Token Binding for API Testing */}
          {activeTab === 'token' && (
            <form onSubmit={handleSubmitManualToken} className="flex flex-col gap-3">
              <Text className="text-[12px] text-slate-500 leading-relaxed block">
                支持直接粘贴 NiuCloud 会员端 Token 进行在线联调（仅驻留当前页面内存，刷新自动清除，请勿粘贴 Admin Token）。
              </Text>
              <textarea
                rows={3}
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                placeholder="粘贴会员登录接口返回的 token 字符串..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-[12px] font-mono text-slate-800 focus:outline-none focus:border-[#154A96] focus:bg-white"
              />
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] rounded-full bg-[#154A96] hover:bg-[#103B79] text-white text-[13px] font-semibold transition flex items-center justify-center gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <Text>{submitting ? '验证会员令牌中...' : '验证并启用会员令牌'}</Text>
              </button>
            </form>
          )}

          {/* WeChat Mini-Program Authorization Section */}
          <View className="mt-5 pt-4 border-t border-slate-100">
            <Text className="text-[11.5px] text-slate-400 text-center block mb-2.5">
              微信小程序快捷授权（对接 POST /api/weapp/login）
            </Text>

            {showWeappManualInput && (
              <View className="mb-2.5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/40 px-3 min-h-[42px]">
                <Input
                  type="text"
                  value={weappCodeInput}
                  onChange={(e) => setWeappCodeInput(e.target.value)}
                  placeholder="粘贴 wx.login() 获取的临时 code"
                  className="flex-1 bg-transparent text-[12.5px] text-slate-800 focus:outline-none"
                />
              </View>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={handleWechatOneTapLogin}
              className="w-full min-h-[44px] rounded-full bg-[#07C160] hover:bg-[#06AD56] active:scale-[0.98] text-white text-[13.5px] font-semibold shadow-sm transition flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-4 h-4 fill-white" />
              <Text>{showWeappManualInput ? '使用微信 code 登录' : '微信一键授权登录'}</Text>
            </button>
          </View>

          {/* Agreement Checkbox */}
          <View className="mt-4 flex items-start gap-2">
            <button
              type="button"
              onClick={() => setAgreed((v) => !v)}
              className="mt-0.5 text-[#154A96] shrink-0"
              aria-label="同意协议"
            >
              {agreed ? (
                <CheckSquare className="w-4 h-4" />
              ) : (
                <Square className="w-4 h-4 text-slate-400" />
              )}
            </button>
            <Text className="text-[11.5px] text-slate-500 leading-relaxed">
              我已阅读并同意{' '}
              <button
                type="button"
                onClick={() => handleOpenAgreement('service')}
                className="text-[#154A96] font-medium underline"
              >
                《用户服务协议》
              </button>{' '}
              和{' '}
              <button
                type="button"
                onClick={() => handleOpenAgreement('privacy')}
                className="text-[#154A96] font-medium underline"
              >
                《隐私保护政策》
              </button>
            </Text>
          </View>
        </motion.div>
      </View>

      {/* Agreement Sheet */}
      {agreementModal && (
        <View
          onClick={() => setAgreementModal(null)}
          className="absolute inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-end justify-center p-3"
        >
          <View
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl w-full max-h-[75%] overflow-y-auto p-5 shadow-2xl"
          >
            <Text className="font-serif-title text-[16px] font-bold text-[#0A2046] block mb-3">
              {agreementModal.title}
            </Text>
            <SafeRichText html={agreementModal.content} />
            <button
              type="button"
              onClick={() => setAgreementModal(null)}
              className="mt-4 w-full min-h-[42px] rounded-full bg-[#154A96] text-white text-[13px] font-semibold"
            >
              我已阅读
            </button>
          </View>
        </View>
      )}
    </View>
  );
};
