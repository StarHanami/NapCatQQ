// StreamBasic must be evaluated before OneBotAction because of their circular import.
import '../napcat-onebot/action/stream/StreamBasic';
import { describe, expect, test, vi } from 'vitest';
import { NapProtoMsg } from 'napcat-protobuf';
import { PacketOperationContext } from '@/napcat-core/packet/context/operationContext';
import { OidbSvcTrpcTcpBase } from '@/napcat-core/packet/transformer/proto/oidb/OidbBase';
import { FriendPoke, GroupPoke } from '@/napcat-onebot/action/packet/SendPoke';

const successResponse = Buffer.from(new NapProtoMsg(OidbSvcTrpcTcpBase).encode({
  command: 0xED3,
  subCommand: 1,
  errorCode: 0,
  body: Buffer.alloc(0),
  errorMsg: '',
  isReserved: 1,
}));

const createPokeCore = (sendNudge: ReturnType<typeof vi.fn>) => ({
  context: {
    session: { getMsgService: () => ({ sendNudge }) },
    logger: { logError: vi.fn() },
  },
  apis: {
    UserApi: { getUidByUinV2: vi.fn().mockResolvedValue('u_target') },
    PacketApi: { available: true, pkt: { operation: { SendPoke: vi.fn() } } },
  },
});

describe('SendPoke', () => {
  test('waits for the OIDB server response', async () => {
    const sendOidbPacket = vi.fn().mockResolvedValue(successResponse);
    const operation = new PacketOperationContext({ client: { sendOidbPacket } } as any);

    await operation.SendPoke(true, 799915082, 3763996463);

    expect(sendOidbPacket).toHaveBeenCalledWith(expect.objectContaining({
      cmd: 'OidbSvcTrpcTcp.0xED3_1',
    }), true);
  });

  test('propagates an OIDB rejection instead of reporting success', async () => {
    const rejection = Buffer.from(new NapProtoMsg(OidbSvcTrpcTcpBase).encode({
      command: 0xED3,
      subCommand: 1,
      errorCode: 123,
      body: Buffer.alloc(0),
      errorMsg: 'poke rejected',
      isReserved: 1,
    }));
    const sendOidbPacket = vi.fn().mockResolvedValue(rejection);
    const operation = new PacketOperationContext({ client: { sendOidbPacket } } as any);

    await expect(operation.SendPoke(true, 799915082, 3763996463))
      .rejects.toThrow('code=123');
  });

  test('uses native sendNudge with group contact and decimal uins', async () => {
    const sendNudge = vi.fn().mockResolvedValue({ result: 0, errMsg: '' });
    const action = new GroupPoke({} as any, createPokeCore(sendNudge) as any);

    const result = await action.handle({ group_id: '799915082', user_id: '3763996463' }, 'test', {} as any);

    expect(result.retcode).toBe(0);
    expect(sendNudge).toHaveBeenCalledWith(
      { chatType: 2, peerUid: '799915082', guildId: '' },
      '3763996463',
      '799915082',
    );
  });

  test('resolves the private contact UID and propagates native rejection', async () => {
    const sendNudge = vi.fn().mockResolvedValue({ result: 145, errMsg: 'rejected' });
    const core = createPokeCore(sendNudge);
    const action = new FriendPoke({} as any, core as any);

    const result = await action.handle({ user_id: '3763996463' }, 'test', {} as any);

    expect(core.apis.UserApi.getUidByUinV2).toHaveBeenCalledWith('3763996463');
    expect(sendNudge).toHaveBeenCalledWith(
      { chatType: 1, peerUid: 'u_target', guildId: '' },
      '3763996463',
      '3763996463',
    );
    expect(result.retcode).toBe(200);
    expect(result.status).toBe('failed');
  });

  test('keeps the packet fallback when native sendNudge is unavailable', async () => {
    const sendNudge = vi.fn();
    const core = createPokeCore(sendNudge);
    core.context.session.getMsgService = () => ({}) as any;
    const action = new GroupPoke({} as any, core as any);

    const result = await action.handle({ group_id: '799915082', user_id: '3763996463' }, 'test', {} as any);

    expect(result.retcode).toBe(0);
    expect(sendNudge).not.toHaveBeenCalled();
    expect(core.apis.PacketApi.pkt.operation.SendPoke).toHaveBeenCalledWith(true, 799915082, 3763996463);
  });
});
