import { OneBotAction } from '@/napcat-onebot/action/OneBotAction';
import { ActionName } from '@/napcat-onebot/action/router';
import { Static, Type } from '@sinclair/typebox';
import { ChatType } from 'napcat-core';

import { PacketActionsExamples } from '../example/PacketActionsExamples';

export const SendPokePayloadSchema = Type.Object({
  group_id: Type.Optional(Type.String({ description: '群号' })),
  user_id: Type.String({ description: '用户QQ' }),
  target_id: Type.Optional(Type.String({ description: '目标QQ' })),
});

export type SendPokePayload = Static<typeof SendPokePayloadSchema>;
export class SendPokeBase extends OneBotAction<SendPokePayload, void> {
  override payloadSchema = SendPokePayloadSchema;
  override returnSchema = Type.Null();
  override actionSummary = '发送戳一戳';
  override actionDescription = '在群聊或私聊中发送戳一戳动作';
  override actionTags = ['核心接口'];
  override payloadExample = PacketActionsExamples.SendPoke.payload;
  override returnExample = PacketActionsExamples.SendPoke.response;

  async _handle (payload: SendPokePayload) {
    // 这里的 !! 可以传入空字符串 忽略这些数据有利用接口统一接口
    const target_id = payload.target_id?.toString() || payload.user_id?.toString();
    const peer_id = payload.group_id?.toString() || payload.user_id?.toString();

    const is_group = !!payload.group_id;
    if (!target_id || !peer_id) {
      throw new Error('请检查参数，缺少 user_id 或 group_id');
    }

    const msgService = this.core.context.session.getMsgService();
    if (typeof msgService.sendNudge === 'function') {
      let contactUid = peer_id;
      if (!is_group) {
        contactUid = await this.core.apis.UserApi.getUidByUinV2(peer_id) ?? '';
        if (!contactUid) throw new Error('戳一戳失败：未能解析目标 UID');
      }
      const result = await msgService.sendNudge({
        chatType: is_group ? ChatType.KCHATTYPEGROUP : ChatType.KCHATTYPEC2C,
        peerUid: contactUid,
        guildId: '',
      }, target_id, is_group ? peer_id : target_id);
      if (Number(result?.result) !== 0) {
        throw new Error(`戳一戳失败：${result?.errMsg || '未知错误'} (result=${result?.result ?? 'undefined'})`);
      }
      return;
    }

    if (!this.core.apis.PacketApi.available) {
      throw new Error('当前 NTQQ 不支持 sendNudge，且 packetBackend 不可用');
    }
    await this.core.apis.PacketApi.pkt.operation.SendPoke(is_group, +peer_id, +target_id);
  }
}

export class SendPoke extends SendPokeBase {
  override actionName = ActionName.SendPoke;
}
export class GroupPoke extends SendPokeBase {
  override actionName = ActionName.GroupPoke;
}
export class FriendPoke extends SendPokeBase {
  override actionName = ActionName.FriendPoke;
}
