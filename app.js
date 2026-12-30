/* ============================================================================
   Brankas Dokumen Keluarga — Application Logic (Vanilla JS) - BAGIAN 1/2
   ============================================================================ */
(() => {
    'use strict';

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

    const AVAILABLE_ICONS = [
        { id: '', label: 'Otomatis', icon: 'sparkles' },
        { id: 'id-card', label: 'KTP / ID', icon: 'id-card' },
        { id: 'users', label: 'Keluarga', icon: 'users' },
        { id: 'home', label: 'Rumah', icon: 'home' },
        { id: 'car', label: 'Kendaraan', icon: 'car' },
        { id: 'heart-pulse', label: 'Kesehatan', icon: 'heart-pulse' },
        { id: 'landmark', label: 'Bank / Pajak', icon: 'landmark' },
        { id: 'wallet', label: 'Keuangan', icon: 'wallet' },
        { id: 'graduation-cap', label: 'Pendidikan', icon: 'graduation-cap' },
        { id: 'briefcase', label: 'Pekerjaan', icon: 'briefcase' },
        { id: 'globe', label: 'Sosmed / Web', icon: 'globe' },
        { id: 'key-round', label: 'Akun / PIN', icon: 'key-round' },
        { id: 'shield-check', label: 'Asuransi', icon: 'shield-check' },
        { id: 'file-text', label: 'Dokumen', icon: 'file-text' },
        { id: 'image', label: 'Foto / Scan', icon: 'image' },
    ];

    const TEXT_TEMPLATES = {
        ktp: {
            title: 'KTP Elektronik',
            category: 'Kependudukan',
            icon: 'id-card',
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
            icon: 'users',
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
            icon: 'heart-pulse',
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
            icon: 'landmark',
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
            icon: 'globe',
            fields: [
                { label: 'Platform / Aplikasi', value: '' },
                { label: 'ID / Email', value: '' },
                { label: 'Password', value: '' },
                { label: 'No. HP / Pemulihan', value: '' },
            ],
        },
    };

    let supabaseClient = null;

    const state = {
        user: null,
        documents: [],
        activeCategory: 'Semua',
        searchQuery: '',
        addMode: 'image',
        editingDoc: null,
        selectedIcon: '',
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
            imageFitMode: 'fit',
            renderTask: null,
            openRequestId: 0,
        },
    };

    const els = {};

    function cacheElements() {
        const ids = [
            'auth-loading', 'login-view', 'config-warning', 'login-error', 'login-error-text',
            'login-form', 'login-email', 'login-password', 'toggle-password-btn',
            'login-submit-btn', 'login-submit-text', 'dashboard-view', 'user-email-badge',
            'open-add-modal-btn', 'logout-btn', 'theme-toggle-btn', 'theme-popover',
            'mode-light-btn', 'mode-dark-btn', 'vault-summary-text', 'search-input',
            'clear-search-btn', 'category-filters', 'refresh-docs-btn', 'docs-loading',
            'docs-grid', 'docs-empty-state', 'empty-add-btn', 'docs-no-results',
            'reset-filter-btn', 'footer-doc-count', 'preview-modal', 'preview-backdrop',
            'preview-modal-title', 'preview-type-badge', 'preview-meta', 'close-preview-btn',
            'preview-toolbar', 'preview-toolbar-left', 'preview-toolbar-right', 'preview-body',
            'preview-notes-bar', 'preview-notes-text', 'edit-doc-btn', 'delete-doc-btn',
            'delete-confirm-group', 'confirm-delete-btn', 'cancel-delete-btn',
            'download-jpg-btn', 'download-pdf-btn', 'add-modal', 'add-backdrop',
            'add-modal-title', 'add-modal-subtitle', 'mode-selector-wrapper',
            'close-add-btn', 'add-doc-form', 'add-form-error', 'add-form-error-text',
            'doc-title', 'doc-category', 'doc-owner', 'doc-notes', 'icon-picker-grid',
            'panel-mode-image', 'image-dropzone', 'image-file-input', 'image-drop-placeholder',
            'image-drop-preview', 'image-preview-thumb', 'image-file-meta', 'image-clear-btn',
            'panel-mode-pdf', 'pdf-dropzone', 'pdf-file-input', 'pdf-drop-placeholder',
            'pdf-drop-preview', 'pdf-file-name', 'pdf-file-meta', 'pdf-clear-btn',
            'panel-mode-text', 'text-fields-container', 'add-text-field-btn',
            'live-text-card-preview', 'cancel-add-btn', 'save-doc-btn', 'save-doc-btn-text',
            'export-staging', 'toast-container',
        ];
        ids.forEach((id) => { els[id] = document.getElementById(id); });
    }

    function applyTheme(mode, accent) {
        const html = document.documentElement;
        const activeMode = mode || localStorage.getItem('brankas_mode') || 'light';
        const activeAccent = accent || localStorage.getItem('brankas_accent') || 'orange';

        html.setAttribute('data-mode', activeMode);
        html.setAttribute('data-accent', activeAccent);
        localStorage.setItem('brankas_mode', activeMode);
        localStorage.setItem('brankas_accent', activeAccent);

        if (els['mode-light-btn'] && els['mode-dark-btn']) {
            els['mode-dark-btn'].classList.toggle('active-mode', activeMode === 'dark');
            els['mode-light-btn'].classList.toggle('active-mode', activeMode !== 'dark');
        }

        document.querySelectorAll('.accent-swatch-btn').forEach((btn) => {
            const isSelected = btn.dataset.accent === activeAccent;
            btn.classList.toggle('ring-2', isSelected);
            btn.classList.toggle('ring-offset-2', isSelected);
            btn.classList.toggle('scale-110', isSelected);
        });
    }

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

    function parseDocNotesAndIcon(rawNotes) {
        const text = rawNotes || '';
        const match = text.match(/\[\[icon:([a-z0-9-]+)\]\]\s*$/i);
        if (match) {
            return {
                icon: match[1].toLowerCase(),
                cleanNotes: text.replace(/\[\[icon:([a-z0-9-]+)\]\]\s*$/i, '').trim(),
            };
        }
        return { icon: '', cleanNotes: text.trim() };
    }

    function serializeNotesWithIcon(cleanNotes, iconName) {
        const base = (cleanNotes || '').trim();
        const icon = (iconName || '').trim();
        if (!icon) return base || null;
        return base ? `${base}\n[[icon:${icon}]]` : `[[icon:${icon}]]`;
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
                day: '2-digit', month: 'short', year: 'numeric',
            }).format(d);
        } catch {
            return '';
        }
    }

    function slugifyFilename(title) {
        return (title || 'dokumen-keluarga')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 60) || 'dokumen-keluarga';
    }

    function sanitizeStorageFileName(fileName) {
        const parts = (fileName || 'file').split('.');
        const ext = parts.length > 1 ? parts.pop().toLowerCase().replace(/[^a-z0-9]/g, '') : 'bin';
        const base = parts.join('.').toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'dokumen';
        return `${base}.${ext}`;
    }

    function getCategoryClass(category) {
        return CATEGORY_CLASS_MAP[category] || 'cat-lainnya';
    }

    function getDocTypeInfo(doc) {
        const docType = typeof doc === 'string' ? doc : doc?.doc_type;
        const parsed = typeof doc === 'object' ? parseDocNotesAndIcon(doc?.notes) : { icon: '' };
        const customIcon = (typeof doc === 'object' && doc?.icon_name) ? doc.icon_name : parsed.icon;

        if (docType === 'image') {
            return { label: 'Gambar', badge: 'JPG/PNG', icon: customIcon || 'image', iconBg: 'doc-icon-accent' };
        }
        if (docType === 'pdf') {
            return { label: 'PDF', badge: 'PDF', icon: customIcon || 'file-text', iconBg: 'doc-icon-accent' };
        }
        return { label: 'Kartu Teks', badge: 'TEKS', icon: customIcon || 'credit-card', iconBg: 'doc-icon-accent' };
    }

    function isSensitiveSecretLabel(label) {
        return /\b(password|kata\s*sandi|sandi|passcode|pin)\b/.test((label || '').toLowerCase());
    }

    function looksLikeIdNumber(label, value) {
        const lbl = (label || '').toLowerCase();
        const val = (value || '').trim();
        if (isSensitiveSecretLabel(lbl)) return true;
        if (/(nik|kk|bpjs|npwp|no\.|nomor|kode|rekening|sim|stnk|polisi|pin|nisn)/.test(lbl)) return true;
        return /^[0-9\s.-]{6,}$/.test(val);
    }

    function showToast(message, variant = 'info') {
        const styles = {
            success: 'bg-emerald-700 text-white border-emerald-800',
            error: 'bg-red-700 text-white border-red-800',
            info: 'bg-slate-800 text-white border-slate-700',
        };
        const icons = { success: 'check-circle-2', error: 'alert-circle', info: 'info' };
        const toast = document.createElement('div');
        toast.className = `pointer-events-auto toast-enter flex items-center gap-2.5 px-4 py-2.5 rounded-xl border shadow-lg text-xs sm:text-sm font-medium ${styles[variant] || styles.info}`;
        toast.innerHTML = `<i data-lucide="${icons[variant] || icons.info}" class="w-4 h-4 shrink-0"></i><span>${escapeHtml(message)}</span>`;
        els['toast-container']?.appendChild(toast);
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

    function showLoginView() {
        els['auth-loading']?.classList.add('hidden');
        els['dashboard-view']?.classList.add('hidden');
        els['preview-modal']?.classList.add('hidden');
        els['add-modal']?.classList.add('hidden');
        els['login-view']?.classList.remove('hidden');

        state.user = null;
        state.documents = [];
        if (els['docs-grid']) els['docs-grid'].innerHTML = '';
        if (els['category-filters']) els['category-filters'].innerHTML = '';
        if (els['user-email-badge']) els['user-email-badge'].textContent = '—';
        cleanupPreviewResources();
        refreshIcons();
    }

    function showDashboardView(user) {
        state.user = user;
        els['auth-loading']?.classList.add('hidden');
        els['login-view']?.classList.add('hidden');
        els['dashboard-view']?.classList.remove('hidden');
        if (els['user-email-badge']) els['user-email-badge'].textContent = user.email || 'Anggota Keluarga';
        refreshIcons();
        loadDocuments();
    }

    function showLoginError(msg) {
        if (els['login-error-text']) els['login-error-text'].textContent = msg;
        els['login-error']?.classList.remove('hidden');
    }

    function hideLoginError() {
        els['login-error']?.classList.add('hidden');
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
            const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
            if (error) {
                if (error.message?.toLowerCase().includes('invalid login')) {
                    showLoginError('Email atau kata sandi tidak sesuai.');
                } else {
                    showLoginError(error.message || 'Gagal masuk. Periksa koneksi Anda.');
                }
                return;
            }
            if (!data?.session || !data?.user) {
                showLoginError('Sesi tidak dapat dibuat. Coba lagi.');
                return;
            }
            els['login-password'].value = '';
            showToast('Berhasil masuk ke brankas', 'success');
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
        if (!supabaseClient) { showLoginView(); return; }
        try {
            await supabaseClient.auth.signOut();
            showToast('Anda telah keluar dari brankas', 'info');
        } catch {
            showToast('Sesi lokal ditutup', 'info');
        } finally {
            showLoginView();
        }
    }
    async function loadDocuments() {
        if (!supabaseClient || !state.user) return;
        els['docs-loading']?.classList.remove('hidden');
        els['docs-grid']?.classList.add('hidden');
        els['docs-empty-state']?.classList.add('hidden');
        els['docs-no-results']?.classList.add('hidden');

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
            showToast('Gagal memuat daftar dokumen.', 'error');
            state.documents = [];
            renderCategoryFilters();
            renderDocumentGrid();
        } finally {
            els['docs-loading']?.classList.add('hidden');
        }
    }

    function getFilteredDocuments() {
        const q = state.searchQuery.trim().toLowerCase();
        return state.documents.filter((doc) => {
            const matchCat = state.activeCategory === 'Semua' || doc.category === state.activeCategory;
            if (!matchCat) return false;
            if (!q) return true;

            const { cleanNotes } = parseDocNotesAndIcon(doc.notes);
            const parts = [doc.title || '', doc.category || '', doc.owner_label || '', cleanNotes, doc.doc_type || '', doc.file_name || ''];
            if (Array.isArray(doc.text_fields)) {
                doc.text_fields.forEach((f) => {
                    if (f && typeof f === 'object') parts.push(f.label || '', f.value || '');
                });
            }
            return parts.join(' ').toLowerCase().includes(q);
        });
    }

    function renderCategoryFilters() {
        const counts = { Semua: state.documents.length };
        state.documents.forEach((d) => {
            const cat = d.category || 'Lainnya';
            counts[cat] = (counts[cat] || 0) + 1;
        });

        const availableCats = ['Semua', ...CATEGORIES.filter((c) => counts[c] > 0)];
        Object.keys(counts).forEach((c) => {
            if (c !== 'Semua' && !availableCats.includes(c)) availableCats.push(c);
        });

        if (state.activeCategory !== 'Semua' && !availableCats.includes(state.activeCategory)) {
            state.activeCategory = 'Semua';
        }

        els['category-filters'].innerHTML = availableCats.map((cat) => {
            const isActive = state.activeCategory === cat;
            return `<button type="button" role="tab" aria-selected="${isActive}" data-category="${escapeHtml(cat)}" class="cat-filter-btn shrink-0 h-8 px-3.5 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 transition ${isActive ? 'vault-pill-active shadow-sm' : 'vault-pill-inactive'}"><span>${escapeHtml(cat)}</span><span class="text-[10px] opacity-80">${counts[cat] || 0}</span></button>`;
        }).join('');
    }

    function renderDocumentGrid() {
        const total = state.documents.length;
        const filtered = getFilteredDocuments();

        if (els['footer-doc-count']) els['footer-doc-count'].textContent = `${total} dokumen tersimpan`;
        if (els['vault-summary-text']) {
            els['vault-summary-text'].textContent = total === 0
                ? 'Belum ada dokumen tersimpan. Tambahkan dokumen pertama Anda.'
                : `${total} dokumen siap pakai — klik kartu untuk membuka, edit, atau mengunduh.`;
        }

        if (total === 0) {
            els['docs-grid']?.classList.add('hidden');
            els['docs-no-results']?.classList.add('hidden');
            els['docs-empty-state']?.classList.remove('hidden');
            refreshIcons();
            return;
        }
        els['docs-empty-state']?.classList.add('hidden');

        if (filtered.length === 0) {
            els['docs-grid']?.classList.add('hidden');
            els['docs-no-results']?.classList.remove('hidden');
            refreshIcons();
            return;
        }
        els['docs-no-results']?.classList.add('hidden');
        els['docs-grid']?.classList.remove('hidden');

        els['docs-grid'].innerHTML = filtered.map((doc) => {
            const typeInfo = getDocTypeInfo(doc);
            const catClass = getCategoryClass(doc.category);
            const ownerHtml = doc.owner_label
                ? `<span class="inline-flex items-center gap-1 text-xs vault-text-secondary truncate"><i data-lucide="user" class="w-3 h-3 opacity-70 shrink-0"></i>${escapeHtml(doc.owner_label)}</span>`
                : `<span class="text-xs vault-text-muted">${escapeHtml(formatDateID(doc.created_at))}</span>`;

            let snippetHtml = '';
            if (doc.doc_type === 'text' && Array.isArray(doc.text_fields) && doc.text_fields.length > 0) {
                const first = doc.text_fields.find((f) => f && f.value) || doc.text_fields[0];
                if (first && first.value) {
                    const masked = isSensitiveSecretLabel(first.label) ? '••••••••' : String(first.value);
                    snippetHtml = `<p class="mt-2.5 text-[11px] vault-text-secondary truncate font-mono-num vault-snippet-box rounded-lg px-2.5 py-1.5"><span class="font-sans font-semibold">${escapeHtml(first.label)}:</span> ${escapeHtml(masked)}</p>`;
                }
            }

            return `<button type="button" data-doc-id="${escapeHtml(doc.id)}" class="doc-quick-card group w-full text-left rounded-2xl p-4 flex flex-col justify-between min-h-[138px]"><div><div class="flex items-start justify-between gap-2.5"><div class="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${typeInfo.iconBg}"><i data-lucide="${escapeHtml(typeInfo.icon)}" class="w-5 h-5 stroke-[1.85]"></i></div><span class="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider vault-type-badge">${typeInfo.badge}</span></div><h2 class="mt-3 text-[15px] font-bold tracking-tight vault-text-main leading-snug line-clamp-2 transition">${escapeHtml(doc.title)}</h2>${snippetHtml}</div><div class="mt-3.5 pt-2.5 border-t vault-card-divider flex items-center justify-between gap-2"><div class="flex items-center gap-2 min-w-0"><span class="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold shrink-0 ${catClass}">${escapeHtml(doc.category || 'Lainnya')}</span>${ownerHtml}</div><i data-lucide="arrow-up-right" class="card-arrow w-4 h-4 shrink-0"></i></div></button>`;
        }).join('');

        refreshIcons();
    }
    function buildStructuredCardHTML(doc, { forExport = false, compact = false } = {}) {
        const title = doc.title || 'Dokumen Keluarga';
        const category = doc.category || 'Kependudukan';
        const owner = doc.owner_label || '';
        const { cleanNotes } = parseDocNotesAndIcon(doc.notes);
        const typeInfo = getDocTypeInfo(doc);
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
                    ? `<button type="button" data-html2canvas-ignore="true" data-secret-visible="false" data-secret-value="${escapeHtml(field.value)}" class="toggle-secret-btn shrink-0 h-7 w-7 rounded-lg bg-white border border-slate-200 hover:border-orange-500 text-slate-600 inline-flex items-center justify-center transition" title="Tampilkan"><i data-lucide="eye" class="w-3.5 h-3.5"></i></button>`
                    : '';

                const copyBtn = (!forExport && !compact && field.value)
                    ? `<button type="button" data-html2canvas-ignore="true" data-copy-value="${escapeHtml(field.value)}" data-copy-label="${escapeHtml(label)}" class="copy-field-btn shrink-0 h-7 px-2 rounded-lg bg-white border border-slate-200 hover:border-orange-500 text-[11px] font-medium text-slate-700 inline-flex items-center gap-1 transition" title="Salin"><i data-lucide="copy" class="w-3 h-3"></i><span>Salin</span></button>`
                    : '';

                const actionsGroup = (revealBtn || copyBtn) ? `<div class="shrink-0 flex items-center gap-1.5">${revealBtn}${copyBtn}</div>` : '';

                return `<div class="structured-field-row rounded-xl ${compact ? 'px-3 py-2' : forExport ? 'px-4 py-3.5' : 'px-3.5 py-3'} ${spanFull} flex items-center justify-between gap-3"><div class="min-w-0"><span class="block ${compact ? 'text-[9px]' : 'text-[10px]'} font-semibold uppercase tracking-wider text-slate-500">${escapeHtml(label)}</span><span class="field-value-text block mt-0.5 ${isMono ? 'font-mono-num tracking-wide' : 'font-sans'} ${compact ? 'text-xs' : forExport ? 'text-[17px]' : 'text-sm sm:text-[15px]'} font-semibold text-slate-900 break-words">${escapeHtml(displayValue)}</span></div>${actionsGroup}</div>`;
            }).join('')
            : `<div class="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">Belum ada baris data diisi.</div>`;

        const notesHtml = cleanNotes && !compact
            ? `<div class="mt-4 pt-3.5 border-t border-slate-200"><span class="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">Catatan</span><p class="text-xs ${forExport ? 'text-[13px]' : ''} text-slate-600 leading-relaxed whitespace-pre-wrap">${escapeHtml(cleanNotes)}</p></div>`
            : '';

        return `<div class="structured-doc-card rounded-2xl w-full ${forExport ? 'w-[760px] max-w-none' : 'max-w-[680px]'} mx-auto ${paddingClass}"><div class="flex items-start justify-between gap-4 pb-4 border-b border-slate-200"><div class="flex items-center gap-3 min-w-0"><div class="structured-doc-card-seal ${compact ? 'w-9 h-9 rounded-lg' : forExport ? 'w-12 h-12 rounded-xl' : 'w-11 h-11 rounded-xl'} flex items-center justify-center shrink-0"><i data-lucide="${escapeHtml(typeInfo.icon)}" class="${compact ? 'w-4 h-4' : 'w-5 h-5'}"></i></div><div class="min-w-0"><span class="block ${compact ? 'text-[9px]' : 'text-[10px]'} font-semibold uppercase tracking-[0.14em] text-slate-500">Arsip Brankas Keluarga</span><h3 class="${titleSize} font-bold tracking-tight text-slate-900 leading-tight mt-0.5 break-words">${escapeHtml(title)}</h3></div></div><div class="text-right shrink-0 flex flex-col items-end gap-1"><span class="inline-flex items-center px-2 py-0.5 rounded-md ${compact ? 'text-[9px]' : 'text-[10px]'} font-semibold ${catClass}">${escapeHtml(category)}</span>${owner ? `<span class="${compact ? 'text-[10px]' : 'text-xs'} font-medium text-slate-600">${escapeHtml(owner)}</span>` : ''}</div></div><div class="mt-4 grid ${fieldGridCols} gap-2.5">${rowsHtml}</div>${notesHtml}<div class="mt-5 pt-3 border-t border-slate-200/80 flex items-center justify-between gap-2 ${compact ? 'text-[9px]' : 'text-[10px]'} text-slate-500"><span>Brankas Dokumen Keluarga • Dokumen Terstruktur</span><span class="font-mono-num">${escapeHtml(formatDateID(doc.updated_at || doc.created_at || new Date().toISOString()))}</span></div></div>`;
    }
    function cleanupPreviewResources() {
        if (state.preview.renderTask) { try { state.preview.renderTask.cancel(); } catch {} state.preview.renderTask = null; }
        if (state.preview.pdfDoc) { try { state.preview.pdfDoc.destroy(); } catch {} state.preview.pdfDoc = null; }
        if (state.preview.objectUrl) { URL.revokeObjectURL(state.preview.objectUrl); state.preview.objectUrl = null; }
        state.preview.rawBlob = null;
        state.preview.signedUrl = null;
        state.preview.doc = null;
        state.preview.pdfPage = 1;
        state.preview.pdfTotalPages = 0;
        state.preview.pdfScale = 1.35;
        state.preview.imageFitMode = 'fit';
        if (els['preview-body']) els['preview-body'].innerHTML = '';
        els['preview-toolbar']?.classList.add('hidden');
        if (els['preview-toolbar-left']) els['preview-toolbar-left'].innerHTML = '';
        if (els['preview-toolbar-right']) els['preview-toolbar-right'].innerHTML = '';
        els['delete-confirm-group']?.classList.add('hidden');
        els['delete-doc-btn']?.classList.remove('hidden');
    }

    function closePreviewModal() {
        state.preview.openRequestId += 1;
        els['preview-modal']?.classList.add('hidden');
        document.body.classList.remove('overflow-hidden');
        cleanupPreviewResources();
    }

    function setDownloadButtonsDisabled(disabled) {
        if (els['download-jpg-btn']) els['download-jpg-btn'].disabled = disabled;
        if (els['download-pdf-btn']) els['download-pdf-btn'].disabled = disabled;
    }

    async function fetchSignedFileBlob(filePath) {
        const { data, error } = await supabaseClient.storage.from(STORAGE_BUCKET).createSignedUrl(filePath, SIGNED_URL_EXPIRES_IN);
        if (error || !data?.signedUrl) throw new Error(error?.message || 'Gagal membuat Signed URL.');
        const resp = await fetch(data.signedUrl, { cache: 'no-store' });
        if (!resp.ok) throw new Error(`Gagal mengunduh file privat (HTTP ${resp.status}).`);
        return { signedUrl: data.signedUrl, blob: await resp.blob() };
    }

    async function openPreviewModal(docId) {
        const doc = state.documents.find((d) => String(d.id) === String(docId));
        if (!doc) return;
        cleanupPreviewResources();
        state.preview.doc = doc;
        const requestId = ++state.preview.openRequestId;

        const typeInfo = getDocTypeInfo(doc);
        els['preview-modal-title'].textContent = doc.title;
        els['preview-type-badge'].textContent = typeInfo.badge;

        const metaParts = [escapeHtml(doc.category || 'Lainnya')];
        if (doc.owner_label) metaParts.push(`Pemilik: ${escapeHtml(doc.owner_label)}`);
        if (doc.file_size) metaParts.push(escapeHtml(formatBytes(doc.file_size)));
        metaParts.push(escapeHtml(formatDateID(doc.created_at)));
        els['preview-meta'].innerHTML = metaParts.join(' <span class="opacity-40">•</span> ');

        const { cleanNotes } = parseDocNotesAndIcon(doc.notes);
        if (cleanNotes && doc.doc_type !== 'text') {
            els['preview-notes-text'].textContent = cleanNotes;
            els['preview-notes-bar'].classList.remove('hidden');
        } else {
            els['preview-notes-bar'].classList.add('hidden');
        }

        els['preview-modal'].classList.remove('hidden');
        document.body.classList.add('overflow-hidden');
        refreshIcons();

        if (doc.doc_type === 'text') {
            renderTextPreview(doc);
            setDownloadButtonsDisabled(false);
            return;
        }

        setDownloadButtonsDisabled(true);
        els['preview-body'].innerHTML = `<div class="my-auto py-16 flex flex-col items-center gap-3 vault-text-secondary"><span class="w-7 h-7 border-2 border-slate-300 border-t-orange-500 rounded-full animate-spin"></span><span class="text-sm font-medium">Membuka dokumen aman via Signed URL...</span></div>`;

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
                if (requestId === state.preview.openRequestId) setDownloadButtonsDisabled(false);
            }
        } catch (err) {
            if (requestId !== state.preview.openRequestId) return;
            els['preview-body'].innerHTML = `<div class="my-auto max-w-md rounded-2xl bg-white border border-red-200 p-6 text-center shadow-sm"><h3 class="text-sm font-semibold text-slate-900">Gagal memuat dokumen</h3><p class="mt-1 text-xs text-slate-600">${escapeHtml(err.message)}</p></div>`;
        }
    }

    function renderTextPreview(doc) {
        const fields = Array.isArray(doc.text_fields) ? doc.text_fields.filter((f) => f && f.value) : [];
        els['preview-body'].innerHTML = `<div class="w-full py-2 flex items-start justify-center"><div id="preview-text-card-target" class="w-full flex justify-center">${buildStructuredCardHTML(doc)}</div></div>`;
        if (fields.length > 0) {
            els['preview-toolbar'].classList.remove('hidden');
            els['preview-toolbar-left'].innerHTML = `<span class="vault-text-secondary font-medium">Klik <strong>Salin</strong> untuk menyalin cepat.</span>`;
            els['preview-toolbar-right'].innerHTML = `<button type="button" id="copy-all-fields-btn" class="h-7 px-2.5 rounded-lg vault-btn-outline text-xs font-semibold inline-flex items-center gap-1.5 transition"><i data-lucide="copy-check" class="w-3.5 h-3.5"></i><span>Salin Semua</span></button>`;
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
        els['preview-body'].innerHTML = `<img id="preview-image-el" src="${escapeHtml(objectUrl)}" alt="${escapeHtml(doc.title)}" class="rounded-xl shadow-md bg-white max-w-full max-h-[68vh] object-contain transition-all">`;
        els['preview-toolbar'].classList.remove('hidden');
        els['preview-toolbar-left'].innerHTML = `<span class="vault-text-secondary">Pratinjau gambar</span>`;
        els['preview-toolbar-right'].innerHTML = `<button type="button" id="img-zoom-toggle-btn" class="h-7 px-2.5 rounded-lg vault-btn-outline text-xs font-semibold inline-flex items-center gap-1.5 transition"><i data-lucide="zoom-in" class="w-3.5 h-3.5"></i><span>Ukuran Asli</span></button>`;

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
        if (!window.pdfjsLib) throw new Error('Library PDF.js gagal dimuat.');
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cloudflare.com';

        const arrayBuffer = await blob.arrayBuffer();
        const pdfDoc = await window.pdfjsLib.getDocument({ data: arrayBuffer.slice(0) }).promise;
        if (requestId !== state.preview.openRequestId) { try { pdfDoc.destroy(); } catch {} return; }

        state.preview.pdfDoc = pdfDoc;
        state.preview.pdfPage = 1;
        state.preview.pdfTotalPages = pdfDoc.numPages;

        els['preview-body'].innerHTML = `<div class="w-full flex flex-col items-center"><canvas id="preview-pdf-canvas" class="pdf-page-canvas"></canvas></div>`;
        els['preview-toolbar'].classList.remove('hidden');
        els['preview-toolbar-left'].innerHTML = `<button type="button" id="pdf-prev-btn" class="h-7 w-7 rounded-lg vault-btn-outline flex items-center justify-center disabled:opacity-40"><i data-lucide="chevron-left" class="w-4 h-4"></i></button><span id="pdf-page-indicator" class="font-mono-num text-xs font-semibold vault-text-main min-w-[78px] text-center">1 / ${pdfDoc.numPages}</span><button type="button" id="pdf-next-btn" class="h-7 w-7 rounded-lg vault-btn-outline flex items-center justify-center disabled:opacity-40"><i data-lucide="chevron-right" class="w-4 h-4"></i></button>`;
        els['preview-toolbar-right'].innerHTML = `<button type="button" id="pdf-zoom-out-btn" class="h-7 w-7 rounded-lg vault-btn-outline flex items-center justify-center"><i data-lucide="minus" class="w-3.5 h-3.5"></i></button><span id="pdf-zoom-label" class="font-mono-num text-[11px] font-medium vault-text-secondary min-w-[42px] text-center">135%</span><button type="button" id="pdf-zoom-in-btn" class="h-7 w-7 rounded-lg vault-btn-outline flex items-center justify-center"><i data-lucide="plus" class="w-3.5 h-3.5"></i></button>`;

        document.getElementById('pdf-prev-btn')?.addEventListener('click', () => { if (state.preview.pdfPage > 1) { state.preview.pdfPage -= 1; drawCurrentPdfPage(); } });
        document.getElementById('pdf-next-btn')?.addEventListener('click', () => { if (state.preview.pdfPage < state.preview.pdfTotalPages) { state.preview.pdfPage += 1; drawCurrentPdfPage(); } });
        document.getElementById('pdf-zoom-out-btn')?.addEventListener('click', () => { state.preview.pdfScale = Math.max(0.75, +(state.preview.pdfScale - 0.2).toFixed(2)); drawCurrentPdfPage(); });
        document.getElementById('pdf-zoom-in-btn')?.addEventListener('click', () => { state.preview.pdfScale = Math.min(2.6, +(state.preview.pdfScale + 0.2).toFixed(2)); drawCurrentPdfPage(); });

        refreshIcons();
        await drawCurrentPdfPage();
    }

    async function drawCurrentPdfPage() {
        const pdfDoc = state.preview.pdfDoc;
        const canvas = document.getElementById('preview-pdf-canvas');
        if (!pdfDoc || !canvas) return;
        if (state.preview.renderTask) { try { state.preview.renderTask.cancel(); } catch {} state.preview.renderTask = null; }

        const pageNum = state.preview.pdfPage;
        const page = await pdfDoc.getPage(pageNum);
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
        try { await task.promise; } catch (err) { if (err?.name !== 'RenderingCancelledException') throw err; } finally { if (state.preview.renderTask === task) state.preview.renderTask = null; }

        const pageIndicator = document.getElementById('pdf-page-indicator');
        const zoomLabel = document.getElementById('pdf-zoom-label');
        const prevBtn = document.getElementById('pdf-prev-btn');
        const nextBtn = document.getElementById('pdf-next-btn');
        if (pageIndicator) pageIndicator.textContent = `${pageNum} / ${state.preview.pdfTotalPages}`;
        if (zoomLabel) zoomLabel.textContent = `${Math.round(state.preview.pdfScale * 100)}%`;
        if (prevBtn) prevBtn.disabled = pageNum <= 1;
        if (nextBtn) nextBtn.disabled = pageNum >= state.preview.pdfTotalPages;
    }

    function loadImageFromObjectUrl(src) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error('Gagal membaca data gambar.'));
            img.src = src;
        });
    }

    async function renderTextCardToHdCanvas(doc) {
        if (!window.html2canvas) throw new Error('Library html2canvas belum siap.');
        if (document.fonts?.ready) await document.fonts.ready;
        const staging = els['export-staging'];
        staging.innerHTML = `<div style="padding: 20px; background: #ffffff; display: inline-block;">${buildStructuredCardHTML(doc, { forExport: true, compact: false })}</div>`;
        const target = staging.firstElementChild;
        try {
            return await window.html2canvas(target, { scale: 3, backgroundColor: '#ffffff', useCORS: true, logging: false, windowWidth: 900 });
        } finally {
            staging.innerHTML = '';
        }
    }

    async function renderImageBlobToHdCanvas(objectUrl) {
        const img = await loadImageFromObjectUrl(objectUrl);
        let targetW = img.naturalWidth || 1200;
        let targetH = img.naturalHeight || 900;
        if (targetW < 1400 && targetH < 1400) {
            const upscale = Math.min(2.2, 1800 / Math.max(targetW, targetH));
            targetW = Math.round(targetW * upscale);
            targetH = Math.round(targetH * upscale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);
        return canvas;
    }

    async function renderPdfPageToHdCanvas(pageNum) {
        const pdfDoc = state.preview.pdfDoc;
        if (!pdfDoc) throw new Error('Dokumen PDF belum termuat.');
        const page = await pdfDoc.getPage(pageNum);
        const baseViewport = page.getViewport({ scale: 1 });
        let scale = 3.0;
        const maxSide = Math.max(baseViewport.width, baseViewport.height);
        if (maxSide * scale > 3800) scale = 3800 / maxSide;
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
        btn.innerHTML = `<span>Memproses JPG...</span>`;
        try {
            const baseName = slugifyFilename(doc.title);
            let canvas;
            let filename = `${baseName}-HD.jpg`;
            if (doc.doc_type === 'text') canvas = await renderTextCardToHdCanvas(doc);
            else if (doc.doc_type === 'image') canvas = await renderImageBlobToHdCanvas(state.preview.objectUrl);
            else if (doc.doc_type === 'pdf') {
                const pageNum = state.preview.pdfPage || 1;
                canvas = await renderPdfPageToHdCanvas(pageNum);
                if (state.preview.pdfTotalPages > 1) filename = `${baseName}-hal-${pageNum}-HD.jpg`;
            }
            triggerDownloadDataUrl(canvas.toDataURL('image/jpeg', 0.96), filename);
            showToast(`Berhasil mengunduh ${filename}`, 'success');
        } catch (err) {
            showToast(err.message || 'Gagal mengunduh JPG.', 'error');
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
        btn.innerHTML = `<span>Memproses PDF...</span>`;
        try {
            const baseName = slugifyFilename(doc.title);
            const filename = `${baseName}.pdf`;
            if (doc.doc_type === 'pdf' && state.preview.rawBlob) {
                triggerDownloadBlob(state.preview.rawBlob, filename);
                showToast(`Berhasil mengunduh ${filename}`, 'success');
                return;
            }
            if (!window.jspdf?.jsPDF) throw new Error('Library jsPDF belum siap.');
            const { jsPDF } = window.jspdf;
            const canvas = doc.doc_type === 'text'
                ? await renderTextCardToHdCanvas(doc)
                : await renderImageBlobToHdCanvas(state.preview.objectUrl);

            const imgData = canvas.toDataURL('image/jpeg', 0.95);
            const orientation = canvas.width > canvas.height * 1.05 ? 'landscape' : 'portrait';
            const pdf = new jsPDF({ orientation, unit: 'mm', format: 'a4', compress: true });
            const pageW = pdf.internal.pageSize.getWidth();
            const pageH = pdf.internal.pageSize.getHeight();
            const margin = doc.doc_type === 'text' ? 14 : 10;
            const ratio = Math.min((pageW - margin * 2) / canvas.width, (pageH - margin * 2) / canvas.height);
            const drawW = canvas.width * ratio;
            const drawH = canvas.height * ratio;
            pdf.addImage(imgData, 'JPEG', (pageW - drawW) / 2, (pageH - drawH) / 2, drawW, drawH, undefined, 'FAST');
            pdf.save(filename);
            showToast(`Berhasil mengunduh ${filename}`, 'success');
        } catch (err) {
            showToast(err.message || 'Gagal mengunduh PDF.', 'error');
        } finally {
            btn.disabled = false;
            btn.innerHTML = originalHtml;
            refreshIcons();
        }
    }

    async function handleDeleteDocument() {
        const doc = state.preview.doc;
        if (!doc || !supabaseClient) return;
        const confirmBtn = els['confirm-delete-btn'];
        confirmBtn.disabled = true;
        confirmBtn.textContent = 'Menghapus...';
        try {
            const { error: dbError } = await supabaseClient.from('documents').delete().eq('id', doc.id);
            if (dbError) throw dbError;
            if (doc.file_path) {
                await supabaseClient.storage.from(STORAGE_BUCKET).remove([doc.file_path]).catch(() => {});
            }
            state.documents = state.documents.filter((d) => String(d.id) !== String(doc.id));
            closePreviewModal();
            renderCategoryFilters();
            renderDocumentGrid();
            showToast('Dokumen berhasil dihapus', 'success');
        } catch (err) {
            showToast(err.message || 'Gagal menghapus dokumen.', 'error');
        } finally {
            confirmBtn.disabled = false;
            confirmBtn.textContent = 'Ya, Hapus';
        }
    }

    function renderIconPicker() {
        if (!els['icon-picker-grid']) return;
        els['icon-picker-grid'].innerHTML = AVAILABLE_ICONS.map((item) => {
            const isSelected = state.selectedIcon === item.id;
            const activeClass = isSelected ? 'icon-choice-active' : 'icon-choice-default';
            return `<button type="button" data-icon-id="${escapeHtml(item.id)}" class="icon-choice-btn p-2 rounded-xl border flex flex-col items-center justify-center gap-1 text-[10px] transition ${activeClass}"><i data-lucide="${escapeHtml(item.icon)}" class="w-4 h-4"></i><span class="truncate w-full text-center">${escapeHtml(item.label)}</span></button>`;
        }).join('');
        refreshIcons();
    }

    function showAddFormError(msg) {
        if (els['add-form-error-text']) els['add-form-error-text'].textContent = msg;
        els['add-form-error']?.classList.remove('hidden');
    }

    function hideAddFormError() {
        els['add-form-error']?.classList.add('hidden');
    }

    function clearSelectedImage() {
        if (state.selectedImagePreviewUrl) { URL.revokeObjectURL(state.selectedImagePreviewUrl); state.selectedImagePreviewUrl = null; }
        state.selectedImageFile = null;
        if (els['image-file-input']) els['image-file-input'].value = '';
        els['image-drop-preview']?.classList.add('hidden');
        els['image-drop-placeholder']?.classList.remove('hidden');
    }

    function clearSelectedPdf() {
        state.selectedPdfFile = null;
        if (els['pdf-file-input']) els['pdf-file-input'].value = '';
        els['pdf-drop-preview']?.classList.add('hidden');
        els['pdf-drop-placeholder']?.classList.remove('hidden');
    }

    function setAddMode(mode) {
        state.addMode = mode;
        hideAddFormError();
        document.querySelectorAll('.mode-tab-btn').forEach((btn) => {
            const isActive = btn.dataset.mode === mode;
            btn.classList.toggle('mode-tab-active', isActive);
            btn.classList.toggle('mode-tab-inactive', !isActive);
        });
        const isEditingFileDoc = Boolean(state.editingDoc && state.editingDoc.doc_type !== 'text');
        els['panel-mode-image']?.classList.toggle('hidden', mode !== 'image' || isEditingFileDoc);
        els['panel-mode-pdf']?.classList.toggle('hidden', mode !== 'pdf' || isEditingFileDoc);
        els['panel-mode-text']?.classList.toggle('hidden', mode !== 'text');
        if (mode === 'text') {
            renderTextFieldsEditor();
            updateLiveTextCardPreview();
        }
        refreshIcons();
    }

    function openAddModal() {
        state.editingDoc = null;
        state.selectedIcon = '';
        hideAddFormError();
        els['add-doc-form'].reset();
        clearSelectedImage();
        clearSelectedPdf();

        if (els['add-modal-title']) els['add-modal-title'].textContent = 'Tambah Dokumen Baru';
        if (els['add-modal-subtitle']) els['add-modal-subtitle'].textContent = 'File disimpan aman ke Private Storage Supabase.';
        if (els['save-doc-btn-text']) els['save-doc-btn-text'].textContent = 'Simpan Dokumen';
        els['mode-selector-wrapper']?.classList.remove('hidden');

        state.textRows = [
            { label: 'NIK / Nomor Dokumen', value: '' },
            { label: 'Nama Lengkap', value: '' },
        ];
        renderIconPicker();
        setAddMode('image');
        els['add-modal'].classList.remove('hidden');
        document.body.classList.add('overflow-hidden');
        setTimeout(() => els['doc-title'].focus(), 100);
    }

    function openEditModal(doc) {
        if (!doc) return;
        closePreviewModal();
        state.editingDoc = doc;
        const { icon, cleanNotes } = parseDocNotesAndIcon(doc.notes);
        state.selectedIcon = doc.icon_name || icon || '';

        hideAddFormError();
        els['add-doc-form'].reset();
        clearSelectedImage();
        clearSelectedPdf();

        if (els['add-modal-title']) els['add-modal-title'].textContent = 'Edit Dokumen';
        if (els['add-modal-subtitle']) els['add-modal-subtitle'].textContent = 'Perbarui judul, kategori, ikon, atau isi catatan.';
        if (els['save-doc-btn-text']) els['save-doc-btn-text'].textContent = 'Simpan Perubahan';
        els['mode-selector-wrapper']?.classList.add('hidden');

        els['doc-title'].value = doc.title || '';
        els['doc-category'].value = doc.category || 'Lainnya';
        els['doc-owner'].value = doc.owner_label || '';
        els['doc-notes'].value = cleanNotes || '';

        if (doc.doc_type === 'text' && Array.isArray(doc.text_fields) && doc.text_fields.length > 0) {
            state.textRows = doc.text_fields.map((f) => ({ label: f.label || '', value: f.value || '' }));
        } else {
            state.textRows = [{ label: 'Nomor Dokumen', value: '' }];
        }

        renderIconPicker();
        setAddMode(doc.doc_type || 'text');
        els['add-modal'].classList.remove('hidden');
        document.body.classList.add('overflow-hidden');
        setTimeout(() => els['doc-title'].focus(), 100);
    }
    function closeAddModal() {
        state.editingDoc = null;
        els['add-modal']?.classList.add('hidden');
        document.body.classList.remove('overflow-hidden');
        clearSelectedImage();
        clearSelectedPdf();
    }

    function handleImageFileSelected(file) {
        hideAddFormError();
        if (!file) return;
        const validTypes = ['image/jpeg', 'image/png'];
        if (!validTypes.includes(file.type) && !/\.(jpe?g|png)$/i.test(file.name)) {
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
        if (!els['doc-title'].value.trim()) {
            els['doc-title'].value = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
        }
    }

    function handlePdfFileSelected(file) {
        hideAddFormError();
        if (!file) return;
        if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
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
        if (!els['text-fields-container']) return;
        els['text-fields-container'].innerHTML = state.textRows.map((row, idx) => `
            <div class="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center" data-row-index="${idx}">
                <input type="text" data-field-part="label" data-index="${idx}" value="${escapeHtml(row.label)}" placeholder="Label (misal: NIK)" maxlength="50" class="text-row-input sm:w-[38%] h-10 px-3 rounded-xl vault-input text-xs sm:text-sm font-medium">
                <div class="flex-1 flex items-center gap-1.5">
                    <input type="text" data-field-part="value" data-index="${idx}" value="${escapeHtml(row.value)}" placeholder="Isi nilai (misal: 3201...)" maxlength="160" class="text-row-input flex-1 h-10 px-3 rounded-xl vault-input text-xs sm:text-sm font-mono-num">
                    <button type="button" data-remove-index="${idx}" class="remove-text-row-btn h-10 w-10 shrink-0 rounded-xl vault-btn-outline hover:text-red-600 flex items-center justify-center transition ${state.textRows.length <= 1 ? 'opacity-40 pointer-events-none' : ''}">
                        <i data-lucide="x" class="w-4 h-4"></i>
                    </button>
                </div>
            </div>
        `).join('');
        refreshIcons();
    }

    function updateLiveTextCardPreview() {
        if (!els['live-text-card-preview']) return;
        const mockDoc = {
            title: els['doc-title'].value.trim() || 'Contoh Kartu Dokumen',
            category: els['doc-category'].value || 'Kependudukan',
            owner_label: els['doc-owner'].value.trim(),
            text_fields: state.textRows,
            notes: serializeNotesWithIcon(els['doc-notes'].value.trim(), state.selectedIcon),
            created_at: new Date().toISOString(),
        };
        els['live-text-card-preview'].innerHTML = buildStructuredCardHTML(mockDoc, { forExport: false, compact: true });
        refreshIcons();
    }

    function applyTextTemplate(templateKey) {
        const tpl = TEXT_TEMPLATES[templateKey];
        if (!tpl) return;
        if (!els['doc-title'].value.trim()) els['doc-title'].value = tpl.title;
        els['doc-category'].value = tpl.category;
        if (tpl.icon && !state.selectedIcon) {
            state.selectedIcon = tpl.icon;
            renderIconPicker();
        }
        state.textRows = tpl.fields.map((f) => ({ label: f.label, value: f.value }));
        renderTextFieldsEditor();
        updateLiveTextCardPreview();
    }
    async function handleAddFormSubmit(event) {
        event.preventDefault();
        hideAddFormError();
        if (!supabaseClient || !state.user) { showAddFormError('Sesi login tidak ditemukan.'); return; }

        const title = els['doc-title'].value.trim();
        const category = els['doc-category'].value || 'Lainnya';
        const ownerLabel = els['doc-owner'].value.trim() || null;
        const notesWithIcon = serializeNotesWithIcon(els['doc-notes'].value.trim(), state.selectedIcon);
        const mode = state.addMode;

        if (!title) { showAddFormError('Nama dokumen wajib diisi.'); els['doc-title'].focus(); return; }

        let textFieldsPayload = [];
        if (mode === 'text') {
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

        if (state.editingDoc) {
            saveText.textContent = 'Menyimpan perubahan...';
            try {
                const updatePayload = {
                    title, category, owner_label: ownerLabel, notes: notesWithIcon,
                    ...(mode === 'text' ? { text_fields: textFieldsPayload } : {}),
                };
                const { data: updated, error: updateError } = await supabaseClient
                    .from('documents').update(updatePayload).eq('id', state.editingDoc.id).select().single();
                if (updateError) throw updateError;

                state.documents = state.documents.map((d) => String(d.id) === String(updated.id) ? updated : d);
                closeAddModal();
                renderCategoryFilters();
                renderDocumentGrid();
                showToast(`"${title}" berhasil diperbarui`, 'success');
            } catch (err) {
                showAddFormError(err.message || 'Gagal memperbarui dokumen.');
            } finally {
                saveBtn.disabled = false;
                saveText.textContent = 'Simpan Perubahan';
            }
            return;
        }

        let fileToUpload = null;
        if (mode === 'image') {
            if (!state.selectedImageFile) { showAddFormError('Pilih file gambar (JPG/PNG).'); saveBtn.disabled = false; return; }
            fileToUpload = state.selectedImageFile;
        } else if (mode === 'pdf') {
            if (!state.selectedPdfFile) { showAddFormError('Pilih file PDF.'); saveBtn.disabled = false; return; }
            fileToUpload = state.selectedPdfFile;
        }

        saveText.textContent = fileToUpload ? 'Mengunggah aman...' : 'Menyimpan...';
        let uploadedPath = null;

        try {
            let fileMeta = { file_path: null, file_name: null, file_size: null, mime_type: null };
            if (fileToUpload) {
                const rand = Math.random().toString(36).slice(2, 8);
                uploadedPath = `${state.user.id}/${Date.now()}-${rand}-${sanitizeStorageFileName(fileToUpload.name)}`;
                const contentType = fileToUpload.type || (mode === 'pdf' ? 'application/pdf' : 'image/jpeg');
                const { error: uploadError } = await supabaseClient.storage.from(STORAGE_BUCKET).upload(uploadedPath, fileToUpload, { cacheControl: '3600', upsert: false, contentType });
                if (uploadError) throw uploadError;
                fileMeta = { file_path: uploadedPath, file_name: fileToUpload.name, file_size: fileToUpload.size, mime_type: contentType };
            }

            const payload = {
                user_id: state.user.id, title, category, owner_label: ownerLabel,
                doc_type: mode, ...fileMeta, text_fields: textFieldsPayload, notes: notesWithIcon,
            };

            const { data: inserted, error: insertError } = await supabaseClient.from('documents').insert([payload]).select().single();
            if (insertError) throw insertError;

            state.documents.unshift(inserted);
            closeAddModal();
            state.activeCategory = 'Semua';
            renderCategoryFilters();
            renderDocumentGrid();
            showToast(`"${title}" berhasil disimpan ke brankas`, 'success');
        } catch (err) {
            if (uploadedPath) await supabaseClient.storage.from(STORAGE_BUCKET).remove([uploadedPath]).catch(() => {});
            showAddFormError(err.message || 'Gagal menyimpan dokumen.');
        } finally {
            saveBtn.disabled = false;
            saveText.textContent = 'Simpan Dokumen';
        }
    }

    function setupDropzone(dropzoneEl, inputEl, onFile) {
        if (!dropzoneEl || !inputEl) return;
        dropzoneEl.addEventListener('click', (e) => { if (!e.target.closest('button')) inputEl.click(); });
        inputEl.addEventListener('change', () => { if (inputEl.files?.[0]) onFile(inputEl.files[0]); });
        ['dragenter', 'dragover'].forEach((evt) => dropzoneEl.addEventListener(evt, (e) => { e.preventDefault(); dropzoneEl.classList.add('dropzone-active'); }));
        ['dragleave', 'drop'].forEach((evt) => dropzoneEl.addEventListener(evt, (e) => { e.preventDefault(); dropzoneEl.classList.remove('dropzone-active'); }));
        dropzoneEl.addEventListener('drop', (e) => { if (e.dataTransfer?.files?.[0]) onFile(e.dataTransfer.files[0]); });
    }
    function bindEvents() {
        els['theme-toggle-btn']?.addEventListener('click', (e) => { e.stopPropagation(); els['theme-popover']?.classList.toggle('hidden'); });
        document.addEventListener('click', (e) => {
            if (els['theme-popover'] && !els['theme-popover'].classList.contains('hidden')) {
                if (!e.target.closest('#theme-popover') && !e.target.closest('#theme-toggle-btn')) {
                    els['theme-popover'].classList.add('hidden');
                }
            }
        });
        els['mode-light-btn']?.addEventListener('click', () => applyTheme('light', null));
        els['mode-dark-btn']?.addEventListener('click', () => applyTheme('dark', null));
        document.querySelectorAll('.accent-swatch-btn').forEach((btn) => btn.addEventListener('click', () => applyTheme(null, btn.dataset.accent)));

        els['login-form']?.addEventListener('submit', handleLoginSubmit);
        els['toggle-password-btn']?.addEventListener('click', () => {
            const pwd = els['login-password'];
            const btn = els['toggle-password-btn'];
            const isHidden = pwd.type === 'password';
            pwd.type = isHidden ? 'text' : 'password';
            btn.innerHTML = `<i data-lucide="${isHidden ? 'eye-off' : 'eye'}" class="w-4 h-4"></i>`;
            refreshIcons();
        });

        els['logout-btn']?.addEventListener('click', handleLogout);
        els['open-add-modal-btn']?.addEventListener('click', openAddModal);
        els['empty-add-btn']?.addEventListener('click', openAddModal);
        els['refresh-docs-btn']?.addEventListener('click', () => { loadDocuments(); showToast('Daftar dokumen diperbarui', 'info'); });

        els['search-input']?.addEventListener('input', (e) => {
            state.searchQuery = e.target.value;
            els['clear-search-btn']?.classList.toggle('hidden', !state.searchQuery);
            renderDocumentGrid();
        });
        els['clear-search-btn']?.addEventListener('click', () => {
            state.searchQuery = '';
            els['search-input'].value = '';
            els['clear-search-btn']?.classList.add('hidden');
            renderDocumentGrid();
        });
        els['reset-filter-btn']?.addEventListener('click', () => {
            state.searchQuery = '';
            state.activeCategory = 'Semua';
            els['search-input'].value = '';
            els['clear-search-btn']?.classList.add('hidden');
            renderCategoryFilters();
            renderDocumentGrid();
        });

        els['category-filters']?.addEventListener('click', (e) => {
            const btn = e.target.closest('.cat-filter-btn');
            if (!btn) return;
            state.activeCategory = btn.dataset.category || 'Semua';
            renderCategoryFilters();
            renderDocumentGrid();
        });

        els['docs-grid']?.addEventListener('click', (e) => {
            const card = e.target.closest('[data-doc-id]');
            if (card) openPreviewModal(card.dataset.docId);
        });

        els['close-preview-btn']?.addEventListener('click', closePreviewModal);
        els['preview-backdrop']?.addEventListener('click', closePreviewModal);
        els['download-jpg-btn']?.addEventListener('click', handleDownloadJpgHd);
        els['download-pdf-btn']?.addEventListener('click', handleDownloadPdf);
        els['edit-doc-btn']?.addEventListener('click', () => { if (state.preview.doc) openEditModal(state.preview.doc); });

        els['preview-body']?.addEventListener('click', (e) => {
            const copyBtn = e.target.closest('.copy-field-btn');
            if (copyBtn) { copyToClipboard(copyBtn.dataset.copyValue || '', copyBtn.dataset.copyLabel || 'Data'); return; }
            const toggleBtn = e.target.closest('.toggle-secret-btn');
            if (toggleBtn) {
                const valueEl = toggleBtn.closest('.structured-field-row')?.querySelector('.field-value-text');
                if (!valueEl) return;
                const nextVisible = toggleBtn.dataset.secretVisible !== 'true';
                toggleBtn.dataset.secretVisible = nextVisible ? 'true' : 'false';
                valueEl.textContent = nextVisible ? (toggleBtn.dataset.secretValue || '') : '••••••••••••';
                toggleBtn.innerHTML = `<i data-lucide="${nextVisible ? 'eye-off' : 'eye'}" class="w-3.5 h-3.5"></i>`;
                refreshIcons();
            }
        });

        els['delete-doc-btn']?.addEventListener('click', () => { els['delete-doc-btn']?.classList.add('hidden'); els['delete-confirm-group']?.classList.remove('hidden'); });
        els['cancel-delete-btn']?.addEventListener('click', () => { els['delete-confirm-group']?.classList.add('hidden'); els['delete-doc-btn']?.classList.remove('hidden'); });
        els['confirm-delete-btn']?.addEventListener('click', handleDeleteDocument);

        els['close-add-btn']?.addEventListener('click', closeAddModal);
        els['cancel-add-btn']?.addEventListener('click', closeAddModal);
        els['add-backdrop']?.addEventListener('click', closeAddModal);
        els['add-doc-form']?.addEventListener('submit', handleAddFormSubmit);

        els['icon-picker-grid']?.addEventListener('click', (e) => {
            const btn = e.target.closest('.icon-choice-btn');
            if (!btn) return;
            state.selectedIcon = btn.dataset.iconId || '';
            renderIconPicker();
            if (state.addMode === 'text') updateLiveTextCardPreview();
        });

        document.querySelectorAll('.mode-tab-btn').forEach((btn) => btn.addEventListener('click', () => setAddMode(btn.dataset.mode)));
        setupDropzone(els['image-dropzone'], els['image-file-input'], handleImageFileSelected);
        setupDropzone(els['pdf-dropzone'], els['pdf-file-input'], handlePdfFileSelected);
        els['image-clear-btn']?.addEventListener('click', (e) => { e.stopPropagation(); clearSelectedImage(); });
        els['pdf-clear-btn']?.addEventListener('click', (e) => { e.stopPropagation(); clearSelectedPdf(); });
        document.querySelectorAll('.template-chip').forEach((chip) => chip.addEventListener('click', () => applyTextTemplate(chip.dataset.template)));

        els['add-text-field-btn']?.addEventListener('click', () => { state.textRows.push({ label: '', value: '' }); renderTextFieldsEditor(); updateLiveTextCardPreview(); });
        els['text-fields-container']?.addEventListener('input', (e) => {
            const input = e.target.closest('.text-row-input');
            if (!input) return;
            const idx = Number(input.dataset.index);
            const part = input.dataset.fieldPart;
            if (state.textRows[idx] && (part === 'label' || part === 'value')) { state.textRows[idx][part] = input.value; updateLiveTextCardPreview(); }
        });
        els['text-fields-container']?.addEventListener('click', (e) => {
            const btn = e.target.closest('.remove-text-row-btn');
            if (!btn || state.textRows.length <= 1) return;
            state.textRows.splice(Number(btn.dataset.removeIndex), 1);
            renderTextFieldsEditor();
            updateLiveTextCardPreview();
        });

        ['doc-title', 'doc-category', 'doc-owner', 'doc-notes'].forEach((id) => {
            els[id]?.addEventListener('input', () => { if (state.addMode === 'text') updateLiveTextCardPreview(); });
            els[id]?.addEventListener('change', () => { if (state.addMode === 'text') updateLiveTextCardPreview(); });
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (!els['preview-modal']?.classList.contains('hidden')) closePreviewModal();
                else if (!els['add-modal']?.classList.contains('hidden')) closeAddModal();
            }
        });
    }

    async function init() {
        cacheElements();
        applyTheme();
        bindEvents();
        refreshIcons();

        if (!isConfigValid()) {
            els['config-warning']?.classList.remove('hidden');
            if (els['login-submit-btn']) els['login-submit-btn'].disabled = true;
            showLoginView();
            return;
        }
        if (!window.supabase?.createClient) {
            showLoginView();
            showLoginError('SDK Supabase gagal dimuat.');
            return;
        }

        supabaseClient = window.supabase.createClient(CONFIG.SUPABASE_URL.trim(), CONFIG.SUPABASE_ANON_KEY.trim(), {
            auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
        });

        supabaseClient.auth.onAuthStateChange((event, session) => {
            if (event === 'SIGNED_OUT' || !session?.user) { showLoginView(); return; }
            if (event === 'SIGNED_IN' && (els['dashboard-view']?.classList.contains('hidden') || state.user?.id !== session.user.id)) {
                showDashboardView(session.user);
            }
        });

        try {
            const { data, error } = await supabaseClient.auth.getSession();
            if (error || !data?.session?.user) { showLoginView(); return; }
            showDashboardView(data.session.user);
        } catch {
            showLoginView();
        }
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
