import { MsfChangeReasonType, MsfStatusType } from '@/napcat-core/types/adapter';

import { nativeDiagnosticText, writeNativeDiagnostic } from './diagnostic-trace';

export class NodeIDependsAdapter {
  onMSFStatusChange (statusType: MsfStatusType, changeReasonType: MsfChangeReasonType) {
    writeNativeDiagnostic('ntqq.msf', 'status-change', {
      status: statusType, detail: nativeDiagnosticText(changeReasonType),
    });
  }

  onMSFSsoError (code: number, desc: string) {
    writeNativeDiagnostic('ntqq.msf', 'sso-error', {
      error: nativeDiagnosticText(code), detail: nativeDiagnosticText(desc),
    });
  }

  getGroupCode (_args: unknown) {
  }

  onSendMsfReply (seq: string, cmd: string, uk1: number, uk2: string, rsp: {
    ssoRetCode: number,
    trpcRetCode: number,
    trpcFuncCode: number,
    errorMsg: string,
    pbBuffer: Uint8Array,
    transInfoMap: Map<unknown, unknown>;
  }) {
    writeNativeDiagnostic('ntqq.msf', 'reply', {
      seq: String(seq), cmd: String(cmd || ''), uk1, uk2,
      ssoRetCode: Number(rsp?.ssoRetCode ?? 0), trpcRetCode: Number(rsp?.trpcRetCode ?? 0),
      trpcFuncCode: Number(rsp?.trpcFuncCode ?? 0), errorMsg: rsp?.errorMsg || '',
      bodyBytes: Number(rsp?.pbBuffer?.byteLength ?? 0),
      pbHex: rsp?.pbBuffer ? Buffer.from(rsp.pbBuffer).toString('hex') : '',
      transInfo: nativeDiagnosticText(rsp?.transInfoMap),
    });
  }
}
