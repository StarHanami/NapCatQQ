import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import toast from 'react-hot-toast';

import SaveButtons from '@/components/button/save_buttons';
import PageLoading from '@/components/page_loading';
import SwitchCard from '@/components/switch_card';
import QQManager from '@/controllers/qq_manager';

type NativeBooleanKey = Exclude<keyof NativeOptions, 'runtime' | 'profile'>;
interface BypassFormData extends NativeOptions {
  hook: boolean;
  window: boolean;
  module: boolean;
  process: boolean;
  container: boolean;
  js: boolean;
  o3HookMode: boolean;
}

const nativeMeta: Record<NativeBooleanKey, { label: string; description: string }> = {
  selfHide: { label: '模块隐藏', description: 'PEB 模块隐藏；不覆盖内存映像名称' },
  fakeWindow: { label: '窗口伪造', description: '创建 QQ 类名窗口' },
  winStateMachine: { label: '窗口状态机', description: '前台/后台/托盘状态转换' },
  spoofParent: { label: '父进程伪装', description: 'NtQueryInformationProcess 父进程值' },
  guardSwitches: { label: '检测位守护', description: '39/48/49/52/53/56 的锁保护写入' },
  normalizeRwx: { label: 'RWX 规范化', description: 'hook 代码页 RWX→RX，跳过 V8/JIT' },
  handleHygiene: { label: '启动环境清理', description: '清理启动文件句柄及 1020 环境路径变量' },
  observePush: { label: 'Push 观察', description: 'DispatchPush/O3Notify 观察' },
  probeEnvReport: { label: 'ENV 观察', description: 'RuntimeEnvCensor/tag/deviceCheckSig' },
  delayReportEnv: { label: 'ENV 对象解析', description: '0x181CEA6F0 的七项报告字段' },
  probeCT32: { label: 'CT32 观察', description: 'CreateToolhelp32Snapshot 调用' },
  scrubRwx: { label: '一次性 RWX 清理', description: '仅清理受控 hook 页；跳过 V8/JIT' },
  zeroNames: { label: '模块名清零', description: '清零 PEB 模块名长度' },
  sanitizePaths: { label: '路径净化', description: 'NapCat 自有路径 Hook；需单独审计' },
  scrubMemory: { label: '内存清理', description: '模块内存扫描与清理' },
  blockModuleHandle: { label: '模块句柄阻断', description: '阻止隐藏模块句柄解析' },
  allowFocusSteal: { label: '允许前台切换', description: '允许诊断窗口状态机抢占前台' },
  moveCursor: { label: '鼠标轨迹', description: '模拟用户鼠标活动' },
};
const nativeKeys = Object.keys(nativeMeta) as NativeBooleanKey[];
const nativeDefaults: NativeConfigResponse = {
  runtime: 'qqself', profile: 'full', selfHide: true, fakeWindow: true, winStateMachine: true,
  spoofParent: true, guardSwitches: true, normalizeRwx: true, handleHygiene: true, observePush: true,
  probeEnvReport: true, delayReportEnv: true, probeCT32: true, scrubRwx: false,
  zeroNames: false, sanitizePaths: false, scrubMemory: false, blockModuleHandle: false,
  allowFocusSteal: false, moveCursor: false,
};
const isMissingNativeApi = (error: unknown) => (error as { response?: { status?: number } })?.response?.status === 404;
const napcatControls = [
  ['hook', 'Hook', 'NapCat hook 特征隐藏'],
  ['window', 'Window', 'NapCat 窗口伪造'],
  ['module', 'Module', 'NapCat 模块隐藏'],
  ['process', 'Process', 'NapCat 进程反检测'],
  ['container', 'Container', 'NapCat 容器反检测'],
  ['js', 'JS', 'NapCat JS 反检测'],
  ['o3HookMode', 'o3HookMode', 'O3 Hook 模式'],
] as const;

const BypassConfigCard = () => {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<NativeStats | null>(null);
  const { control, handleSubmit, formState: { isSubmitting }, setValue } = useForm<BypassFormData>();

  const loadStats = async () => {
    try { setStats(await QQManager.getNativeStats()); }
    catch (_) { setStats({ available: false }); }
  };
  const loadConfig = async (showTip = false) => {
    try {
      setLoading(true);
      const config = await QQManager.getNapCatConfig();
      let native: NativeConfigResponse;
      try { native = await QQManager.getNativeConfig(); }
      catch (error) {
        if (!isMissingNativeApi(error)) throw error;
        native = { ...nativeDefaults, ...(config.native ?? {}) };
      }
      const bypass = config.bypass ?? {} as Partial<BypassOptions>;
      for (const key of ['hook', 'window', 'module', 'process', 'container', 'js'] as const) {
        setValue(key, bypass[key] ?? false);
      }
      setValue('o3HookMode', config.o3HookMode === 1);
      setValue('runtime', native.runtime ?? 'qqself');
      setValue('profile', native.profile ?? 'full');
      for (const key of nativeKeys) setValue(key, native[key] ?? false);
      if (showTip) toast.success('刷新成功');
    } catch (error) {
      toast.error('获取配置失败: ' + (error as Error).message);
    } finally { setLoading(false); }
  };
  const onSubmit = handleSubmit(async (data) => {
    try {
      const { o3HookMode, runtime, profile, ...rest } = data;
      const bypass = {
        hook: rest.hook, window: rest.window, module: rest.module,
        process: rest.process, container: rest.container, js: rest.js,
      };
      const native = {
        runtime, profile,
        ...Object.fromEntries(nativeKeys.map(key => [key, rest[key]])),
      } as NativeOptions;
      await QQManager.setNapCatConfig({ bypass, o3HookMode: o3HookMode ? 1 : 0 });
      try { await QQManager.setNativeConfig({ native }); }
      catch (error) {
        if (!isMissingNativeApi(error)) throw error;
        await QQManager.setNapCatConfig({ native });
      }
      toast.success('保存成功，重启后生效');
      await loadStats();
    } catch (error) {
      toast.error('保存失败: ' + (error as Error).message);
    }
  });
  const onReset = () => { loadConfig(); };
  const onRefresh = async () => { await Promise.all([loadConfig(true), loadStats()]); };
  useEffect(() => { loadConfig(); loadStats(); }, []);

  if (loading) return <PageLoading loading />;
  return (
    <>
      <title>反检测配置 - NapCat WebUI</title>
      <div className='flex flex-col gap-1 mb-2'>
        <h3 className='text-lg font-semibold text-default-700'>反检测开关配置</h3>
        <p className='text-sm text-default-500'>NapCat 自有开关与原生 full/ENV/RWX 配置；保存后需重启 Worker 生效。</p>
      </div>
      <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3'>
        {napcatControls.map(([key, label, description]) => (
          <Controller key={key} control={control} name={key} render={({ field }) => (
            <SwitchCard {...field} label={label} description={description} />
          )} />
        ))}
      </div>
      <div className='mt-6 flex flex-col gap-3'>
        <h3 className='text-lg font-semibold text-default-700'>Native 原生反检测</h3>
        <p className='text-sm text-default-500'>配置写入 native.*；不会修改 NapCat 自有 hook/js/o3HookMode。</p>
        <div className='grid grid-cols-1 md:grid-cols-2 gap-3'>
          <Controller control={control} name='runtime' render={({ field }) => (
            <label className='flex flex-col gap-1 text-sm text-default-600'>Runtime
              <select {...field} className='bg-default-100 rounded-md px-3 py-2'>
                <option value='qqself'>QQSelf / QQ.exe</option>
                <option value='external'>External Node / 诊断</option>
              </select>
            </label>
          )} />
          <Controller control={control} name='profile' render={({ field }) => (
            <label className='flex flex-col gap-1 text-sm text-default-600'>Profile
              <select {...field} className='bg-default-100 rounded-md px-3 py-2'>
                <option value='full'>full / 诊断</option>
                <option value='stealth'>stealth / 稳定</option>
                <option value='recovery'>recovery / 恢复</option>
              </select>
            </label>
          )} />
        </div>
        <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3'>
          {nativeKeys.map(key => (
            <Controller key={key} control={control} name={key} render={({ field }) => (
              <SwitchCard {...field} label={nativeMeta[key].label} description={nativeMeta[key].description} />
            )} />
          ))}
        </div>
      </div>
      <div className='mt-4 p-3 bg-default-100 rounded-lg'>
        <h4 className='text-sm font-semibold mb-2'>当前进程统计</h4>
        <p className={stats?.effective ? 'text-success text-xs mb-2' : 'text-warning text-xs mb-2'}>
          {stats?.effective ? '实际生效：addon arm 已完成' : stats?.available ? '实际生效：addon 已加载，arm 尚未完成' : '实际生效：native runtime 不可用'}
        </p>
        {stats ? <pre className='text-xs whitespace-pre-wrap break-all'>{JSON.stringify(stats, null, 2)}</pre> : <p className='text-xs text-default-500'>读取中...</p>}
      </div>
      <SaveButtons onSubmit={onSubmit} reset={onReset} isSubmitting={isSubmitting} refresh={onRefresh} />
    </>
  );
};
export default BypassConfigCard;
