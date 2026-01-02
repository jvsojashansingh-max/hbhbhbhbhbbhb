// Mobile-only UI/UX layer (desktop unaffected)
(function () {
    window.App = window.App || {};
    App.mobile = App.mobile || {};

    const MOBILE_UI_VERSION = '2';
    const DEFAULT_PRIMARY = ['sales', 'purchase', 'production-new', 'inventory', 'packing'];

    const TAB_META = {
        'sales': { label: 'Sales', icon: '📊' },
        'purchase': { label: 'Purchase', icon: '🛒' },
        'production-new': { label: 'Production', icon: '🏭' },
        'production-entry': { label: 'Prod Entry', icon: '🏭' },
        'inventory': { label: 'Inventory', icon: '📦' },
        'packing': { label: 'Packing', icon: '📦' },
        'dashboard': { label: 'Dashboard', icon: '🧠' },
        'reports': { label: 'Reports', icon: '📈' },
        'ledger': { label: 'Ledger', icon: '📋' },
        'size-control': { label: 'Machine Size', icon: '⚙️' },
        'masters': { label: 'Masters', icon: '🔧' },
        'users': { label: 'Users', icon: '👥' }
    };

    function isForcedDesktop() {
        try {
            const p = new URLSearchParams(window.location.search);
            return p.get('desktop') === '1';
        } catch {
            return false;
        }
    }

    function isMobileViewport() {
        return window.matchMedia && window.matchMedia('(max-width: 768px)').matches;
    }

    function uniq(arr) {
        const out = [];
        const seen = new Set();
        (arr || []).forEach(x => {
            if (!x || seen.has(x)) return;
            seen.add(x);
            out.push(x);
        });
        return out;
    }

    function getCurrentUser() {
        return (App.auth && App.auth.currentUser) ||
            (App.state && App.state.currentUser) ||
            null;
    }

    function getCurrentRoleDef() {
        const u = getCurrentUser();
        const roleId = (u && (u.roleId || u.role)) || (App.state && App.state.role) || 'Admin';
        const roles = (App.auth && App.auth.rolesById) || {};
        if (roles[roleId]) return roles[roleId];
        const target = String(roleId || '').toLowerCase();
        if (!target) return null;
        const key = Object.keys(roles).find(k => String(k).toLowerCase() === target);
        return key ? roles[key] : null;
    }

    // --- Subtab Menu Logic (Hamburger) --- //

    window.toggleSubtabMenu = function (btn) {
        if (!btn) return;
        const wrapper = btn.closest('.subtabs');
        if (!wrapper) return;
        const dropdown = wrapper.querySelector('.subtabs-dropdown');
        if (dropdown) {
            dropdown.classList.toggle('active');
        }
    };

    function transformSubtabs() {
        if (!isMobileViewport() && !isForcedDesktop()) return; // Only transform on mobile (or forced mobile?) - actually logic handles mobile.nav.enabled
        // Check if body has mobile-nav-enabled class? 
        // Better: Find all .subtabs that haven't been transformed yet.

        document.querySelectorAll('.subtabs').forEach(el => {
            if (el.querySelector('.subtab-menu-trigger')) return; // Already transformed

            // Get all buttons
            const btns = Array.from(el.querySelectorAll('.subtab-btn'));
            if (!btns.length) return;

            // Find active button text
            const activeBtn = btns.find(b => b.classList.contains('active')) || btns[0];
            const activeText = activeBtn ? activeBtn.textContent.trim() : 'Menu';

            // Create Trigger
            const trigger = document.createElement('button');
            trigger.className = 'subtab-menu-trigger';
            trigger.innerHTML = `<span style="opacity:0.6; font-weight:500; margin-right:6px;">View:</span> ${activeText}`;
            trigger.onclick = function () { window.toggleSubtabMenu(this); };

            // Create Dropdown
            const dropdown = document.createElement('div');
            dropdown.className = 'subtabs-dropdown';

            // Move buttons into dropdown
            btns.forEach(b => {
                dropdown.appendChild(b);
                // Add click listener to update trigger text and close menu
                const originalClick = b.onclick;
                b.onclick = function (e) {
                    // Update trigger text
                    trigger.innerHTML = `<span style="opacity:0.6; font-weight:500; margin-right:6px;">View:</span> ${b.textContent.trim()}`;
                    // Close menu
                    dropdown.classList.remove('active');
                    // Update active state visuals (standard logic handles real active classes)
                    Array.from(dropdown.children).forEach(child => child.classList.remove('active'));
                    b.classList.add('active');

                    if (originalClick) originalClick.call(this, e);
                };
            });

            // Clear wrapper and append new structure
            el.innerHTML = '';
            el.appendChild(trigger);
            el.appendChild(dropdown);
        });
    }

    // Expose for calling on init/tab switch
    App.mobile.transformSubtabs = transformSubtabs;


    function isTabAllowed(tabId) {
        try {
            if (typeof window.canAccessTab === 'function') return window.canAccessTab(tabId);
        } catch { }
        return true;
    }

    function getAllowedTabs() {
        const all = window.ALL_TABS || DEFAULT_PRIMARY;
        const allowed = all.filter(t => isTabAllowed(t));
        return allowed.length ? allowed : DEFAULT_PRIMARY;
    }

    function readRolePrimaryTabs() {
        const role = getCurrentRoleDef();
        const candidate = (role && role.ui && Array.isArray(role.ui.mobilePrimaryTabs) && role.ui.mobilePrimaryTabs) ||
            (role && Array.isArray(role.mobilePrimaryTabs) && role.mobilePrimaryTabs) ||
            null;
        return candidate ? uniq(candidate) : null;
    }

    function readUserPrimaryTabs() {
        const u = getCurrentUser();
        const candidate = (u && u.ui && Array.isArray(u.ui.mobilePrimaryTabs) && u.ui.mobilePrimaryTabs) || null;
        return candidate ? uniq(candidate) : null;
    }

    function computePrimaryTabs() {
        const allowed = getAllowedTabs();
        const preferred = readUserPrimaryTabs() || readRolePrimaryTabs() || DEFAULT_PRIMARY;
        const primary = uniq(preferred).filter(t => allowed.includes(t)).slice(0, 5);

        // Fill up if needed
        for (const t of DEFAULT_PRIMARY) {
            if (primary.length >= 5) break;
            if (allowed.includes(t) && !primary.includes(t)) primary.push(t);
        }
        // Still empty? pick first allowed
        if (!primary.length && allowed.length) primary.push(allowed[0]);
        return primary;
    }

    function getActiveTabId() {
        const active = document.querySelector('.tab-content.active');
        return active ? active.id : null;
    }

    function switchToTab(tabId) {
        const sidebarBtn = document.querySelector(`.sidebar .tab-button[data-tab-id="${tabId}"]`);
        if (typeof window.switchMainTab === 'function') {
            window.switchMainTab(tabId, sidebarBtn || null);
        } else if (window.App && App.ui && typeof App.ui.switchTab === 'function') {
            App.ui.switchTab(tabId, sidebarBtn || null);
        }
        if (typeof window.closeMobileMenu === 'function') window.closeMobileMenu();
    }

    function ensureShell() {
        if (document.getElementById('mobileBottomNav')) return;

        const nav = document.createElement('nav');
        nav.id = 'mobileBottomNav';
        nav.setAttribute('aria-label', 'Primary navigation');

        const overlay = document.createElement('div');
        overlay.id = 'mobileSheetOverlay';
        overlay.addEventListener('click', () => closeMore());

        const sheet = document.createElement('div');
        sheet.id = 'mobileMoreSheet';
        sheet.innerHTML = `
          <div class="mobile-sheet-header">
            <div>
              <div class="title">More</div>
              <div id="mobileMoreMeta" style="font-size:12px; opacity:0.7; margin-top:2px;"></div>
            </div>
            <button type="button" class="close" aria-label="Close">Close</button>
          </div>
          <div class="mobile-sheet-list" id="mobileMoreList"></div>
        `;
        sheet.querySelector('button.close').addEventListener('click', () => closeMore());

        document.body.appendChild(nav);
        document.body.appendChild(overlay);
        document.body.appendChild(sheet);
    }

    function teardownShell() {
        try { document.getElementById('mobileBottomNav')?.remove(); } catch { }
        try { document.getElementById('mobileSheetOverlay')?.remove(); } catch { }
        try { document.getElementById('mobileMoreSheet')?.remove(); } catch { }
        // Remove card containers created for mobile-only lists
        try { document.getElementById('salesInvoiceTableCards')?.remove(); } catch { }
        try { document.getElementById('purchaseInvoiceTableCards')?.remove(); } catch { }
        try { document.getElementById('quotesTableCards')?.remove(); } catch { }
    }

    function openMore() {
        const overlay = document.getElementById('mobileSheetOverlay');
        const sheet = document.getElementById('mobileMoreSheet');
        if (overlay) overlay.classList.add('active');
        if (sheet) sheet.classList.add('active');
    }

    function closeMore() {
        const overlay = document.getElementById('mobileSheetOverlay');
        const sheet = document.getElementById('mobileMoreSheet');
        if (overlay) overlay.classList.remove('active');
        if (sheet) sheet.classList.remove('active');
    }

    function render() {
        if (isForcedDesktop() || !isMobileViewport()) {
            document.body.classList.remove('mobile-nav-enabled');
            teardownShell();
            return;
        }
        // Only enable after login to avoid affecting the login overlay screen.
        if (!getCurrentUser()) {
            document.body.classList.remove('mobile-nav-enabled');
            teardownShell();
            return;
        }
        ensureShell();

        const allowed = getAllowedTabs();
        const primary = computePrimaryTabs();
        const extras = allowed.filter(t => !primary.includes(t));

        const nav = document.getElementById('mobileBottomNav');
        if (!nav) return;

        nav.innerHTML = '';

        const items = [...primary];
        // Always include a More entry (for logout + extra tabs)
        items.push('__more__');

        const activeTab = getActiveTabId();
        items.forEach(id => {
            const btn = document.createElement('button');
            btn.type = 'button';
            if (id === '__more__') {
                btn.innerHTML = `<div class="mnav-ico">⋯</div><div class="mnav-lbl">More</div>`;
                btn.addEventListener('click', openMore);
            } else {
                const meta = TAB_META[id] || { label: id, icon: '•' };
                btn.innerHTML = `<div class="mnav-ico">${meta.icon}</div><div class="mnav-lbl">${meta.label}</div>`;
                if (activeTab === id) btn.classList.add('active');
                btn.addEventListener('click', () => {
                    switchToTab(id);
                    renderActiveState();
                });
            }
            nav.appendChild(btn);
        });

        // More sheet list
        const moreList = document.getElementById('mobileMoreList');
        const meta = document.getElementById('mobileMoreMeta');
        if (meta) {
            const u = getCurrentUser();
            const r = getCurrentRoleDef();
            const roleId = (r && r.id) || (u && (u.roleId || u.role)) || 'Admin';
            const userLabel = (u && (u.displayName || u.name || u.username)) || 'User';
            meta.textContent = `${userLabel} • Role: ${roleId}`;
        }
        if (moreList) {
            moreList.innerHTML = '';
            const toShow = extras;
            toShow.forEach(id => {
                const meta = TAB_META[id] || { label: id, icon: '•' };
                const div = document.createElement('div');
                div.className = 'mobile-sheet-item';
                div.innerHTML = `<div class="ico">${meta.icon}</div><div class="txt">${meta.label}</div>`;
                div.addEventListener('click', () => {
                    closeMore();
                    switchToTab(id);
                    renderActiveState();
                });
                moreList.appendChild(div);
            });

            // Logout
            const logout = document.createElement('div');
            logout.className = 'mobile-sheet-item danger';
            logout.innerHTML = `<div class="ico">🚪</div><div class="txt">Logout</div>`;
            logout.addEventListener('click', () => {
                closeMore();
                if (App.auth && typeof App.auth.logout === 'function') App.auth.logout();
            });
            moreList.appendChild(logout);
        }

        document.body.classList.add('mobile-nav-enabled');

        // Transform subtabs to hamburger if needed
        if (typeof App.mobile.transformSubtabs === 'function') {
            App.mobile.transformSubtabs();
        }
    }

    function renderActiveState() {
        const activeTab = getActiveTabId();
        const nav = document.getElementById('mobileBottomNav');
        if (!nav) return;
        nav.querySelectorAll('button').forEach(btn => btn.classList.remove('active'));
        // Only mark primary tab button active (not More)
        const primary = computePrimaryTabs();
        const idx = primary.indexOf(activeTab);
        if (idx >= 0 && nav.children[idx]) nav.children[idx].classList.add('active');
    }

    App.mobile.init = function () {
        if (App.mobile.__inited) return;
        App.mobile.__inited = true;
        try { console.info('[MobileUI] init v' + MOBILE_UI_VERSION); } catch { }
        // Mobile browsers fire lots of resize events while scrolling (address bar),
        // so debounce to avoid UI jitter.
        try {
            let t = null;
            let lastBucket = { mobile: isMobileViewport(), loggedIn: !!getCurrentUser() };
            window.addEventListener('resize', () => {
                if (t) clearTimeout(t);
                t = setTimeout(() => {
                    const next = { mobile: isMobileViewport(), loggedIn: !!getCurrentUser() };
                    // Only rerender on meaningful changes (prevents scroll-jitter on mobile).
                    if (next.mobile === lastBucket.mobile && next.loggedIn === lastBucket.loggedIn) return;
                    lastBucket = next;
                    render();
                }, 350);
            });
            const mq = window.matchMedia && window.matchMedia('(max-width: 768px)');
            if (mq && typeof mq.addEventListener === 'function') {
                mq.addEventListener('change', () => render());
            }
        } catch { }
        try { App.mobile.__wrapRenderersOnce(); } catch { }
        render();
    };

    App.mobile.refreshNav = function () {
        try { console.info('[MobileUI] refreshNav v' + MOBILE_UI_VERSION); } catch { }
        try { App.mobile.__wrapRenderersOnce(); } catch { }
        render();
    };

    function isEnabledNow() {
        return !isForcedDesktop() && isMobileViewport() && !!getCurrentUser();
    }

    function schedule(key, fn) {
        App.mobile.__raf = App.mobile.__raf || {};
        if (App.mobile.__raf[key]) cancelAnimationFrame(App.mobile.__raf[key]);
        App.mobile.__raf[key] = requestAnimationFrame(() => {
            App.mobile.__raf[key] = null;
            try {
                fn();
            } catch (e) {
                App.mobile.__errOnce = App.mobile.__errOnce || {};
                if (!App.mobile.__errOnce[key]) {
                    App.mobile.__errOnce[key] = true;
                    try { console.error('[MobileUI] render error:', key, e); } catch { }
                }
            }
        });
    }

    function isElementInActivePanel(el) {
        if (!el) return false;
        const tab = el.closest('.tab-content');
        if (tab && !tab.classList.contains('active')) return false;
        const sub = el.closest('.subtab-content');
        if (sub && !sub.classList.contains('active')) return false;
        return true;
    }

    function ensureCardContainerAfter(tableId, containerId) {
        const table = document.getElementById(tableId);
        if (!table) return null;
        let el = document.getElementById(containerId);
        if (el) return el;
        el = document.createElement('div');
        el.id = containerId;
        el.className = 'mobile-card-list';
        table.insertAdjacentElement('afterend', el);
        return el;
    }

    function applyDataLabelsToTable(tableEl) {
        if (!tableEl) return;
        const isLineItems = tableEl.classList.contains('line-items-table');
        const headers = Array.from(tableEl.querySelectorAll('thead th')).map(th =>
            String(th.textContent || '').trim().replace(/\s+/g, ' ')
        );
        if (!headers.length) return;
        const headerSig = headers.join('|');
        const prevSig = tableEl.dataset.mobileHeaderSig || '';
        const prevCount = Number(tableEl.dataset.mobileRowCount || '0') || 0;

        const rows = Array.from(tableEl.querySelectorAll('tbody tr'));
        if (tableEl.dataset.mobileLabels === '1' && prevSig === headerSig && rows.length <= prevCount) {
            return; // nothing new to label
        }

        tableEl.classList.add('mobile-responsive-table');
        const updateAll = prevSig !== headerSig || tableEl.dataset.mobileLabels !== '1';

        rows.forEach((tr, rowIdx) => {
            if (!updateAll && rowIdx < prevCount) return;
            const cells = Array.from(tr.children || []).filter(el => el && el.tagName === 'TD');
            cells.forEach((td, idx) => {
                const label = headers[idx] || '';
                if (updateAll) {
                    td.setAttribute('data-label', label);
                } else if (!td.getAttribute('data-label')) {
                    td.setAttribute('data-label', label);
                }

                if (isLineItems && label) {
                    td.querySelectorAll('input, textarea').forEach(field => {
                        if (field.type === 'hidden') return;
                        if (!field.placeholder) field.placeholder = label;
                    });
                }
            });
        });

        tableEl.dataset.mobileLabels = '1';
        tableEl.dataset.mobileHeaderSig = headerSig;
        tableEl.dataset.mobileRowCount = String(rows.length);
    }

    function enhanceCommonTables() {
        if (!isEnabledNow()) return;
        const activeTab = document.querySelector('.tab-content.active');
        const scope = activeTab || document;

        // Line items forms (in active tab only)
        scope.querySelectorAll('table.line-items-table').forEach(t => applyDataLabelsToTable(t));

        // Reports + Users tables
        if (activeTab && (activeTab.id === 'reports' || activeTab.id === 'users')) {
            activeTab.querySelectorAll('table').forEach(t => applyDataLabelsToTable(t));
        }
    }

    function safeCurrency(v) {
        try {
            const fmt = (App.utils && App.utils.formatCurrency) ? App.utils.formatCurrency : null;
            return fmt ? fmt(v) : String(v);
        } catch {
            return String(v);
        }
    }

    function computeInvoiceTotals(inv) {
        const subtotal = Number(inv.invoice_subtotal || 0);
        const lineTax = Number(inv.invoice_line_tax_total || 0);
        let invoiceTax = Number(inv.invoice_tax || inv.invoiceTax || 0);
        let grand = Number(inv.invoice_grand_total || inv.total || 0);

        const hasLines = Array.isArray(inv.lines) && inv.lines.length > 0;
        if (hasLines && ((!subtotal && subtotal !== 0) || subtotal === 0 || (!lineTax && lineTax !== 0) || lineTax === 0)) {
            let s = 0;
            let t = 0;
            inv.lines.forEach(l => {
                const qty = Number(l.qty || l.quantity || 0);
                const rate = Number(l.rate || l.rate_per_unit || 0);
                const taxPct = Number(l.tax_percent || l.taxPercent || 0);
                const taxPerUnit = l.tax_per_unit !== undefined ? Number(l.tax_per_unit) : null;
                const amount = qty * rate;
                const tax = taxPerUnit !== null ? (taxPerUnit * qty) : (amount * taxPct / 100);
                s += Number.isFinite(amount) ? amount : 0;
                t += Number.isFinite(tax) ? tax : 0;
            });
            if (s > 0) inv.invoice_subtotal = s;
            if (t > 0) inv.invoice_line_tax_total = t;
        }

        const sub2 = Number(inv.invoice_subtotal || subtotal || 0);
        const lt2 = Number(inv.invoice_line_tax_total || lineTax || 0);
        const roundOff = Number(inv.roundOff || inv.round_off || 0) || 0;

        if ((!invoiceTax || invoiceTax === 0) && sub2 > 0) {
            if (grand > 0) {
                const inferred = grand - sub2 - lt2 - roundOff;
                if (Number.isFinite(inferred) && inferred > 0) invoiceTax = inferred;
            }
            if (!invoiceTax || invoiceTax === 0) invoiceTax = sub2 * 0.18;
        }
        if (!grand || grand <= 0) grand = sub2 + lt2 + invoiceTax + roundOff;

        return { subtotal: sub2, lineTax: lt2, invoiceTax, grand };
    }

    App.mobile.renderInvoiceCards = function (type) {
        if (!isEnabledNow()) return;
        if (!App.invoiceEngine || typeof App.invoiceEngine.getListConfig !== 'function') return;
        const cfg = App.invoiceEngine.getListConfig(type);
        const container = ensureCardContainerAfter(cfg.tableId, `${cfg.tableId}Cards`);
        if (!container) return;
        if (!isElementInActivePanel(container)) return;

        const list = (App.invoiceEngine.getFilteredInvoices && App.invoiceEngine.getFilteredInvoices(type)) || [];
        const paginationState = App.pagination && App.pagination[type];
        const paginated = (paginationState && App.utils && App.utils.paginate)
            ? App.utils.paginate(list, paginationState.currentPage, paginationState.pageSize)
            : list;

        // Avoid full DOM rebuilds if nothing changed (reduces mobile jitter)
        try {
            const page = paginationState ? Number(paginationState.currentPage || 1) : 1;
            const pageSize = paginationState ? Number(paginationState.pageSize || 0) : 0;
            let sum = 0;
            for (const inv of paginated) {
                sum += Number(inv.invoice_grand_total || inv.total || inv.invoice_subtotal || 0) || 0;
                sum += Number(inv.invoice_tax || inv.invoiceTax || 0) || 0;
            }
            const idsKey = paginated.map(inv => String(inv.id || inv.invoice_id || inv.purchase_id || '')).join(',');
            const renderKey = `${type}|${page}|${pageSize}|${paginated.length}|${Math.round(sum)}|${idsKey}`;
            App.mobile.__invoiceRenderKey = App.mobile.__invoiceRenderKey || {};
            if (App.mobile.__invoiceRenderKey[type] === renderKey) return;
            App.mobile.__invoiceRenderKey[type] = renderKey;
        } catch { }

        const rows = [];
        paginated.forEach(inv => {
            const idVal = inv.id || inv.invoice_id || '';
            const viewId = String(idVal).replace(/"/g, '');
            const totals = computeInvoiceTotals(inv);
            const partyName = inv.partyNameSnapshot || inv.partyId || '-';

            const amount = type === 'purchase'
                ? (Number(totals.subtotal || 0) + Number(totals.invoiceTax || 0))
                : Number(totals.grand || 0);

            const categories = type === 'purchase'
                ? Array.from(new Set((inv.lines || []).map(l => String(l?.category || '').trim()).filter(Boolean))).join(', ')
                : '';

            const editDisabled = (App.hasPermission && !App.hasPermission('editInvoices')) ? 'disabled aria-disabled="true"' : '';
            const deleteDisabled = (App.hasPermission && !App.hasPermission('deleteInvoices')) ? 'disabled aria-disabled="true"' : '';

            rows.push(`
              <div class="mobile-card">
                <div class="top">
                  <div>
                    <div class="title">${partyName}</div>
                    <div class="meta">${inv.date || ''} • <span style="opacity:0.85;">${viewId}</span>${categories ? ` • ${categories}` : ''}</div>
                  </div>
                  <div class="amt">${safeCurrency(amount)}</div>
                </div>
                <div class="chips">
                  <span class="chip">Line Tax: ${safeCurrency(totals.lineTax || 0)}</span>
                  <span class="chip">Inv Tax: ${safeCurrency(totals.invoiceTax || 0)}</span>
                  ${type === 'purchase' ? `<span class="chip">Subtotal: ${safeCurrency(totals.subtotal || 0)}</span>` : `<span class="chip">Total: ${safeCurrency(totals.grand || 0)}</span>`}
                </div>
                <div class="actions">
                  <button type="button" onclick="${cfg.viewFn}('${viewId}')">View</button>
                  <button type="button" ${editDisabled} onclick="${cfg.editFn}('${viewId}')">Edit</button>
                  <button type="button" class="danger" ${deleteDisabled} onclick="${cfg.deleteFn}('${viewId}')">Delete</button>
                </div>
              </div>
            `);
        });

        container.innerHTML = rows.length ? rows.join('') : `<div style="padding:14px; text-align:center; opacity:0.7;">No records</div>`;
    };

    App.mobile.renderQuoteCards = function (quotes) {
        if (!isEnabledNow()) return;
        const container = ensureCardContainerAfter('quotesTable', 'quotesTableCards');
        if (!container) return;
        if (!isElementInActivePanel(container)) {
            // Store for later render when user opens Quotes list
            if (Array.isArray(quotes)) App.mobile.__lastQuotes = quotes;
            return;
        }
        const list = Array.isArray(quotes)
            ? quotes
            : (Array.isArray(App.mobile.__lastQuotes) ? App.mobile.__lastQuotes : (App.state && Array.isArray(App.state.quotes) ? App.state.quotes : []));
        if (Array.isArray(quotes)) App.mobile.__lastQuotes = quotes;

        const customerMap = {};
        const customers = (App.state && Array.isArray(App.state.customers)) ? App.state.customers : [];
        customers.forEach(c => customerMap[c.id] = c.display_name || c.name || c.id);

        const stageLabels = (window.INVENTORY_STAGE_LABELS || {});
        const resolveSize = (App.utils && App.utils.resolveSizeName) ? App.utils.resolveSizeName : ((id) => id || '');

        // Avoid rebuilds if list hasn't changed
        try {
            const key = list.map(q => `${q.id || ''}:${(q.updatedAt || q.at || q.ts || '')}:${Array.isArray(q.lines) ? q.lines.length : 0}`).join('|');
            if (App.mobile.__quotesRenderKey === key) return;
            App.mobile.__quotesRenderKey = key;
        } catch { }

        const cards = list.map(q => {
            const custName = q.customer_name_snapshot || customerMap[q.customer_id] || q.customer_id || '';
            const lines = Array.isArray(q.lines) && q.lines.length ? q.lines : [];
            const linesHtml = lines.map((line, idx) => {
                const stageLabel = stageLabels[line.stage] || line.stage || '';
                const status = line.status === 'done' ? '✅ Done' : 'Pending';
                const sizeLabel = resolveSize(line.sizeId || line.size || '');
                const priorityVal = line.priority || '';
                const qtyVal = line.totalQtyDisplay || '';
                const bags = line.totalUsedBags ? `${line.totalUsedBags} bag(s)` : '';

                // Explicitly show PETI count if available (Essential field)
                const petiCount = parseFloat(line.qty) || 0;
                const petiText = petiCount > 0 ? `${petiCount} PETI` : '';

                return `
                  <div style="border-top:1px solid rgba(0,0,0,0.06); padding-top:8px; margin-top:8px;">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                        <div style="font-weight:800; font-size:14px; color:#0f172a;">${sizeLabel}</div>
                        <div style="font-size:11px; font-weight:700; color:#475569; background:#f1f5f9; padding:2px 6px; border-radius:4px;">${status}</div>
                    </div>
                    
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:4px; margin-top:4px; font-size:12px; color:#334155;">
                        <div><strong style="color:#64748b; font-size:11px; text-transform:uppercase;">Stage:</strong> ${stageLabel}${line.subtype ? ` (${line.subtype})` : ''}</div>
                        <div>${petiText ? `<strong style="color:#64748b; font-size:11px; text-transform:uppercase;">PETI:</strong> ${petiText}` : ''}</div>
                        <div style="grid-column: 1 / -1;"><strong style="color:#64748b; font-size:11px; text-transform:uppercase;">Total:</strong> ${qtyVal} ${bags ? `(${bags})` : ''}</div>
                    </div>

                    ${line.remarks ? `<div style="font-size:12px; color:#ef4444; margin-top:2px;">Attributes: ${line.remarks}</div>` : ''}
                    
                    <div style="margin-top:8px; display:flex; align-items:center;">
                      <label style="font-size:11px; font-weight:700; uppercase; color:#94a3b8; margin-right:8px;">PRIORITY</label>
                      <input type="number" min="1" value="${priorityVal}" style="width:80px; padding:4px 8px; border:1px solid #cbd5e1; border-radius:6px;" onchange="updateQuotePriority('${q.id}', ${idx}, this.value)">
                    </div>
                  </div>
                `;
            }).join('');

            return `
              <div class="mobile-card">
                <div class="top">
                  <div>
                    <div class="title" style="font-size:15px;">${custName || 'Customer'}</div>
                    <div class="meta">${q.date || ''} • <span style="font-family:monospace; opacity:0.8;">${(q.id || '').split('_')[1] || q.id}</span></div>
                  </div>
                  <div class="amt" style="font-size:13px; background:#e0f2fe; color:#0284c7; padding:4px 8px; border-radius:6px;">${lines.length} Line(s)</div>
                </div>
                ${linesHtml || `<div class="meta" style="margin-top:10px;">No lines</div>`}
                <div class="actions" style="margin-top:12px; display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px;">
                  <button type="button" style="background:#f1f5f9; border:1px solid #cbd5e1;" onclick="viewQuote('${q.id}')">View</button>
                  <button type="button" style="background:#f1f5f9; border:1px solid #cbd5e1;" onclick="editQuote('${q.id}')">Edit</button>
                  <button type="button" class="danger" onclick="deleteQuote('${q.id}')">Delete</button>
                </div>
              </div>
            `;
        });

        container.innerHTML = cards.length ? cards.join('') : `<div style="padding:20px; text-align:center; opacity:0.6; font-size:14px;">No quotes found</div>`;
    };

    App.mobile.__wrapRenderersOnce = function () {
        if (App.mobile.__wrapped) return;
        if (!window.App) return;

        // Wrap invoice table renderer (used by search + refresh)
        if (App.invoiceEngine && typeof App.invoiceEngine.renderInvoiceTable === 'function' && !App.invoiceEngine.renderInvoiceTable.__mobileWrapped) {
            const orig = App.invoiceEngine.renderInvoiceTable;
            const wrapped = function (type) {
                const res = orig(type);
                schedule('inv_' + type, () => App.mobile.renderInvoiceCards(type));
                return res;
            };
            wrapped.__mobileWrapped = true;
            App.invoiceEngine.renderInvoiceTable = wrapped;
        }

        // Wrap quotes table renderer (used by search + refresh + realtime)
        if (typeof window.renderQuotesTable === 'function' && !window.renderQuotesTable.__mobileWrapped) {
            const origQuotes = window.renderQuotesTable;
            const wrappedQuotes = function (quotes, customers) {
                const res = origQuotes(quotes, customers);
                schedule('quotes', () => App.mobile.renderQuoteCards(quotes));
                return res;
            };
            wrappedQuotes.__mobileWrapped = true;
            window.renderQuotesTable = wrappedQuotes;
        }

        // Wrap subtab switchers so cards refresh when you open those subtabs
        const wrapSimple = (name, after) => {
            const fn = window[name];
            if (typeof fn !== 'function' || fn.__mobileWrapped) return;
            const wrapped = function (...args) {
                const res = fn.apply(this, args);
                try { after(...args); } catch { }
                return res;
            };
            wrapped.__mobileWrapped = true;
            window[name] = wrapped;
        };
        wrapSimple('switchSalesSubtab', (id) => {
            schedule('enhance_tables', () => enhanceCommonTables());
            if (id === 'sales-list') schedule('inv_sales', () => App.mobile.renderInvoiceCards('sales'));
            if (id === 'sales-quote-list') {
                // Ensure quotes are loaded even if realtime/cache hasn't populated yet
                try { if (typeof window.refreshQuotesList === 'function') window.refreshQuotesList(); } catch { }
                schedule('quotes', () => App.mobile.renderQuoteCards());
            }
        });
        wrapSimple('switchPurchaseSubtab', (id) => {
            schedule('enhance_tables', () => enhanceCommonTables());
            if (id === 'purchase-list') schedule('inv_purchase', () => App.mobile.renderInvoiceCards('purchase'));
        });
        wrapSimple('switchReportsSubtab', () => schedule('enhance_tables', () => enhanceCommonTables()));

        // Wrap line-item adders so they become card-like on mobile (visual only)
        const wrapFn = (name, after) => {
            const fn = window[name];
            if (typeof fn !== 'function' || fn.__mobileWrapped) return;
            const wrapped = async function (...args) {
                const res = await fn.apply(this, args);
                try { after(); } catch { }
                return res;
            };
            wrapped.__mobileWrapped = true;
            window[name] = wrapped;
        };
        wrapFn('addSaleLine', () => applyDataLabelsToTable(document.querySelector('#saleLineItems')?.closest('table')));
        wrapFn('addPurchaseLine', () => applyDataLabelsToTable(document.querySelector('#purchaseLineItems')?.closest('table')));
        wrapFn('addQuoteLine', () => applyDataLabelsToTable(document.querySelector('#quoteLineItems')?.closest('table')));

        // Wrap tab switching to enhance tables on Reports/Users
        if (window.App && App.ui && typeof App.ui.switchTab === 'function' && !App.ui.switchTab.__mobileWrapped) {
            const origSwitch = App.ui.switchTab;
            const wrappedSwitch = function (tabId, btn) {
                const res = origSwitch(tabId, btn);
                try { setTimeout(() => enhanceCommonTables(), 0); } catch { }
                if (tabId === 'sales') {
                    schedule('inv_sales', () => App.mobile.renderInvoiceCards('sales'));
                    schedule('quotes', () => App.mobile.renderQuoteCards());
                }
                if (tabId === 'purchase') schedule('inv_purchase', () => App.mobile.renderInvoiceCards('purchase'));
                return res;
            };
            wrappedSwitch.__mobileWrapped = true;
            App.ui.switchTab = wrappedSwitch;
        }

        try { setTimeout(() => enhanceCommonTables(), 0); } catch { }
        App.mobile.__wrapped = true;
    };

    // Debug helper (for console): App.mobile.debugNav()
    App.mobile.debugNav = function () {
        try {
            return {
                version: MOBILE_UI_VERSION,
                forcedDesktop: isForcedDesktop(),
                isMobileViewport: isMobileViewport(),
                activeTab: getActiveTabId(),
                user: getCurrentUser(),
                role: getCurrentRoleDef(),
                allowedTabs: getAllowedTabs(),
                primaryTabs: computePrimaryTabs()
            };
        } catch (e) {
            return { version: MOBILE_UI_VERSION, error: String(e && e.message ? e.message : e) };
        }
    };

    // Auto-init when DOM is ready (safe even if logged out)
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => App.mobile.init());
    } else {
        App.mobile.init();
    }
})();
