// WA Tools Pro - Background Service Worker

// Listen for installation
chrome.runtime.onInstalled.addListener(() => {
    console.log('WA Tools Pro installed');

    // Initialize default settings
    chrome.storage.local.set({
        settings: {
            checkDelay: 10,
            evNum: 100,
            every: 50,
            checkMode: 'wa.me',
            prefix: '62'
        },
        numbers: [],
        validatedNumbers: []
    });
});

// Handle messages from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'validateNumber') {
        validateWhatsAppNumber(request.phone)
            .then(result => sendResponse(result))
            .catch(error => sendResponse({ valid: false, error: error.message }));
        return true; // Keep channel open for async response
    }

    if (request.action === 'getSettings') {
        chrome.storage.local.get('settings', (data) => {
            sendResponse(data.settings || {});
        });
        return true;
    }

    if (request.action === 'saveSettings') {
        chrome.storage.local.set({ settings: request.settings }, () => {
            sendResponse({ success: true });
        });
        return true;
    }

    if (request.action === 'saveNumbers') {
        chrome.storage.local.set({ numbers: request.numbers }, () => {
            sendResponse({ success: true });
        });
        return true;
    }

    if (request.action === 'getNumbers') {
        chrome.storage.local.get('numbers', (data) => {
            sendResponse(data.numbers || []);
        });
        return true;
    }

    // Handle new session creation for MultiWA
    if (request.action === 'openNewSession') {
        const { sessionId, userAgent, url } = request;

        // Store session info
        chrome.storage.local.get('sessions', (data) => {
            const sessions = data.sessions || [];
            sessions.push({
                id: sessionId,
                userAgent: userAgent,
                createdAt: Date.now()
            });
            chrome.storage.local.set({ sessions });
        });

        // Open new tab
        chrome.tabs.create({
            url: url || 'https://web.whatsapp.com'
        }, (tab) => {
            sendResponse({ success: true, tabId: tab.id });
        });
        return true;
    }

    // Handle incognito session for MultiWA
    if (request.action === 'openIncognitoSession') {
        const { sessionId } = request;

        // Create incognito window for true session isolation
        chrome.windows.create({
            url: 'https://web.whatsapp.com',
            incognito: true
        }, (window) => {
            if (chrome.runtime.lastError) {
                sendResponse({
                    success: false,
                    error: 'Incognito tidak tersedia. Buka manual: Ctrl+Shift+N'
                });
            } else {
                // Store session info
                chrome.storage.local.get('sessions', (data) => {
                    const sessions = data.sessions || [];
                    sessions.push({
                        id: sessionId,
                        windowId: window.id,
                        type: 'incognito',
                        createdAt: Date.now()
                    });
                    chrome.storage.local.set({ sessions });
                });
                sendResponse({ success: true, windowId: window.id });
            }
        });
        return true;
    }
});

// Validate WhatsApp number using multiple methods
async function validateWhatsAppNumber(phone) {
    // Clean phone number
    const cleanPhone = phone.replace(/\D/g, '');

    try {
        // Method 1: Check wa.me with GET request and analyze response
        const response = await fetch(`https://wa.me/${cleanPhone}`, {
            method: 'GET',
            redirect: 'follow'
        });

        const html = await response.text();

        // Check if response contains WhatsApp chat data
        // Valid numbers will have specific patterns in the response
        const isValid = html.includes('action=') &&
            html.includes('wa.me') &&
            !html.includes('invalid') &&
            response.url.includes(cleanPhone);

        // Also check the final URL - if it redirects to api.whatsapp.com, it's valid
        const isApiRedirect = response.url.includes('api.whatsapp.com');

        return {
            valid: isValid || isApiRedirect,
            phone: cleanPhone,
            status: (isValid || isApiRedirect) ? 'active' : 'unknown'
        };
    } catch (error) {
        // If fetch fails, try alternative method
        try {
            // Method 2: Simple HEAD request as fallback
            const headResponse = await fetch(`https://api.whatsapp.com/send/?phone=${cleanPhone}`, {
                method: 'HEAD',
                redirect: 'follow'
            });

            return {
                valid: headResponse.ok,
                phone: cleanPhone,
                status: headResponse.ok ? 'active' : 'unknown'
            };
        } catch (e) {
            return {
                valid: false,
                phone: cleanPhone,
                status: 'error',
                error: e.message
            };
        }
    }
}
