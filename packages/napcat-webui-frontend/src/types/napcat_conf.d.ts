interface BypassOptions {
  hook: boolean;
  window: boolean;
  module: boolean;
  process: boolean;
  container: boolean;
  js: boolean;
}
type NativeRuntime = 'qqself' | 'external';
type NativeProfile = 'full' | 'stealth' | 'recovery';
interface NativeOptions {
  runtime: NativeRuntime;
  profile: NativeProfile;
  selfHide: boolean;
  fakeWindow: boolean;
  winStateMachine: boolean;
  spoofParent: boolean;
  guardSwitches: boolean;
  normalizeRwx: boolean;
  handleHygiene: boolean;
  observePush: boolean;
  probeEnvReport: boolean;
  delayReportEnv: boolean;
  probeCT32: boolean;
  scrubRwx: boolean;
  zeroNames: boolean;
  sanitizePaths: boolean;
  scrubMemory: boolean;
  blockModuleHandle: boolean;
  allowFocusSteal: boolean;
  moveCursor: boolean;
}
interface NativeConfigResponse extends NativeOptions {
  effective?: Partial<NativeOptions>;
  requiresRestart?: boolean;
}
interface NativeStats {
  available: boolean;
  effective?: boolean;
  features?: { armAccepted?: boolean; armDone?: boolean; [key: string]: unknown };
  [key: string]: unknown;
}
interface NapCatConfig {
  fileLog: boolean;
  consoleLog: boolean;
  fileLogLevel: string;
  consoleLogLevel: string;
  packetBackend: string;
  packetServer: string;
  o3HookMode: number;
  autoTimeSync: boolean;
  bypass?: BypassOptions;
  native?: Partial<NativeOptions>;
}
