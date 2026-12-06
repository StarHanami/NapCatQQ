import { describe, expect, test, vi } from 'vitest';
import { NapProtoMsg } from 'napcat-protobuf';
import { PacketOperationContext } from '@/napcat-core/packet/context/operationContext';
import { OidbSvcTrpcTcpBase } from '@/napcat-core/packet/transformer/proto/oidb/OidbBase';

const successResponse = Buffer.from(new NapProtoMsg(OidbSvcTrpcTcpBase).encode({
  command: 0xED3,
  subCommand: 1,
  errorCode: 0,
  body: Buffer.alloc(0),
  errorMsg: '',
  isReserved: 1,
}));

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
});
