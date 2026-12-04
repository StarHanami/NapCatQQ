import { ConfigBase } from '@/napcat-core/helper/config-base';
import { NapCatCore } from '@/napcat-core/index';
import { Type, Static, TSchema } from '@sinclair/typebox';

import { Value } from '@sinclair/typebox/value';

import path from 'node:path';
import fs from 'node:fs';
import json5 from 'json5';

export const BypassOptionsSchema = Type.Object({
  hook: Type.Boolean({ default: true }),
  window: Type.Boolean({ default: true }),
  module: Type.Boolean({ default: true }),
  process: Type.Boolean({ default: true }),
  container: Type.Boolean({ default: true }),
  js: Type.Boolean({ default: true }),
});

export const NativeOptionsSchema = Type.Object({
  runtime: Type.Union([Type.Literal('qqself'), Type.Literal('external')]),
  profile: Type.Union([Type.Literal('full'), Type.Literal('stealth'), Type.Literal('recovery')]),
  selfHide: Type.Boolean(), fakeWindow: Type.Boolean(), winStateMachine: Type.Boolean(),
  spoofParent: Type.Boolean(), guardSwitches: Type.Boolean(), normalizeRwx: Type.Boolean(), handleHygiene: Type.Boolean(),
  observePush: Type.Boolean(), probeEnvReport: Type.Boolean(), delayReportEnv: Type.Boolean(),
  probeCT32: Type.Boolean(), scrubRwx: Type.Boolean(), zeroNames: Type.Boolean(),
  sanitizePaths: Type.Boolean(), scrubMemory: Type.Boolean(), blockModuleHandle: Type.Boolean(),
  allowFocusSteal: Type.Boolean(), moveCursor: Type.Boolean(),
});

export const NapcatConfigSchema = Type.Object({
  fileLog: Type.Boolean({ default: false }),
  consoleLog: Type.Boolean({ default: true }),
  fileLogLevel: Type.String({ default: 'debug' }),
  consoleLogLevel: Type.String({ default: 'info' }),
  packetBackend: Type.String({ default: 'auto' }),
  packetServer: Type.String({ default: '' }),
  o3HookMode: Type.Number({ default: 0 }),
  autoTimeSync: Type.Boolean({ default: true }),
  bypass: Type.Optional(BypassOptionsSchema),
  native: Type.Optional(Type.Partial(NativeOptionsSchema)),
});

export type NapcatConfig = Static<typeof NapcatConfigSchema>;

/**
 * 从指定配置目录读取 napcat.json，按 NapcatConfigSchema 校验并填充默认值
 * 用于登录前（无 NapCatCore 实例时）的早期配置读取
 */
export function loadNapcatConfig (configPath: string): NapcatConfig {
  let data: Record<string, unknown> = {};
  try {
    const configFile = path.join(configPath, 'napcat.json');
    if (fs.existsSync(configFile)) {
      data = json5.parse(fs.readFileSync(configFile, 'utf-8'));
    }
  } catch {
    // 读取失败时使用 schema 默认值
  }
  data = Value.Parse(NapcatConfigSchema, data) as Record<string, unknown>;
  return data as NapcatConfig;
}

export class NapCatConfigLoader extends ConfigBase<NapcatConfig> {
  constructor (core: NapCatCore, configPath: string, schema: TSchema) {
    super('napcat', core, configPath, schema);
  }
}
