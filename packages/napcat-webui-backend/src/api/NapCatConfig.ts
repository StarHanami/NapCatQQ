import { RequestHandler } from 'express';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { webUiPathWrapper } from '@/napcat-webui-backend/index';
import { WebUiDataRuntime } from '@/napcat-webui-backend/src/helper/Data';
import { sendError, sendSuccess } from '@/napcat-webui-backend/src/utils/response';
import json5 from 'json5';

import { Value } from '@sinclair/typebox/value';
import { NapcatConfigSchema } from '@/napcat-core/helper/config';

// 动态获取 NapCat 配置默认值
function getDefaultNapcatConfig (): Record<string, unknown> {
  const data = {};
  return Value.Parse(NapcatConfigSchema, data) as Record<string, unknown>;
}

/**
 * 获取 napcat 配置文件路径
 */
function getNapcatConfigPath (): string {
  return resolve(webUiPathWrapper.configPath, './napcat.json');
}

/**
 * 读取 napcat 配置
 */
function readNapcatConfig (): Record<string, unknown> {
  const configPath = getNapcatConfigPath();
  try {
    if (existsSync(configPath)) {
      const content = readFileSync(configPath, 'utf-8');
      return { ...getDefaultNapcatConfig(), ...json5.parse(content) };
    }
  } catch (_e) {
    // 读取失败，使用默认值
  }
  return { ...getDefaultNapcatConfig() };
}

/**
 * 写入 napcat 配置
 */
function writeNapcatConfig (config: Record<string, unknown>): void {
  const configPath = resolve(webUiPathWrapper.configPath, './napcat.json');
  mkdirSync(webUiPathWrapper.configPath, { recursive: true });
  writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf-8');
}

const NATIVE_DEFAULTS: Record<string, unknown> = {
  runtime: 'qqself', profile: 'full', selfHide: true, fakeWindow: true, winStateMachine: true,
  spoofParent: true, guardSwitches: true, normalizeRwx: true, handleHygiene: true, observePush: true,
  probeEnvReport: true, delayReportEnv: true, probeCT32: true, scrubRwx: false,
  zeroNames: false, sanitizePaths: false, scrubMemory: false, blockModuleHandle: false,
  allowFocusSteal: false, moveCursor: false,
};
const NATIVE_BOOL_KEYS = [
  'selfHide', 'fakeWindow', 'winStateMachine', 'spoofParent', 'guardSwitches', 'normalizeRwx', 'handleHygiene',
  'observePush', 'probeEnvReport', 'delayReportEnv', 'probeCT32', 'scrubRwx', 'zeroNames',
  'sanitizePaths', 'scrubMemory', 'blockModuleHandle', 'allowFocusSteal', 'moveCursor',
] as const;
interface NativeRuntimeBridge {
  runtime?: string;
  profile?: string;
  config?: Record<string, unknown>;
  stats?: () => Record<string, unknown>;
}
function getNativeBridge (): NativeRuntimeBridge | undefined {
  return (globalThis as { __napcatNativeRuntime?: NativeRuntimeBridge }).__napcatNativeRuntime;
}
function getNativePublicConfig (): Record<string, unknown> {
  const current = readNapcatConfig();
  const stored = current['native'] && typeof current['native'] === 'object' ? current['native'] as Record<string, unknown> : {};
  const bridge = getNativeBridge();
  const live = bridge?.config ?? {};
  return {
    ...NATIVE_DEFAULTS, ...stored,
    runtime: bridge?.runtime ?? stored['runtime'] ?? 'qqself',
    profile: bridge?.profile ?? stored['profile'] ?? 'full',
    effective: live,
  };
}
export const NapCatNativeGetConfigHandler: RequestHandler = (_, res) => {
  try { return sendSuccess(res, { ...getNativePublicConfig(), requiresRestart: true }); }
  catch (e) { return sendError(res, 'Native Config Get Error: ' + (e as Error).message); }
};
export const NapCatNativeSetConfigHandler: RequestHandler = (req, res) => {
  try {
    const body = req.body?.['native'] as Record<string, unknown> | undefined;
    if (!body || typeof body !== 'object' || Array.isArray(body)) return sendError(res, 'native config is empty or invalid');
    for (const key of NATIVE_BOOL_KEYS) {
      if (key in body && typeof body[key] !== 'boolean') return sendError(res, 'native.' + key + ' must be boolean');
    }
    if ('runtime' in body && !['external', 'qqself'].includes(String(body['runtime']))) return sendError(res, 'native.runtime must be external or qqself');
    if ('profile' in body && !['recovery', 'stealth', 'full'].includes(String(body['profile']))) return sendError(res, 'native.profile must be recovery, stealth or full');
    const current = readNapcatConfig();
    const stored = current['native'] && typeof current['native'] === 'object' ? current['native'] as Record<string, unknown> : {};
    writeNapcatConfig({ ...current, native: { ...stored, ...body } });
    return sendSuccess(res, { saved: true, requiresRestart: true });
  } catch (e) { return sendError(res, 'Native Config Set Error: ' + (e as Error).message); }
};
export const NapCatNativeGetStatsHandler: RequestHandler = (_, res) => {
  try {
    const bridge = getNativeBridge();
    return sendSuccess(res, bridge?.stats ? bridge.stats() : { available: false });
  } catch (e) { return sendError(res, 'Native Stats Error: ' + (e as Error).message); }
};

// 获取 NapCat 配置
export const NapCatGetConfigHandler: RequestHandler = (_, res) => {
  try {
    const config = readNapcatConfig();
    return sendSuccess(res, config);
  } catch (e) {
    return sendError(res, 'Config Get Error: ' + (e as Error).message);
  }
};

// 设置 NapCat 配置
export const NapCatSetConfigHandler: RequestHandler = (req, res) => {
  try {
    const newConfig = req.body;
    if (!newConfig || typeof newConfig !== 'object') {
      return sendError(res, 'config is empty or invalid');
    }

    // 读取当前配置并合并
    const currentConfig = readNapcatConfig();
    const mergedConfig = { ...currentConfig, ...newConfig };

    // 验证 bypass 字段
    if (mergedConfig.bypass && typeof mergedConfig.bypass === 'object') {
      const bypass = mergedConfig.bypass as Record<string, unknown>;
      const validKeys = ['hook', 'window', 'module', 'process', 'container', 'js'];
      for (const key of validKeys) {
        if (key in bypass && typeof bypass[key] !== 'boolean') {
          return sendError(res, `bypass.${key} must be boolean`);
        }
      }
    }

    writeNapcatConfig(mergedConfig);
    return sendSuccess(res, null);
  } catch (e) {
    return sendError(res, 'Config Set Error: ' + (e as Error).message);
  }
};

// ============================================================
// Per-UIN 配置（napcat_{uin}.json）—— 登录后配置
// ============================================================

function readUinConfig (uin: string): Record<string, unknown> {
  const uinPath = resolve(webUiPathWrapper.configPath, `./napcat_${uin}.json`);
  const fallbackPath = resolve(webUiPathWrapper.configPath, './napcat.json');
  const configPath = existsSync(uinPath) ? uinPath : fallbackPath;
  try {
    if (existsSync(configPath)) {
      const content = readFileSync(configPath, 'utf-8');
      return { ...getDefaultNapcatConfig(), ...json5.parse(content) };
    }
  } catch (_e) {
    // ignore
  }
  return { ...getDefaultNapcatConfig() };
}

function writeUinConfig (uin: string, config: Record<string, unknown>): void {
  const configPath = resolve(webUiPathWrapper.configPath, `./napcat_${uin}.json`);
  mkdirSync(webUiPathWrapper.configPath, { recursive: true });
  writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf-8');
}

// 获取 per-uin NapCat 配置
export const NapCatGetUinConfigHandler: RequestHandler = (_, res) => {
  try {
    const isLogin = WebUiDataRuntime.getQQLoginStatus();
    if (!isLogin) return sendError(res, 'Not Login');
    const uin = WebUiDataRuntime.getQQLoginUin();
    return sendSuccess(res, readUinConfig(uin));
  } catch (e) {
    return sendError(res, 'Config Get Error: ' + (e as Error).message);
  }
};

// 设置 per-uin NapCat 配置
export const NapCatSetUinConfigHandler: RequestHandler = (req, res) => {
  try {
    const isLogin = WebUiDataRuntime.getQQLoginStatus();
    if (!isLogin) return sendError(res, 'Not Login');
    const uin = WebUiDataRuntime.getQQLoginUin();

    const newConfig = req.body;
    if (!newConfig || typeof newConfig !== 'object') {
      return sendError(res, 'config is empty or invalid');
    }
    const currentConfig = readUinConfig(uin);
    const mergedConfig = { ...currentConfig, ...newConfig };
    writeUinConfig(uin, mergedConfig);
    return sendSuccess(res, null);
  } catch (e) {
    return sendError(res, 'Config Set Error: ' + (e as Error).message);
  }
};
