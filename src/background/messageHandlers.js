function createMessageHandlers(deps) {
    const externalClient = deps.externalModelClient ?? createExternalModelClient(), externalRuns = deps.externalModelRuns ?? createExternalModelRunRegistry(), sendMessage = async (h)=>{
        const y = Ge(h.chatId, "缺少群聊 ID"), m = Ge(h.raw, "訊息內容不能為空"), _ = deps.now();
        deps.log.info("message-send:start", {
            chatId: y,
            rawLength: m.length
        });
        const { store: k, result: x } = await mutateStore((I)=>{
            const E = requireStoredChat(I, y);
            // A reconnect must resolve to the original task even after the wave ends.
            const requestId=h.requestId;
            if(requestId!=null){
                if(typeof requestId!=='string'||!/^[A-Za-z0-9_.:-]{1,128}$/.test(requestId))throw Error('任務識別碼格式不正確');
                const previous=E.messageIds.findLast(id=>I.messagesById[id]?.requestId===requestId);
                if(previous){
                    const old=I.messagesById[previous];
                    const parsed=parseGroupMentions(m,getChatRoles(I,E),{...roleMentionLabelOptionsFromSettings(I.settings),defaultTarget:defaultMentionTargetForMessage(m,E)});
                    if(!parsed.ok||old.content!==parsed.content||(old.senderRoleId||'')!==(h.publisherId||'')||
                       JSON.stringify(old.targetRoleIds)!==JSON.stringify(parsed.targetRoleIds.filter(id=>id!==h.publisherId)))
                        throw Error('任務識別碼已用於其他內容或成員');
                    const failed=Object.values(old.deliveryStatus??{}).includes('error')||old.status==='error'||
                        E.messageIds.some(id=>{
                            const reply=I.messagesById[id];
                            return reply?.sourceMessageId===old.id&&(reply.status==='error'||
                                (reply.status==='received'&&!reply.content?.trim()&&!reply.attachments?.length));
                        });
                    if((old.interrupted||failed)&&E.otWave?.messageId!==old.id)throw Error('原任務有失敗或空白回覆，未重送。請核對原始視窗，再對失敗成員使用「重新回覆」。');
                    return {duplicate:true,message:old};
                }
            }
            if (E.otWave && !h.interrupt) throw Error('本輪抽號回覆尚未結束，請稍後再傳送。');
            const A = getChatRoles(I, E), U = parseGroupMentions(m, A, {
                ...roleMentionLabelOptionsFromSettings(I.settings),
                defaultTarget: defaultMentionTargetForMessage(m, E)
            });
            if (!U.ok) throw new Error(U.error);
            let F = U.targetRoleIds;
            let otAuthor;
            if (h.publisherId !== undefined && h.publisherId !== '') {
                otAuthor = A.find((role)=>role.id === h.publisherId && role.chatId === E.id);
                if (!otAuthor) throw Error('任務發布者不在本群，請重新指定');
                F = F.filter((id)=>id !== otAuthor.id);
                if (!F.length) throw Error('請選擇發布者以外的成員');
            }
            deps.log.debug("message-send:parsed-targets", {
                chatId: E.id,
                targetRoleIds: F
            });
            const interrupted = h.interrupt && F.length ? interruptRound(I,E,_) : [];
            const N = F.map((P)=>I.rolesById[P]).filter((P)=>!!P), q = N.filter((P)=>rr(P) ? !bf(I, P) : !isRoleDeliverable(P, deps.runtimeFrames.getByRole(E.id, P.id), _)), J = N.filter((P)=>!q.includes(P));
            if (q.length > 0 && J.length === 0) throw deps.log.warn("message-send:unavailable-targets", {
                chatId: E.id,
                targets: q.map((P)=>({
                        id: P.id,
                        name: P.name,
                        status: P.status,
                        updatedAt: P.updatedAt,
                        staleThinking: isStaleThinkingRole(P, _),
                        binding: rr(P) ? void 0 : deps.runtimeFrames.getByRole(E.id, P.id)
                    }))
            }), new Error(`以下人員不可用，請等待或恢復：${q.map((P)=>P.name).join("、")}`);
            q.length > 0 && deps.log.warn("message-send:partial-unavailable-targets", {
                chatId: E.id,
                skippedTargets: q.map((P)=>({
                        id: P.id,
                        name: P.name,
                        status: P.status,
                        updatedAt: P.updatedAt,
                        staleThinking: isStaleThinkingRole(P, _),
                        binding: rr(P) ? void 0 : deps.runtimeFrames.getByRole(E.id, P.id)
                    })),
                deliverableTargetIds: J.map((P)=>P.id)
            });
            for (const P of J)recoverDeliverableRoleStatus(P, _, deps.log);
            const authorName = (!E.directKey && E.myName) || I.settings.personalName;
            const B = resolveReference(I, E, h.reference ?? (Array.isArray(h.references) ? h.references[0] : void 0), deps.newId), ae = {
                id: deps.newId("msg"),
                chatId: E.id,
                seq: E.nextMessageSeq,
                type: "user",
                ...(requestId ? {requestId}:{}),
                ...(h.stTask===true ? {stTask:true,stCliRead:true}:{}),
                ...otAuthor ? {
                    senderRoleId: otAuthor.id,
                    senderName: otAuthor.name
                } : authorName ? {senderName:authorName} : {},
                content: U.content,
                targetRoleIds: F,
                mentionedRoleIds: U.mentionedRoleIds,
                mentionsAll: U.mentionsAll,
                references: B ? [
                    B
                ] : void 0,
                createdAt: _,
                status: F.length > 0 ? "pending" : "received",
                deliveryStatus: Object.fromEntries(F.map((P)=>[
                        P,
                        q.some((se)=>se.id === P) ? "error" : "pending"
                    ]))
            };
            if (refreshDeliveryStatus(ae), I.messagesById[ae.id] = ae, E.messageIds.push(ae.id), E.nextMessageSeq += 1, deps.log.info("message-send:stored", {
                chatId: E.id,
                messageId: ae.id,
                targetCount: U.targetRoleIds.length
            }), E.updatedAt = _, F.length === 0) return {
                message: ae,
                deliveries: [],
                externalDeliveries: []
            };
            E.status = "running";
            const Y = getChatMessages(I, E), ye = [], me = [];
            for (const P of startReplySchedule(E, ae, J, A)){
                const se = buildRoleDeliveryPlan({
                    store: I,
                    chat: E,
                    role: P,
                    userMessage: ae,
                    roles: A,
                    messages: Y,
                    reference: B,
                    timestamp: _,
                    newId: deps.newId,
                    runtimeFrames: deps.runtimeFrames
                });
                se.delivery && ye.push(se.delivery), se.externalDelivery && me.push(se.externalDelivery), !se.includesPersona && se.delivery && deps.log.debug("prompt:persona-skipped", {
                    chatId: E.id,
                    roleId: P.id,
                    messageId: ae.id,
                    conversationUrlPresent: !!P.geminiConversationUrl,
                    contextCursor: P.contextCursor,
                    roleHistoryCount: se.roleHistoryCount,
                    personaLength: readPersonaLength(P)
                }), P.status = "thinking", P.lastPromptMessageId = ae.id, P.replyAttemptId = se.replyAttemptId, P.updatedAt = _;
            }
            for (const P of q){
                const se = P.status === "thinking" && !isStaleThinkingRole(P, _);
                se || (P.status = "error"), P.updatedAt = _, P.lastPromptMessageId === ae.id && delete P.lastPromptMessageId, se || delete P.replyAttemptId;
            }
            return {
                message: ae,
                interrupted, deliveries: ye,
                externalDeliveries: me
            };
        });
        if(x.duplicate){logTeamEvent(k.rolesById[x.message.targetRoleIds[0]],"duplicate");return {ok:true,duplicate:true,message:x.message,deliveries:[],store:k};}
        deps.log.info("message-send:deliveries-ready", {
            chatId: y,
            messageId: x.message.id,
            deliveries: [
                ...x.deliveries.map((I)=>({
                        roleId: I.roleId,
                        modelSource: "site",
                        chatSite: I.chatSite,
                        tabId: I.tabId,
                        frameId: I.frameId,
                        contentLength: I.message.content.length
                    })),
                ...x.externalDeliveries.map((I)=>({
                        roleId: I.roleId,
                        modelSource: "external",
                        modelId: I.model.id,
                        contentLength: I.prompt.length
                    }))
            ]
        }), await deps.broadcastStoreUpdated(k);
        await stopInterrupted(deps,externalRuns,y,x.interrupted);
        await Promise.all([
            sendPromptDeliveries(deps, y, x.message.id, x.deliveries),
            ...x.externalDeliveries.map((plan)=>sendExternalModelDelivery(deps, externalClient, externalRuns, plan))
        ]);
        let T = x.externalDeliveries.length ? await loadStore() : k;
        return {
            ok: !0,
            message: x.message,
            deliveries: [
                ...x.deliveries.map((I)=>({
                        roleId: I.roleId,
                        modelSource: "site"
                    })),
                ...x.externalDeliveries.map((I)=>({
                        roleId: I.roleId,
                        modelSource: "external"
                    }))
            ],
            store: T
        };
    }, retryReply = async (h)=>{
        const y = Ge(h.chatId, "缺少群聊 ID"), m = Ge(h.roleId, "缺少人員 ID"), _ = deps.now();
        let k = [];
        const { store: x, result: T } = await mutateStore((A)=>{
            var ye, me;
            const U = requireStoredChat(A, y), F = requireRole(A, U.id, m), K = Te(h.messageId), N = U.otWave ? (()=>{
                throw Error('請等本輪抽號回覆完成後再重試。');
            })() : resolveRetryTarget(A, U, F, K, deps.log), q = N == null ? void 0 : N.userMessage;
            if (!q) throw new Error(K ? "該訊息沒有傳送給這個人員" : "找不到可重試的使用者訊息");
            N != null && N.discardMessageId && (k = readyAttachmentIds((ye = A.messagesById[N.discardMessageId]) == null ? void 0 : ye.attachments), discardMessage(A, U, N.discardMessageId));
            const J = getChatRoles(A, U), B = getChatMessages(A, U), ae = (me = q.references) == null ? void 0 : me[0], Y = buildRoleDeliveryPlan({
                store: A,
                chat: U,
                role: F,
                userMessage: q,
                roles: J,
                messages: B,
                reference: ae,
                timestamp: _,
                newId: deps.newId,
                runtimeFrames: deps.runtimeFrames
            });
            return q.deliveryStatus ?? (q.deliveryStatus = {}), q.deliveryStatus[F.id] = "pending", q.status = "pending", F.status = "thinking", F.lastPromptMessageId = q.id, F.replyAttemptId = Y.replyAttemptId, F.updatedAt = _, U.status = "running", U.updatedAt = _, Y;
        });
        await deleteAttachmentIdsBestEffort(deps, k, "role-retry-reply:attachment-cleanup-failed"), await deps.broadcastStoreUpdated(x);
        const I = "externalDelivery" in T ? T.externalDelivery : void 0;
        if (I) return deps.log.info("role-retry-reply:deliver-external", {
            chatId: y,
            roleId: m,
            messageId: I.messageId,
            replyAttemptId: I.replyAttemptId,
            modelId: I.model.id
        }), {
            ok: !0,
            store: await sendExternalModelDelivery(deps, externalClient, externalRuns, I) ?? x,
            messageId: I.messageId
        };
        const E = "delivery" in T ? T.delivery : void 0;
        if (!E) throw new Error("重試投遞生成失敗");
        return deps.log.info("role-retry-reply:deliver", {
            chatId: y,
            roleId: m,
            messageId: E.message.messageId,
            replyAttemptId: E.message.replyAttemptId,
            tabId: E.tabId,
            frameId: E.frameId
        }), await enqueuePromptDelivery(deps, y, E.message.messageId, E), {
            ok: !0,
            store: x,
            messageId: E.message.messageId
        };
    }, stopReply = async (h)=>{
        const y = Ge(h.chatId, "缺少群聊 ID"), m = Ge(h.roleId, "缺少人員 ID"), { result: _ } = await mutateStore((T)=>{
            const I = requireStoredChat(T, y), E = requireRole(T, I.id, m);
            if (E.status !== "thinking" || !E.lastPromptMessageId) throw new Error("該人員當前沒有正在回覆的任務");
            return {
                messageId: E.lastPromptMessageId,
                replyAttemptId: E.replyAttemptId,
                isExternal: rr(E)
            };
        });
        let otLocal = false;
        if (_.isExternal) externalRuns.abort(y, m, _.replyAttemptId);
        else {
            const T = deps.runtimeFrames.getByRole(y, m);
            if (!(T != null && T.ready)) otLocal = true;
            else {
                const I = await deps.sendRoleMessage(T.tabId, T.frameId, {
                    type: "TEAM_STOP_GENERATION",
                    chatId: y,
                    roleId: m,
                    messageId: _.messageId,
                    replyAttemptId: _.replyAttemptId
                }).catch(()=>({
                        localOnly: true
                    }));
                if (Xt(I) && I.ok === !1) throw new Error(Te(I.error) ?? "停止回覆失敗");
                otLocal = I?.localOnly === true || !I;
            }
        }
        const k = deps.now(), { store: x } = await mutateStore((T)=>{
            const I = requireStoredChat(T, y), E = requireRole(T, I.id, m);
            if (E.lastPromptMessageId !== _.messageId || E.replyAttemptId !== _.replyAttemptId || E.status !== "thinking") return;
            (_.isExternal ? finalizeActiveExternalAssistantReply(T, I, E, _.messageId) : !1) || (E.status = "stopped", E.replyAttemptId = deps.newId("stopped")), E.updatedAt = k, I.status = deps.getChatStatusFromRoles(T, I), I.updatedAt = k;
        });
        return deps.log.info("role-stop-reply:stopped", {
            chatId: y,
            roleId: m,
            messageId: _.messageId,
            modelSource: _.isExternal ? "external" : "site"
        }), await deps.broadcastStoreUpdated(x), {
            ok: !0,
            store: x,
            localOnly: otLocal,
            messageId: _.messageId
        };
    }, createHighlight = async (h)=>{
        const y = Ge(h.chatId, "缺少群聊 ID"), m = Ge(h.messageId, "缺少訊息 ID"), _ = Ge(h.text, "高亮內容不能為空"), k = Tc(h.startOffset, "缺少高亮起點"), x = Tc(h.endOffset, "缺少高亮終點"), T = normalizeMessageHighlightColor(h.color);
        if (x <= k) throw new Error("高亮範圍無效");
        const I = deps.now(), { store: E } = await mutateStore((A)=>{
            var K;
            const U = requireStoredChat(A, y), F = A.messagesById[m];
            if (!F || F.chatId !== U.id) throw new Error("找不到訊息");
            if (k < 0 || x > F.content.length || F.content.slice(k, x) !== _) throw new Error("高亮範圍與訊息內容不匹配");
            A.messageHighlightsById ?? (A.messageHighlightsById = {}), (K = A.messageHighlightsById)[m] ?? (K[m] = []), A.messageHighlightsById[m].push({
                id: deps.newId("highlight"),
                messageId: m,
                text: _,
                startOffset: k,
                endOffset: x,
                color: T,
                createdAt: I
            });
        });
        return await deps.broadcastStoreUpdated(E), {
            ok: !0,
            store: E
        };
    }, resyncReply = async (h)=>{
        const y = Ge(h.chatId, "缺少群聊 ID"), m = Ge(h.roleId, "缺少人員 ID"), _ = Ge(h.messageId, "缺少訊息 ID"), k = deps.runtimeFrames.getByRole(y, m);
        if (!(k != null && k.ready)) throw new Error("人員 iframe 尚未就緒，請先恢復人員");
        const { store: x, result: T } = await mutateStore((E)=>{
            const A = requireStoredChat(E, y), U = requireRole(E, A.id, m), F = E.messagesById[_];
            if (!isAssistantMessageForRole(F, A, U)) throw new Error("該回覆不屬於這個人員");
            return {
                currentContent: F.content
            };
        });
        deps.log.warn("message-resync-reply:request", {
            chatId: y,
            roleId: m,
            messageId: _,
            tabId: k.tabId,
            frameId: k.frameId,
            currentContentLength: T.currentContent.length
        });
        const I = await deps.sendRoleMessage(k.tabId, k.frameId, {
            type: "TEAM_RESYNC_REPLY",
            chatId: y,
            roleId: m,
            messageId: _,
            currentContent: T.currentContent
        });
        if (Xt(I) && I.ok === !1) throw new Error(Te(I.error) ?? "重新同步回覆失敗");
        if (Xt(I) && Xt(I.store)) {
            const E = Xt(I.message) ? I.message : void 0;
            return deps.log.warn("message-resync-reply:updated-store", {
                chatId: y,
                roleId: m,
                messageId: _,
                updatedContentLength: typeof (E == null ? void 0 : E.content) == "string" ? E.content.length : void 0
            }), {
                ok: !0,
                store: I.store,
                message: I.message,
                messageId: _
            };
        }
        return deps.log.warn("message-resync-reply:no-updated-store", {
            chatId: y,
            roleId: m,
            messageId: _,
            response: I
        }), {
            ok: !0,
            store: x,
            messageId: _
        };
    }, u = async (h, y)=>{
        const m = Yt(h, y);
        if (m === void 0) throw new Error("缺少 sender tab");
        Jc(y, m);
        const _ = Ge(h.chatId, "缺少群聊 ID"), k = Ge(h.roleId, "缺少人員 ID"), x = dr(y), T = deps.now();
        deps.log.info("frame-ready:received", {
            chatId: _,
            roleId: k,
            tabId: m,
            frameId: x,
            senderTabId: Ba(y),
            hostTabId: h.hostTabId,
            senderUrl: y.url,
            conversationId: h.conversationId,
            conversationUrl: h.conversationUrl
        }), deps.runtimeFrames.bind({
            chatId: _,
            roleId: k,
            tabId: m,
            frameId: x,
            ready: !0,
            lastSeenAt: T
        });
        const { store: I, result: E } = await mutateStore((A)=>{
            const U = requireStoredChat(A, _), F = requireRole(A, U.id, k);
            return F.status = F.lastPromptMessageId && F.replyAttemptId && F.stPending ? "thinking":"ready", F.updatedAt = T, updateConversation(F, Te(h.conversationUrl), Te(h.conversationId)), U.status = deps.getChatStatusFromRoles(A, U), U.updatedAt = T, {
                role: F,
                replyHistory: getRoleReplyHistory(A, U, F.id)
            };
        });
        return deps.log.info("frame-ready:store-updated", {
            chatId: _,
            roleId: k,
            roleName: E.role.name,
            status: E.role.status,
            replyHistoryCount: E.replyHistory.length,
            binding: deps.runtimeFrames.getByRole(_, k)
        }), await deps.broadcastStoreUpdated(I), {
            ok: !0,
            role: E.role,
            replyHistory: E.replyHistory,
            store: I
        };
    };
    return [
        {
            type: "GROUP_ROLE_RETRY_REPLY",
            handler: retryReply
        },
        {
            type: "GROUP_ROLE_STOP_REPLY",
            handler: stopReply
        },
        {
            type: "GROUP_MESSAGE_HIGHLIGHT_CREATE",
            handler: createHighlight
        },
        {
            type: "GROUP_MESSAGE_RESYNC_REPLY",
            handler: resyncReply
        },
        {
            type: "GROUP_MESSAGE_SEND",
            handler: sendMessage
        },
        {
            type: "TEAM_FRAME_ROLE_READY",
            handler: (h, y)=>Te(h.chatId) ? u(h, y) : {
                    ok: !1,
                    error: "TEAM_FRAME_ROLE_READY 缺少 chatId"
                }
        },
        {
            type: "TEAM_ROLE_CONVERSATION_UPDATED",
            handler: async (h, y)=>{
                const m = readIdentity(deps, h, y), { store: _, result: k } = await mutateRoomMetadata(m.chatId,(x)=>{
                    const T = requireStoredChat(x, m.chatId), I = requireRole(x, T.id, m.roleId);
                    const previousUrl=I.geminiConversationUrl, previousId=I.geminiConversationId;
                    updateConversation(I, Te(h.conversationUrl), Te(h.conversationId));
                    if(previousUrl!==I.geminiConversationUrl||previousId!==I.geminiConversationId)T.updatedAt=I.updatedAt=deps.now();
                    return I;
                });
                return await deps.broadcastStoreUpdated(_), {
                    ok: !0,
                    role: k,
                    store: _
                };
            }
        },
        {
            type: "TEAM_SEND_ACK",
            handler: async (h, y)=>{
                const m = readIdentity(deps, h, y), _ = Ge(h.messageId, "缺少訊息 ID");
                deps.log.info("send-ack:received", {
                    ...m,
                    messageId: _,
                    senderUrl: y.url,
                    tabId: Yt(h, y),
                    frameId: dr(y)
                });
                const acknowledge = (chat,role,message)=>{
                    if (!message || message.chatId!==chat.id || role.chatId!==chat.id ||
                        message.deliveryStatus?.[role.id]!=="pending" || role.lastPromptMessageId!==_ ||
                        (h.replyAttemptId && h.replyAttemptId!==role.replyAttemptId) ||
                        ((role.stPending?.read || role.stPending?.feedback) && !h.replyAttemptId)) return false;
                    message.deliveryStatus[role.id]="sent";
                    refreshDeliveryStatus(message);
                    role.updatedAt=chat.updatedAt=deps.now();
                    return true;
                };
                const patch = await patchPromptAck(m.chatId,m.roleId,_,acknowledge);
                const result = patch ?? await mutateStore(db=>{
                    const chat=requireStoredChat(db,m.chatId);
                    return acknowledge(chat,requireRole(db,chat.id,m.roleId),db.messagesById[_]);
                });
                const ignored = patch ? patch.ignored : !result.result;
                if (!ignored) await deps.broadcastStoreUpdated(result.store);
                return {ok:true,ignored,store:result.store};
            }
        },
        {
            type: "TEAM_ROLE_STATUS",
            handler: async (h, y)=>{
                const m = Zm(h.status);
                if (!m) return {
                    ok: !1,
                    error: "未知人員狀態"
                };
                const _ = readIdentityOptional(deps, h, y);
                if (!_) return deps.log.warn("role-status:missing-identity", {
                    runtimeStatus: h.status,
                    mappedStatus: m,
                    error: h.error,
                    senderUrl: y.url,
                    tabId: Yt(h, y),
                    frameId: dr(y)
                }), {
                    ok: !1,
                    error: "缺少 chatId/roleId，已忽略狀態更新"
                };
                const k = deps.now();
                deps.log.info("role-status:received", {
                    ..._,
                    runtimeStatus: h.status,
                    mappedStatus: m,
                    error: h.error,
                    senderUrl: y.url,
                    tabId: Yt(h, y),
                    frameId: dr(y)
                });
                const { store: x, result: T } = await mutateRoomMetadata(_.chatId,(I)=>{
                    const E = requireStoredChat(I, _.chatId), A = requireRole(I, E.id, _.roleId), U = m === "error" && !!A.lastPromptMessageId;
                    if(A.stPending && A.lastPromptMessageId && A.replyAttemptId && ["ready","loading"].includes(m))return A;
                    if(A.status===m && !A.lastPromptMessageId && m!=="stopped")return A;
                    return A.status = U ? "thinking" : m, A.updatedAt = k, (m === "ready" || m === "error" && !U) && delete A.lastPromptMessageId, (m === "ready" || m === "error" && !U) && delete A.replyAttemptId, m === "stopped" && (A.replyAttemptId = deps.newId("stopped")), E.status = deps.getChatStatusFromRoles(I, E), E.updatedAt = k, A;
                });
                return await deps.broadcastStoreUpdated(x), {
                    ok: !0,
                    role: T,
                    store: x
                };
            }
        },
        {
            type: "TEAM_ROLE_REPLY",
            handler: async (h, y)=>{
                var q;
                const m = readIdentity(deps, h, y), _ = wc(h.content), k = readReplyImageSources(h.images);
                if (!_ && k.length === 0) throw new Error("回覆內容不能為空");
                if (k.length > 0 && !isBoundChatGptSender(deps, m, h, y)) throw new Error("圖片回覆只能來自已綁定的 ChatGPT 頁面");
                const x = h.contentFormat === "markdown" ? "markdown" : void 0, T = Te(h.messageId), I = Te(h.replyAttemptId), E = deps.now(), A = deps.newId("msg"), U = k.length > 0 ? await xc(deps).captureReplyImages({
                    chatId: m.chatId,
                    messageId: A,
                    images: k
                }) : void 0;
                deps.log.info("role-reply:received", {
                    ...m,
                    promptMessageId: T,
                    replyAttemptId: I,
                    contentLength: _.length,
                    imageCount: k.length,
                    senderUrl: y.url
                });
                let F;
                try {
                    F = await mutateStore(async (J)=>{
                        var me;
                        const B = requireStoredChat(J, m.chatId), ae = requireRole(J, B.id, m.roleId), Y = Qr(J, B, ae, T, I);
                        if (Y || (ae.stPending && !I)) return {
                            ignored: !0,
                            reason: Y,
                            roleId: ae.id,
                            promptMessageId: T
                        };
                        if (ae.stPending?.feedback || (ae.stPending?.read && /^<ST_FEEDBACK:/.test(_.trim()))) {
                            if (!isPrivateFrame(deps,ae,B,h,y)) return {ignored:true,reason:'receipt-source-mismatch'};
                            const feedback = noteFeedbackCode(_), noteOp=ae.stPending.noteOp;
                            if(feedback==='OTHER'&&/<ST_(?:QUIET|FEEDBACK:[A-Z]+)>/.test(_)&&!/^<ST_FEEDBACK:[A-Z]+>$/.test(_))logTeamEvent(ae,'mixedReceipt');
                            if(ae.stPending.read) stConfirm(ae,ae.replyAttemptId);
                            delete ae.stPending;
                            return {...otFinishQuiet(deps,J,B,ae,T,E),feedback,noteOp,discardImages:true};
                        }
                        if(J.messagesById[T]?.cancelledPoll || scheduleControl(B.otWave?.messageId===T?B.otWave:null,ae,_)){
                            updateConversation(ae,Te(h.conversationUrl),Te(h.conversationId))
                            stConfirm(ae,I)
                            return {...otFinishQuiet(deps,J,B,ae,T,E),discardImages:true,timing:true}
                        }
                        const fileMeta={chatId:B.id,sourceMessageId:T,id:A,roleId:ae.id};
                        const rawText=typeof h.content==="string"?h.content.trimEnd():_;
                        const safeText=J.messagesById[T]?.stTask?await stCollectReport(J,ae,fileMeta,rawText,!!ae.stPending?.read):rawText;
                        const noteQuery=!fileMeta.stFile&&!k.length && !J.messagesById[T]?.orchestrationRunId && !J.messagesById[T]?.orchestrationKind && stReadRequest(safeText);
                        if ((ae.stPending?.read || noteQuery || stMemoLine(_).note) && !isPrivateFrame(deps,ae,B,h,y))
                            return {ignored:true,reason:'note-source-mismatch'};
                        updateConversation(ae, Te(h.conversationUrl), Te(h.conversationId));
                        const afterRead=!!ae.stPending?.read;
                        if(noteQuery?.body)noteQuery.body=publicNoteText(J,ae,noteQuery.body,afterRead);
                        const readPlan=noteQuery && prepareNoteRead(deps,J,B,ae,h,y,noteQuery);
                        if (readPlan?.ignored || (readPlan && !noteQuery.body)) return readPlan;
                        if(readPlan && noteQuery.body && B.otWave?.messageId===T)B.otWave.spoke=true;
                        const priorId=ae.stPending?.publicReplyId;
                        const priorBody=priorId && J.messagesById[priorId]?.content;
                        if (!readPlan) stConfirm(ae, ae.replyAttemptId);
                        const stBody = noteQuery ? noteQuery.body : stReply(J, B, ae, T, safeText, k.length > 0, !!priorId,afterRead);
                        const silent = !k.length && (!stBody.trim() || (priorBody && stBody.trim()===priorBody.trim()) || stBody.trim() === "<ST_QUIET>" || otQuietMatch(stBody, ae.replyAttemptId));
                        if (silent) {
                            const lookup = prepareNoteReceipt(deps,J,B,ae,T);
                            return lookup ? {lookup} : otFinishQuiet(deps,J,B,ae,T,E);
                        }
                        const ye = {
                            id: A,
                            chatId: B.id,
                            seq: B.nextMessageSeq,
                            type: "assistant",
                            content: stBody,
                            ...(fileMeta.stFile?{stFile:fileMeta.stFile}:{}),
                            contentFormat: x,
                            ...U != null && U.length ? {
                                attachments: U
                            } : {},
                            roleId: ae.id,
                            roleName: ae.name,
                            sourceMessageId: T,
                            createdAt: E,
                            status: "received"
                        };
                        J.messagesById[ye.id] = ye;
                        B.messageIds.push(ye.id);
                        B.nextMessageSeq += 1;
                        markChatHasNewMessage(J, B);
                        if (readPlan) {
                            ae.stPending.publicReplyId=ye.id;
                            ae.lastReplyAt=B.updatedAt=E;
                            return {...readPlan,reply:ye};
                        }
                        if (T) {
                            const P = J.messagesById[T];
                            (me = P == null ? void 0 : P.deliveryStatus) != null && me[ae.id] && (P.deliveryStatus[ae.id] = "received", refreshDeliveryStatus(P));
                        }
                        const lookup=prepareNoteReceipt(deps,J,B,ae,T);
                        if (lookup) return {lookup,reply:ye};
                        return ae.status = "ready", ae.lastReplyAt = E, ae.updatedAt = E, (!T || ae.lastPromptMessageId === T) && delete ae.lastPromptMessageId, (!I || ae.replyAttemptId === I) && delete ae.replyAttemptId, B.status = deps.getChatStatusFromRoles(J, B), B.updatedAt = E, {
                            ignored: !1,
                            reply: ye
                        };
                    });
                } catch (J) {
                    throw await ca(deps, U, "role-reply:attachment-cleanup-failed"), J;
                }
                const { store: K, result: N } = F;
                if (N.lookup) {
                    const sent = await deliverPrivatePrompt(deps,N.lookup,N.reply);
                    await deps.broadcastStoreUpdated(sent.store);
                    return sent;
                }
                if (N.discardImages) await ca(deps,U,"private-reply:discard-images");
                if (N.discardImages && !N.feedback && !N.timing) logTeamEvent(K.rolesById[m.roleId],"acknowledged");
                if (N.feedback) await showNoteFault(deps,K.rolesById[m.roleId],N.feedback,N.noteOp);
                if (N.quiet) {
                    await deps.promptDeliveryLimiter?.complete(m.chatId,T,m.roleId);
                    const store = await Sf(deps, {
                        chatId: m.chatId,
                        roleId: m.roleId,
                        promptMessageId: T,
                        quiet: true
                    });
                    return {
                        ok: true,
                        store: store || K
                    };
                }
                return N.ignored ? (await ca(deps, U, "role-reply:attachment-cleanup-failed"), deps.log.warn("role-reply:ignored-stale", {
                    ...m,
                    promptMessageId: N.promptMessageId,
                    reason: N.reason
                }), {
                    ok: !0,
                    ignored: !0,
                    reason: N.reason,
                    store: K
                }) : (deps.log.info("role-reply:stored", {
                    chatId: N.reply.chatId,
                    roleId: N.reply.roleId,
                    replyMessageId: N.reply.id
                }), await deps.broadcastStoreUpdated(K), T && await ((q = deps.promptDeliveryLimiter) == null ? void 0 : q.complete(m.chatId, T, m.roleId)), T && await Sf(deps, {
                    chatId: m.chatId,
                    roleId: m.roleId,
                    promptMessageId: T,
                    replyMessage: N.reply
                }), {
                    ok: !0,
                    message: N.reply,
                    store: K
                });
            }
        },
        {
            type: "TEAM_ROLE_REPLY_RESYNC",
            handler: async (h, y)=>{
                const m = readIdentity(deps, h, y), _ = Ge(h.messageId, "缺少訊息 ID"), k = wc(h.content), x = readReplyImageSources(h.images);
                if (!k && x.length === 0) throw new Error("回覆內容不能為空");
                if (x.length > 0 && !isBoundChatGptSender(deps, m, h, y)) throw new Error("圖片回覆只能來自已綁定的 ChatGPT 頁面");
                const T = h.contentFormat === "markdown" ? "markdown" : void 0, I = deps.now(), E = x.length > 0 ? await xc(deps).captureReplyImages({
                    chatId: m.chatId,
                    messageId: _,
                    images: x
                }) : [];
                deps.log.info("role-reply-resync:received", {
                    ...m,
                    messageId: _,
                    contentLength: k.length,
                    imageCount: x.length,
                    senderUrl: y.url
                });
                let A;
                try {
                    A = await mutateStore((K)=>{
                        const N = requireStoredChat(K, m.chatId), q = requireRole(K, N.id, m.roleId), J = K.messagesById[_];
                        if (!isAssistantMessageForRole(J, N, q)) throw new Error("該回覆不屬於這個人員");
                        const B = readyAttachmentIds(J.attachments);
                        if(J.stFile||K.messagesById[J.sourceMessageId]?.stTask)throw Error("任務回覆不允許從原始頁面覆蓋，請重新回覆。");
                        const safeText=publicNoteText(K,q,stVisible(k));
                        if(!safeText && !E.length)throw Error("未找到可公開的回覆，已保留原訊息。");
                        return updateConversation(q, Te(h.conversationUrl), Te(h.conversationId)), J.content = safeText, J.contentFormat = T, J.attachments = E.length > 0 ? E : void 0, J.status = "received", N.updatedAt = I, {
                            message: J,
                            previousAttachmentIds: B
                        };
                    });
                } catch (K) {
                    throw await ca(deps, E, "role-reply-resync:attachment-cleanup-failed"), K;
                }
                const { store: U, result: F } = A;
                return await deleteAttachmentIdsBestEffort(deps, F.previousAttachmentIds, "role-reply-resync:previous-attachment-cleanup-failed"), deps.log.info("role-reply-resync:stored", {
                    chatId: F.message.chatId,
                    roleId: F.message.roleId,
                    replyMessageId: F.message.id
                }), await deps.broadcastStoreUpdated(U), {
                    ok: !0,
                    message: F.message,
                    store: U
                };
            }
        },
        {
            type: "TEAM_ROLE_ERROR",
            handler: async (h, y)=>{
                var A;
                const m = readIdentity(deps, h, y), _ = Te(h.reason) ?? Te(h.error) ?? "人員執行失敗", k = Te(h.messageId), x = Te(h.replyAttemptId);
                deps.log.warn("role-error:received", {
                    ...m,
                    promptMessageId: k,
                    replyAttemptId: x,
                    reason: _,
                    senderUrl: y.url,
                    tabId: Yt(h, y),
                    frameId: dr(y)
                });
                // A site error may follow a successful click. Only the pre-delivery path can retry automatically.
                const I = deps.now(), { store: E, result: state } = await mutateStore((U)=>{
                    var N;
                    const F = requireStoredChat(U, m.chatId), K = requireRole(U, F.id, m.roleId);
                    if ((K.stPending && (!x||!k)) || (k && k!==K.lastPromptMessageId) || (x && x!==K.replyAttemptId)) return "stale";
                    if (K.stPending?.feedback || K.stPending?.read) {
                        if (!k || !x || !isPrivateFrame(deps,K,F,h,y)) return "stale";
                        if (composerFailure(_)&&!Qr(U,F,K,k,x)) {
                            finishComposerFailure(deps,U,F,K,k,_,I)
                            return {composer:true}
                        }
                        const noteOp=K.stPending.noteOp;
                        delete K.stPending;
                        otFinishQuiet(deps,U,F,K,k,I);
                        return {private:true,noteOp};
                    }
                    if (k && x && composerFailure(_) && !Qr(U,F,K,k,x)) {
                        finishComposerFailure(deps,U,F,K,k,_,I)
                        return {composer:true}
                    }
                    if (k && F.otWave?.messageId===k && (F.otWave.activePoll || F.otWave.groups[F.otWave.index]?.offer)) {
                        delete K.stPending;
                        K.status="ready"; K.updatedAt=I;
                        delete K.lastPromptMessageId; delete K.replyAttemptId;
                        const source=U.messagesById[k];
                        source.deliveryStatus[K.id]='error';
                        refreshDeliveryStatus(source);
                        return;
                    }
                    if (K.status = "error", K.updatedAt = I, (!k || K.lastPromptMessageId === k) && delete K.lastPromptMessageId, (!x || K.replyAttemptId === x) && delete K.replyAttemptId, k) {
                        const q = U.messagesById[k];
                        (N = q == null ? void 0 : q.deliveryStatus) != null && N[K.id] && (q.deliveryStatus[K.id] = "error", refreshDeliveryStatus(q)), isUserMessageForRole(q, F, K) && upsertFailedAssistantAfterPrompt(U, F, K, k, _, I, deps.newId);
                    }
                    F.status = deps.getChatStatusFromRoles(U, F), F.updatedAt = K.updatedAt;
                });
                if (state==="stale") return {ok:true,ignored:true,store:E};
                if (state?.composer) {
                    await deps.promptDeliveryLimiter?.complete(m.chatId,k,m.roleId)
                    await deps.broadcastStoreUpdated(E)
                    return {ok:true,store:E}
                }
                if (state?.private) {
                    await showNoteFault(deps,E.rolesById[m.roleId],"FAILED",state.noteOp);
                    await deps.promptDeliveryLimiter?.complete(m.chatId,k,m.roleId);
                    await deps.broadcastStoreUpdated(E);
                    return {ok:true,store:E};
                }
                return await deps.broadcastStoreUpdated(E), await deps.sendError(_), k && await ((A = deps.promptDeliveryLimiter) == null ? void 0 : A.complete(m.chatId, k, m.roleId)), k && await Io(deps, {
                    chatId: m.chatId,
                    roleId: m.roleId,
                    promptMessageId: k,
                    error: _
                }), {
                    ok: !0,
                    store: E
                };
            }
        }
    ];
}
function getRoleReplyHistory(e, t, r, n = 100) {
    const history=[];
    for(let i=t.messageIds.length-1;i>=0 && history.length<n;i--){
        const message=e.messagesById[t.messageIds[i]];
        if(message?.type==="assistant" && message.roleId===r && message.content.trim())history.push(message.content);
    }
    return history.reverse();
}
function Qr(store, chat, role, promptMessageId, o) {
    var i;
    if (!promptMessageId) return "missing-prompt-message-id";
    if (role.lastPromptMessageId !== promptMessageId) return "prompt-message-mismatch";
    if (o && role.replyAttemptId && role.replyAttemptId !== o) return "reply-attempt-mismatch";
    const a = store.messagesById[promptMessageId];
    if (!a || a.chatId !== chat.id || a.type !== "user") return "prompt-message-not-found";
    const s = (i = a.deliveryStatus) == null ? void 0 : i[role.id];
    if (s !== "pending" && s !== "sent") return `delivery-already-${s ?? "missing"}`;
}
function markChatHasNewMessage(store, chat) {
    var r;
    store.currentChatId !== chat.id && (store.viewState ?? (store.viewState = {
        chatReadSeqById: {},
        chatHasNewMessageById: {}
    }), (r = store.viewState).chatHasNewMessageById ?? (r.chatHasNewMessageById = {}), store.viewState.chatHasNewMessageById[chat.id] = !0);
}
function readIdentity(e, t, r) {
    const n = readIdentityOptional(e, t, r);
    if (n) return n;
    throw new Error("缺少 chatId/roleId");
}
function readIdentityOptional(deps, message, sender) {
    const n = Te(message.chatId), o = Te(message.roleId);
    if (n && o) return {
        chatId: n,
        roleId: o
    };
    const a = Yt(message, sender);
    if (a !== void 0) {
        const s = deps.runtimeFrames.getByAddress(a, dr(sender));
        if (s) return {
            chatId: s.chatId,
            roleId: s.roleId
        };
    }
}
function updateConversation(e, t, r) {
    const n = normalizeSupportedChatConversationUrl(t), o = extractConversationId(n);
    if (n && o) {
        e.geminiConversationUrl = n, e.geminiConversationId = o;
        return;
    }
    isMeaningfulConversationId(r) && (e.geminiConversationId = r);
}
function isMeaningfulConversationId(e) {
    return !!(e && e !== "__default__");
}
// Both the content error event and the sender rejection can arrive first.
// Consume the active attempt once. Do not create an assistant reply or forward draft text.
function composerFailure(reason){
    if(typeof reason!=='string')return
    if(reason.endsWith('輸入內容已變更，未傳送。'))return 'changed'
    if(reason.endsWith('網頁沒有完整保留輸入文字，未傳送。請點 ↗ 檢查草稿。'))return 'incomplete'
}
function finishComposerFailure(deps,db,chat,role,id,reason,now){
    const message=db.messagesById[id]
    const kind=composerFailure(reason)
    if(kind==='incomplete'){
        const anchor=chat.messageIds.findLast(mid=>db.messagesById[mid]?.type==='user'||db.messagesById[mid]?.status==='received')||id
        const notes=chat.stLocalNotices??=[]
        notes.push({anchor,name:role.name,round:chat.otWave?.round})
        if(notes.length>60)notes.splice(0,notes.length-60)
    }
    role.stUploadMissed=true
    delete role.stPending
    delete role.lastPromptMessageId
    delete role.replyAttemptId
    role.status='ready'
    role.updatedAt=chat.updatedAt=now
    message.deliveryStatus[role.id]='error'
    refreshDeliveryStatus(message)
    chat.status=deps.getChatStatusFromRoles(db,chat)
    logTeamEvent(role,kind==='changed'?'draftChanged':'fillFailed')
}
async function Pf(deps, t, r, n, o, attempt) {
    deps.log.warn("delivery:error", {
        chatId: t,
        roleId: r,
        messageId: n,
        reason: o
    });
    const { store: a,result:stale } = await mutateStore((s)=>{
        const i = requireStoredChat(s, t), c = requireRole(s, i.id, r);
        if(attempt && (c.replyAttemptId!==attempt || Qr(s,i,c,n,attempt)))return true;
        if(attempt && !rr(c) && composerFailure(o)){
            finishComposerFailure(deps,s,i,c,n,o,deps.now())
            return 'composer'
        }
        c.status = "error", c.updatedAt = deps.now(), c.lastPromptMessageId === n && delete c.lastPromptMessageId, delete c.replyAttemptId;
        const l = s.messagesById[n];
        const partial=rr(c)&&findPendingAssistantAfterPrompt(s,i,c,n);
        if(partial){partial.status="error";partial.content||="外部智能體未能完成回覆。"}
        l != null && l.deliveryStatus && (l.deliveryStatus[r] = "error", refreshDeliveryStatus(l)), i.status = deps.getChatStatusFromRoles(s, i), i.updatedAt = c.updatedAt;
    });
    if(stale==='composer')return deps.broadcastStoreUpdated(a)
    if(!stale)await deps.broadcastStoreUpdated(a), await deps.sendError(o);
}
function refreshDeliveryStatus(message) {
    const statuses = Object.values(message.deliveryStatus ?? {});
    if (!statuses.length) return;
    if (statuses.every(status => status === "error")) message.status = "error";
    else if (statuses.every(status => status === "received" || status === "error")) message.status = "received";
    else if (statuses.every(status => ["sent", "received", "error"].includes(status))) message.status = "sent";
    else message.status = "pending";
}
async function isPromptDeliveryStillActive(e, t, r, n) {
    const a=await loadRecentStore();
    const s=requireStoredChat(a,e),i=requireRole(a,s.id,t);
    return !(i.status==='stopped'||Qr(a,s,i,r,n)||(!rr(i)&&a.messagesById[r]?.deliveryStatus?.[t]==='sent')||hasAssistantReplyAfterPrompt(a,s,i,r));
}
function hasAssistantReplyAfterPrompt(store, chat, role, promptMessageId) {
    const o = chat.messageIds.indexOf(promptMessageId);
    if (o < 0) return !1;
    for(let a = o + 1; a < chat.messageIds.length; a += 1){
        const s = store.messagesById[chat.messageIds[a]];
        if (chat.otWave?.messageId === promptMessageId && s?.seq < (chat.otWave.attemptSeq?.[role.id] ?? chat.otWave.startSeq)) continue;
        if (isAssistantMessageForRole(s, chat, role) && (s.status === "received" || s.content.trim())) return !0;
    }
    return !1;
}
async function waitForRetryDelay(e, t) {
    if (!(t <= 0)) {
        if (e.waitForRetry) {
            await e.waitForRetry(t);
            return;
        }
        await new Promise((r)=>setTimeout(r, t));
    }
}
async function sendPromptDeliveries(e, t, r, n) {
    await Promise.all(n.map((o)=>enqueuePromptDelivery(e, t, r, o)));
}
async function enqueuePromptDelivery(deps, t, r, delivery) {
    const o = async ()=>await isPromptDeliveryStillActive(t,delivery.roleId,r,delivery.message.replyAttemptId) && sendPromptDelivery(deps,t,r,delivery);
    if (!deps.promptDeliveryLimiter) {
        await o();
        return;
    }
    await deps.promptDeliveryLimiter.enqueue({
        chatId: t,
        messageId: r,
        roleId: delivery.roleId,
        chatSite: delivery.chatSite,
        send: o
    });
}
async function sendPromptDelivery(deps, t, r, n) {
    return sendPromptDeliveryWithRetry({
        log: deps.log,
        sendPrompt: deps.sendPrompt,
        getLatestBinding: (o, a)=>deps.runtimeFrames.getByRole(o, a),
        isDeliveryStillActive: isPromptDeliveryStillActive,
        markDeliveryError: (o, a, s, i)=>Pf(deps, o, a, s, i,n.message.replyAttemptId),
        requestRoleRecovery: deps.requestRoleRecovery,
        waitForRetry: deps.waitForRetry
    }, {
        chatId: t,
        messageId: r,
        delivery: n,
        retryDelaysMs: deps.deliveryRetryDelaysMs ?? DEFAULT_PROMPT_DELIVERY_RETRY_DELAYS_MS
    });
}
async function sendExternalModelDelivery(deps, client, runs, delivery) {
    const o = new AbortController;
    runs.register(delivery.chatId, delivery.roleId, delivery.replyAttemptId, o);
    let a, s = "";
    try {
        deps.log.info("external-model:send:start", {
            chatId: delivery.chatId,
            roleId: delivery.roleId,
            messageId: delivery.messageId,
            modelId: delivery.model.id,
            format: delivery.model.format,
            promptLength: delivery.prompt.length
        });
        const i = await createExternalAssistantPlaceholder(deps, delivery);
        if (i.ignored) return deps.log.warn("external-model:reply:ignored-stale", {
            chatId: delivery.chatId,
            roleId: delivery.roleId,
            messageId: delivery.messageId,
            reason: i.reason
        }), i.store;
        a = i.replyMessageId, await deps.broadcastStoreUpdated(i.store);
        const c = deps.externalModelRetryDelaysMs ?? uR;
        for(let u = 0; u <= c.length; u += 1)try {
            s = "";
            const p = typeof client.stream == "function" ? client.stream({
                model: delivery.model,
                prompt: delivery.prompt,
                abortSignal: o.signal
            }) : streamCompleteFallback(client, {
                model: delivery.model,
                prompt: delivery.prompt,
                abortSignal: o.signal
            });
            for await (const d of abortableChunks(p, o.signal)){
                if (throwIfAborted(o.signal), !d) continue;
                s += d;
                if (otQuietToken(delivery.replyAttemptId).startsWith(s.trim())) continue;
                const v = await updateExternalAssistantContent(deps, delivery, a, s);
                if (v.ignored) return deps.log.warn("external-model:stream:ignored-stale", {
                    chatId: delivery.chatId,
                    roleId: delivery.roleId,
                    messageId: delivery.messageId,
                    reason: v.reason
                }), v.store;
                await deps.broadcastStoreUpdated(v.store);
            }
            throwIfAborted(o.signal);
            if(!s.replace(/[\s\u200b\u2060\ufeff]/g,'')){
                logTeamEvent({modelSource:'external'},'emptyReply');
                throw Object.assign(new Error('外部智能體回覆為空'),{noRetry:true});
            }
            break;
        } catch (p) {
            if (p?.noRetry || isAbortError(p) || o.signal.aborted || s.trim()) throw p;
            const d = p instanceof Error ? p.message : String(p);
            if (!(u < c.length && await isPromptDeliveryStillActive(delivery.chatId, delivery.roleId, delivery.messageId, delivery.replyAttemptId))) throw p;
            const w = c[u] ?? 0;
            deps.log.warn("external-model:retry-scheduled", {
                chatId: delivery.chatId,
                roleId: delivery.roleId,
                messageId: delivery.messageId,
                retryCount: u + 1,
                delayMs: w,
                reason: d
            }), await waitForRetryDelay(deps, w);
        }
        const l = await finishExternalAssistantReply(deps, delivery, a, s);
        if (l.noteResult) await externalNoteReceipt(deps,client,delivery,l.noteResult,o.signal);
        return l.ignored ? (deps.log.warn("external-model:reply:ignored-stale", {
            chatId: delivery.chatId,
            roleId: delivery.roleId,
            messageId: delivery.messageId,
            reason: l.reason
        }), l.store) : (deps.log.info("external-model:reply:stored", {
            chatId: delivery.chatId,
            roleId: delivery.roleId,
            messageId: delivery.messageId,
            replyMessageId: a
        }), await deps.broadcastStoreUpdated(l.store), l.store);
    } catch (i) {
        if (isAbortError(i) || o.signal.aborted) {
            if (deps.log.info("external-model:send:aborted", {
                chatId: delivery.chatId,
                roleId: delivery.roleId,
                messageId: delivery.messageId,
                replyMessageId: a,
                contentLength: s.length
            }), a) {
                const l = await markExternalAssistantStopped(deps, delivery, a, s);
                return await deps.broadcastStoreUpdated(l.store), l.store;
            }
            return;
        }
        const c = i instanceof Error ? i.message : String(i);
        deps.log.warn("external-model:send:failed", {
            chatId: delivery.chatId,
            roleId: delivery.roleId,
            messageId: delivery.messageId,
            reason: c
        }), await Pf(deps, delivery.chatId, delivery.roleId, delivery.messageId, c,delivery.replyAttemptId);
        return;
    } finally{
        runs.unregister(delivery.chatId, delivery.roleId, delivery.replyAttemptId);
    }
}
async function createExternalAssistantPlaceholder(deps, delivery) {
    const r = deps.now(), { store: n, result: o } = await mutateStore((a)=>{
        var p;
        const s = requireStoredChat(a, delivery.chatId), i = requireRole(a, s.id, delivery.roleId), c = Qr(a, s, i, delivery.messageId, delivery.replyAttemptId);
        if (c) return {
            ignored: !0,
            reason: c
        };
        const l = {
            id: deps.newId("msg"),
            chatId: s.id,
            seq: s.nextMessageSeq,
            type: "assistant",
            content: "",
            contentFormat: "markdown",
            roleId: i.id,
            roleName: i.name,
            sourceMessageId: delivery.messageId,
            createdAt: r,
            status: "pending"
        };
        a.messagesById[l.id] = l, s.messageIds.push(l.id), s.nextMessageSeq += 1;
        const u = a.messagesById[delivery.messageId];
        return ((p = u == null ? void 0 : u.deliveryStatus) == null ? void 0 : p[i.id]) === "pending" && (u.deliveryStatus[i.id] = "sent", refreshDeliveryStatus(u)), i.updatedAt = r, s.updatedAt = r, {
            ignored: !1,
            replyMessageId: l.id
        };
    });
    return o.ignored ? {
        ...o,
        store: n
    } : {
        ...o,
        store: n
    };
}
async function updateExternalAssistantContent(deps, delivery, replyMessageId, n) {
    const o = deps.now(), { store: a, result: s } = await mutateStore((i)=>{
        const c = requireStoredChat(i, delivery.chatId), l = requireRole(i, c.id, delivery.roleId), u = Qr(i, c, l, delivery.messageId, delivery.replyAttemptId);
        if (u) return {
            ignored: !0,
            reason: u
        };
        const p = i.messagesById[replyMessageId];
        return isAssistantMessageForRole(p, c, l) ? (p.content = i.messagesById[delivery.messageId]?.stTask || stNote(i,l).text || c.otWave?.activePoll || c.otWave?.groups[c.otWave.index]?.offer ? "" : publicNoteText(i,l,stVisible(n)), p.status = "pending", l.updatedAt = o, c.updatedAt = o, {
            ignored: !1
        }) : {
            ignored: !0,
            reason: "reply-message-not-found"
        };
    });
    return s.ignored ? {
        ...s,
        store: a
    } : {
        ...s,
        store: a
    };
}
async function finishExternalAssistantReply(deps, delivery, replyMessageId, n) {
    const o = deps.now(), { store: a, result: s } = await mutateStore(async (i)=>{
        var v;
        const c = requireStoredChat(i, delivery.chatId), l = requireRole(i, c.id, delivery.roleId), u = Qr(i, c, l, delivery.messageId, delivery.replyAttemptId);
        if (u) return {
            ignored: !0,
            reason: u
        };
        const p = i.messagesById[replyMessageId];
        if (!isAssistantMessageForRole(p, c, l)) return {
            ignored: !0,
            reason: "reply-message-not-found"
        };
        stConfirm(l,delivery.replyAttemptId);
        if(i.messagesById[delivery.messageId]?.stTask && !c.otWave?.activePoll && !c.otWave?.groups?.[c.otWave.index]?.offer)n=await stCollectReport(i,l,p,n);
        n = stReply(i, c, l, delivery.messageId, n);
        const noteResult=takeNoteResult(l);
        if (n.trim() === "<ST_QUIET>" || otQuietMatch(n, delivery.replyAttemptId)) {
            delete i.messagesById[replyMessageId];
            c.messageIds = c.messageIds.filter((id)=>id !== replyMessageId);
            if (p.seq === c.nextMessageSeq - 1) c.nextMessageSeq--;
            return {...otFinishQuiet(deps, i, c, l, delivery.messageId, o),noteResult};
        }
        p.content = n, p.status = "received", markChatHasNewMessage(i, c);
        const d = i.messagesById[delivery.messageId];
        return (v = d == null ? void 0 : d.deliveryStatus) != null && v[l.id] && (d.deliveryStatus[l.id] = "received", refreshDeliveryStatus(d)), l.status = "ready", l.lastReplyAt = o, l.updatedAt = o, l.lastPromptMessageId === delivery.messageId && delete l.lastPromptMessageId, l.replyAttemptId === delivery.replyAttemptId && delete l.replyAttemptId, c.status = deps.getChatStatusFromRoles(i, c), c.updatedAt = o, {
            ignored: !1, noteResult
        };
    });
    return {...s,store:a};
}
async function markExternalAssistantStopped(deps, delivery, replyMessageId, n) {
    const o = deps.now(), { store: a } = await mutateStore((s)=>{
        var w;
        const i = requireStoredChat(s, delivery.chatId), c = requireRole(s, i.id, delivery.roleId), l = s.messagesById[replyMessageId], u = !!n.trim(), p = isAssistantMessageForRole(l, i, c) && l.status !== "pending";
        isAssistantMessageForRole(l, i, c) && !p && (l.content = s.messagesById[delivery.messageId]?.stTask?"":publicNoteText(s,c,stVisible(n)), l.status = u ? "received" : "error");
        const d = s.messagesById[delivery.messageId];
        if(d?.interrupted || c.replyAttemptId!==delivery.replyAttemptId)return;
        (w = d == null ? void 0 : d.deliveryStatus) != null && w[c.id] && !p && (d.deliveryStatus[c.id] = u ? "received" : "error", refreshDeliveryStatus(d));
        const v = c.lastPromptMessageId === delivery.messageId;
        v && (c.status = "stopped", u && delete c.lastPromptMessageId), u && v && delete c.replyAttemptId, c.updatedAt = o, i.status = deps.getChatStatusFromRoles(s, i), i.updatedAt = o;
    });
    return {
        store: a
    };
}
async function* streamCompleteFallback(e, t) {
    yield (await e.complete(t)).content;
}
function isAbortError(e) {
    return e instanceof DOMException && e.name === "AbortError";
}
function finalizeActiveExternalAssistantReply(store, chat, role, promptMessageId) {
    var s;
    const o = findPendingAssistantAfterPrompt(store, chat, role, promptMessageId);
    if (!o) return !1;
    o.content.trim() || (o.content = "已停止回覆"), o.status = "received";
    const a = store.messagesById[promptMessageId];
    return (s = a == null ? void 0 : a.deliveryStatus) != null && s[role.id] && (a.deliveryStatus[role.id] = "received", refreshDeliveryStatus(a)), role.status = "stopped", delete role.lastPromptMessageId, delete role.replyAttemptId, !0;
}
function findPendingAssistantAfterPrompt(store, chat, role, promptMessageId) {
    const o = chat.messageIds.indexOf(promptMessageId);
    if (!(o < 0)) for(let a = chat.messageIds.length - 1; a > o; a -= 1){
        const s = store.messagesById[chat.messageIds[a]];
        if (isAssistantMessageForRole(s, chat, role) && s.status === "pending") return s;
    }
}
function findFailedOrPendingAssistantAfterPrompt(store, chat, role, promptMessageId) {
    const o = chat.messageIds.indexOf(promptMessageId);
    if (!(o < 0)) for(let a = chat.messageIds.length - 1; a > o; a -= 1){
        const s = store.messagesById[chat.messageIds[a]];
        if (isAssistantMessageForRole(s, chat, role) && (s.status === "pending" || s.status === "error")) {
            const i = findPromptBeforeAssistant(store, chat, role, s.id);
            if ((i == null ? void 0 : i.id) === promptMessageId) return s;
        }
    }
}
function upsertFailedAssistantAfterPrompt(store, chat, role, promptMessageId, reason, timestamp, newId) {
    const i = ER(reason), c = findFailedOrPendingAssistantAfterPrompt(store, chat, role, promptMessageId);
    if (c) return c.content = i, c.contentFormat = "markdown", c.status = "error", c;
    const l = {
        id: newId("msg"),
        chatId: chat.id,
        seq: chat.nextMessageSeq,
        type: "assistant",
        content: i,
        contentFormat: "markdown",
        roleId: role.id,
        roleName: role.name,
        sourceMessageId: promptMessageId,
        createdAt: timestamp,
        status: "error"
    };
    return store.messagesById[l.id] = l, chat.messageIds.push(l.id), chat.nextMessageSeq += 1, markChatHasNewMessage(store, chat), l;
}
function ER(e) {
    if (/^(?:ChatGPT|Claude|Gemini|Grok)：/.test(e)) return e;
    const t = e.toLowerCase();
    return t === "send_failed" ? `⚠️ 傳送失敗，請檢查 AI 視窗是否開啟或嘗試重新整理頁面。

可以點選下方的重新回覆按鈕再試一次。` : t === "response_not_found" ? `⚠️ 未檢測到回覆，可能是 AI 響應過慢或 DOM 結構已變更。

可以點選下方的重新同步完整回覆按鈕嘗試恢復。` : t === "timeout" ? `⚠️ 回覆超時了。

可以點選下方的重新回覆按鈕再試一次。` : t === "site_blocked" ? `⚠️ 站點阻斷，請檢查登入狀態或處理 Cookie 彈窗。

處理完成後點選重新回覆。` : /超時|timeout/i.test(e) ? `回覆超時了。

可以點選下方的重新回覆按鈕再試一次。` : `回覆失敗：${e}

可以點選下方的重新回覆按鈕再試一次。`;
}
function throwIfAborted(e) {
    if (e.aborted) throw new DOMException("Aborted", "AbortError");
}
async function* abortableChunks(stream, signal) {
    var a;
    const r = stream[Symbol.asyncIterator]();
    let n;
    const o = new Promise((s, i)=>{
        if (n = ()=>i(new DOMException("Aborted", "AbortError")), signal.aborted) {
            n();
            return;
        }
        signal.addEventListener("abort", n, {
            once: !0
        });
    });
    try {
        for(;;){
            const s = await Promise.race([
                r.next(),
                o
            ]);
            if (s.done) return;
            yield s.value;
        }
    } finally{
        n && signal.removeEventListener("abort", n), signal.aborted && Promise.resolve((a = r.return) == null ? void 0 : a.call(r)).catch(()=>{});
    }
}
function createExternalModelRunRegistry() {
    const e = new Map;
    return {
        active(t,r,n) {return e.has(la(t,r,n))},
        register (t, r, n, o) {
            e.set(la(t, r, n), o);
        },
        abort (t, r, n) {
            var o;
            if (n) {
                (o = e.get(la(t, r, n))) == null || o.abort();
                return;
            }
            for (const [a, s] of e)a.startsWith(`${t}:${r}:`) && s.abort();
        },
        unregister (t, r, n) {
            e.delete(la(t, r, n));
        }
    };
}
function la(e, t, r) {
    return `${e}:${t}:${r}`;
}
function isStaleThinkingRole(e, t) {
    return e.status === "thinking" && t - e.updatedAt >= cR;
}
function isRoleDeliverable(e, t, r) {
    return t != null && t.ready ? e.status === "ready" || e.status === "error" || e.status === "stopped" || e.status === "loading" || e.status === "pending" || isStaleThinkingRole(e, r) : !1;
}
function recoverDeliverableRoleStatus(e, timestamp, log) {
    e.status !== "ready" && (log.warn("role:auto-recover-status", {
        roleId: e.id,
        roleName: e.name,
        previousStatus: e.status,
        lastPromptMessageId: e.lastPromptMessageId
    }), e.status = "ready", delete e.lastPromptMessageId, delete e.replyAttemptId, e.updatedAt = timestamp);
}
function readPersonaLength(e) {
    var t, r;
    return (((t = e.systemPrompt) == null ? void 0 : t.trim()) || ((r = e.description) == null ? void 0 : r.trim()) || e.name.trim()).length;
}
function isUserMessageForRole(e, t, r) {
    return !!(e && e.chatId === t.id && e.type === "user" && (!e.targetRoleIds || e.targetRoleIds.includes(r.id)));
}
function isAssistantMessageForRole(e, t, r) {
    return !!(e && e.chatId === t.id && e.type === "assistant" && e.roleId === r.id);
}
function isPendingRetryStatus(e, t) {
    var n;
    const r = (n = e.deliveryStatus) == null ? void 0 : n[t.id];
    return r === "pending" || r === "sent";
}
function findLatestPendingRetryMessage(e, t, r) {
    for (const n of [
        ...t.messageIds
    ].reverse()){
        const o = e.messagesById[n];
        if (isUserMessageForRole(o, t, r) && isPendingRetryStatus(o, r)) return o;
    }
}
function resolveRetryTarget(store, chat, role, requestedMessageId, log) {
    if (!requestedMessageId) {
        const s = resolveRetryUserMessage(store, chat, role, void 0, log);
        return s ? {
            userMessage: s
        } : void 0;
    }
    const a = store.messagesById[requestedMessageId];
    if (isUserMessageForRole(a, chat, role)) return {
        userMessage: a
    };
    if (isAssistantMessageForRole(a, chat, role) && (rr(role) || a.status === "error")) {
        const s = findPromptBeforeAssistant(store, chat, role, a.id);
        return s ? {
            userMessage: s,
            discardMessageId: a.id
        } : void 0;
    }
}
function findPromptBeforeAssistant(e, t, r, n) {
    const o = t.messageIds.indexOf(n);
    if (!(o <= 0)) for(let a = o - 1; a >= 0; a -= 1){
        const s = e.messagesById[t.messageIds[a]];
        if (isUserMessageForRole(s, t, r)) return s;
    }
}
function discardMessage(e, t, r) {
    delete e.messagesById[r], t.messageIds = t.messageIds.filter((n)=>n !== r), e.messageHighlightsById && delete e.messageHighlightsById[r];
}
function resolveRetryUserMessage(store, chat, r, requestedMessageId, log) {
    const a = r.lastPromptMessageId ? store.messagesById[r.lastPromptMessageId] : void 0;
    if (isUserMessageForRole(a, chat, r) && isPendingRetryStatus(a, r)) return a;
    const s = findLatestPendingRetryMessage(store, chat, r);
    return s && r.lastPromptMessageId && s.id !== r.lastPromptMessageId && log.warn("role-retry-reply:stale-prompt-pointer", {
        chatId: chat.id,
        roleId: r.id,
        staleMessageId: r.lastPromptMessageId,
        retryMessageId: s.id
    }), s;
}
function resolveReference(store, chat, raw, newId) {
    if (!Xt(raw)) return;
    const o = Te(raw.messageId);
    if (o) {
        const s = store.messagesById[o];
        if (s && s.chatId === chat.id) return {
            messageId: s.id,
            roleId: s.roleId,
            roleName: s.roleName,
            contentSnapshot: s.stTask ? '【任務】' : s.stFile ? (s.stFile.format==='md'?'【MD】':'【TXT】') : s.content
        };
    }
    const a = Te(raw.contentSnapshot);
    if (a) return {
        messageId: o ?? newId("ref"),
        roleId: Te(raw.roleId),
        roleName: Te(raw.roleName),
        contentSnapshot: a
    };
}
function Te(e) {
    return typeof e == "string" && e.trim() || void 0;
}
function wc(e) {
    return typeof e == "string" ? e.trim() : "";
}
function readReplyImageSources(value) {
    return Array.isArray(value) ? value.slice(0, 20).flatMap((t)=>{
        if (!Xt(t) || typeof t.sourceUrl != "string" || !t.sourceUrl.trim()) return [];
        const r = bc(t.width), n = bc(t.height);
        return [
            {
                sourceUrl: t.sourceUrl.trim(),
                ...typeof t.alt == "string" && t.alt.trim() ? {
                    alt: t.alt.trim().slice(0, 500)
                } : {},
                ...r ? {
                    width: r
                } : {},
                ...n ? {
                    height: n
                } : {}
            }
        ];
    }) : [];
}
function bc(e) {
    return typeof e == "number" && Number.isInteger(e) && e > 0 && e <= 2e4 ? e : void 0;
}
function isChatGptSenderUrl(e) {
    if (!e) return !1;
    try {
        const t = new URL(e);
        return t.protocol === "https:" && (t.hostname === "chatgpt.com" || t.hostname === "chat.openai.com");
    } catch  {
        return !1;
    }
}
function isBoundChatGptSender(deps, identity, message, sender) {
    if (!isChatGptSenderUrl(sender.url)) return !1;
    const o = Yt(message, sender);
    if (o === void 0) return !1;
    const a = deps.runtimeFrames.getByAddress(o, dr(sender));
    return !!(a != null && a.ready && a.chatId === identity.chatId && a.roleId === identity.roleId);
}
function xc(e) {
    if (!e.imageAttachments) throw new Error("圖片存儲尚未初始化");
    return e.imageAttachments;
}
function readyAttachmentIds(e) {
    return (e ?? []).filter((t)=>t.status === "ready").map((t)=>t.id);
}
async function ca(e, t, r) {
    await deleteAttachmentIdsBestEffort(e, readyAttachmentIds(t), r);
}
async function deleteAttachmentIdsBestEffort(deps, ids, event) {
    if (!(ids.length === 0 || !deps.imageAttachments)) try {
        await deps.imageAttachments.deleteByIds(ids);
    } catch (n) {
        deps.log.warn(event, {
            attachmentCount: ids.length,
            error: n instanceof Error ? n.message : String(n)
        });
    }
}
function Ge(e, t) {
    const r = Te(e);
    if (!r) throw new Error(t);
    return r;
}
function Tc(e, t) {
    if (typeof e != "number" || !Number.isFinite(e)) throw new Error(t);
    return e;
}
function Xt(e) {
    return typeof e == "object" && e !== null && !Array.isArray(e);
}

