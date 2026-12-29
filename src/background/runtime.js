import {
  createLogger,
  updateStoreQueued,
  withStoreLock,
  loadRecentStore,
  loadControlSettings,
  switchStoredChat,
  patchPromptAck,
  patchRoomMetadata,
  loadTaskView,
  recentStoreView,
  createGroupRole,
  normalizeLanguage,
  localizedPrompts,
  defaultNodeExecutions,
  maxNodeExecutions,
  defaultReviewAttempts,
  normalizeMessageHighlightColor,
  normalizeSupportedChatConversationUrl,
  extractConversationId,
  parseGroupMentions,
  defaultMentionTargetForMessage,
  roleMentionLabelOptionsFromSettings,
  loadStore,
  maxRoleNameLength,
  assertValidRoleName,
  createGroupRolesBatch,
  createRoleTemplate,
  updateRoleTemplate,
  getRoleTemplateUsage,
  deleteRoleTemplate,
  updateGroupRole,
  deleteGroupRole,
  getDefaultChatSiteUrlForRole,
  defaultMaxRounds,
  maxRounds,
  controlFailure,
  controlSuccess,
  controlActions,
  isControlRecord,
  defaultControlPort,
  protocolVersion,
  createIndexedDbImageAttachmentRepository
} from "./assets/store.js";
const za = "OPENTEAM_GROUP_PUSH", ja = new Set, er = createLogger("background");
function Ba(e) {
    var t;
    return (t = e.tab) == null ? void 0 : t.id;
}
function dr(e) {
    return e.frameId ?? 0;
}
function Vc(e) {
    return typeof e == "number" ? e : void 0;
}
function Yt(e, t) {
    return Ba(t) ?? Vc(e.hostTabId);
}
function Jc(e, t) {
    const r = Ba(e) ?? Vc(t);
    r !== void 0 && ja.add(r);
}
function $n(e) {
    ja.delete(e);
}
function xn() {
    return [
        ...ja
    ];
}
async function otPush(payload) {
    try {
        return await extensionApi.runtime.sendMessage({
            type: za,
            payload
        });
    } catch (err) {
        er.debug('workspace unavailable', {
            error: String(err)
        });
    }
}
async function $m(store, options = {}) {
    return otPush({
        type: 'GROUP_STORE_UPDATED',
        store:recentStoreView(store),
        excludeTabId: options.excludeTabId
    });
}
async function Pm(controlStatus) {
    return otPush({
        type: 'GROUP_CONTROL_STATUS_UPDATED',
        controlStatus
    });
}
async function ga(message) {
    return otPush({
        type: 'GROUP_DELIVERY_ERROR',
        message
    });
}
async function Hs(chatId, roleId, reason) {
    return (await otPush({
        type: 'GROUP_ROLE_RECOVERY_REQUEST',
        chatId,
        roleId,
        reason
    }))?.ok === true;
}
function Dm(e) {
    return typeof e == "object" && e !== null && !Array.isArray(e);
}

