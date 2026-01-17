
// Send message via UI (Fallback)
async function sendMessageViaUI(phone, message) {
    console.log(`Fallback: Sending via UI to ${phone}`);

    // 1. Trigger Link Navigation
    const link = document.createElement('a');
    link.href = `https://web.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(message)}`;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();

    // 2. Wait for UI to Load
    // We need to wait for either the send button OR the invalid number popup
    let attempts = 0;
    while (attempts < 50) { // 10 seconds max
        await sleep(200);
        attempts++;

        // Check for Invalid Number Popup
        if (document.body.innerText.includes('Phone number shared via url is invalid')) {
            const okBtn = document.querySelector('div[role="button"][data-testid="popup-controls-ok"]');
            if (okBtn) okBtn.click();
            return { success: false, error: 'Invalid Number (UI)' };
        }

        // Check for Send Button
        const sendBtn = document.querySelector('span[data-icon="send"]');
        if (sendBtn) {
            // Click Send
            const btnContainer = sendBtn.closest('button');
            if (btnContainer) {
                btnContainer.click();
                await sleep(500); // Wait for click to register
                return { success: true };
            }
        }
    }

    return { success: false, error: 'UI Timeout (Button not found)' };
}
