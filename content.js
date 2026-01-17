// WA Tools Pro - Content Script
// Injects UI into WhatsApp Web

(function () {
    'use strict';

    console.log('WA Tools Pro: Script loaded');

    // State management
    const state = {
        numbers: [],
        validatedNumbers: [],
        isValidating: false,
        isSending: false,
        currentTab: 'validator',
        settings: {
            prefix: '62',
            startRange: 0,
            endRange: 10,
            checkMode: 'wa.me',
            evNum: 100,
            every: 50,
            delay: 10,
            messageTemplate: '',
            messageDelay: 5
        }
    };

    // Wait for WhatsApp page to load (only needs #app, not header)
    function waitForWhatsApp() {
        return new Promise((resolve) => {
            let attempts = 0;
            const maxAttempts = 20; // 10 seconds max wait

            const checkInterval = setInterval(() => {
                attempts++;
                const app = document.querySelector('#app');

                console.log(`WA Tools Pro: Checking for #app... attempt ${attempts}`);

                if (app) {
                    console.log('WA Tools Pro: #app found!');
                    clearInterval(checkInterval);
                    resolve();
                } else if (attempts >= maxAttempts) {
                    console.log('WA Tools Pro: Timeout, injecting anyway...');
                    clearInterval(checkInterval);
                    resolve();
                }
            }, 500);
        });
    }

    // Initialize extension
    async function init() {
        console.log('WA Tools Pro: Initializing...');
        await waitForWhatsApp();
        console.log('WA Tools Pro: WhatsApp loaded, injecting UI...');

        // Load saved settings
        loadSettings();

        // Inject UI
        injectToolbar();

        console.log('WA Tools Pro: Initialized successfully');
    }

    // Load settings from storage
    function loadSettings() {
        chrome.runtime.sendMessage({ action: 'getSettings' }, (response) => {
            if (response) {
                Object.assign(state.settings, response);
            }
        });

        chrome.runtime.sendMessage({ action: 'getNumbers' }, (response) => {
            if (response) {
                state.numbers = response;
                updateNumberList();
                updateDataTable();
            }
        });
    }

    // Save settings to storage
    function saveSettings() {
        chrome.runtime.sendMessage({
            action: 'saveSettings',
            settings: state.settings
        });
    }

    // Save numbers to storage
    function saveNumbers() {
        chrome.runtime.sendMessage({
            action: 'saveNumbers',
            numbers: state.numbers
        });
    }

    // Create toolbar HTML
    function createToolbarHTML() {
        return `
      <div id="wa-tools-container">
        <div class="wa-tools-toolbar">
          <div class="wa-tools-tab" data-tab="view">
            <svg viewBox="0 0 24 24"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/></svg>
            View
          </div>
          <div class="wa-tools-tab" data-tab="export">
            <svg viewBox="0 0 24 24"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></svg>
            Export
          </div>
          <div class="wa-tools-tab active" data-tab="validator">
            <svg viewBox="0 0 24 24"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
            Validator
          </div>
          <div class="wa-tools-tab" data-tab="message">
            <svg viewBox="0 0 24 24"><path d="M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 12H6v-2h12v2zm0-3H6V9h12v2zm0-3H6V6h12v2z"/></svg>
            Message
          </div>
          <div class="wa-tools-tab" data-tab="multiwa">
            <svg viewBox="0 0 24 24"><path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>
            MultiWA
          </div>
          <div class="wa-tools-tab" data-tab="extra">
            <svg viewBox="0 0 24 24"><path d="M22.7 19l-9.1-9.1c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z"/></svg>
            Extra Tool
          </div>
          <div class="wa-tools-tab" data-tab="info">
            <svg viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>
            Info
          </div>
          <div class="wa-tools-minimize" id="wa-minimize-btn">▼</div>
        </div>
        
        <div class="wa-tools-content">
          <!-- View Panel -->
          <div class="wa-tools-panel" data-panel="view">
            <div class="wa-tools-panels">
              <div class="wa-info-panel">
                <h3>📊 View Options</h3>
                <p>Control the visibility of extension panels.</p>
                <div style="margin-top: 15px;">
                  <label class="wa-checkbox">
                    <input type="checkbox" id="show-toolbar" checked>
                    <span class="checkmark"></span>
                    Show Toolbar
                  </label>
                </div>
                <div style="margin-top: 10px;">
                  <label class="wa-checkbox">
                    <input type="checkbox" id="show-table" checked>
                    <span class="checkmark"></span>
                    Show Data Table
                  </label>
                </div>
              </div>
            </div>
          </div>

          <!-- Export Panel -->
          <div class="wa-tools-panel" data-panel="export">
            <div class="wa-tools-panels">
              <div class="wa-info-panel">
                <h3>📤 Export Data</h3>
                <p>Export your data in various formats.</p>
                <div style="margin-top: 15px; display: flex; gap: 10px; flex-wrap: wrap;">
                  <button class="wa-btn wa-btn-primary" id="export-csv">Export CSV</button>
                  <button class="wa-btn wa-btn-secondary" id="export-txt">Export TXT</button>
                  <button class="wa-btn wa-btn-secondary" id="export-json">Export JSON</button>
                  <button class="wa-btn wa-btn-success" id="copy-numbers">Copy All</button>
                </div>
              </div>
            </div>
          </div>

          <!-- Validator Panel -->
          <div class="wa-tools-panel active" data-panel="validator">
            <div class="wa-tools-panels">
              <div class="wa-validator-container">
                <!-- Number Input / Import -->
                <div class="wa-number-input-section">
                  <div class="wa-panel-title">📝 Input Numbers</div>
                  <textarea id="numbers-textarea" placeholder="Paste numbers here (one per line)&#10;Example:&#10;6281234567890&#10;6289876543210&#10;+62 812-3456-7890"></textarea>
                  <div style="margin-top: 10px; display: flex; gap: 8px; flex-wrap: wrap;">
                    <button class="wa-btn wa-btn-primary wa-btn-sm" id="btn-add-from-text">+ Add Numbers</button>
                    <button class="wa-btn wa-btn-secondary wa-btn-sm" id="btn-import-numbers">📁 Import File</button>
                  </div>
                </div>

                <!-- Number Generator -->
                <div class="wa-number-generator">
                  <div class="wa-panel-title">🔢 Number Generator</div>
                  <div class="wa-form-group">
                    <label>Prefix :</label>
                    <input type="text" id="gen-prefix" value="62" placeholder="62">
                  </div>
                  <div class="wa-form-group">
                    <label>Start :</label>
                    <input type="number" id="gen-start" value="0" min="0">
                  </div>
                  <div class="wa-form-group">
                    <label>End :</label>
                    <input type="number" id="gen-end" value="10" min="0">
                  </div>
                  <div style="margin-top: 12px;">
                    <button class="wa-btn wa-btn-primary" id="btn-generate">Generate</button>
                  </div>
                </div>

                <!-- Target Check Number -->
                <div class="wa-target-numbers">
                  <div class="wa-target-header">
                    <div class="wa-panel-title">📋 Target Numbers (<span id="total-numbers">0</span>)</div>
                    <button class="wa-btn wa-btn-secondary wa-btn-sm" id="btn-clear-numbers">Clear</button>
                  </div>
                  <div class="wa-number-list" id="number-list">
                    <!-- Numbers will be populated here -->
                    <div class="wa-number-item" style="color: var(--wa-text-secondary); font-style: italic;">No numbers added</div>
                  </div>
                </div>

                <!-- Checker Target -->
                <div class="wa-checker-target">
                  <div class="wa-panel-title">Checker Target</div>
                  <div class="wa-form-group">
                    <label>Check Mode :</label>
                    <select id="check-mode">
                      <option value="https">https://wa.me</option>
                    </select>
                  </div>
                  <div class="wa-form-row">
                    <div class="wa-form-inline">
                      <label>Every :</label>
                      <input type="number" id="check-every" value="50">
                      <span>Number</span>
                    </div>
                  </div>
                  <div class="wa-form-row">
                    <div class="wa-form-inline">
                      <label>Delay :</label>
                      <input type="number" id="check-delay" value="10">
                      <span>Second</span>
                    </div>
                  </div>
                  <div style="margin-top: 12px;">
                    <button class="wa-btn wa-btn-primary" id="btn-start-check">🔍 Start Check</button>
                    <button class="wa-btn wa-btn-success wa-btn-sm" id="btn-select-valid" style="margin-left: 8px;">✓ Select Valid</button>
                  </div>
                  <div class="wa-progress-bar" id="check-progress" style="display: none;">
                    <div class="progress" style="width: 0%"></div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Message Panel -->
          <div class="wa-tools-panel" data-panel="message">
            <div class="wa-tools-panels">
              <div class="wa-message-panel">
                <div class="wa-message-editor">
                  <div class="wa-panel-title">📝 Message Template</div>
                  <textarea id="message-template" placeholder="Type your message here...&#10;&#10;Variables: {name}, {phone}, {date}"></textarea>
                  <div style="margin-top: 10px;">
                    <label style="font-size: 12px; color: var(--wa-text-secondary);">📎 Attach Image (Optional):</label>
                    <input type="file" id="message-image" accept="image/*" style="width: 100%; margin-top: 5px; font-size: 12px; color: var(--wa-text-primary);">
                  </div>
                  <div style="margin-top: 10px; display: flex; gap: 10px; flex-wrap: wrap;">
                    <button class="wa-btn wa-btn-primary" id="btn-send-bulk">🚀 Send Bulk</button>
                    <button class="wa-btn wa-btn-secondary" id="btn-preview">👁️ Preview</button>
                    <button class="wa-btn wa-btn-secondary" id="btn-save-template">💾 Save</button>
                  </div>
                </div>
                <div class="wa-message-options">
                  <div class="wa-panel-title">⚙️ Options</div>
                  <div class="wa-form-group">
                    <label>Delay :</label>
                    <input type="number" id="msg-delay" value="5" min="1">
                    <span style="color: var(--wa-text-secondary); font-size: 11px;">seconds</span>
                  </div>
                  <div style="margin-top: 10px;">
                    <label class="wa-checkbox">
                      <input type="checkbox" id="include-image">
                      <span class="checkmark"></span>
                      Include Image
                    </label>
                  </div>
                  <div style="margin-top: 10px;">
                    <label class="wa-checkbox">
                      <input type="checkbox" id="random-delay">
                      <span class="checkmark"></span>
                      Random Delay
                    </label>
                  </div>
                  <div class="wa-message-stats">
                    <div>📊 <strong>Selected:</strong> <span id="msg-selected">0</span> numbers</div>
                    <div>⏱️ <strong>Est. Time:</strong> <span id="msg-est-time">0</span> min</div>
                    <div style="margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--wa-border);">
                      <div>✅ <strong>Sent:</strong> <span id="msg-sent-count" style="color: var(--wa-success);">0</span></div>
                      <div>📨 <strong>Confirmed:</strong> <span id="msg-delivered-count" style="color: var(--wa-primary);">0</span></div>
                      <div>❌ <strong>Failed:</strong> <span id="msg-failed-count" style="color: var(--wa-error);">0</span></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- MultiWA Panel -->
          <div class="wa-tools-panel" data-panel="multiwa">
            <div class="wa-tools-panels">
              <div class="wa-multiwa-container">
                <div class="wa-multiwa-info">
                  <h3>👥 Multi WhatsApp Sessions</h3>
                  <p>Open multiple WhatsApp Web tabs with different sessions. Each session uses a unique user agent and isolated storage.</p>
                  <div style="margin-top: 15px; display: flex; gap: 10px; flex-wrap: wrap;">
                    <button class="wa-btn wa-btn-primary" id="btn-add-session">+ New Session</button>
                    <button class="wa-btn wa-btn-secondary" id="btn-refresh-sessions">🔄 Refresh</button>
                  </div>
                </div>
                <div class="wa-sessions-list" id="sessions-list">
                  <div class="wa-session-item current">
                    <div class="wa-session-info">
                      <span class="wa-session-name">📱 (1) Current Session</span>
                      <span class="wa-session-status active">● Active</span>
                    </div>
                    <div class="wa-session-actions">
                      <span class="wa-session-badge">Main</span>
                    </div>
                  </div>
                  <!-- Additional sessions will be added here -->
                </div>
              </div>
            </div>
          </div>

          <!-- Extra Tools Panel -->
          <div class="wa-tools-panel" data-panel="extra">
            <div class="wa-tools-panels">
              <div class="wa-extra-tools-container">
                <!-- Auto Reply Tool -->
                <div class="wa-extra-tool-item" id="tool-auto-reply">
                  <div class="wa-tool-header" data-tool="auto-reply">
                    <svg viewBox="0 0 24 24"><path d="M10 9V5l-7 7 7 7v-4.1c5 0 8.5 1.6 11 5.1-1-5-4-10-11-11z"/></svg>
                    <div class="wa-tool-info">
                      <h4>Auto Reply</h4>
                      <p>Automatic responses to incoming messages</p>
                    </div>
                    <label class="wa-switch">
                      <input type="checkbox" id="auto-reply-toggle">
                      <span class="wa-slider"></span>
                    </label>
                  </div>
                  <div class="wa-tool-settings" style="display: none;">
                    <div class="wa-form-group">
                      <label>Reply Message:</label>
                      <textarea id="auto-reply-message" placeholder="Thank you for your message! I will reply soon."></textarea>
                    </div>
                    <div class="wa-form-group">
                      <label>Delay (sec):</label>
                      <input type="number" id="auto-reply-delay" value="2" min="1" max="60">
                    </div>
                  </div>
                </div>

                <!-- Contact Grabber Tool -->
                <div class="wa-extra-tool-item" id="tool-contact-grabber">
                  <div class="wa-tool-header" data-tool="contact-grabber">
                    <svg viewBox="0 0 24 24"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>
                    <div class="wa-tool-info">
                      <h4>Contact Grabber</h4>
                      <p>Extract contacts from chats/groups</p>
                    </div>
                    <button class="wa-btn wa-btn-primary wa-btn-sm" id="btn-grab-contacts">Grab</button>
                  </div>
                  <div class="wa-tool-settings">
                    <div id="grabbed-contacts-count" style="color: var(--wa-text-secondary); font-size: 12px;">
                      Click "Grab" to extract visible contacts
                    </div>
                  </div>
                </div>

                <!-- Group Tools -->
                <div class="wa-extra-tool-item" id="tool-group">
                  <div class="wa-tool-header" data-tool="group-tools">
                    <svg viewBox="0 0 24 24"><path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>
                    <div class="wa-tool-info">
                      <h4>Group Tools</h4>
                      <p>Get group members list</p>
                    </div>
                    <button class="wa-btn wa-btn-secondary wa-btn-sm" id="btn-get-group-members">Get Members</button>
                  </div>
                </div>

                <!-- Quick Message -->
                <div class="wa-extra-tool-item" id="tool-quick-msg">
                  <div class="wa-tool-header" data-tool="quick-msg">
                    <svg viewBox="0 0 24 24"><path d="M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/></svg>
                    <div class="wa-tool-info">
                      <h4>Quick Message</h4>
                      <p>Send message to any number</p>
                    </div>
                  </div>
                  <div class="wa-tool-settings">
                    <div class="wa-form-group">
                      <label>Phone:</label>
                      <input type="text" id="quick-msg-phone" placeholder="628123456789">
                    </div>
                    <div class="wa-form-group">
                      <label>Message:</label>
                      <input type="text" id="quick-msg-text" placeholder="Hello!">
                    </div>
                    <button class="wa-btn wa-btn-primary wa-btn-sm" id="btn-quick-send">Send Now</button>
                  </div>
                </div>

                <!-- Clear Chat -->
                <div class="wa-extra-tool-item" id="tool-clear">
                  <div class="wa-tool-header" data-tool="clear-chat">
                    <svg viewBox="0 0 24 24"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
                    <div class="wa-tool-info">
                      <h4>Clear All Chats</h4>
                      <p>Mass delete all chats (use carefully!)</p>
                    </div>
                    <button class="wa-btn wa-btn-danger wa-btn-sm" id="btn-clear-chats">Clear</button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Info Panel -->
          <div class="wa-tools-panel" data-panel="info">
            <div class="wa-tools-panels">
              <div class="wa-info-panel">
                <h3>ℹ️ WA Tools Pro</h3>
                <p><strong>Version:</strong> <span class="version">1.0.0</span></p>
                <p>A powerful WhatsApp Web extension for number validation, bulk messaging, and more.</p>
                <p style="margin-top: 15px;"><strong>Features:</strong></p>
                <ul style="color: var(--wa-text-secondary); margin-left: 20px; line-height: 1.8;">
                  <li>Number Generator & Validator</li>
                  <li>Bulk Message Sender</li>
                  <li>Export Data (CSV, TXT, JSON)</li>
                  <li>Multi-session Support</li>
                  <li>Auto Reply & Scheduler</li>
                </ul>
              </div>
            </div>
          </div>

          <!-- Data Table Section -->
          <div class="wa-data-section">
            <div class="wa-table-actions">
              <button class="wa-btn wa-btn-secondary wa-btn-sm" id="btn-export-table">📤 Export</button>
              <div class="wa-dropdown">
                <button class="wa-btn wa-btn-secondary wa-btn-sm" id="btn-action">⚡ Action ▼</button>
                <div class="wa-dropdown-menu" id="action-menu">
                  <div class="wa-dropdown-item" id="action-delete-selected">🗑️ Delete Selected</div>
                  <div class="wa-dropdown-item" id="action-delete-invalid">❌ Delete Invalid Only</div>
                  <div class="wa-dropdown-item" id="action-select-valid">✓ Select Valid Only</div>
                  <div class="wa-dropdown-item" id="action-invert">🔄 Invert Selection</div>
                </div>
              </div>
              <button class="wa-btn wa-btn-success wa-btn-sm" id="btn-move-to-sender">📨 Move to Message Sender</button>
              <div class="wa-search">
                <span>Search:</span>
                <input type="text" id="table-search" placeholder="Search...">
              </div>
            </div>
            <div class="wa-data-table-container">
              <table class="wa-data-table">
                <thead>
                  <tr>
                    <th><input type="checkbox" id="select-all"></th>
                    <th>Number</th>
                    <th>Name</th>
                    <th>VAL1</th>
                    <th>VAL2</th>
                    <th>VAL3</th>
                    <th>VAL4</th>
                    <th>VAL5</th>
                    <th>Status</th>
                    <th>Index</th>
                  </tr>
                </thead>
                <tbody id="data-table-body">
                  <!-- Data rows will be populated here -->
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;
    }

    // Inject toolbar into page
    function injectToolbar() {
        const container = document.createElement('div');
        container.innerHTML = createToolbarHTML();
        document.body.appendChild(container.firstElementChild);

        // Setup event listeners
        setupEventListeners();

        // Setup draggable
        setupDraggable();

        // Setup resizable
        setupResizable();

        // Adjust WhatsApp layout
        adjustWhatsAppLayout();

        // Check for resume
        setTimeout(checkBulkResume, 2000);
    }

    // Check for bulk resume
    function checkBulkResume() {
        if (localStorage.getItem('waTools_bulkActive') === 'true') {
            const index = parseInt(localStorage.getItem('waTools_bulkIndex') || '0');
            const total = parseInt(localStorage.getItem('waTools_bulkTotal') || '0');

            if (confirm(`⚠️ Bulk sending was interrupted at message ${index + 1}/${total}.\n\nResume form here?`)) {
                // Restore tab
                switchTab('message');

                // We need to restore selected numbers context
                // This is tricky because 'selected' array in sendBulkMessage is local
                // So we just restart sendBulkMessage but skip indices < index
                // Or better: Tell user to click Send again, and we implement skip logic

                alert('Please click "Send Bulk Message" again. The system will ask to resume.');
            } else {
                localStorage.removeItem('waTools_bulkActive');
                localStorage.removeItem('waTools_bulkIndex');
            }
        }
    }

    // Setup draggable functionality
    function setupDraggable() {
        const container = document.getElementById('wa-tools-container');
        const toolbar = container.querySelector('.wa-tools-toolbar');

        let isDragging = false;
        let currentX;
        let currentY;
        let initialX;
        let initialY;
        let xOffset = 0;
        let yOffset = 0;

        // Load saved position
        chrome.storage.local.get('toolbarPosition', (data) => {
            if (data.toolbarPosition) {
                xOffset = data.toolbarPosition.x;
                yOffset = data.toolbarPosition.y;
                setTranslate(xOffset, yOffset, container);
            }
        });

        toolbar.style.cursor = 'move';

        toolbar.addEventListener('mousedown', dragStart);
        document.addEventListener('mousemove', drag);
        document.addEventListener('mouseup', dragEnd);

        function dragStart(e) {
            // Don't drag if clicking on tabs or minimize button
            if (e.target.closest('.wa-tools-tab') || e.target.closest('.wa-tools-minimize')) {
                return;
            }

            initialX = e.clientX - xOffset;
            initialY = e.clientY - yOffset;

            if (e.target === toolbar || toolbar.contains(e.target)) {
                isDragging = true;
                container.style.transition = 'none';
            }
        }

        function drag(e) {
            if (isDragging) {
                e.preventDefault();
                currentX = e.clientX - initialX;
                currentY = e.clientY - initialY;

                xOffset = currentX;
                yOffset = currentY;

                setTranslate(currentX, currentY, container);
            }
        }

        function dragEnd(e) {
            if (isDragging) {
                initialX = currentX;
                initialY = currentY;
                isDragging = false;
                container.style.transition = '';

                // Save position
                chrome.storage.local.set({
                    toolbarPosition: { x: xOffset, y: yOffset }
                });
            }
        }

        function setTranslate(xPos, yPos, el) {
            el.style.transform = `translate(${xPos}px, ${yPos}px)`;
        }
    }

    // Adjust WhatsApp layout to accommodate toolbar
    function adjustWhatsAppLayout() {
        const app = document.querySelector('#app');
        if (app) {
            app.style.marginTop = '50px';
        }
    }

    // Setup all event listeners
    function setupEventListeners() {
        // Tab switching
        document.querySelectorAll('.wa-tools-tab').forEach(tab => {
            tab.addEventListener('click', () => switchTab(tab.dataset.tab));
        });

        // Minimize button
        document.getElementById('wa-minimize-btn').addEventListener('click', toggleMinimize);

        // Number Input from textarea
        const addFromTextBtn = document.getElementById('btn-add-from-text');
        if (addFromTextBtn) {
            addFromTextBtn.addEventListener('click', addNumbersFromText);
        }

        // Number Generator
        document.getElementById('btn-generate').addEventListener('click', generateNumbers);
        document.getElementById('btn-clear-numbers').addEventListener('click', clearNumbers);
        document.getElementById('btn-import-numbers').addEventListener('click', importNumbers);

        // Validator
        document.getElementById('btn-start-check').addEventListener('click', startValidation);

        // Export buttons
        document.getElementById('export-csv').addEventListener('click', () => exportData('csv'));
        document.getElementById('export-txt').addEventListener('click', () => exportData('txt'));
        document.getElementById('export-json').addEventListener('click', () => exportData('json'));
        document.getElementById('copy-numbers').addEventListener('click', copyAllNumbers);
        document.getElementById('btn-export-table').addEventListener('click', () => exportData('csv'));

        // Message
        document.getElementById('btn-send-bulk').addEventListener('click', sendBulkMessage);
        document.getElementById('btn-preview').addEventListener('click', previewMessage);
        document.getElementById('btn-save-template').addEventListener('click', saveTemplate);

        // Table
        document.getElementById('table-search').addEventListener('input', filterTable);
        document.getElementById('select-all').addEventListener('change', toggleSelectAll);
        document.getElementById('btn-move-to-sender').addEventListener('click', moveToSender);

        // MultiWA
        const addSessionBtn = document.getElementById('btn-add-session');
        if (addSessionBtn) {
            addSessionBtn.addEventListener('click', createNewSession);
        }
        const refreshSessionsBtn = document.getElementById('btn-refresh-sessions');
        if (refreshSessionsBtn) {
            refreshSessionsBtn.addEventListener('click', refreshSessions);
        }

        // Select Valid button
        const selectValidBtn = document.getElementById('btn-select-valid');
        if (selectValidBtn) {
            selectValidBtn.addEventListener('click', selectValidNumbers);
        }

        // Extra Tools
        const autoReplyToggle = document.getElementById('auto-reply-toggle');
        if (autoReplyToggle) {
            autoReplyToggle.addEventListener('change', toggleAutoReply);
        }
        const grabContactsBtn = document.getElementById('btn-grab-contacts');
        if (grabContactsBtn) {
            grabContactsBtn.addEventListener('click', grabContacts);
        }
        const getGroupMembersBtn = document.getElementById('btn-get-group-members');
        if (getGroupMembersBtn) {
            getGroupMembersBtn.addEventListener('click', getGroupMembers);
        }
        const quickSendBtn = document.getElementById('btn-quick-send');
        if (quickSendBtn) {
            quickSendBtn.addEventListener('click', quickSendMessage);
        }
        const clearChatsBtn = document.getElementById('btn-clear-chats');
        if (clearChatsBtn) {
            clearChatsBtn.addEventListener('click', clearAllChats);
        }

        // Save settings on change
        document.querySelectorAll('#wa-tools-container input, #wa-tools-container select').forEach(el => {
            el.addEventListener('change', () => {
                updateSettings();
                saveSettings();
            });
        });

        // Listen for internal message status updates (Ack)
        window.addEventListener('message', (event) => {
            if (event.data.type === 'WA_TOOLS_MSG_STATUS') {
                // Ack: 1 = Sent, 2 = Received, 3 = Read
                if (event.data.ack >= 1) {
                    const deliveredEl = document.getElementById('msg-delivered-count');
                    if (deliveredEl) {
                        let count = parseInt(deliveredEl.textContent || '0');
                        deliveredEl.textContent = count + 1;
                    }
                }
            }
        });

        // Action dropdown toggle
        const actionBtn = document.getElementById('btn-action');
        const actionMenu = document.getElementById('action-menu');
        if (actionBtn && actionMenu) {
            actionBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                actionMenu.classList.toggle('show');
            });

            // Close dropdown when clicking outside
            document.addEventListener('click', () => {
                actionMenu.classList.remove('show');
            });

            // Action menu items
            document.getElementById('action-delete-selected')?.addEventListener('click', deleteSelectedNumbers);
            document.getElementById('action-delete-invalid')?.addEventListener('click', deleteInvalidNumbers);
            document.getElementById('action-select-valid')?.addEventListener('click', selectValidNumbers);
            document.getElementById('action-invert')?.addEventListener('click', invertSelection);
        }
    }

    // Switch tab
    function switchTab(tabName) {
        state.currentTab = tabName;

        // Update tab active state
        document.querySelectorAll('.wa-tools-tab').forEach(tab => {
            tab.classList.toggle('active', tab.dataset.tab === tabName);
        });

        // Update panel visibility
        document.querySelectorAll('.wa-tools-panel').forEach(panel => {
            panel.classList.toggle('active', panel.dataset.panel === tabName);
        });
    }

    // Toggle minimize
    function toggleMinimize() {
        const container = document.getElementById('wa-tools-container');
        const btn = document.getElementById('wa-minimize-btn');
        container.classList.toggle('minimized');
        btn.textContent = container.classList.contains('minimized') ? '▲' : '▼';

        // Adjust WhatsApp layout
        const app = document.querySelector('#app');
        if (app) {
            app.style.marginTop = container.classList.contains('minimized') ? '40px' : '50px';
        }
    }

    // Generate numbers
    function generateNumbers() {
        const prefix = document.getElementById('gen-prefix').value || '62';
        const start = parseInt(document.getElementById('gen-start').value) || 0;
        const end = parseInt(document.getElementById('gen-end').value) || 10;

        if (end < start) {
            showToast('End must be greater than Start', 'error');
            return;
        }

        const numbers = [];
        for (let i = start; i <= end; i++) {
            // Generate random phone number with prefix
            const randomPart = Math.floor(Math.random() * 900000000) + 100000000;
            numbers.push({
                phone: prefix + randomPart,
                name: '',
                val1: '',
                val2: '',
                val3: '',
                val4: '',
                val5: '',
                status: 'pending',
                index: numbers.length + 1
            });
        }

        state.numbers = [...state.numbers, ...numbers];
        updateNumberList();
        updateDataTable();
        saveNumbers();

        showToast(`Generated ${numbers.length} numbers`, 'success');
    }

    // Clear numbers
    function clearNumbers() {
        state.numbers = [];
        updateNumberList();
        updateDataTable();
        saveNumbers();
        showToast('Numbers cleared', 'success');
    }

    // Import numbers
    function importNumbers() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.txt,.csv';
        input.onchange = (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (event) => {
                    const content = event.target.result;
                    const lines = content.split(/\r?\n/).filter(line => line.trim());
                    const numbers = lines.map((line, index) => ({
                        phone: line.trim().replace(/\D/g, ''),
                        name: '',
                        val1: '',
                        val2: '',
                        val3: '',
                        val4: '',
                        val5: '',
                        status: 'pending',
                        index: state.numbers.length + index + 1
                    }));

                    state.numbers = [...state.numbers, ...numbers];
                    updateNumberList();
                    updateDataTable();
                    saveNumbers();
                    showToast(`Imported ${numbers.length} numbers`, 'success');
                };
                reader.readAsText(file);
            }
        };
        input.click();
    }

    // Update number list display
    function updateNumberList() {
        const list = document.getElementById('number-list');
        if (state.numbers.length === 0) {
            list.innerHTML = '<div class="wa-number-item" style="color: var(--wa-text-secondary); font-style: italic;">No numbers generated</div>';
        } else {
            list.innerHTML = state.numbers.map(n =>
                `<div class="wa-number-item">${n.phone}</div>`
            ).join('');
        }
    }

    // Update data table
    function updateDataTable() {
        const tbody = document.getElementById('data-table-body');
        if (state.numbers.length === 0) {
            tbody.innerHTML = '<tr><td colspan="10" style="text-align: center; color: var(--wa-text-secondary);">No data</td></tr>';
        } else {
            tbody.innerHTML = state.numbers.map((n, i) => `
        <tr data-index="${i}">
          <td><input type="checkbox" class="row-select"></td>
          <td class="number-cell">${n.phone}</td>
          <td>${n.name || '-'}</td>
          <td>${n.val1 || '-'}</td>
          <td>${n.val2 || '-'}</td>
          <td>${n.val3 || '-'}</td>
          <td>${n.val4 || '-'}</td>
          <td>${n.val5 || '-'}</td>
          <td class="status-${n.status}">${getStatusIcon(n.status)}</td>
          <td>${n.index}</td>
        </tr>
      `).join('');
        }

        // Update message stats
        updateMessageStats();
    }

    // Get status icon
    function getStatusIcon(status) {
        switch (status) {
            case 'valid': return '✓ Valid';
            case 'invalid': return '✗ Invalid';
            case 'checking': return '⏳ Checking';
            case 'pending': return '○ Pending';
            default: return '-';
        }
    }

    // Start validation
    async function startValidation() {
        if (state.numbers.length === 0) {
            showToast('No numbers to validate', 'error');
            return;
        }

        if (state.isValidating) {
            showToast('Validation already in progress', 'warning');
            return;
        }

        state.isValidating = true;
        const btn = document.getElementById('btn-start-check');
        const progress = document.getElementById('check-progress');
        btn.innerHTML = '<span class="wa-spinner"></span> Checking...';
        btn.disabled = true;
        progress.style.display = 'block';

        const delay = parseInt(document.getElementById('check-delay').value) || 10;
        const every = parseInt(document.getElementById('check-every').value) || 50;

        for (let i = 0; i < state.numbers.length; i++) {
            if (!state.isValidating) break;

            state.numbers[i].status = 'checking';
            updateDataTable();

            // Validate number
            try {
                const result = await validateNumber(state.numbers[i].phone);
                state.numbers[i].status = result.valid ? 'valid' : 'invalid';
                state.numbers[i].val1 = result.valid ? 'Y' : 'N';
            } catch (error) {
                state.numbers[i].status = 'invalid';
                state.numbers[i].val1 = 'E';
            }

            // Update progress
            const percent = ((i + 1) / state.numbers.length) * 100;
            progress.querySelector('.progress').style.width = percent + '%';
            updateDataTable();

            // Delay between checks
            if ((i + 1) % every === 0 && i < state.numbers.length - 1) {
                await sleep(delay * 1000);
            } else {
                await sleep(100);
            }
        }

        state.isValidating = false;
        btn.textContent = '🔍 Start Check';
        btn.disabled = false;
        progress.style.display = 'none';
        saveNumbers();

        // Count valid numbers
        const validCount = state.numbers.filter(n => n.status === 'valid').length;
        const invalidCount = state.numbers.filter(n => n.status === 'invalid').length;

        // Auto-select valid numbers in the table
        autoSelectValidNumbers();

        showToast(`Validation completed! ✓${validCount} valid, ✗${invalidCount} invalid`, 'success');
    }

    // Auto-select valid numbers in data table
    function autoSelectValidNumbers() {
        document.querySelectorAll('#data-table-body tr').forEach(row => {
            const index = parseInt(row.dataset.index);
            const checkbox = row.querySelector('.row-select');
            if (checkbox && state.numbers[index] && state.numbers[index].status === 'valid') {
                checkbox.checked = true;
            }
        });
        updateMessageStats();
    }

    // Select only valid numbers (button click)
    function selectValidNumbers() {
        // First uncheck all
        document.querySelectorAll('#data-table-body .row-select').forEach(cb => cb.checked = false);

        // Then select valid ones
        autoSelectValidNumbers();

        const validCount = state.numbers.filter(n => n.status === 'valid').length;
        showToast(`Selected ${validCount} valid numbers`, 'success');
    }

    // Delete selected numbers
    function deleteSelectedNumbers() {
        const selectedIndices = [];
        document.querySelectorAll('#data-table-body tr').forEach(row => {
            const checkbox = row.querySelector('.row-select');
            if (checkbox && checkbox.checked) {
                selectedIndices.push(parseInt(row.dataset.index));
            }
        });

        if (selectedIndices.length === 0) {
            showToast('No numbers selected', 'error');
            return;
        }

        if (!confirm(`Delete ${selectedIndices.length} selected numbers?`)) {
            return;
        }

        // Remove selected from state (in reverse order to preserve indices)
        selectedIndices.sort((a, b) => b - a);
        selectedIndices.forEach(index => {
            state.numbers.splice(index, 1);
        });

        // Re-index remaining numbers
        state.numbers.forEach((n, i) => n.index = i + 1);

        updateNumberList();
        updateDataTable();
        updateTotalNumbers();
        saveNumbers();
        showToast(`Deleted ${selectedIndices.length} numbers`, 'success');
    }

    // Delete invalid numbers only
    function deleteInvalidNumbers() {
        const invalidCount = state.numbers.filter(n => n.status === 'invalid').length;

        if (invalidCount === 0) {
            showToast('No invalid numbers to delete', 'warning');
            return;
        }

        if (!confirm(`Delete ${invalidCount} invalid numbers?`)) {
            return;
        }

        // Keep only non-invalid numbers
        state.numbers = state.numbers.filter(n => n.status !== 'invalid');

        // Re-index
        state.numbers.forEach((n, i) => n.index = i + 1);

        updateNumberList();
        updateDataTable();
        updateTotalNumbers();
        saveNumbers();
        showToast(`Deleted ${invalidCount} invalid numbers`, 'success');
    }

    // Invert selection
    function invertSelection() {
        document.querySelectorAll('#data-table-body .row-select').forEach(cb => {
            cb.checked = !cb.checked;
        });
        updateMessageStats();
        showToast('Selection inverted', 'success');
    }

    // Inject internal API script
    function injectScript() {
        const script = document.createElement('script');
        script.src = chrome.runtime.getURL('injected.js');
        script.onload = function () {
            this.remove();
        };
        (document.head || document.documentElement).appendChild(script);
    }

    // Call inject on load
    injectScript();



    // Export data
    function exportData(format) {
        if (state.numbers.length === 0) {
            showToast('No data to export', 'error');
            return;
        }

        let content, filename, type;

        switch (format) {
            case 'csv':
                const headers = ['Number', 'Name', 'VAL1', 'VAL2', 'VAL3', 'VAL4', 'VAL5', 'Status', 'Index'];
                const rows = state.numbers.map(n => [n.phone, n.name, n.val1, n.val2, n.val3, n.val4, n.val5, n.status, n.index]);
                content = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
                filename = 'wa-tools-export.csv';
                type = 'text/csv';
                break;

            case 'txt':
                content = state.numbers.map(n => n.phone).join('\n');
                filename = 'wa-tools-numbers.txt';
                type = 'text/plain';
                break;

            case 'json':
                content = JSON.stringify(state.numbers, null, 2);
                filename = 'wa-tools-export.json';
                type = 'application/json';
                break;
        }

        downloadFile(content, filename, type);
        showToast(`Exported as ${format.toUpperCase()}`, 'success');
    }

    // Download file
    function downloadFile(content, filename, type) {
        const blob = new Blob([content], { type });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
    }

    // Copy all numbers
    function copyAllNumbers() {
        if (state.numbers.length === 0) {
            showToast('No numbers to copy', 'error');
            return;
        }

        const text = state.numbers.map(n => n.phone).join('\n');
        navigator.clipboard.writeText(text).then(() => {
            showToast('Numbers copied to clipboard', 'success');
        });
    }

    // Filter table
    function filterTable(e) {
        const query = e.target.value.toLowerCase();
        const rows = document.querySelectorAll('#data-table-body tr');

        rows.forEach(row => {
            const text = row.textContent.toLowerCase();
            row.style.display = text.includes(query) ? '' : 'none';
        });
    }

    // Toggle select all
    function toggleSelectAll(e) {
        const checkboxes = document.querySelectorAll('#data-table-body .row-select');
        checkboxes.forEach(cb => cb.checked = e.target.checked);
        updateMessageStats();
    }

    // Move to sender
    function moveToSender() {
        const selected = getSelectedNumbers();
        if (selected.length === 0) {
            showToast('No numbers selected', 'error');
            return;
        }

        switchTab('message');
        showToast(`${selected.length} numbers ready to send`, 'success');
    }

    // Get selected numbers
    function getSelectedNumbers() {
        const selected = [];
        document.querySelectorAll('#data-table-body tr').forEach(row => {
            const checkbox = row.querySelector('.row-select');
            if (checkbox && checkbox.checked) {
                const index = parseInt(row.dataset.index);
                if (state.numbers[index]) {
                    selected.push(state.numbers[index]);
                }
            }
        });
        return selected;
    }

    // Update message stats
    function updateMessageStats() {
        const selected = getSelectedNumbers();
        const delay = parseInt(document.getElementById('msg-delay')?.value) || 5;
        const estTime = Math.ceil((selected.length * delay) / 60);

        const selectedEl = document.getElementById('msg-selected');
        const estTimeEl = document.getElementById('msg-est-time');

        if (selectedEl) selectedEl.textContent = selected.length;
        if (estTimeEl) estTimeEl.textContent = estTime;
    }

    // Send bulk message
    async function sendBulkMessage() {
        // Toggle Stop if already sending
        if (state.isSending) {
            state.isSending = false; // Flag to stop
            const btn = document.getElementById('btn-send-bulk');
            if (btn) btn.textContent = 'Stopping...';
            return;
        }

        const selected = getSelectedNumbers();
        if (selected.length === 0) {
            showToast('No numbers selected', 'error');
            return;
        }

        const template = document.getElementById('message-template').value;
        if (!template.trim()) {
            showToast('Please enter a message template', 'error');
            return;
        }

        const delay = parseInt(document.getElementById('msg-delay').value) || 5;
        const randomDelay = document.getElementById('random-delay')?.checked || false;

        // Handle image attachment
        const imageInput = document.getElementById('message-image');
        let mediaData = null;
        let fileName = null;

        if (imageInput && imageInput.files.length > 0) {
            try {
                const file = imageInput.files[0];
                fileName = file.name;
                mediaData = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result);
                    reader.onerror = reject;
                    reader.readAsDataURL(file);
                });
                showToast('Image processed for sending...', 'info');
            } catch (e) {
                showToast('Failed to process image', 'error');
                return;
            }
        }

        // Update UI for Sending State
        state.isSending = true;
        const btn = document.getElementById('btn-send-bulk');
        const originalText = btn.innerHTML;
        const originalClass = btn.className;

        if (btn) {
            btn.innerHTML = '<span class="wa-spinner"></span> Stop Sending';
            btn.className = 'wa-btn wa-btn-danger'; // Red button for stop
        }

        // Reset counters
        let sentCount = 0;
        let failedCount = 0;
        const sentCountEl = document.getElementById('msg-sent-count');
        const failedCountEl = document.getElementById('msg-failed-count');

        if (sentCountEl) sentCountEl.textContent = '0';
        if (failedCountEl) failedCountEl.textContent = '0';

        showToast(`Starting to send ${selected.length} messages...`, 'success');

        // Check for resume index
        let startIndex = 0;
        if (localStorage.getItem('waTools_bulkActive') === 'true') {
            const savedIndex = parseInt(localStorage.getItem('waTools_bulkIndex') || '0');
            if (savedIndex > 0 && confirm(`Resume from message ${savedIndex + 1}?`)) {
                startIndex = savedIndex;
                sentCount = savedIndex;
                if (sentCountEl) sentCountEl.textContent = sentCount;
            }
        } else {
            localStorage.setItem('waTools_bulkActive', 'true');
        }

        for (let i = startIndex; i < selected.length; i++) {
            // Check if process stopped manually
            if (!state.isSending) {
                showToast('Bulk sending stopped by user.', 'warning');
                break;
            }

            // Save progress
            localStorage.setItem('waTools_bulkIndex', i);
            localStorage.setItem('waTools_bulkTotal', selected.length);

            const number = selected[i];
            const message = template
                .replace(/{phone}/g, number.phone)
                .replace(/{name}/g, number.name || '')
                .replace(/{date}/g, new Date().toLocaleDateString())
                .replace(/{index}/g, i + 1);

            try {
                // Send message using internal API first (No Reload)
                const result = await sendMessageToNumber(number.phone, message, mediaData, fileName);
                if (result.success) {
                    // Update Status in State to Valid
                    const numIndex = state.numbers.findIndex(n => n.phone === number.phone);
                    if (numIndex !== -1) {
                        state.numbers[numIndex].status = 'valid';
                        renderNumbers(); // Refresh UI
                    }

                    sentCount++;
                    if (sentCountEl) sentCountEl.textContent = sentCount;
                    // showToast(`Sent ${sentCount}/${selected.length}`, 'success');

                    // Trigger Rainbow Animation
                    const body = document.body;
                    body.classList.add('wa-rainbow-effect');
                    setTimeout(() => body.classList.remove('wa-rainbow-effect'), 1000);
                } else {
                    throw new Error(result.error || 'Failed');
                }
            } catch (error) {
                failedCount++;
                if (failedCountEl) failedCountEl.textContent = failedCount;
                console.error(`Failed to send to ${number.phone}:`, error);

                // If internal API failed critically, warn but CONTINUE (don't break)
                if (error.message.includes('Internal API')) {
                    // Only break if we really want to enforce login, but user asked to continue on fail
                    // showToast('API Error (skipping...): ' + error.message, 'error');
                }
            }

            // Calculate delay (with optional random variation)
            const actualDelay = randomDelay
                ? delay * 1000 + Math.random() * 2000
                : delay * 1000;

            // Wait with check for stop
            const steps = actualDelay / 100;
            for (let d = 0; d < steps; d++) {
                if (!state.isSending) break;
                await sleep(100);
            }
        }

        // Restore UI
        state.isSending = false;
        if (btn) {
            btn.innerHTML = originalText;
            btn.className = originalClass;
        }

        // Clear bulk state
        localStorage.removeItem('waTools_bulkActive');
        localStorage.removeItem('waTools_bulkIndex');

        showToast(`Bulk messaging completed! ✅${sentCount} sent, ❌${failedCount} failed`, 'success');
    }

    // Send message to number
    function sendMessageToNumber(phone, message, media, fileName) {
        return new Promise((resolve) => {
            // Method 1: Internal API (Preferred - No Reload)
            let responded = false;

            const handleResponse = (event) => {
                if (event.data.type === 'WA_TOOLS_SEND_RESULT' && event.data.phone === phone) {
                    responded = true;
                    window.removeEventListener('message', handleResponse);
                    resolve(event.data.result); // { success: true/false, error: ... }
                }
            };

            window.addEventListener('message', handleResponse);

            // Send request to injected script
            window.postMessage({ type: 'WA_TOOLS_SEND', phone, message, media, fileName }, '*');

            // Timeout
            setTimeout(() => {
                if (!responded) {
                    window.removeEventListener('message', handleResponse);
                    resolve({ success: false, error: 'Timeout - Internal API not responding' });
                }
            }, 60000); // Increased timeout for media upload
        });
    }

    // Validate single number
    function validateNumber(phone) {
        return new Promise((resolve) => {
            // Internal API Check Only (Strict Mode)
            let responded = false;

            const handleResponse = (event) => {
                if (event.data.type === 'WA_TOOLS_RESULT' && event.data.phone === phone) {
                    responded = true;
                    window.removeEventListener('message', handleResponse);

                    if (event.data.result) {
                        resolve(event.data.result);
                    } else {
                        // If internal check returns null/error, do NOT fallback to wa.me
                        // because user wants strict validation
                        resolve({ valid: false, status: 'error', error: 'Login Required' });
                    }
                }
            };

            window.addEventListener('message', handleResponse);

            // Send request to injected script
            window.postMessage({ type: 'WA_TOOLS_VALIDATE', phone }, '*');

            // Timeout
            setTimeout(() => {
                if (!responded) {
                    window.removeEventListener('message', handleResponse);
                    resolve({ valid: false, status: 'timeout', error: 'Internal API Timeout' });
                }
            }, 3000);
        });
    }

    // Preview message
    function previewMessage() {
        const template = document.getElementById('message-template').value;
        const preview = template
            .replace(/{phone}/g, '6281234567890')
            .replace(/{name}/g, 'John Doe')
            .replace(/{date}/g, new Date().toLocaleDateString());

        alert('Message Preview:\n\n' + preview);
    }

    // Save template
    function saveTemplate() {
        const template = document.getElementById('message-template').value;
        state.settings.messageTemplate = template;
        saveSettings();
        showToast('Template saved', 'success');
    }

    // Update settings from form
    function updateSettings() {
        state.settings.prefix = document.getElementById('gen-prefix')?.value || '62';
        state.settings.checkMode = document.getElementById('check-mode')?.value || 'wa.me';
        state.settings.evNum = parseInt(document.getElementById('ev-num')?.value) || 100;
        state.settings.every = parseInt(document.getElementById('check-every')?.value) || 50;
        state.settings.delay = parseInt(document.getElementById('check-delay')?.value) || 10;
        state.settings.messageDelay = parseInt(document.getElementById('msg-delay')?.value) || 5;
    }

    // Show toast notification
    function showToast(message, type = 'success') {
        const existing = document.querySelector('.wa-toast');
        if (existing) existing.remove();

        const toast = document.createElement('div');
        toast.className = `wa-toast ${type}`;
        toast.textContent = message;
        document.body.appendChild(toast);

        setTimeout(() => toast.remove(), 3000);
    }

    // Sleep utility
    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // ============================================
    // NEW FEATURES
    // ============================================

    // Add numbers from textarea
    function addNumbersFromText() {
        const textarea = document.getElementById('numbers-textarea');
        if (!textarea) return;

        const text = textarea.value.trim();
        if (!text) {
            showToast('Please enter some numbers', 'error');
            return;
        }

        const lines = text.split(/[\n,;]+/).filter(line => line.trim());
        const numbers = lines.map((line, index) => {
            // Clean the number - remove spaces, dashes, plus, parentheses
            const cleanNumber = line.trim().replace(/[\s\-\+\(\)]/g, '');
            return {
                phone: cleanNumber,
                name: '',
                val1: '',
                val2: '',
                val3: '',
                val4: '',
                val5: '',
                status: 'pending',
                index: state.numbers.length + index + 1
            };
        }).filter(n => n.phone.length >= 10); // Filter out invalid numbers

        if (numbers.length === 0) {
            showToast('No valid numbers found', 'error');
            return;
        }

        state.numbers = [...state.numbers, ...numbers];
        updateNumberList();
        updateDataTable();
        updateTotalNumbers();
        saveNumbers();
        textarea.value = '';
        showToast(`Added ${numbers.length} numbers`, 'success');
    }

    // Update total numbers counter
    function updateTotalNumbers() {
        const counter = document.getElementById('total-numbers');
        if (counter) {
            counter.textContent = state.numbers.length;
        }
    }

    // ============================================
    // MULTIWA FUNCTIONS
    // ============================================

    let sessionCount = 1;
    const userAgents = [
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
    ];

    // Create new WhatsApp session
    function createNewSession() {
        sessionCount++;
        const userAgent = userAgents[(sessionCount - 1) % userAgents.length];

        // WhatsApp only allows one session per browser storage
        // To have multiple sessions, we need incognito windows
        chrome.runtime.sendMessage({
            action: 'openIncognitoSession',
            sessionId: sessionCount,
            userAgent: userAgent
        }, (response) => {
            if (chrome.runtime.lastError) {
                // Fallback: show instructions for manual multi-session
                showMultiSessionHelp();
                return;
            }
            if (response && response.success) {
                addSessionToList(sessionCount, userAgent, 'incognito');
                showToast(`Session (${sessionCount}) opened in incognito!`, 'success');
            } else if (response && response.error) {
                showToast(response.error, 'error');
                showMultiSessionHelp();
            }
        });
    }

    // Show help for multi-session
    function showMultiSessionHelp() {
        alert(
            '🔒 Multi-Session Tips:\n\n' +
            'WhatsApp hanya mengizinkan 1 session per browser.\n\n' +
            'Untuk multi-session, gunakan salah satu cara ini:\n\n' +
            '1. Buka Incognito Window (Ctrl+Shift+N)\n' +
            '2. Gunakan Chrome Profile berbeda\n' +
            '3. Gunakan browser berbeda (Edge, Firefox, dll)\n\n' +
            'Setiap window/profile akan memiliki session terpisah.'
        );
    }

    // Add session to UI list
    function addSessionToList(sessionId, userAgent, type = 'normal') {
        const list = document.getElementById('sessions-list');
        if (!list) return;

        const sessionItem = document.createElement('div');
        sessionItem.className = 'wa-session-item';
        sessionItem.innerHTML = `
            <div class="wa-session-info">
                <span class="wa-session-name">📱 (${sessionId}) WhatsApp Web</span>
                <span class="wa-session-status">${type === 'incognito' ? '🔒 Incognito' : '● New'}</span>
            </div>
            <div class="wa-session-actions">
                <span class="wa-session-badge">${type === 'incognito' ? 'Private' : 'New'}</span>
            </div>
        `;
        list.appendChild(sessionItem);
    }

    // Refresh sessions list
    function refreshSessions() {
        showToast('Sessions refreshed', 'success');
    }

    // ============================================
    // EXTRA TOOLS FUNCTIONS
    // ============================================

    let autoReplyEnabled = false;
    let autoReplyObserver = null;

    // Toggle auto reply
    function toggleAutoReply() {
        const toggle = document.getElementById('auto-reply-toggle');
        const settings = document.querySelector('#tool-auto-reply .wa-tool-settings');

        autoReplyEnabled = toggle?.checked || false;

        if (settings) {
            settings.style.display = autoReplyEnabled ? 'block' : 'none';
        }

        if (autoReplyEnabled) {
            startAutoReply();
            showToast('Auto Reply enabled', 'success');
        } else {
            stopAutoReply();
            showToast('Auto Reply disabled', 'warning');
        }
    }

    // Start auto reply observer
    function startAutoReply() {
        const message = document.getElementById('auto-reply-message')?.value || 'Thank you for your message!';
        const delay = parseInt(document.getElementById('auto-reply-delay')?.value) || 2;

        // Watch for new messages
        autoReplyObserver = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                if (mutation.addedNodes.length > 0) {
                    // Check if it's an incoming message
                    mutation.addedNodes.forEach(node => {
                        if (node.nodeType === 1 && node.classList?.contains('message-in')) {
                            setTimeout(() => {
                                sendAutoReply(message);
                            }, delay * 1000);
                        }
                    });
                }
            });
        });

        const chatContainer = document.querySelector('[data-testid="conversation-panel-messages"]');
        if (chatContainer) {
            autoReplyObserver.observe(chatContainer, { childList: true, subtree: true });
        }
    }

    // Stop auto reply
    function stopAutoReply() {
        if (autoReplyObserver) {
            autoReplyObserver.disconnect();
            autoReplyObserver = null;
        }
    }

    // Send auto reply
    async function sendAutoReply(message) {
        const inputBox = document.querySelector('[data-testid="conversation-compose-box-input"]');
        if (inputBox) {
            inputBox.focus();
            document.execCommand('insertText', false, message);
            await sleep(500);
            const sendBtn = document.querySelector('[data-testid="send"]');
            if (sendBtn) sendBtn.click();
        }
    }

    // Grab contacts from visible chat list
    function grabContacts() {
        const contacts = [];
        const chatItems = document.querySelectorAll('[data-testid="cell-frame-container"]');

        chatItems.forEach(item => {
            const nameEl = item.querySelector('[data-testid="cell-frame-title"] span');
            const phoneEl = item.querySelector('[data-testid="cell-frame-primary-detail"]');

            if (nameEl) {
                contacts.push({
                    name: nameEl.textContent || '',
                    phone: phoneEl?.textContent || ''
                });
            }
        });

        if (contacts.length === 0) {
            showToast('No contacts found. Make sure chats are visible.', 'error');
            return;
        }

        // Add to state.numbers
        const numbers = contacts.map((c, i) => ({
            phone: c.phone.replace(/\D/g, '') || c.name,
            name: c.name,
            val1: '',
            val2: '',
            val3: '',
            val4: '',
            val5: '',
            status: 'pending',
            index: state.numbers.length + i + 1
        }));

        state.numbers = [...state.numbers, ...numbers];
        updateNumberList();
        updateDataTable();
        updateTotalNumbers();
        saveNumbers();

        const countEl = document.getElementById('grabbed-contacts-count');
        if (countEl) {
            countEl.textContent = `✓ Grabbed ${contacts.length} contacts`;
        }
        showToast(`Grabbed ${contacts.length} contacts`, 'success');
    }

    // Get group members
    function getGroupMembers() {
        // Click on group info to get members
        const header = document.querySelector('[data-testid="conversation-header"]');
        if (header) {
            header.click();
            showToast('Opening group info... Click on members to see list', 'success');
        } else {
            showToast('Please open a group chat first', 'error');
        }
    }

    // Quick send message
    function quickSendMessage() {
        const phone = document.getElementById('quick-msg-phone')?.value;
        const message = document.getElementById('quick-msg-text')?.value;

        if (!phone) {
            showToast('Please enter a phone number', 'error');
            return;
        }

        const cleanPhone = phone.replace(/\D/g, '');
        const url = `https://web.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(message || '')}`;

        window.open(url, '_blank');
        showToast('Opening chat...', 'success');
    }

    // Clear all chats (WARNING: Destructive!)
    function clearAllChats() {
        if (!confirm('⚠️ WARNING: This will attempt to delete all visible chats. Are you sure?')) {
            return;
        }

        showToast('This feature requires manual confirmation for each chat for safety.', 'warning');

        // Guide user through the process
        alert('To clear chats safely:\n\n1. Right-click on each chat\n2. Select "Delete chat"\n3. Confirm deletion\n\nThis prevents accidental mass deletion.');
    }

    // ============================================
    // RESIZABLE FUNCTIONALITY
    // ============================================

    function setupResizable() {
        const container = document.getElementById('wa-tools-container');
        if (!container) return;

        // Add resize handle
        const resizeHandle = document.createElement('div');
        resizeHandle.className = 'wa-resize-handle';
        resizeHandle.innerHTML = '⋮⋮';
        container.appendChild(resizeHandle);

        let isResizing = false;
        let startY, startHeight;

        resizeHandle.addEventListener('mousedown', (e) => {
            isResizing = true;
            startY = e.clientY;
            startHeight = container.offsetHeight;
            document.body.style.cursor = 'ns-resize';
            e.preventDefault();
        });

        document.addEventListener('mousemove', (e) => {
            if (!isResizing) return;
            const diff = e.clientY - startY;
            const newHeight = Math.max(50, Math.min(600, startHeight + diff));
            container.style.height = newHeight + 'px';
        });

        document.addEventListener('mouseup', () => {
            if (isResizing) {
                isResizing = false;
                document.body.style.cursor = '';
                // Save height
                chrome.storage.local.set({
                    toolbarHeight: container.offsetHeight
                });
            }
        });

        // Load saved height
        chrome.storage.local.get('toolbarHeight', (data) => {
            if (data.toolbarHeight) {
                container.style.height = data.toolbarHeight + 'px';
            }
        });
    }

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
