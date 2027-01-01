/* ============================================================================
   Brankas Dokumen Keluarga — Application Logic (Vanilla JS)
   Terhubung ke Supabase Auth, Database (RLS), dan Private Storage (Signed URL)
   ============================================================================ */

(() => {
    'use strict';

    // ------------------------------------------------------------------------
    // KONFIGURASI & KONSTANTA
    // ------------------------------------------------------------------------
    const CONFIG = window.BRANKAS_CONFIG || {};
    const STORAGE_BUCKET = CONFIG.STORAGE_BUCKET || 'family-documents';
    const SIGNED_URL_EXPIRES_IN = Number(CONFIG.SIGNED_URL_EXPIRES_IN) || 120;
    const MAX_IMAGE_SIZE = Number(CONFIG.MAX_IMAGE_SIZE_BYTES) || 10 * 1024 * 1024;
    const MAX_PDF_SIZE = Number(CONFIG.MAX_PDF_SIZE_BYTES) || 15 * 1024 * 1024;

    const CATEGORIES = [
        'Kependudukan',
        'Kesehatan',
        'Pajak & Keuangan',
        'Kendaraan',
        'Pendidikan',
        'Akun Sosial Media',
        'Lainnya',
    ];

    const CATEGORY_CLASS_MAP = {
        'Kependudukan': 'cat-kependudukan',
        'Kesehatan': 'cat-kesehatan',
        'Pajak & Keuangan': 'cat-pajak',
        'Kendaraan': 'cat-kendaraan',
        'Pendidikan': 'cat-pendidikan',
        'Akun Sosial Media': 'cat-sosmed',
        'Lainnya': 'cat-lainnya',
    };

    const TEXT_TEMPLATES = {
        ktp: {
            title: 'KTP Elektronik',
            category: 'Kependudukan',
            fields: [
                { label: 'NIK', value: '' },
                { label: 'Nama Lengkap', value: '' },
                { label: 'Tempat / Tanggal Lahir', value: '' },
                { label: 'Alamat', value: '' },
                { label: 'Status / Berlaku', value: 'Seumur Hidup' },
            ],
        },
        kk: {
            title: 'Kartu Keluarga',
            category: 'Kependudukan',
            fields: [
                { label: 'No. KK', value: '' },
                { label: 'Kepala Keluarga', value: '' },
                { label: 'Alamat Lengkap', value: '' },
                { label: 'RT / RW', value: '' },
                { label: 'Kode Pos', value: '' },
            ],
        },
        bpjs: {
            title: 'Kartu BPJS Kesehatan',
            category: 'Kesehatan',
            fields: [
                { label: 'No. Kartu BPJS', value: '' },
                { label: 'NIK', value: '' },
                { label: 'Nama Peserta', value: '' },
                { label: 'Faskes Tingkat I', value: '' },
                { label: 'Kelas Rawat', value: '' },
            ],
        },
        npwp: {
            title: 'NPWP',
            category: 'Pajak & Keuangan',
            fields: [
                { label: 'Nomor NPWP (15/16 Digit)', value: '' },
                { label: 'Nama Wajib Pajak', value: '' },
                { label: 'NIK / NITKU', value: '' },
                { label: 'KPP Terdaftar', value: '' },
            ],
        },
        sosmed: {
            title: 'Akun Sosial Media',
            category: 'Akun Sosial Media',
            fields: [
                { label: 'Platform / Aplikasi', value: '' },
                { label: 'ID / Email', value: '' },
                { label: 'Password', value: '' },
                { label: 'No. HP / Pemulihan', value: '' },
            ],
        },
    };

    const THEME_STORAGE_KEY = 'brankas_theme_settings_v1';
    const DOC_ICON_STORAGE_KEY = 'brankas_doc_icons_v1';

    const THEMES = [
        {
            id: 'cobalt',
            name: 'Light Grey & Cobalt Blue',
            accent: '#2563EB',
            bgLight: 'linear-gradient(135deg, #F3F4F6 0%, #E5E7EB 100%)',
            bgDark: 'linear-gradient(135deg, #0F141D 0%, #161F30 100%)',
        },
        {
            id: 'emerald',
            name: 'Light Grey & Emerald Teal',
            accent: '#0D9488',
            bgLight: 'linear-gradient(135deg, #F3F4F6 0%, #E5E7EB 100%)',
            bgDark: 'linear-gradient(135deg, #0E1516 0%, #132223 100%)',
        },
        {
            id: 'indigo',
            name: 'Slate Grey & Indigo Violet',
            accent: '#4F46E5',
            bgLight: 'linear-gradient(135deg, #E2E8F0 0%, #CBD5E1 100%)',
            bgDark: 'linear-gradient(135deg, #11131E 0%, #191D30 100%)',
        },
        {
            id: 'terracotta',
            name: 'Warm Stone & Terracotta',
            accent: '#C2410C',
            bgLight: 'linear-gradient(135deg, #EFEAE2 0%, #E2D9CC 100%)',
            bgDark: 'linear-gradient(135deg, #171311 0%, #241C18 100%)',
        },
        {
            id: 'sage',
            name: 'Soft Grey & Forest Sage',
            accent: '#166534',
            bgLight: 'linear-gradient(135deg, #EDF1EE 0%, #DFE7E1 100%)',
            bgDark: 'linear-gradient(135deg, #101612 0%, #17211B 100%)',
        },
        {
            id: 'crimson',
            name: 'Cool Grey & Crimson Coral',
            accent: '#E11D48',
            bgLight: 'linear-gradient(135deg, #F1F3F6 0%, #E4E8EE 100%)',
            bgDark: 'linear-gradient(135deg, #171115 0%, #24171E 100%)',
        },
        {
            id: 'amber',
            name: 'Silver Grey & Royal Amber',
            accent: '#D97706',
            bgLight: 'linear-gradient(135deg, #E2E5E9 0%, #D5D9E0 100%)',
            bgDark: 'linear-gradient(135deg, #151411 0%, #211D16 100%)',
        },
        {
            id: 'obsidian',
            name: 'Pure Grey & Obsidian Monochrome',
            accent: '#18181B',
            bgLight: 'linear-gradient(135deg, #F4F4F5 0%, #E4E4E7 100%)',
            bgDark: 'linear-gradient(135deg, #0D0D10 0%, #18181C 100%)',
        },
    ];

    const ICON_CHOICES = [
        { name: 'file-text', label: 'Dokumen' },
        { name: 'image', label: 'Foto / Gambar' },
        { name: 'credit-card', label: 'Kartu' },
        { name: 'id-card', label: 'KTP / ID' },
        { name: 'users', label: 'Keluarga' },
        { name: 'heart-pulse', label: 'Kesehatan' },
        { name: 'landmark', label: 'Pajak / Bank' },
        { name: 'car', label: 'Kendaraan' },
        { name: 'graduation-cap', label: 'Pendidikan' },
        { name: 'home', label: 'Rumah / Properti' },
        { name: 'key-round', label: 'Kunci / Akses' },
        { name: 'lock', label: 'Privasi' },
        { name: 'shield-check', label: 'Asuransi / Resmi' },
        { name: 'globe', label: 'Sosial Media' },
        { name: 'smartphone', label: 'Aplikasi / HP' },
        { name: 'mail', label: 'Email' },
        { name: 'briefcase', label: 'Pekerjaan' },
        { name: 'award', label: 'Sertifikat' },
    ];

    // ------------------------------------------------------------------------
    // STATE APLIKASI
    // ------------------------------------------------------------------------
    let supabaseClient = null;

    const state = {
        user: null,
        documents: [],
        activeCategory: 'Semua',
        searchQuery: '',
        theme: 'emerald',
        colorMode: 'light',
        customIcons: {},
        selectedAddIcon: '',
        addMode: 'image', // 'image' | 'pdf' | 'text'
        selectedImageFile: null,
        selectedImagePreviewUrl: null,
        selectedPdfFile: null,
        textRows: [
            { label: 'NIK / Nomor Dokumen', value: '' },
            { label: 'Nama Lengkap', value: '' },
        ],
        preview: {
            doc: null,
            signedUrl: null,
            objectUrl: null,
            rawBlob: null,
            pdfDoc: null,
            pdfPage: 1,
            pdfTotalPages: 0,
            pdfScale: 1.35,
            imageFitMode: 'fit', // 'fit' | 'actual'
            renderTask: null,
            openRequestId: 0,
        },
    };

    // ------------------------------------------------------------------------
    // REFERENSI DOM
    // ------------------------------------------------------------------------
    const els = {};

    function cacheElements() {
        const ids = [
            'auth-loading',
            'login-view', 'login-theme-btn', 'config-warning', 'login-error', 'login-error-text',
            'login-form', 'login-email', 'login-password', 'toggle-password-btn',
            'toggle-password-icon', 'login-submit-btn', 'login-submit-text',
            'dashboard-view', 'user-email-badge', 'open-theme-modal-btn', 'open-add-modal-btn', 'logout-btn',
            'vault-summary-text', 'search-input', 'clear-search-btn', 'category-filters',
            'refresh-docs-btn', 'docs-loading', 'docs-grid', 'docs-empty-state',
            'empty-add-btn', 'docs-no-results', 'reset-filter-btn', 'footer-doc-count',
            'preview-modal', 'preview-backdrop', 'preview-modal-title', 'preview-type-badge',
            'change-preview-icon-btn', 'preview-icon-picker-bar', 'reset-preview-icon-btn', 'preview-icon-grid',
            'preview-meta', 'close-preview-btn', 'preview-toolbar', 'preview-toolbar-left',
            'preview-toolbar-right', 'preview-body', 'preview-notes-bar', 'preview-notes-text',
            'delete-doc-btn', 'delete-confirm-group', 'confirm-delete-btn', 'cancel-delete-btn',
            'download-jpg-btn', 'download-pdf-btn',
            'add-modal', 'add-backdrop', 'close-add-btn', 'add-doc-form', 'add-form-error',
            'add-form-error-text', 'doc-title', 'doc-category', 'doc-owner', 'doc-notes',
            'add-icon-picker', 'add-icon-selected-label',
            'panel-mode-image', 'image-dropzone', 'image-file-input', 'image-drop-placeholder',
            'image-drop-preview', 'image-preview-thumb', 'image-file-meta', 'image-clear-btn',
            'panel-mode-pdf', 'pdf-dropzone', 'pdf-file-input', 'pdf-drop-placeholder',
            'pdf-drop-preview', 'pdf-file-name', 'pdf-file-meta', 'pdf-clear-btn',
            'panel-mode-text', 'text-fields-container', 'add-text-field-btn',
            'live-text-card-preview', 'cancel-add-btn', 'save-doc-btn', 'save-doc-btn-text',
            'theme-modal', 'theme-backdrop', 'close-theme-btn', 'done-theme-btn', 'theme-grid',
            'export-staging', 'toast-container',
        ];
        ids.forEach((id) => {
            els[id] = document.getElementById(id);
        });
    }

    // ------------------------------------------------------------------------
    // UTILITAS KEAMANAN & FORMAT
    // ------------------------------------------------------------------------
    function escapeHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function refreshIcons() {
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            window.lucide.createIcons();
        }
    }

    function isConfigValid() {
        const url = (CONFIG.SUPABASE_URL || '').trim();
        const key = (CONFIG.SUPABASE_ANON_KEY || '').trim();
        if (!url || !key) return false;
        if (url.includes('YOUR_PROJECT_ID') || key.includes('YOUR_SUPABASE_ANON_KEY')) return false;
        return url.startsWith('http://') || url.startsWith('https://');
    }

    function formatBytes(bytes) {
        if (!bytes || Number.isNaN(bytes)) return '';
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    }

    function formatDateID(isoString) {
        try {
            const d = isoString ? new Date(isoString) : new Date();
            return new Intl.DateTimeFormat('id-ID', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
            }).format(d);
        } catch {
            return '';
        }
    }

    function slugifyFilename(title) {
        const cleaned = (title || 'dokumen-keluarga')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');
        return cleaned.slice(0, 60) || 'dokumen-keluarga';
    }

    function sanitizeStorageFileName(fileName) {
        const parts = (fileName || 'file').split('.');
        const ext = parts.length > 1 ? parts.pop().toLowerCase().replace(/[^a-z0-9]/g, '') : 'bin';
        const base = parts
            .join('.')
            .toLowerCase()
            .replace(/[^a-z0-9-_]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 48) || 'dokumen';
        return `${base}.${ext}`;
    }

    function getCategoryClass(category) {
        return CATEGORY_CLASS_MAP[category] || 'cat-lainnya';
    }

    function getDocTypeInfo(docType) {
        if (docType === 'image') {
            return {
                label: 'Gambar',
                badge: 'JPG/PNG',
                icon: 'image',
                iconBg: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
            };
        }
        if (docType === 'pdf') {
            return {
                label: 'PDF',
                badge: 'PDF',
                icon: 'file-text',
                iconBg: 'bg-red-50 text-red-700 border-red-200/80',
            };
        }
        return {
            label: 'Kartu Teks',
            badge: 'TEKS',
            icon: 'credit-card',
            iconBg: 'bg-amber-50 text-amber-800 border-amber-200/80',
        };
    }

    // ------------------------------------------------------------------------
    // TEMA LOKAL (PER-DEVICE) & IKON CARD KUSTOM
    // ------------------------------------------------------------------------
    function loadThemeSettings() {
        let savedTheme = 'emerald';
        let savedMode = 'light';
        try {
            const raw = localStorage.getItem(THEME_STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && THEMES.some((t) => t.id === parsed.theme)) {
                    savedTheme = parsed.theme;
                }
                if (parsed && (parsed.colorMode === 'light' || parsed.colorMode === 'dark')) {
                    savedMode = parsed.colorMode;
                }
            }
        } catch {
            // Abaikan error storage (misal private mode)
        }
        applyTheme(savedTheme, savedMode, false);
    }

    function saveThemeSettings() {
        try {
            localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({
                theme: state.theme,
                colorMode: state.colorMode,
            }));
        } catch {
            // Abaikan jika localStorage penuh / diblokir
        }
    }

    function applyTheme(themeId, colorMode, persist = true) {
        const validTheme = THEMES.some((t) => t.id === themeId) ? themeId : 'emerald';
        const validMode = colorMode === 'dark' ? 'dark' : 'light';
        state.theme = validTheme;
        state.colorMode = validMode;

        document.documentElement.setAttribute('data-theme', validTheme);
        document.documentElement.setAttribute('data-mode', validMode);

        if (persist) {
            saveThemeSettings();
        }
        if (els['theme-modal'] && !els['theme-modal'].classList.contains('hidden')) {
            renderThemeModalOptions();
        }
    }

    function openThemeModal() {
        renderThemeModalOptions();
        els['theme-modal'].classList.remove('hidden');
        document.body.classList.add('overflow-hidden');
        refreshIcons();
    }

    function closeThemeModal() {
        els['theme-modal'].classList.add('hidden');
        if (els['preview-modal'].classList.contains('hidden') && els['add-modal'].classList.contains('hidden')) {
            document.body.classList.remove('overflow-hidden');
        }
    }

    function renderThemeModalOptions() {
        document.querySelectorAll('.color-mode-btn').forEach((btn) => {
            const isActive = btn.dataset.colorMode === state.colorMode;
            if (isActive) {
                btn.classList.add('bg-vault-surface', 'text-vault-primary', 'shadow-sm', 'border', 'border-vault-border');
                btn.classList.remove('text-vault-secondary', 'hover:text-vault-ink');
            } else {
                btn.classList.remove('bg-vault-surface', 'text-vault-primary', 'shadow-sm', 'border', 'border-vault-border');
                btn.classList.add('text-vault-secondary', 'hover:text-vault-ink');
            }
        });

        if (!els['theme-grid']) return;
        const isDark = state.colorMode === 'dark';

        els['theme-grid'].innerHTML = THEMES.map((t) => {
            const isSelected = state.theme === t.id;
            const swatchBg = isDark ? t.bgDark : t.bgLight;
            const ringClass = isSelected
                ? 'border-vault-primary ring-2 ring-vault-primary/25 bg-vault-muted'
                : 'border-vault-border hover:border-vault-borderStrong bg-vault-surface';
            return `
                <button
                    type="button"
                    data-theme-id="${escapeHtml(t.id)}"
                    class="theme-card-btn w-full text-left rounded-xl border p-3 flex items-center gap-3 transition ${ringClass}"
                >
                    <span
                        class="w-10 h-10 rounded-lg shrink-0 border border-black/10 flex items-center justify-center shadow-inner"
                        style="background: ${swatchBg};"
                    >
                        <span class="w-4 h-4 rounded-full shadow-sm border border-white/60" style="background-color: ${t.accent};"></span>
                    </span>
                    <div class="min-w-0 flex-1">
                        <span class="block text-xs font-semibold text-vault-ink leading-snug truncate">${escapeHtml(t.name)}</span>
                        <span class="block text-[10px] text-vault-subtle mt-0.5">${isSelected ? 'Sedang aktif' : 'Klik untuk terapkan'}</span>
                    </div>
                    ${isSelected ? '<i data-lucide="check-circle-2" class="w-4 h-4 text-vault-primary shrink-0"></i>' : ''}
                </button>
            `;
        }).join('');

        refreshIcons();
    }

    function loadCustomIcons() {
        try {
            const raw = localStorage.getItem(DOC_ICON_STORAGE_KEY);
            state.customIcons = raw ? (JSON.parse(raw) || {}) : {};
        } catch {
            state.customIcons = {};
        }
    }

    function saveCustomIcons() {
        try {
            localStorage.setItem(DOC_ICON_STORAGE_KEY, JSON.stringify(state.customIcons));
        } catch {
            // Abaikan jika localStorage penuh
        }
    }

    function getDocIcon(doc) {
        const custom = doc && doc.id ? state.customIcons[String(doc.id)] : '';
        if (custom && ICON_CHOICES.some((i) => i.name === custom)) {
            return custom;
        }
        return getDocTypeInfo(doc?.doc_type).icon;
    }

    function setDocCustomIcon(docId, iconName) {
        if (!docId) return;
        if (!iconName) {
            delete state.customIcons[String(docId)];
        } else {
            state.customIcons[String(docId)] = iconName;
        }
        saveCustomIcons();
    }

    function renderAddIconPicker() {
        if (!els['add-icon-picker']) return;
        const selected = state.selectedAddIcon;
        const labelObj = ICON_CHOICES.find((i) => i.name === selected);
        els['add-icon-selected-label'].textContent = labelObj ? labelObj.label : 'Otomatis';

        const autoBtn = `
            <button
                type="button"
                data-add-icon=""
                title="Ikon Otomatis"
                class="add-icon-btn h-9 px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 transition ${!selected ? 'bg-vault-primary text-white border-vault-primary shadow-sm' : 'bg-vault-surface text-vault-secondary border-vault-border hover:border-vault-primary'}"
            >
                <span>Auto</span>
            </button>
        `;

        const iconBtns = ICON_CHOICES.map((ic) => {
            const isActive = selected === ic.name;
            return `
                <button
                    type="button"
                    data-add-icon="${escapeHtml(ic.name)}"
                    title="${escapeHtml(ic.label)}"
                    aria-label="${escapeHtml(ic.label)}"
                    class="add-icon-btn w-9 h-9 rounded-lg border flex items-center justify-center transition ${isActive ? 'bg-vault-primary text-white border-vault-primary shadow-sm' : 'bg-vault-surface text-vault-secondary border-vault-border hover:border-vault-primary hover:text-vault-primary'}"
                >
                    <i data-lucide="${escapeHtml(ic.name)}" class="w-4 h-4"></i>
                </button>
            `;
        }).join('');

        els['add-icon-picker'].innerHTML = autoBtn + iconBtns;
        refreshIcons();
    }

    function renderPreviewIconPicker() {
        const doc = state.preview.doc;
        if (!doc || !els['preview-icon-grid']) return;
        const currentIcon = getDocIcon(doc);

        els['preview-icon-grid'].innerHTML = ICON_CHOICES.map((ic) => {
            const isActive = currentIcon === ic.name;
            return `
                <button
                    type="button"
                    data-preview-icon="${escapeHtml(ic.name)}"
                    title="${escapeHtml(ic.label)}"
                    aria-label="${escapeHtml(ic.label)}"
                    class="preview-icon-btn w-9 h-9 rounded-lg border flex items-center justify-center transition ${isActive ? 'bg-vault-primary text-white border-vault-primary shadow-sm' : 'bg-vault-surface text-vault-secondary border-vault-border hover:border-vault-primary hover:text-vault-primary'}"
                >
                    <i data-lucide="${escapeHtml(ic.name)}" class="w-4 h-4"></i>
                </button>
            `;
        }).join('');

        refreshIcons();
    }

    function isSensitiveSecretLabel(label) {
        const lbl = (label || '').toLowerCase();
        return /\b(password|kata\s*sandi|sandi|passcode|pin)\b/.test(lbl);
    }

    function looksLikeIdNumber(label, value) {
        const lbl = (label || '').toLowerCase();
        const val = (value || '').trim();
        if (isSensitiveSecretLabel(lbl)) return true;
        if (/(nik|kk|bpjs|npwp|no\.|nomor|kode|rekening|sim|stnk|polisi|pin|nisn)/.test(lbl)) {
            return true;
        }
        return /^[0-9\s.-]{6,}$/.test(val);
    }

    function showToast(message, variant = 'info') {
        const styles = {
            success: 'bg-[#16423c] text-white border-[#0f2f2b]',
            error: 'bg-red-700 text-white border-red-800',
            info: 'bg-[#1f2623] text-white border-[#2f3834]',
        };
        const icons = {
            success: 'check-circle-2',
            error: 'alert-circle',
            info: 'info',
        };
        const toast = document.createElement('div');
        toast.className = `pointer-events-auto toast-enter flex items-center gap-2.5 px-4 py-2.5 rounded-xl border shadow-lg text-xs sm:text-sm font-medium ${styles[variant] || styles.info}`;
        toast.innerHTML = `<i data-lucide="${icons[variant] || icons.info}" class="w-4 h-4 shrink-0"></i><span>${escapeHtml(message)}</span>`;
        els['toast-container'].appendChild(toast);
        refreshIcons();

        setTimeout(() => {
            toast.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(8px)';
            setTimeout(() => toast.remove(), 220);
        }, 3200);
    }

    function triggerDownloadBlob(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
    }

    function triggerDownloadDataUrl(dataUrl, filename) {
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
    }

    async function copyToClipboard(text, label = 'Teks') {
        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(text);
            } else {
                const ta = document.createElement('textarea');
                ta.value = text;
                ta.style.position = 'fixed';
                ta.style.left = '-9999px';
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                ta.remove();
            }
            showToast(`${label} berhasil disalin`, 'success');
        } catch {
            showToast('Tidak dapat menyalin teks', 'error');
        }
    }

    // ------------------------------------------------------------------------
    // AUTHENTIKASI & AKSES GATE
    // ------------------------------------------------------------------------
    function showLoginView() {
        els['auth-loading'].classList.add('hidden');
        els['dashboard-view'].classList.add('hidden');
        els['preview-modal'].classList.add('hidden');
        els['add-modal'].classList.add('hidden');
        els['login-view'].classList.remove('hidden');

        // Pastikan tidak ada data sensitif tersisa di DOM saat belum login
        state.user = null;
        state.documents = [];
        els['docs-grid'].innerHTML = '';
        els['category-filters'].innerHTML = '';
        els['user-email-badge'].textContent = '—';
        cleanupPreviewResources();

        refreshIcons();
    }

    function showDashboardView(user) {
        state.user = user;
        els['auth-loading'].classList.add('hidden');
        els['login-view'].classList.add('hidden');
        els['dashboard-view'].classList.remove('hidden');
        els['user-email-badge'].textContent = user.email || 'Anggota Keluarga';
        refreshIcons();
        loadDocuments();
    }

    function showLoginError(msg) {
        els['login-error-text'].textContent = msg;
        els['login-error'].classList.remove('hidden');
    }

    function hideLoginError() {
        els['login-error'].classList.add('hidden');
    }

    async function handleLoginSubmit(event) {
        event.preventDefault();
        hideLoginError();

        if (!supabaseClient) {
            showLoginError('Konfigurasi Supabase di config.js belum valid.');
            return;
        }

        const email = els['login-email'].value.trim();
        const password = els['login-password'].value;

        if (!email || !password) {
            showLoginError('Silakan masukkan email dan kata sandi.');
            return;
        }

        const submitBtn = els['login-submit-btn'];
        const submitText = els['login-submit-text'];
        submitBtn.disabled = true;
        submitText.textContent = 'Memeriksa kredensial...';

        try {
            const { data, error } = await supabaseClient.auth.signInWithPassword({
                email,
                password,
            });

            if (error) {
                if (error.message && error.message.toLowerCase().includes('invalid login')) {
                    showLoginError('Email atau kata sandi tidak sesuai.');
                } else if (error.message && error.message.toLowerCase().includes('email not confirmed')) {
                    showLoginError('Akun email belum dikonfirmasi di Supabase Auth.');
                } else {
                    showLoginError(error.message || 'Gagal masuk. Periksa koneksi Anda.');
                }
                return;
            }

            if (!data || !data.session || !data.user) {
                showLoginError('Sesi tidak dapat dibuat. Coba lagi.');
                return;
            }

            els['login-password'].value = '';
            showToast('Berhasil masuk ke brankas', 'success');
            // View transition ditangani oleh onAuthStateChange (fallback manual jika perlu)
            if (els['dashboard-view'].classList.contains('hidden')) {
                showDashboardView(data.user);
            }
        } catch (err) {
            console.error('Login error:', err);
            showLoginError('Terjadi gangguan jaringan saat menghubungi server.');
        } finally {
            submitBtn.disabled = false;
            submitText.textContent = 'Masuk ke Brankas';
        }
    }

    async function handleLogout() {
        if (!supabaseClient) {
            showLoginView();
            return;
        }
        try {
            const { error } = await supabaseClient.auth.signOut();
            if (error) throw error;
            showToast('Anda telah keluar dari brankas', 'info');
        } catch (err) {
            console.error('Logout error:', err);
            showToast('Sesi lokal ditutup', 'info');
        } finally {
            showLoginView();
        }
    }

    // ------------------------------------------------------------------------
    // PENGAMBILAN & RENDER DOKUMEN (DASHBOARD ONE-CLICK)
    // ------------------------------------------------------------------------
    async function loadDocuments() {
        if (!supabaseClient || !state.user) return;

        els['docs-loading'].classList.remove('hidden');
        els['docs-grid'].classList.add('hidden');
        els['docs-empty-state'].classList.add('hidden');
        els['docs-no-results'].classList.add('hidden');

        try {
            const { data, error } = await supabaseClient
                .from('documents')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) throw error;

            state.documents = Array.isArray(data) ? data : [];
            renderCategoryFilters();
            renderDocumentGrid();
        } catch (err) {
            console.error('Load documents error:', err);
            showToast('Gagal memuat daftar dokumen. Pastikan schema.sql sudah dijalankan.', 'error');
            state.documents = [];
            renderCategoryFilters();
            renderDocumentGrid();
        } finally {
            els['docs-loading'].classList.add('hidden');
        }
    }

    function getFilteredDocuments() {
        const q = state.searchQuery.trim().toLowerCase();
        return state.documents.filter((doc) => {
            const matchCat = state.activeCategory === 'Semua' || doc.category === state.activeCategory;
            if (!matchCat) return false;
            if (!q) return true;

            const haystackParts = [
                doc.title || '',
                doc.category || '',
                doc.owner_label || '',
                doc.notes || '',
                doc.doc_type || '',
                doc.file_name || '',
            ];

            if (Array.isArray(doc.text_fields)) {
                doc.text_fields.forEach((f) => {
                    if (f && typeof f === 'object') {
                        haystackParts.push(f.label || '', f.value || '');
                    }
                });
            }

            return haystackParts.join(' ').toLowerCase().includes(q);
        });
    }

    function renderCategoryFilters() {
        const counts = { Semua: state.documents.length };
        state.documents.forEach((d) => {
            const cat = d.category || 'Lainnya';
            counts[cat] = (counts[cat] || 0) + 1;
        });

        const availableCats = ['Semua', ...CATEGORIES.filter((c) => counts[c] > 0)];
        // Jika ada kategori custom dari database yang tidak ada di list default
        Object.keys(counts).forEach((c) => {
            if (c !== 'Semua' && !availableCats.includes(c)) {
                availableCats.push(c);
            }
        });

        if (state.activeCategory !== 'Semua' && !availableCats.includes(state.activeCategory)) {
            state.activeCategory = 'Semua';
        }

        els['category-filters'].innerHTML = availableCats.map((cat) => {
            const isActive = state.activeCategory === cat;
            const classes = isActive
                ? 'bg-vault-primary text-white border-vault-primary shadow-sm'
                : 'bg-vault-surface text-vault-secondary border-vault-border hover:border-vault-borderStrong hover:text-vault-ink';
            return `
                <button
                    type="button"
                    role="tab"
                    aria-selected="${isActive ? 'true' : 'false'}"
                    data-category="${escapeHtml(cat)}"
                    class="cat-filter-btn shrink-0 h-8 px-3 rounded-full border text-xs font-medium inline-flex items-center gap-1.5 transition ${classes}"
                >
                    <span>${escapeHtml(cat)}</span>
                    <span class="text-[10px] ${isActive ? 'text-white/80' : 'text-vault-subtle'}">${counts[cat] || 0}</span>
                </button>
            `;
        }).join('');
    }

    function renderDocumentGrid() {
        const total = state.documents.length;
        const filtered = getFilteredDocuments();

        els['footer-doc-count'].textContent = `${total} dokumen tersimpan`;
        if (total === 0) {
            els['vault-summary-text'].textContent = 'Belum ada dokumen tersimpan. Tambahkan dokumen pertama Anda.';
        } else {
            els['vault-summary-text'].textContent = `${total} dokumen siap pakai — klik tombol untuk langsung membuka & mengunduh.`;
        }

        if (total === 0) {
            els['docs-grid'].classList.add('hidden');
            els['docs-no-results'].classList.add('hidden');
            els['docs-empty-state'].classList.remove('hidden');
            refreshIcons();
            return;
        }

        els['docs-empty-state'].classList.add('hidden');

        if (filtered.length === 0) {
            els['docs-grid'].classList.add('hidden');
            els['docs-no-results'].classList.remove('hidden');
            refreshIcons();
            return;
        }

        els['docs-no-results'].classList.add('hidden');
        els['docs-grid'].classList.remove('hidden');

        els['docs-grid'].innerHTML = filtered.map((doc) => {
            const typeInfo = getDocTypeInfo(doc.doc_type);
            const cardIcon = getDocIcon(doc);
            const catClass = getCategoryClass(doc.category);
            const ownerHtml = doc.owner_label
                ? `<span class="inline-flex items-center gap-1 text-xs text-vault-secondary truncate"><i data-lucide="user" class="w-3 h-3 text-vault-subtle shrink-0"></i>${escapeHtml(doc.owner_label)}</span>`
                : `<span class="text-xs text-vault-subtle">${escapeHtml(formatDateID(doc.created_at))}</span>`;

            // Cuplikan kecil 1 nomor/akun utama untuk dokumen bertipe kartu teks
            let snippetHtml = '';
            if (doc.doc_type === 'text' && Array.isArray(doc.text_fields) && doc.text_fields.length > 0) {
                const first = doc.text_fields.find((f) => f && f.value) || doc.text_fields[0];
                if (first && first.value) {
                    const maskedPreview = isSensitiveSecretLabel(first.label)
                        ? '••••••••'
                        : String(first.value);
                    snippetHtml = `
                        <p class="mt-2 text-[11px] text-vault-subtle truncate font-mono-num bg-vault-muted border border-vault-border/70 rounded-lg px-2 py-1">
                            <span class="font-sans font-medium text-vault-secondary">${escapeHtml(first.label)}:</span>
                            ${escapeHtml(maskedPreview)}
                        </p>
                    `;
                }
            }

            return `
                <button
                    type="button"
                    data-doc-id="${escapeHtml(doc.id)}"
                    class="doc-quick-card group w-full text-left rounded-2xl p-4 flex flex-col justify-between min-h-[132px]"
                >
                    <div>
                        <div class="flex items-start justify-between gap-2.5">
                            <div class="doc-card-icon-box w-10 h-10 rounded-xl border border-vault-primary/20 bg-vault-primary/10 text-vault-primary flex items-center justify-center shrink-0">
                                <i data-lucide="${escapeHtml(cardIcon)}" class="w-5 h-5 stroke-[1.75]"></i>
                            </div>
                            <span class="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider bg-vault-muted text-vault-secondary border border-vault-border/80">
                                ${typeInfo.badge}
                            </span>
                        </div>

                        <h2 class="mt-3 text-[15px] font-semibold tracking-tight text-vault-ink leading-snug line-clamp-2 group-hover:text-vault-primary transition">
                            ${escapeHtml(doc.title)}
                        </h2>
                        ${snippetHtml}
                    </div>

                    <div class="mt-3.5 pt-2.5 border-t border-vault-border/60 flex items-center justify-between gap-2">
                        <div class="flex items-center gap-2 min-w-0">
                            <span class="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold shrink-0 ${catClass}">
                                ${escapeHtml(doc.category || 'Lainnya')}
                            </span>
                            ${ownerHtml}
                        </div>
                        <i data-lucide="arrow-up-right" class="card-arrow w-4 h-4 text-vault-subtle shrink-0"></i>
                    </div>
                </button>
            `;
        }).join('');

        refreshIcons();
    }

    // ------------------------------------------------------------------------
    // KARTU TEKS TERSTRUKTUR (Reusable untuk Preview, Live Form & HD Export)
    // ------------------------------------------------------------------------
    function buildStructuredCardHTML(doc, { forExport = false, compact = false } = {}) {
        const title = doc.title || 'Dokumen Keluarga';
        const category = doc.category || 'Kependudukan';
        const owner = doc.owner_label || '';
        const notes = doc.notes || '';
        const fields = Array.isArray(doc.text_fields)
            ? doc.text_fields.filter((f) => f && ((f.label && f.label.trim()) || (f.value && f.value.trim())))
            : [];

        const paddingClass = compact ? 'p-4 pt-5' : forExport ? 'p-9 pt-11' : 'p-5 sm:p-7 pt-7 sm:pt-8';
        const titleSize = compact ? 'text-base' : forExport ? 'text-[26px]' : 'text-xl sm:text-2xl';
        const fieldGridCols = fields.length >= 4 && !compact ? 'sm:grid-cols-2' : 'grid-cols-1';
        const catClass = getCategoryClass(category);

        const rowsHtml = fields.length > 0
            ? fields.map((field, idx) => {
                const label = field.label || `Data ${idx + 1}`;
                const value = field.value || '—';
                const isMono = looksLikeIdNumber(label, value);
                const isSecret = !forExport && !compact && Boolean(field.value) && isSensitiveSecretLabel(label);
                const displayValue = isSecret ? '••••••••••••' : value;
                const spanFull = (!compact && (value.length > 34 || label.toLowerCase().includes('alamat'))) ? 'sm:col-span-2' : '';

                const revealBtn = isSecret
                    ? `<button
                            type="button"
                            data-html2canvas-ignore="true"
                            data-secret-visible="false"
                            data-secret-value="${escapeHtml(field.value)}"
                            class="toggle-secret-btn shrink-0 h-7 w-7 rounded-lg bg-white border border-vault-border hover:border-vault-primary hover:text-vault-primary text-vault-secondary inline-flex items-center justify-center transition"
                            title="Tampilkan ${escapeHtml(label)}"
                            aria-label="Tampilkan ${escapeHtml(label)}"
                       >
                            <i data-lucide="eye" class="w-3.5 h-3.5"></i>
                       </button>`
                    : '';

                const copyBtn = (!forExport && !compact && field.value)
                    ? `<button
                            type="button"
                            data-html2canvas-ignore="true"
                            data-copy-value="${escapeHtml(field.value)}"
                            data-copy-label="${escapeHtml(label)}"
                            class="copy-field-btn shrink-0 h-7 px-2 rounded-lg bg-white border border-vault-border hover:border-vault-primary hover:text-vault-primary text-[11px] font-medium text-vault-secondary inline-flex items-center gap-1 transition"
                            title="Salin ${escapeHtml(label)}"
                       >
                            <i data-lucide="copy" class="w-3 h-3"></i>
                            <span>Salin</span>
                       </button>`
                    : '';

                const actionsGroup = (revealBtn || copyBtn)
                    ? `<div class="shrink-0 flex items-center gap-1.5">${revealBtn}${copyBtn}</div>`
                    : '';

                return `
                    <div class="structured-field-row rounded-xl ${compact ? 'px-3 py-2' : forExport ? 'px-4 py-3.5' : 'px-3.5 py-3'} ${spanFull} flex items-center justify-between gap-3">
                        <div class="min-w-0">
                            <span class="block ${compact ? 'text-[9px]' : 'text-[10px]'} font-semibold uppercase tracking-wider text-vault-subtle">
                                ${escapeHtml(label)}
                            </span>
                            <span class="field-value-text block mt-0.5 ${isMono ? 'font-mono-num tracking-wide' : 'font-sans'} ${compact ? 'text-xs' : forExport ? 'text-[17px]' : 'text-sm sm:text-[15px]'} font-semibold text-vault-ink break-words">
                                ${escapeHtml(displayValue)}
                            </span>
                        </div>
                        ${actionsGroup}
                    </div>
                `;
            }).join('')
            : `<div class="rounded-xl border border-dashed border-vault-borderStrong p-4 text-center text-xs text-vault-subtle">Belum ada baris data diisi.</div>`;

        const notesHtml = notes && !compact
            ? `<div class="mt-4 pt-3.5 border-t border-vault-border/80">
                    <span class="block text-[10px] font-semibold uppercase tracking-wider text-vault-subtle mb-1">Catatan</span>
                    <p class="text-xs ${forExport ? 'text-[13px]' : ''} text-vault-secondary leading-relaxed whitespace-pre-wrap">${escapeHtml(notes)}</p>
               </div>`
            : '';

        return `
            <div class="structured-doc-card rounded-2xl w-full ${forExport ? 'w-[760px] max-w-none' : 'max-w-[680px]'} mx-auto ${paddingClass}">
                <!-- Header Kartu -->
                <div class="flex items-start justify-between gap-4 pb-4 border-b border-vault-border">
                    <div class="flex items-center gap-3 min-w-0">
                        <div class="structured-doc-card-seal ${compact ? 'w-9 h-9 rounded-lg' : forExport ? 'w-12 h-12 rounded-xl' : 'w-11 h-11 rounded-xl'} flex items-center justify-center shrink-0 text-vault-primary">
                            <svg width="${compact ? 18 : 22}" height="${compact ? 18 : 22}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                                <path d="m9 12 2 2 4-4"/>
                            </svg>
                        </div>
                        <div class="min-w-0">
                            <span class="block ${compact ? 'text-[9px]' : 'text-[10px]'} font-semibold uppercase tracking-[0.14em] text-vault-primary/80">
                                Arsip Brankas Keluarga
                            </span>
                            <h3 class="${titleSize} font-bold tracking-tight text-vault-ink leading-tight mt-0.5 break-words">
                                ${escapeHtml(title)}
                            </h3>
                        </div>
                    </div>

                    <div class="text-right shrink-0 flex flex-col items-end gap-1">
                        <span class="inline-flex items-center px-2 py-0.5 rounded-md ${compact ? 'text-[9px]' : 'text-[10px]'} font-semibold ${catClass}">
                            ${escapeHtml(category)}
                        </span>
                        ${owner ? `<span class="${compact ? 'text-[10px]' : 'text-xs'} font-medium text-vault-secondary">${escapeHtml(owner)}</span>` : ''}
                    </div>
                </div>

                <!-- Grid Data Terstruktur -->
                <div class="mt-4 grid ${fieldGridCols} gap-2.5">
                    ${rowsHtml}
                </div>

                ${notesHtml}

                <!-- Footer Verifikasi -->
                <div class="mt-5 pt-3 border-t border-vault-border/70 flex items-center justify-between gap-2 ${compact ? 'text-[9px]' : 'text-[10px]'} text-vault-subtle">
                    <span>Brankas Dokumen Keluarga • Dokumen Terstruktur</span>
                    <span class="font-mono-num">${escapeHtml(formatDateID(doc.updated_at || doc.created_at || new Date().toISOString()))}</span>
                </div>
            </div>
        `;
    }

    // ------------------------------------------------------------------------
    // PREVIEW MODAL (ONE-CLICK VIEW + SIGNED URL)
    // ------------------------------------------------------------------------
    function cleanupPreviewResources() {
        if (state.preview.renderTask) {
            try { state.preview.renderTask.cancel(); } catch {}
            state.preview.renderTask = null;
        }
        if (state.preview.pdfDoc) {
            try { state.preview.pdfDoc.destroy(); } catch {}
            state.preview.pdfDoc = null;
        }
        if (state.preview.objectUrl) {
            URL.revokeObjectURL(state.preview.objectUrl);
            state.preview.objectUrl = null;
        }
        state.preview.rawBlob = null;
        state.preview.signedUrl = null;
        state.preview.doc = null;
        state.preview.pdfPage = 1;
        state.preview.pdfTotalPages = 0;
        state.preview.pdfScale = 1.35;
        state.preview.imageFitMode = 'fit';
        els['preview-body'].innerHTML = '';
        els['preview-toolbar'].classList.add('hidden');
        els['preview-toolbar-left'].innerHTML = '';
        els['preview-toolbar-right'].innerHTML = '';
        els['preview-icon-picker-bar']?.classList.add('hidden');
        els['delete-confirm-group'].classList.add('hidden');
        els['delete-doc-btn'].classList.remove('hidden');
    }

    function closePreviewModal() {
        state.preview.openRequestId += 1; // Batalkan request async yang masih jalan
        els['preview-modal'].classList.add('hidden');
        document.body.classList.remove('overflow-hidden');
        cleanupPreviewResources();
    }

    function setDownloadButtonsDisabled(disabled) {
        els['download-jpg-btn'].disabled = disabled;
        els['download-pdf-btn'].disabled = disabled;
    }

    async function fetchSignedFileBlob(filePath) {
        const { data, error } = await supabaseClient
            .storage
            .from(STORAGE_BUCKET)
            .createSignedUrl(filePath, SIGNED_URL_EXPIRES_IN);

        if (error || !data || !data.signedUrl) {
            throw new Error(error?.message || 'Gagal membuat Signed URL dari Private Storage.');
        }

        const resp = await fetch(data.signedUrl, { cache: 'no-store' });
        if (!resp.ok) {
            throw new Error(`Gagal mengunduh file privat (HTTP ${resp.status}).`);
        }

        const blob = await resp.blob();
        return { signedUrl: data.signedUrl, blob };
    }

    async function openPreviewModal(docId) {
        const doc = state.documents.find((d) => String(d.id) === String(docId));
        if (!doc) return;

        cleanupPreviewResources();
        state.preview.doc = doc;
        const requestId = ++state.preview.openRequestId;

        const typeInfo = getDocTypeInfo(doc.doc_type);
        els['preview-modal-title'].textContent = doc.title;
        els['preview-type-badge'].textContent = typeInfo.badge;

        const metaParts = [escapeHtml(doc.category || 'Lainnya')];
        if (doc.owner_label) metaParts.push(`Pemilik: ${escapeHtml(doc.owner_label)}`);
        if (doc.file_size) metaParts.push(escapeHtml(formatBytes(doc.file_size)));
        metaParts.push(escapeHtml(formatDateID(doc.created_at)));
        els['preview-meta'].innerHTML = metaParts.join(' <span class="text-vault-borderStrong">•</span> ');

        if (doc.notes && doc.doc_type !== 'text') {
            els['preview-notes-text'].textContent = doc.notes;
            els['preview-notes-bar'].classList.remove('hidden');
        } else {
            els['preview-notes-bar'].classList.add('hidden');
        }

        els['preview-modal'].classList.remove('hidden');
        document.body.classList.add('overflow-hidden');
        refreshIcons();

        // MODE TEXT: Langsung render kartu terstruktur tanpa perlu storage request
        if (doc.doc_type === 'text') {
            renderTextPreview(doc);
            setDownloadButtonsDisabled(false);
            return;
        }

        // MODE IMAGE / PDF: Ambil melalui Signed URL Private Storage
        setDownloadButtonsDisabled(true);
        els['preview-body'].innerHTML = `
            <div class="my-auto py-16 flex flex-col items-center gap-3 text-vault-secondary">
                <span class="w-7 h-7 border-2 border-vault-borderStrong border-t-vault-primary rounded-full animate-spin"></span>
                <span class="text-sm font-medium">Membuka dokumen aman via Signed URL...</span>
            </div>
        `;

        try {
            const { signedUrl, blob } = await fetchSignedFileBlob(doc.file_path);
            if (requestId !== state.preview.openRequestId) return;

            state.preview.signedUrl = signedUrl;
            state.preview.rawBlob = blob;

            if (doc.doc_type === 'image') {
                const objectUrl = URL.createObjectURL(blob);
                state.preview.objectUrl = objectUrl;
                renderImagePreview(doc, objectUrl);
                setDownloadButtonsDisabled(false);
            } else if (doc.doc_type === 'pdf') {
                await renderPdfPreview(blob, requestId);
                if (requestId === state.preview.openRequestId) {
                    setDownloadButtonsDisabled(false);
                }
            }
        } catch (err) {
            if (requestId !== state.preview.openRequestId) return;
            console.error('Preview error:', err);
            els['preview-body'].innerHTML = `
                <div class="my-auto max-w-md rounded-2xl bg-white border border-red-200 p-6 text-center shadow-sm">
                    <div class="mx-auto w-11 h-11 rounded-xl bg-red-50 text-red-700 flex items-center justify-center mb-3">
                        <i data-lucide="shield-alert" class="w-5 h-5"></i>
                    </div>
                    <h3 class="text-sm font-semibold text-vault-ink">Gagal memuat dokumen</h3>
                    <p class="mt-1 text-xs text-vault-secondary leading-relaxed">${escapeHtml(err.message || 'Pastikan kebijakan RLS Private Storage pada schema.sql aktif.')}</p>
                </div>
            `;
            refreshIcons();
        }
    }

    function renderTextPreview(doc) {
        const fields = Array.isArray(doc.text_fields) ? doc.text_fields.filter((f) => f && f.value) : [];
        els['preview-body'].innerHTML = `
            <div class="w-full py-2 flex items-start justify-center">
                <div id="preview-text-card-target" class="w-full flex justify-center">
                    ${buildStructuredCardHTML(doc, { forExport: false, compact: false })}
                </div>
            </div>
        `;

        if (fields.length > 0) {
            els['preview-toolbar'].classList.remove('hidden');
            els['preview-toolbar-left'].innerHTML = `<span class="text-vault-secondary font-medium">Klik <span class="text-vault-ink font-semibold">Salin</span> pada baris data untuk menyalin cepat.</span>`;
            els['preview-toolbar-right'].innerHTML = `
                <button
                    type="button"
                    id="copy-all-fields-btn"
                    class="h-7 px-2.5 rounded-lg bg-white border border-vault-border hover:border-vault-primary hover:text-vault-primary text-xs font-semibold text-vault-ink inline-flex items-center gap-1.5 transition"
                >
                    <i data-lucide="copy-check" class="w-3.5 h-3.5"></i>
                    <span>Salin Semua</span>
                </button>
            `;
            document.getElementById('copy-all-fields-btn')?.addEventListener('click', () => {
                const lines = [`${doc.title}${doc.owner_label ? ` (${doc.owner_label})` : ''}`];
                fields.forEach((f) => lines.push(`${f.label}: ${f.value}`));
                copyToClipboard(lines.join('\n'), 'Semua data kartu');
            });
        } else {
            els['preview-toolbar'].classList.add('hidden');
        }

        refreshIcons();
    }

    function renderImagePreview(doc, objectUrl) {
        els['preview-body'].innerHTML = `
            <img
                id="preview-image-el"
                src="${escapeHtml(objectUrl)}"
                alt="${escapeHtml(doc.title)}"
                class="rounded-xl shadow-md bg-white max-w-full max-h-[68vh] object-contain transition-all"
            >
        `;

        els['preview-toolbar'].classList.remove('hidden');
        els['preview-toolbar-left'].innerHTML = `<span class="text-vault-secondary">Pratinjau gambar dari Private Storage</span>`;
        els['preview-toolbar-right'].innerHTML = `
            <button
                type="button"
                id="img-zoom-toggle-btn"
                class="h-7 px-2.5 rounded-lg bg-white border border-vault-border hover:border-vault-primary hover:text-vault-primary text-xs font-semibold text-vault-ink inline-flex items-center gap-1.5 transition"
            >
                <i data-lucide="zoom-in" class="w-3.5 h-3.5"></i>
                <span>Ukuran Asli</span>
            </button>
        `;

        const zoomBtn = document.getElementById('img-zoom-toggle-btn');
        const imgEl = document.getElementById('preview-image-el');
        zoomBtn?.addEventListener('click', () => {
            if (state.preview.imageFitMode === 'fit') {
                state.preview.imageFitMode = 'actual';
                imgEl.classList.remove('max-w-full', 'max-h-[68vh]', 'object-contain');
                imgEl.classList.add('max-w-none');
                zoomBtn.innerHTML = `<i data-lucide="zoom-out" class="w-3.5 h-3.5"></i><span>Pas Layar</span>`;
            } else {
                state.preview.imageFitMode = 'fit';
                imgEl.classList.remove('max-w-none');
                imgEl.classList.add('max-w-full', 'max-h-[68vh]', 'object-contain');
                zoomBtn.innerHTML = `<i data-lucide="zoom-in" class="w-3.5 h-3.5"></i><span>Ukuran Asli</span>`;
            }
            refreshIcons();
        });

        refreshIcons();
    }

    async function renderPdfPreview(blob, requestId) {
        if (!window.pdfjsLib) {
            throw new Error('Library PDF.js gagal dimuat. Periksa koneksi internet Anda.');
        }

        window.pdfjsLib.GlobalWorkerOptions.workerSrc =
            'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

        const arrayBuffer = await blob.arrayBuffer();
        const loadingTask = window.pdfjsLib.getDocument({ data: arrayBuffer.slice(0) });
        const pdfDoc = await loadingTask.promise;

        if (requestId !== state.preview.openRequestId) {
            try { pdfDoc.destroy(); } catch {}
            return;
        }

        state.preview.pdfDoc = pdfDoc;
        state.preview.pdfPage = 1;
        state.preview.pdfTotalPages = pdfDoc.numPages;

        els['preview-body'].innerHTML = `
            <div class="w-full flex flex-col items-center">
                <canvas id="preview-pdf-canvas" class="pdf-page-canvas"></canvas>
            </div>
        `;

        els['preview-toolbar'].classList.remove('hidden');
        els['preview-toolbar-left'].innerHTML = `
            <button type="button" id="pdf-prev-btn" class="h-7 w-7 rounded-lg bg-white border border-vault-border hover:border-vault-primary flex items-center justify-center text-vault-ink disabled:opacity-40 transition" aria-label="Halaman sebelumnya">
                <i data-lucide="chevron-left" class="w-4 h-4"></i>
            </button>
            <span id="pdf-page-indicator" class="font-mono-num text-xs font-semibold text-vault-ink min-w-[78px] text-center">1 / ${pdfDoc.numPages}</span>
            <button type="button" id="pdf-next-btn" class="h-7 w-7 rounded-lg bg-white border border-vault-border hover:border-vault-primary flex items-center justify-center text-vault-ink disabled:opacity-40 transition" aria-label="Halaman berikutnya">
                <i data-lucide="chevron-right" class="w-4 h-4"></i>
            </button>
        `;
        els['preview-toolbar-right'].innerHTML = `
            <button type="button" id="pdf-zoom-out-btn" class="h-7 w-7 rounded-lg bg-white border border-vault-border hover:border-vault-primary flex items-center justify-center text-vault-ink transition" aria-label="Perkecil PDF">
                <i data-lucide="minus" class="w-3.5 h-3.5"></i>
            </button>
            <span id="pdf-zoom-label" class="font-mono-num text-[11px] font-medium text-vault-secondary min-w-[42px] text-center">135%</span>
            <button type="button" id="pdf-zoom-in-btn" class="h-7 w-7 rounded-lg bg-white border border-vault-border hover:border-vault-primary flex items-center justify-center text-vault-ink transition" aria-label="Perbesar PDF">
                <i data-lucide="plus" class="w-3.5 h-3.5"></i>
            </button>
        `;

        document.getElementById('pdf-prev-btn')?.addEventListener('click', () => {
            if (state.preview.pdfPage > 1) {
                state.preview.pdfPage -= 1;
                drawCurrentPdfPage();
            }
        });
        document.getElementById('pdf-next-btn')?.addEventListener('click', () => {
            if (state.preview.pdfPage < state.preview.pdfTotalPages) {
                state.preview.pdfPage += 1;
                drawCurrentPdfPage();
            }
        });
        document.getElementById('pdf-zoom-out-btn')?.addEventListener('click', () => {
            state.preview.pdfScale = Math.max(0.75, +(state.preview.pdfScale - 0.2).toFixed(2));
            drawCurrentPdfPage();
        });
        document.getElementById('pdf-zoom-in-btn')?.addEventListener('click', () => {
            state.preview.pdfScale = Math.min(2.6, +(state.preview.pdfScale + 0.2).toFixed(2));
            drawCurrentPdfPage();
        });

        refreshIcons();
        await drawCurrentPdfPage();
    }

    async function drawCurrentPdfPage() {
        const pdfDoc = state.preview.pdfDoc;
        const canvas = document.getElementById('preview-pdf-canvas');
        if (!pdfDoc || !canvas) return;

        if (state.preview.renderTask) {
            try { state.preview.renderTask.cancel(); } catch {}
            state.preview.renderTask = null;
        }

        const pageNum = state.preview.pdfPage;
        const page = await pdfDoc.getPage(pageNum);

        // Adaptif agar halaman pas & tajam di layar Retina/mobile
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale: state.preview.pdfScale });
        const ctx = canvas.getContext('2d');

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = 'auto';

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, viewport.width, viewport.height);

        const task = page.render({ canvasContext: ctx, viewport });
        state.preview.renderTask = task;

        try {
            await task.promise;
        } catch (err) {
            if (err && err.name === 'RenderingCancelledException') return;
            throw err;
        } finally {
            if (state.preview.renderTask === task) {
                state.preview.renderTask = null;
            }
        }

        const pageIndicator = document.getElementById('pdf-page-indicator');
        const zoomLabel = document.getElementById('pdf-zoom-label');
        const prevBtn = document.getElementById('pdf-prev-btn');
        const nextBtn = document.getElementById('pdf-next-btn');

        if (pageIndicator) pageIndicator.textContent = `${pageNum} / ${state.preview.pdfTotalPages}`;
        if (zoomLabel) zoomLabel.textContent = `${Math.round(state.preview.pdfScale * 100)}%`;
        if (prevBtn) prevBtn.disabled = pageNum <= 1;
        if (nextBtn) nextBtn.disabled = pageNum >= state.preview.pdfTotalPages;
    }

    // ------------------------------------------------------------------------
    // DOWNLOAD JPG (HD) & DOWNLOAD PDF (html2canvas + jsPDF + PDF.js)
    // ------------------------------------------------------------------------
    function loadImageFromObjectUrl(src) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error('Gagal membaca data gambar untuk ekspor.'));
            img.src = src;
        });
    }

    async function renderTextCardToHdCanvas(doc) {
        if (!window.html2canvas) {
            throw new Error('Library html2canvas belum siap.');
        }

        if (document.fonts && document.fonts.ready) {
            await document.fonts.ready;
        }

        // Render di staging offscreen berlebar tetap 760px agar hasil JPG/PDF dari HP tetap HD 2280px!
        const staging = els['export-staging'];
        staging.innerHTML = `<div style="padding: 20px; background: #ffffff; display: inline-block;">${buildStructuredCardHTML(doc, { forExport: true, compact: false })}</div>`;
        const target = staging.firstElementChild;

        try {
            const canvas = await window.html2canvas(target, {
                scale: 3,
                backgroundColor: '#ffffff',
                useCORS: true,
                allowTaint: false,
                logging: false,
                windowWidth: 900,
            });
            return canvas;
        } finally {
            staging.innerHTML = '';
        }
    }

    async function renderImageBlobToHdCanvas(objectUrl) {
        const img = await loadImageFromObjectUrl(objectUrl);
        let targetW = img.naturalWidth || 1200;
        let targetH = img.naturalHeight || 900;

        // Pastikan hasil ekspor HD tapi tetap aman untuk memori browser mobile
        if (targetW < 1400 && targetH < 1400) {
            const upscale = Math.min(2.2, 1800 / Math.max(targetW, targetH));
            targetW = Math.round(targetW * upscale);
            targetH = Math.round(targetH * upscale);
        }
        const maxDim = 4000;
        if (targetW > maxDim || targetH > maxDim) {
            const shrink = maxDim / Math.max(targetW, targetH);
            targetW = Math.round(targetW * shrink);
            targetH = Math.round(targetH * shrink);
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, targetW, targetH);
        return canvas;
    }

    async function renderPdfPageToHdCanvas(pageNum) {
        const pdfDoc = state.preview.pdfDoc;
        if (!pdfDoc) throw new Error('Dokumen PDF belum termuat sepenuhnya.');

        const page = await pdfDoc.getPage(pageNum);
        const baseViewport = page.getViewport({ scale: 1 });
        // Render resolusi tinggi ~3x, dibatasi maksimal 3800px agar stabil di Safari/Android
        let scale = 3.0;
        const maxSide = Math.max(baseViewport.width, baseViewport.height);
        if (maxSide * scale > 3800) {
            scale = 3800 / maxSide;
        }
        const viewport = page.getViewport({ scale });

        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({ canvasContext: ctx, viewport }).promise;
        return canvas;
    }

    async function handleDownloadJpgHd() {
        const doc = state.preview.doc;
        if (!doc) return;

        const btn = els['download-jpg-btn'];
        const originalHtml = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = `<span class="w-4 h-4 border-2 border-vault-primary/30 border-t-vault-primary rounded-full animate-spin"></span><span>Memproses JPG HD...</span>`;

        try {
            const baseName = slugifyFilename(doc.title);
            let canvas;
            let filename = `${baseName}-HD.jpg`;

            if (doc.doc_type === 'text') {
                canvas = await renderTextCardToHdCanvas(doc);
            } else if (doc.doc_type === 'image') {
                canvas = await renderImageBlobToHdCanvas(state.preview.objectUrl);
            } else if (doc.doc_type === 'pdf') {
                const pageNum = state.preview.pdfPage || 1;
                canvas = await renderPdfPageToHdCanvas(pageNum);
                if (state.preview.pdfTotalPages > 1) {
                    filename = `${baseName}-hal-${pageNum}-HD.jpg`;
                }
            }

            const jpgDataUrl = canvas.toDataURL('image/jpeg', 0.96);
            triggerDownloadDataUrl(jpgDataUrl, filename);
            showToast(`Berhasil mengunduh ${filename}`, 'success');
        } catch (err) {
            console.error('Export JPG HD error:', err);
            showToast(err.message || 'Gagal mengonversi dokumen ke JPG HD.', 'error');
        } finally {
            btn.disabled = false;
            btn.innerHTML = originalHtml;
            refreshIcons();
        }
    }

    async function handleDownloadPdf() {
        const doc = state.preview.doc;
        if (!doc) return;

        const btn = els['download-pdf-btn'];
        const originalHtml = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = `<span class="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin"></span><span>Memproses PDF...</span>`;

        try {
            const baseName = slugifyFilename(doc.title);
            const filename = `${baseName}.pdf`;

            // Jika dokumen asli sudah PDF, unduh file PDF asli agar teks vektor & semua halaman utuh tanpa penurunan kualitas
            if (doc.doc_type === 'pdf' && state.preview.rawBlob) {
                triggerDownloadBlob(state.preview.rawBlob, filename);
                showToast(`Berhasil mengunduh ${filename}`, 'success');
                return;
            }

            if (!window.jspdf || !window.jspdf.jsPDF) {
                throw new Error('Library jsPDF belum siap.');
            }

            const { jsPDF } = window.jspdf;
            let canvas;
            if (doc.doc_type === 'text') {
                canvas = await renderTextCardToHdCanvas(doc);
            } else {
                canvas = await renderImageBlobToHdCanvas(state.preview.objectUrl);
            }

            const imgData = canvas.toDataURL('image/jpeg', 0.95);
            const imgW = canvas.width;
            const imgH = canvas.height;
            const orientation = imgW > imgH * 1.05 ? 'landscape' : 'portrait';

            const pdf = new jsPDF({
                orientation,
                unit: 'mm',
                format: 'a4',
                compress: true,
            });

            const pageW = pdf.internal.pageSize.getWidth();
            const pageH = pdf.internal.pageSize.getHeight();
            const margin = doc.doc_type === 'text' ? 14 : 10;
            const usableW = pageW - margin * 2;
            const usableH = pageH - margin * 2;

            const ratio = Math.min(usableW / imgW, usableH / imgH);
            const drawW = imgW * ratio;
            const drawH = imgH * ratio;
            const offsetX = (pageW - drawW) / 2;
            // Untuk kartu teks, posisikan sedikit lebih atas agar terasa seperti dokumen resmi siap cetak
            const offsetY = doc.doc_type === 'text'
                ? Math.min(margin + 6, (pageH - drawH) / 2)
                : (pageH - drawH) / 2;

            pdf.addImage(imgData, 'JPEG', offsetX, offsetY, drawW, drawH, undefined, 'FAST');
            pdf.save(filename);
            showToast(`Berhasil mengunduh ${filename}`, 'success');
        } catch (err) {
            console.error('Export PDF error:', err);
            showToast(err.message || 'Gagal mengonversi dokumen ke PDF.', 'error');
        } finally {
            btn.disabled = false;
            btn.innerHTML = originalHtml;
            refreshIcons();
        }
    }

    // ------------------------------------------------------------------------
    // HAPUS DOKUMEN (DB + PRIVATE STORAGE)
    // ------------------------------------------------------------------------
    async function handleDeleteDocument() {
        const doc = state.preview.doc;
        if (!doc || !supabaseClient) return;

        const confirmBtn = els['confirm-delete-btn'];
        confirmBtn.disabled = true;
        confirmBtn.textContent = 'Menghapus...';

        try {
            // Hapus baris database dulu
            const { error: dbError } = await supabaseClient
                .from('documents')
                .delete()
                .eq('id', doc.id);

            if (dbError) throw dbError;

            // Hapus file fisik di Private Storage jika ada
            if (doc.file_path) {
                const { error: storageError } = await supabaseClient
                    .storage
                    .from(STORAGE_BUCKET)
                    .remove([doc.file_path]);
                if (storageError) {
                    console.warn('Peringatan: gagal menghapus file storage:', storageError);
                }
            }

            state.documents = state.documents.filter((d) => String(d.id) !== String(doc.id));
            closePreviewModal();
            renderCategoryFilters();
            renderDocumentGrid();
            showToast('Dokumen berhasil dihapus', 'success');
        } catch (err) {
            console.error('Delete document error:', err);
            showToast(err.message || 'Gagal menghapus dokumen.', 'error');
        } finally {
            confirmBtn.disabled = false;
            confirmBtn.textContent = 'Ya, Hapus';
        }
    }

    // ------------------------------------------------------------------------
    // MODAL TAMBAH DOKUMEN (3 MODE: GAMBAR, PDF, INPUT TEKS)
    // ------------------------------------------------------------------------
    function showAddFormError(msg) {
        els['add-form-error-text'].textContent = msg;
        els['add-form-error'].classList.remove('hidden');
    }

    function hideAddFormError() {
        els['add-form-error'].classList.add('hidden');
    }

    function clearSelectedImage() {
        if (state.selectedImagePreviewUrl) {
            URL.revokeObjectURL(state.selectedImagePreviewUrl);
            state.selectedImagePreviewUrl = null;
        }
        state.selectedImageFile = null;
        els['image-file-input'].value = '';
        els['image-drop-preview'].classList.add('hidden');
        els['image-drop-placeholder'].classList.remove('hidden');
    }

    function clearSelectedPdf() {
        state.selectedPdfFile = null;
        els['pdf-file-input'].value = '';
        els['pdf-drop-preview'].classList.add('hidden');
        els['pdf-drop-placeholder'].classList.remove('hidden');
    }

    function setAddMode(mode) {
        state.addMode = mode;
        hideAddFormError();

        document.querySelectorAll('.mode-tab-btn').forEach((btn) => {
            const isActive = btn.dataset.mode === mode;
            if (isActive) {
                btn.classList.add('bg-white', 'text-vault-primary', 'shadow-sm', 'border', 'border-vault-border');
                btn.classList.remove('text-vault-secondary', 'hover:text-vault-ink');
            } else {
                btn.classList.remove('bg-white', 'text-vault-primary', 'shadow-sm', 'border', 'border-vault-border');
                btn.classList.add('text-vault-secondary', 'hover:text-vault-ink');
            }
        });

        els['panel-mode-image'].classList.toggle('hidden', mode !== 'image');
        els['panel-mode-pdf'].classList.toggle('hidden', mode !== 'pdf');
        els['panel-mode-text'].classList.toggle('hidden', mode !== 'text');

        if (mode === 'text') {
            renderTextFieldsEditor();
            updateLiveTextCardPreview();
        }
        refreshIcons();
    }

    function openAddModal() {
        hideAddFormError();
        els['add-doc-form'].reset();
        clearSelectedImage();
        clearSelectedPdf();
        state.selectedAddIcon = '';
        renderAddIconPicker();
        state.textRows = [
            { label: 'NIK / Nomor Dokumen', value: '' },
            { label: 'Nama Lengkap', value: '' },
        ];
        setAddMode('image');
        els['add-modal'].classList.remove('hidden');
        document.body.classList.add('overflow-hidden');
        setTimeout(() => els['doc-title'].focus(), 100);
    }

    function closeAddModal() {
        els['add-modal'].classList.add('hidden');
        document.body.classList.remove('overflow-hidden');
        clearSelectedImage();
        clearSelectedPdf();
    }

    function handleImageFileSelected(file) {
        hideAddFormError();
        if (!file) return;

        const validTypes = ['image/jpeg', 'image/png'];
        const extOk = /\.(jpe?g|png)$/i.test(file.name);
        if (!validTypes.includes(file.type) && !extOk) {
            showAddFormError('Format file harus berupa gambar JPG atau PNG.');
            return;
        }
        if (file.size > MAX_IMAGE_SIZE) {
            showAddFormError(`Ukuran gambar maksimal ${formatBytes(MAX_IMAGE_SIZE)}.`);
            return;
        }

        clearSelectedImage();
        state.selectedImageFile = file;
        const url = URL.createObjectURL(file);
        state.selectedImagePreviewUrl = url;

        els['image-preview-thumb'].src = url;
        els['image-file-meta'].textContent = `${file.name} • ${formatBytes(file.size)}`;
        els['image-drop-placeholder'].classList.add('hidden');
        els['image-drop-preview'].classList.remove('hidden');

        // Bantu isi judul otomatis bila masih kosong
        if (!els['doc-title'].value.trim()) {
            els['doc-title'].value = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
        }
    }

    function handlePdfFileSelected(file) {
        hideAddFormError();
        if (!file) return;

        const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
        if (!isPdf) {
            showAddFormError('Format file harus berupa PDF (.pdf).');
            return;
        }
        if (file.size > MAX_PDF_SIZE) {
            showAddFormError(`Ukuran file PDF maksimal ${formatBytes(MAX_PDF_SIZE)}.`);
            return;
        }

        clearSelectedPdf();
        state.selectedPdfFile = file;

        els['pdf-file-name'].textContent = file.name;
        els['pdf-file-meta'].textContent = `Dokumen PDF • ${formatBytes(file.size)}`;
        els['pdf-drop-placeholder'].classList.add('hidden');
        els['pdf-drop-preview'].classList.remove('hidden');

        if (!els['doc-title'].value.trim()) {
            els['doc-title'].value = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
        }
    }

    function renderTextFieldsEditor() {
        els['text-fields-container'].innerHTML = state.textRows.map((row, idx) => `
            <div class="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center" data-row-index="${idx}">
                <input
                    type="text"
                    data-field-part="label"
                    data-index="${idx}"
                    value="${escapeHtml(row.label)}"
                    placeholder="Label (misal: NIK)"
                    maxlength="50"
                    class="text-row-input sm:w-[38%] h-10 px-3 rounded-xl bg-vault-muted border border-vault-border text-xs sm:text-sm font-medium text-vault-ink placeholder:text-vault-subtle focus:outline-none focus:bg-white focus:border-vault-primary transition"
                >
                <div class="flex-1 flex items-center gap-1.5">
                    <input
                        type="text"
                        data-field-part="value"
                        data-index="${idx}"
                        value="${escapeHtml(row.value)}"
                        placeholder="Isi nilai (misal: 3201...)"
                        maxlength="160"
                        class="text-row-input flex-1 h-10 px-3 rounded-xl bg-vault-muted border border-vault-border text-xs sm:text-sm font-mono-num text-vault-ink placeholder:font-sans placeholder:text-vault-subtle focus:outline-none focus:bg-white focus:border-vault-primary transition"
                    >
                    <button
                        type="button"
                        data-remove-index="${idx}"
                        class="remove-text-row-btn h-10 w-10 shrink-0 rounded-xl border border-vault-border hover:border-red-200 hover:bg-red-50 text-vault-subtle hover:text-red-700 flex items-center justify-center transition ${state.textRows.length <= 1 ? 'opacity-40 pointer-events-none' : ''}"
                        aria-label="Hapus baris"
                    >
                        <i data-lucide="x" class="w-4 h-4"></i>
                    </button>
                </div>
            </div>
        `).join('');
        refreshIcons();
    }

    function updateLiveTextCardPreview() {
        const mockDoc = {
            title: els['doc-title'].value.trim() || 'Contoh Kartu Dokumen',
            category: els['doc-category'].value || 'Kependudukan',
            owner_label: els['doc-owner'].value.trim(),
            text_fields: state.textRows,
            notes: els['doc-notes'].value.trim(),
            created_at: new Date().toISOString(),
        };
        els['live-text-card-preview'].innerHTML = buildStructuredCardHTML(mockDoc, { forExport: false, compact: true });
    }

    function applyTextTemplate(templateKey) {
        const tpl = TEXT_TEMPLATES[templateKey];
        if (!tpl) return;
        if (!els['doc-title'].value.trim()) {
            els['doc-title'].value = tpl.title;
        }
        els['doc-category'].value = tpl.category;
        state.textRows = tpl.fields.map((f) => ({ label: f.label, value: f.value }));
        renderTextFieldsEditor();
        updateLiveTextCardPreview();
    }

    async function handleAddFormSubmit(event) {
        event.preventDefault();
        hideAddFormError();

        if (!supabaseClient || !state.user) {
            showAddFormError('Sesi login tidak ditemukan. Silakan masuk kembali.');
            return;
        }

        const title = els['doc-title'].value.trim();
        const category = els['doc-category'].value || 'Lainnya';
        const ownerLabel = els['doc-owner'].value.trim() || null;
        const notes = els['doc-notes'].value.trim() || null;
        const mode = state.addMode;

        if (!title) {
            showAddFormError('Nama dokumen wajib diisi.');
            els['doc-title'].focus();
            return;
        }

        let fileToUpload = null;
        let textFieldsPayload = [];

        if (mode === 'image') {
            if (!state.selectedImageFile) {
                showAddFormError('Silakan pilih file gambar (JPG atau PNG).');
                return;
            }
            fileToUpload = state.selectedImageFile;
        } else if (mode === 'pdf') {
            if (!state.selectedPdfFile) {
                showAddFormError('Silakan pilih file PDF.');
                return;
            }
            fileToUpload = state.selectedPdfFile;
        } else if (mode === 'text') {
            textFieldsPayload = state.textRows
                .map((r) => ({ label: (r.label || '').trim(), value: (r.value || '').trim() }))
                .filter((r) => r.label || r.value);

            if (textFieldsPayload.length === 0 || textFieldsPayload.every((r) => !r.value)) {
                showAddFormError('Isi minimal satu baris data pada kartu teks.');
                return;
            }
        }

        const saveBtn = els['save-doc-btn'];
        const saveText = els['save-doc-btn-text'];
        saveBtn.disabled = true;
        saveText.textContent = fileToUpload ? 'Mengunggah aman...' : 'Menyimpan...';

        let uploadedPath = null;

        try {
            let fileMeta = {
                file_path: null,
                file_name: null,
                file_size: null,
                mime_type: null,
            };

            if (fileToUpload) {
                const rand = Math.random().toString(36).slice(2, 8);
                const safeName = sanitizeStorageFileName(fileToUpload.name);
                // Folder pertama WAJIB user.id agar cocok dengan RLS storage policy
                uploadedPath = `${state.user.id}/${Date.now()}-${rand}-${safeName}`;
                const contentType = fileToUpload.type || (mode === 'pdf' ? 'application/pdf' : 'image/jpeg');

                const { error: uploadError } = await supabaseClient
                    .storage
                    .from(STORAGE_BUCKET)
                    .upload(uploadedPath, fileToUpload, {
                        cacheControl: '3600',
                        upsert: false,
                        contentType,
                    });

                if (uploadError) throw uploadError;

                fileMeta = {
                    file_path: uploadedPath,
                    file_name: fileToUpload.name,
                    file_size: fileToUpload.size,
                    mime_type: contentType,
                };
            }

            saveText.textContent = 'Menyimpan data...';

            const payload = {
                user_id: state.user.id,
                title,
                category,
                owner_label: ownerLabel,
                doc_type: mode,
                ...fileMeta,
                text_fields: textFieldsPayload,
                notes,
            };

            const { data: inserted, error: insertError } = await supabaseClient
                .from('documents')
                .insert([payload])
                .select()
                .single();

            if (insertError) throw insertError;

            if (state.selectedAddIcon && inserted?.id) {
                setDocCustomIcon(inserted.id, state.selectedAddIcon);
            }
            state.documents.unshift(inserted);
            closeAddModal();
            state.activeCategory = 'Semua';
            renderCategoryFilters();
            renderDocumentGrid();
            showToast(`"${title}" berhasil disimpan ke brankas`, 'success');
        } catch (err) {
            console.error('Save document error:', err);
            // Bersihkan file di storage bila insert database gagal
            if (uploadedPath) {
                await supabaseClient.storage.from(STORAGE_BUCKET).remove([uploadedPath]).catch(() => {});
            }
            showAddFormError(err.message || 'Gagal menyimpan dokumen. Periksa RLS & koneksi.');
        } finally {
            saveBtn.disabled = false;
            saveText.textContent = 'Simpan Dokumen';
        }
    }

    // ------------------------------------------------------------------------
    // SETUP EVENT LISTENERS
    // ------------------------------------------------------------------------
    function setupDropzone(dropzoneEl, inputEl, onFile) {
        dropzoneEl.addEventListener('click', (e) => {
            if (e.target.closest('button')) return;
            inputEl.click();
        });
        inputEl.addEventListener('change', () => {
            if (inputEl.files && inputEl.files[0]) {
                onFile(inputEl.files[0]);
            }
        });
        ['dragenter', 'dragover'].forEach((evt) => {
            dropzoneEl.addEventListener(evt, (e) => {
                e.preventDefault();
                dropzoneEl.classList.add('dropzone-active');
            });
        });
        ['dragleave', 'drop'].forEach((evt) => {
            dropzoneEl.addEventListener(evt, (e) => {
                e.preventDefault();
                dropzoneEl.classList.remove('dropzone-active');
            });
        });
        dropzoneEl.addEventListener('drop', (e) => {
            const file = e.dataTransfer?.files?.[0];
            if (file) onFile(file);
        });
    }

    function bindEvents() {
        // Login Form
        els['login-form'].addEventListener('submit', handleLoginSubmit);
        els['toggle-password-btn'].addEventListener('click', () => {
            const pwd = els['login-password'];
            const btn = els['toggle-password-btn'];
            const isHidden = pwd.type === 'password';
            pwd.type = isHidden ? 'text' : 'password';
            btn.setAttribute('aria-label', isHidden ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
            btn.innerHTML = `<i data-lucide="${isHidden ? 'eye-off' : 'eye'}" class="w-4 h-4"></i>`;
            refreshIcons();
        });

        // Header actions
        els['logout-btn'].addEventListener('click', handleLogout);
        els['open-add-modal-btn'].addEventListener('click', openAddModal);
        els['empty-add-btn'].addEventListener('click', openAddModal);
        els['refresh-docs-btn'].addEventListener('click', () => {
            loadDocuments();
            showToast('Daftar dokumen diperbarui', 'info');
        });

        // Search
        els['search-input'].addEventListener('input', (e) => {
            state.searchQuery = e.target.value;
            els['clear-search-btn'].classList.toggle('hidden', !state.searchQuery);
            renderDocumentGrid();
        });
        els['clear-search-btn'].addEventListener('click', () => {
            state.searchQuery = '';
            els['search-input'].value = '';
            els['clear-search-btn'].classList.add('hidden');
            renderDocumentGrid();
            els['search-input'].focus();
        });
        els['reset-filter-btn'].addEventListener('click', () => {
            state.searchQuery = '';
            state.activeCategory = 'Semua';
            els['search-input'].value = '';
            els['clear-search-btn'].classList.add('hidden');
            renderCategoryFilters();
            renderDocumentGrid();
        });

        // Category Filter delegation
        els['category-filters'].addEventListener('click', (e) => {
            const btn = e.target.closest('.cat-filter-btn');
            if (!btn) return;
            state.activeCategory = btn.dataset.category || 'Semua';
            renderCategoryFilters();
            renderDocumentGrid();
        });

        // Quick-Action Card Click delegation (One-Click View)
        els['docs-grid'].addEventListener('click', (e) => {
            const card = e.target.closest('[data-doc-id]');
            if (!card) return;
            openPreviewModal(card.dataset.docId);
        });

        // Preview Modal events
        els['close-preview-btn'].addEventListener('click', closePreviewModal);
        els['preview-backdrop'].addEventListener('click', closePreviewModal);
        els['download-jpg-btn'].addEventListener('click', handleDownloadJpgHd);
        els['download-pdf-btn'].addEventListener('click', handleDownloadPdf);

        // Copy & reveal/hide secret field buttons inside preview modal
        els['preview-body'].addEventListener('click', (e) => {
            const copyBtn = e.target.closest('.copy-field-btn');
            if (copyBtn) {
                copyToClipboard(copyBtn.dataset.copyValue || '', copyBtn.dataset.copyLabel || 'Data');
                return;
            }

            const toggleBtn = e.target.closest('.toggle-secret-btn');
            if (toggleBtn) {
                const row = toggleBtn.closest('.structured-field-row');
                const valueEl = row?.querySelector('.field-value-text');
                if (!valueEl) return;

                const currentlyVisible = toggleBtn.dataset.secretVisible === 'true';
                const nextVisible = !currentlyVisible;
                toggleBtn.dataset.secretVisible = nextVisible ? 'true' : 'false';
                valueEl.textContent = nextVisible ? (toggleBtn.dataset.secretValue || '') : '••••••••••••';
                toggleBtn.setAttribute('title', nextVisible ? 'Sembunyikan' : 'Tampilkan');
                toggleBtn.setAttribute('aria-label', nextVisible ? 'Sembunyikan' : 'Tampilkan');
                toggleBtn.innerHTML = `<i data-lucide="${nextVisible ? 'eye-off' : 'eye'}" class="w-3.5 h-3.5"></i>`;
                refreshIcons();
            }
        });

        // Delete inline confirm
        els['delete-doc-btn'].addEventListener('click', () => {
            els['delete-doc-btn'].classList.add('hidden');
            els['delete-confirm-group'].classList.remove('hidden');
        });
        els['cancel-delete-btn'].addEventListener('click', () => {
            els['delete-confirm-group'].classList.add('hidden');
            els['delete-doc-btn'].classList.remove('hidden');
        });
        els['confirm-delete-btn'].addEventListener('click', handleDeleteDocument);

        // Add Modal events
        els['close-add-btn'].addEventListener('click', closeAddModal);
        els['cancel-add-btn'].addEventListener('click', closeAddModal);
        els['add-backdrop'].addEventListener('click', closeAddModal);
        els['add-doc-form'].addEventListener('submit', handleAddFormSubmit);

        document.querySelectorAll('.mode-tab-btn').forEach((btn) => {
            btn.addEventListener('click', () => setAddMode(btn.dataset.mode));
        });

        setupDropzone(els['image-dropzone'], els['image-file-input'], handleImageFileSelected);
        setupDropzone(els['pdf-dropzone'], els['pdf-file-input'], handlePdfFileSelected);

        els['image-clear-btn'].addEventListener('click', (e) => {
            e.stopPropagation();
            clearSelectedImage();
        });
        els['pdf-clear-btn'].addEventListener('click', (e) => {
            e.stopPropagation();
            clearSelectedPdf();
        });

        // Text Mode templates & dynamic rows
        document.querySelectorAll('.template-chip').forEach((chip) => {
            chip.addEventListener('click', () => applyTextTemplate(chip.dataset.template));
        });

        els['add-text-field-btn'].addEventListener('click', () => {
            state.textRows.push({ label: '', value: '' });
            renderTextFieldsEditor();
            updateLiveTextCardPreview();
        });

        els['text-fields-container'].addEventListener('input', (e) => {
            const input = e.target.closest('.text-row-input');
            if (!input) return;
            const idx = Number(input.dataset.index);
            const part = input.dataset.fieldPart;
            if (state.textRows[idx] && (part === 'label' || part === 'value')) {
                state.textRows[idx][part] = input.value;
                updateLiveTextCardPreview();
            }
        });

        els['text-fields-container'].addEventListener('click', (e) => {
            const btn = e.target.closest('.remove-text-row-btn');
            if (!btn || state.textRows.length <= 1) return;
            const idx = Number(btn.dataset.removeIndex);
            state.textRows.splice(idx, 1);
            renderTextFieldsEditor();
            updateLiveTextCardPreview();
        });

        // Sync live card preview when metadata changes
        ['doc-title', 'doc-category', 'doc-owner', 'doc-notes'].forEach((id) => {
            els[id].addEventListener('input', () => {
                if (state.addMode === 'text') updateLiveTextCardPreview();
            });
            els[id].addEventListener('change', () => {
                if (state.addMode === 'text') updateLiveTextCardPreview();
            });
        });

        // Theme & Dark Mode Settings Modal
        els['open-theme-modal-btn']?.addEventListener('click', openThemeModal);
        els['login-theme-btn']?.addEventListener('click', openThemeModal);
        els['close-theme-btn']?.addEventListener('click', closeThemeModal);
        els['done-theme-btn']?.addEventListener('click', closeThemeModal);
        els['theme-backdrop']?.addEventListener('click', closeThemeModal);

        els['theme-modal']?.addEventListener('click', (e) => {
            const modeBtn = e.target.closest('.color-mode-btn');
            if (modeBtn) {
                applyTheme(state.theme, modeBtn.dataset.colorMode);
                return;
            }
            const themeBtn = e.target.closest('.theme-card-btn');
            if (themeBtn) {
                applyTheme(themeBtn.dataset.themeId, state.colorMode);
            }
        });

        // Add Modal Icon Picker
        els['add-icon-picker']?.addEventListener('click', (e) => {
            const btn = e.target.closest('.add-icon-btn');
            if (!btn) return;
            state.selectedAddIcon = btn.dataset.addIcon || '';
            renderAddIconPicker();
        });

        // Preview Modal Icon Switcher
        els['change-preview-icon-btn']?.addEventListener('click', () => {
            const bar = els['preview-icon-picker-bar'];
            if (!bar) return;
            const willShow = bar.classList.contains('hidden');
            bar.classList.toggle('hidden', !willShow);
            if (willShow) {
                renderPreviewIconPicker();
            }
        });

        els['reset-preview-icon-btn']?.addEventListener('click', () => {
            const doc = state.preview.doc;
            if (!doc) return;
            setDocCustomIcon(doc.id, '');
            renderPreviewIconPicker();
            renderDocumentGrid();
            showToast('Ikon card dikembalikan ke default', 'info');
        });

        els['preview-icon-grid']?.addEventListener('click', (e) => {
            const btn = e.target.closest('.preview-icon-btn');
            const doc = state.preview.doc;
            if (!btn || !doc) return;
            setDocCustomIcon(doc.id, btn.dataset.previewIcon || '');
            renderPreviewIconPicker();
            renderDocumentGrid();
            showToast('Ikon card berhasil diubah', 'success');
        });

        // Global keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (els['theme-modal'] && !els['theme-modal'].classList.contains('hidden')) {
                    closeThemeModal();
                } else if (!els['preview-modal'].classList.contains('hidden')) {
                    closePreviewModal();
                } else if (!els['add-modal'].classList.contains('hidden')) {
                    closeAddModal();
                }
            } else if (
                e.key === '/' &&
                !els['dashboard-view'].classList.contains('hidden') &&
                els['preview-modal'].classList.contains('hidden') &&
                els['add-modal'].classList.contains('hidden') &&
                (!els['theme-modal'] || els['theme-modal'].classList.contains('hidden')) &&
                !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
            ) {
                e.preventDefault();
                els['search-input'].focus();
            }
        });
    }

    // ------------------------------------------------------------------------
    // INISIALISASI APLIKASI
    // ------------------------------------------------------------------------
    async function init() {
        cacheElements();
        loadThemeSettings();
        loadCustomIcons();
        bindEvents();
        refreshIcons();

        if (!isConfigValid()) {
            els['config-warning'].classList.remove('hidden');
            els['login-submit-btn'].disabled = true;
            showLoginView();
            return;
        }

        if (!window.supabase || typeof window.supabase.createClient !== 'function') {
            showLoginView();
            showLoginError('SDK Supabase gagal dimuat. Periksa koneksi internet Anda.');
            return;
        }

        supabaseClient = window.supabase.createClient(
            CONFIG.SUPABASE_URL.trim(),
            CONFIG.SUPABASE_ANON_KEY.trim(),
            {
                auth: {
                    persistSession: true,
                    autoRefreshToken: true,
                    detectSessionInUrl: false,
                },
            }
        );

        // Pantau perubahan sesi autentikasi (login, logout, token expired)
        supabaseClient.auth.onAuthStateChange((event, session) => {
            if (event === 'SIGNED_OUT' || !session || !session.user) {
                showLoginView();
                return;
            }
            if (event === 'SIGNED_IN') {
                // Hindari double fetch bila sudah di dashboard dengan user sama
                if (els['dashboard-view'].classList.contains('hidden') || state.user?.id !== session.user.id) {
                    showDashboardView(session.user);
                }
            }
        });

        try {
            const { data, error } = await supabaseClient.auth.getSession();
            if (error || !data?.session?.user) {
                showLoginView();
                return;
            }
            showDashboardView(data.session.user);
        } catch (err) {
            console.error('Session check error:', err);
            showLoginView();
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
