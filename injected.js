// Module Raider to find internal modules
function findModules() {
    const modules = {};

    try {
        // Helper to find module by check function
        const find = (checkFn) => {
            if (!window.webpackChunkwhatsapp_web_client || !Array.isArray(window.webpackChunkwhatsapp_web_client)) return null;

            let found = null;

            try {
                window.webpackChunkwhatsapp_web_client.push([
                    ['wa-tools-raid-' + Math.random()],
                    {},
                    (require) => {
                        // Prevent error if require.m is undefined
                        if (!require || !require.m) return;
                        const moduleIds = Object.keys(require.m);
                        for (let id of moduleIds) {
                            try {
                                const mod = require(id);
                                if (mod && checkFn(mod)) {
                                    found = mod;
                                    break;
                                }
                                if (mod && mod.default && checkFn(mod.default)) {
                                    found = mod.default;
                                    break;
                                }
                            } catch (e) { }
                        }
                    }
                ]);
            } catch (e) {
                // Silent fail
            }
            return found;
        };

        // Find Store (Try multiple signatures)
        modules.Store = window.Store
            || find(m => m.Chat && m.Msg)
            || find(m => m.default && m.default.Chat && m.default.Msg)
            || find(m => m.Chat && m.Contact)
            || find(m => m.default && m.default.Chat && m.default.Contact);

        // Find individual critical modules if Store is incomplete
        if (!modules.Store || !modules.Store.Chat) {
            modules.Chat = find(m => m.get && m.add && m.remove && m.find)
                || find(m => m.default && m.default.get && m.default.add && m.default.remove)
                || find(m => m.Chat && m.Msg) ? find(m => m.Chat && m.Msg).Chat : null;

            if (modules.Store) {
                modules.Store.Chat = modules.Store.Chat || modules.Chat;
            } else if (modules.Chat) {
                modules.Store = { Chat: modules.Chat };
            }
        }

        // Find WapQuery/CheckNumber modules
        modules.WapQuery = find(m => m.queryExist) || find(m => m.default && m.default.queryExist);
        modules.NumberCheck = find(m => m.queryPhoneExists) || find(m => m.default && m.default.queryPhoneExists);
        modules.USync = find(m => m.query) || find(m => m.default && m.default.query);

        // Find MediaPrep
        modules.MediaPrep = find(m => m.prepRawMedia) || find(m => m.default && m.default.prepRawMedia);

        // Find WidFactory and UserConstructor
        modules.WidFactory = find(m => m.createWid) || find(m => m.default && m.default.createWid);
        modules.UserConstructor = find(m => m.default && m.default.prototype && m.default.prototype.isUser) || find(m => m.prototype && m.prototype.isUser);

        // Find Sending Modules
        modules.SendMsg = find(m => m.SendTextMsgToChat) || find(m => m.default && m.default.SendTextMsgToChat);
        modules.SendMessage = find(m => m.addAndSend) || find(m => m.default && m.default.addAndSend);
        modules.Cmd = find(m => m.Cmd) || find(m => m.default && m.default.Cmd) || find(m => m.openChatAt) || find(m => m.default && m.default.openChatAt);
    } catch (e) {
        // Silent fail
    }

    return modules;
}

// Initialize Internal Tools
let Modules = findModules();

// Utility for sleeping
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Helper to retry finding modules if missing
const ensureModules = async () => {
    // If we already have critical Store.Chat and at least one validation method, return
    if (Modules.Store && Modules.Store.Chat && (Modules.WapQuery || Modules.NumberCheck || Modules.USync)) {
        return Modules;
    }

    // Retry loop for up to 5 seconds
    for (let i = 0; i < 10; i++) {
        // console.log('Checking modules attempt ' + (i+1));
        const newModules = findModules();

        // Merge with existing
        if (!Modules.Store && newModules.Store) Modules.Store = newModules.Store;
        if (Modules.Store && !Modules.Store.Chat && newModules.Chat) Modules.Store.Chat = newModules.Chat;
        if (!Modules.Store && newModules.Chat) Modules.Store = { Chat: newModules.Chat };

        Modules = { ...Modules, ...newModules };

        // Shim window.Store
        window.Store = window.Store || Modules.Store;
        if (window.Store && !window.Store.Chat && Modules.Store && Modules.Store.Chat) {
            window.Store.Chat = Modules.Store.Chat;
        }

        if (Modules.Store && Modules.Store.Chat && (Modules.WapQuery || Modules.NumberCheck || Modules.USync)) {
            break;
        }
        await sleep(500);
    }

    return Modules;
};

window.Store = window.Store || Modules.Store;

// Listen for status updates if available
const initStatusListener = () => {
    try {
        if (window.Store && window.Store.Msg) {
            window.Store.Msg.on('change:ack', (msg) => {
                // Ack: -1=Error, 0=Pending, 1=Sent, 2=Received, 3=Read
                if (msg && msg.id && msg.id.fromMe) {
                    window.postMessage({
                        type: 'WA_TOOLS_MSG_STATUS',
                        id: msg.id._serialized,
                        ack: msg.ack,
                        phone: msg.to.user
                    }, '*');
                }
            });
        }
    } catch (e) { }
};
initStatusListener();

window.waToolsInternal = {
    // Check if number exists using internal API
    checkNumber: async (phone) => {
        try {
            await ensureModules(); // Wait for modules
            const id = phone + '@c.us';

            // Re-init listener just in case
            if (!window.Store || !window.Store.Msg) initStatusListener();

            // Method 1: WapQuery (Older)
            if (Modules.WapQuery && Modules.WapQuery.queryExist) {
                const result = await Modules.WapQuery.queryExist(id);
                return { valid: result.status === 200, status: 'active' };
            }

            // Method 2: NumberCheck (Newer/Alternative)
            if (Modules.NumberCheck && Modules.NumberCheck.queryPhoneExists) {
                const result = await Modules.NumberCheck.queryPhoneExists(id);
                return { valid: result && result.wid, status: 'active' };
            }

            // Method 2b: USync (Newest)
            if (Modules.USync && Modules.USync.query) {
                const result = await Modules.USync.query(phone, 'interactive');
                if (result && result.list && result.list.length > 0) {
                    return { valid: true, status: 'active' };
                }
            }

            // Method 3: Store.Wap (If global Store available)
            if (window.Store && window.Store.Wap && window.Store.Wap.queryExist) {
                const result = await window.Store.Wap.queryExist(id);
                return { valid: result.status === 200, status: 'active' };
            }

            // Method 4: Contact check (Basic)
            if (window.Store && window.Store.Contact) {
                const contact = window.Store.Contact.get(id);
                if (contact) return { valid: true, status: 'known' };
            }

            return null; // Cannot verify
        } catch (e) {
            return null;
        }
    },
    // Send message using internal API
    sendMessage: async (phone, message) => {
        try {
            await ensureModules();
            const id = phone + '@c.us';

            // Create Wid with manual fallback
            const makeWid = (idStr) => {
                if (Modules.WidFactory && Modules.WidFactory.createWid) return Modules.WidFactory.createWid(idStr);
                if (window.Store && window.Store.WidFactory && window.Store.WidFactory.createWid) return window.Store.WidFactory.createWid(idStr);
                // Manual fallback
                return { _serialized: idStr, user: idStr.split('@')[0], server: idStr.split('@')[1] };
            };
            const wid = makeWid(id);

            let chat = window.Store && window.Store.Chat ? window.Store.Chat.get(wid) : null;

            // If chat not found, try to find/add it
            if (!chat && window.Store && window.Store.Chat) {
                // Verify existence first
                const check = await window.waToolsInternal.checkNumber(phone);
                if (!check || !check.valid) {
                    return { success: false, error: 'Invalid Number (Not registered)' };
                }

                if (window.Store.Chat.find) {
                    try { chat = await window.Store.Chat.find(wid); } catch (e) { }
                }

                // If still no chat, try adding using UserConstructor if available
                if (!chat && window.Store.Chat.add) {
                    try {
                        let userProp = wid;
                        if (Modules.UserConstructor) {
                            // Try to instantiate a User object
                            try { userProp = new Modules.UserConstructor(wid); } catch (e) { }
                        }

                        const info = { id: wid, name: phone, t: 1, user: userProp };
                        chat = window.Store.Chat.add(info);
                    } catch (e) { }
                }

                // Final Resort: Use Cmd to open chat (forces creation)
                if (!chat && Modules.Cmd && Modules.Cmd.openChatAt) {
                    try {
                        await Modules.Cmd.openChatAt(wid, chat);
                        await sleep(200); // Wait for UI to settle
                        chat = window.Store.Chat.get(wid);
                    } catch (e) { }
                }
            }

            if (!chat) return { success: false, error: 'Chat not found (Internal API)' };
            // Try various sending methods
            if (Modules.SendMsg && Modules.SendMsg.SendTextMsgToChat) {
                await Modules.SendMsg.SendTextMsgToChat(chat, message);
                return { success: true };
            }
            if (Modules.SendMessage && Modules.SendMessage.addAndSend) {
                await Modules.SendMessage.addAndSend(chat, message);
                return { success: true };
            }
            if (window.Store.SendTextMsgToChat) {
                await window.Store.SendTextMsgToChat(chat, message);
                return { success: true };
            }

            return { success: false, error: 'Sending method not found' };
        } catch (e) {
            return { success: false, error: e.message };
        }
    },
    // Send media message
    sendMedia: async (phone, mediaData, fileName, caption) => {
        try {
            await ensureModules();
            const id = phone + '@c.us';

            if (!window.Store || !window.Store.Chat) {
                // One last desperate retry for media too
                await sleep(1000);
                await ensureModules();
            }

            if (!window.Store || !window.Store.Chat) {
                return { success: false, error: 'Internal API not ready (Media)' };
            }

            // Create Wid with manual fallback
            const makeWid = (idStr) => {
                if (Modules.WidFactory && Modules.WidFactory.createWid) return Modules.WidFactory.createWid(idStr);
                if (window.Store && window.Store.WidFactory && window.Store.WidFactory.createWid) return window.Store.WidFactory.createWid(idStr);
                return { _serialized: idStr, user: idStr.split('@')[0], server: idStr.split('@')[1] };
            };
            const wid = makeWid(id);

            let chat = window.Store.Chat.get(wid);
            if (!chat && window.Store.Chat.find) {
                try { chat = await window.Store.Chat.find(wid); } catch (e) { }
            }

            if (!chat) {
                const check = await window.waToolsInternal.checkNumber(phone);
                if (!check || !check.valid) return { success: false, error: 'Invalid Number (Not registered)' };

                // Try Open Chat to force create
                if (Modules.Cmd && Modules.Cmd.openChatAt) {
                    try {
                        await Modules.Cmd.openChatAt(wid, chat);
                        await sleep(200);
                        chat = window.Store.Chat.get(wid);
                    } catch (e) { }
                }

                if (!chat) return { success: false, error: 'Chat not found' };
            }

            const b64toBlob = (b64Data, contentType = '', sliceSize = 512) => {
                const byteCharacters = atob(b64Data.split(',')[1]);
                const byteArrays = [];
                for (let offset = 0; offset < byteCharacters.length; offset += sliceSize) {
                    const slice = byteCharacters.slice(offset, offset + sliceSize);
                    const byteNumbers = new Array(slice.length);
                    for (let i = 0; i < slice.length; i++) {
                        byteNumbers[i] = slice.charCodeAt(i);
                    }
                    const byteArray = new Uint8Array(byteNumbers);
                    byteArrays.push(byteArray);
                }
                return new Blob(byteArrays, { type: contentType });
            };

            const blob = b64toBlob(mediaData, mediaData.match(/[^:]\w+\/[\w-+\d.]+(?=;|,)/)[0]);

            // Use found MediaPrep module
            if (Modules.MediaPrep && Modules.MediaPrep.prepRawMedia) {
                const mediaPrep = Modules.MediaPrep.prepRawMedia(blob, { asMms: true });
                await mediaPrep.waitForPrep();
                const media = mediaPrep.mediaData;

                // Create message with media
                await window.Store.SendMsg ? window.Store.SendMsg(chat, media, { caption: caption }) :
                    (window.Store.SendMessage ? window.Store.SendMessage(chat, media, { caption: caption }) : null);
                return { success: true };
            }
            // Fallback using global Store.MediaPrep if available
            else if (window.Store.MediaPrep && window.Store.MediaPrep.prepRawMedia) {
                const mediaPrep = window.Store.MediaPrep.prepRawMedia(blob, { asMms: true });
                await mediaPrep.waitForPrep();
                const media = mediaPrep.mediaData;
                await window.Store.SendMsg ? window.Store.SendMsg(chat, media, { caption: caption }) : null;
                return { success: true };
            }
            // Fallback using OpaqueData or other methods if Prep not available
            else if (window.Store.Chat.sendMedia) {
                await window.Store.Chat.sendMedia(chat, blob, { caption: caption });
                return { success: true };
            }

            return { success: false, error: 'Media sending not supported' };
        } catch (e) {
            return { success: false, error: e.message };
        }
    }
};

// Listen for validation requests from content script
window.addEventListener('message', async (event) => {
    if (event.data.type === 'WA_TOOLS_VALIDATE') {
        const phone = event.data.phone;
        const result = await window.waToolsInternal.checkNumber(phone);
        window.postMessage({ type: 'WA_TOOLS_RESULT', phone, result }, '*');
    }

    if (event.data.type === 'WA_TOOLS_SEND') {
        const { phone, message, media, fileName } = event.data;
        let result;
        if (media) {
            result = await window.waToolsInternal.sendMedia(phone, media, fileName, message);
        } else {
            result = await window.waToolsInternal.sendMessage(phone, message);
        }
        window.postMessage({ type: 'WA_TOOLS_SEND_RESULT', phone, result }, '*');
    }
});
