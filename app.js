(function () {
  const STORAGE_KEYS = {
    favorites: 'wedding_captions_favorites_v1',
    used: 'wedding_captions_used_v1',
    custom: 'wedding_captions_custom_v1',
    settings: 'wedding_captions_copy_settings_v1',
  };

  const CATEGORIES = window.WEDDING_CATEGORIES || [];
  const DEFAULT_CAPTIONS = window.DEFAULT_WEDDING_CAPTIONS || [];
  const HASHTAG_PRESETS = window.WEDDING_HASHTAG_PRESETS || [];

  const categoryMap = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

  // State
  const state = {
    activeCategory: 'all',
    searchQuery: '',
    favOnly: false,
    hideUsed: false,
    favorites: new Set(loadJson(STORAGE_KEYS.favorites, [])),
    used: new Set(loadJson(STORAGE_KEYS.used, [])),
    customCaptions: loadJson(STORAGE_KEYS.custom, []),
    copySettings: loadJson(STORAGE_KEYS.settings, {
      includeSignature: false,
      coupleName: '',
      weddingDate: '',
      includeHashtags: false,
      hashtags: HASHTAG_PRESETS[0]?.tags || '#AnhCuoi #WeddingDay',
    }),
    randomCaption: null,
  };

  // DOM References
  const els = {
    captionsContainer: document.getElementById('captionsContainer'),
    categoryTabs: document.getElementById('categoryTabs'),
    searchInput: document.getElementById('searchInput'),
    clearSearchBtn: document.getElementById('clearSearchBtn'),
    favOnlyBtn: document.getElementById('favOnlyBtn'),
    hideUsedBtn: document.getElementById('hideUsedBtn'),
    favCount: document.getElementById('favCount'),
    usedCount: document.getElementById('usedCount'),
    resultSummary: document.getElementById('resultSummary'),
    copyVisibleBtn: document.getElementById('copyVisibleBtn'),
    emptyState: document.getElementById('emptyState'),
    resetFiltersBtn: document.getElementById('resetFiltersBtn'),

    // Composer
    openSignatureBtn: document.getElementById('openSignatureBtn'),
    closeComposerBtn: document.getElementById('closeComposerBtn'),
    composerPanel: document.getElementById('composerPanel'),
    copyExtraBadge: document.getElementById('copyExtraBadge'),
    includeSignatureToggle: document.getElementById('includeSignatureToggle'),
    coupleNameInput: document.getElementById('coupleNameInput'),
    weddingDateInput: document.getElementById('weddingDateInput'),
    includeHashtagsToggle: document.getElementById('includeHashtagsToggle'),
    hashtagPresets: document.getElementById('hashtagPresets'),
    customHashtagsInput: document.getElementById('customHashtagsInput'),
    copyPreviewBox: document.getElementById('copyPreviewBox'),

    // Random modal
    randomBtn: document.getElementById('randomBtn'),
    randomModal: document.getElementById('randomModal'),
    randomCategoryLabel: document.getElementById('randomCategoryLabel'),
    randomQuoteText: document.getElementById('randomQuoteText'),
    randomMeta: document.getElementById('randomMeta'),
    rerollRandomBtn: document.getElementById('rerollRandomBtn'),
    copyRandomBtn: document.getElementById('copyRandomBtn'),

    // Add modal
    openAddModalBtn: document.getElementById('openAddModalBtn'),
    addModal: document.getElementById('addModal'),
    addCaptionForm: document.getElementById('addCaptionForm'),
    newCaptionText: document.getElementById('newCaptionText'),
    newCaptionCategory: document.getElementById('newCaptionCategory'),

    toast: document.getElementById('toast'),
  };

  let toastTimer = null;

  // Helpers
  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function saveJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  function normalizeVietnamese(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .trim();
  }

  function getAllCaptions() {
    return [...DEFAULT_CAPTIONS, ...state.customCaptions];
  }

  function getFilteredCaptions() {
    const query = normalizeVietnamese(state.searchQuery);
    return getAllCaptions().filter((item) => {
      if (state.activeCategory !== 'all' && item.category !== state.activeCategory) {
        return false;
      }
      if (state.favOnly && !state.favorites.has(item.id)) {
        return false;
      }
      if (state.hideUsed && state.used.has(item.id)) {
        return false;
      }
      if (query) {
        const hay = normalizeVietnamese(
          `${item.text} ${categoryMap[item.category]?.name || ''}`
        );
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }

  function formatCopyText(captionText) {
    const parts = [captionText.trim()];
    const { includeSignature, coupleName, weddingDate, includeHashtags, hashtags } =
      state.copySettings;

    if (includeSignature) {
      const sigBits = [coupleName.trim(), weddingDate.trim()].filter(Boolean);
      if (sigBits.length > 0) {
        parts.push(`— ${sigBits.join(' • ')}`);
      }
    }

    if (includeHashtags && hashtags.trim()) {
      parts.push(hashtags.trim());
    }

    return parts.join('\n\n');
  }

  async function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fallback below
      }
    }

    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);

    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    document.body.removeChild(textarea);
    return ok;
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, 2400);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Renderers
  function renderComposerControls() {
    els.includeSignatureToggle.checked = Boolean(state.copySettings.includeSignature);
    els.coupleNameInput.value = state.copySettings.coupleName || '';
    els.weddingDateInput.value = state.copySettings.weddingDate || '';
    els.includeHashtagsToggle.checked = Boolean(state.copySettings.includeHashtags);
    els.customHashtagsInput.value = state.copySettings.hashtags || '';

    els.hashtagPresets.innerHTML = HASHTAG_PRESETS.map(
      (preset) =>
        `<button type="button" class="preset-chip" data-preset="${escapeHtml(
          preset.tags
        )}">${escapeHtml(preset.label)}</button>`
    ).join('');

    updateCopyPreview();
  }

  function updateCopyPreview() {
    const sample =
      DEFAULT_CAPTIONS[2]?.text || 'Đủ duyên để gặp, đủ thương để chọn, đủ tin để cùng nhau đi tiếp.';
    els.copyPreviewBox.textContent = formatCopyText(sample);

    const hasActiveExtra =
      (state.copySettings.includeSignature &&
        (state.copySettings.coupleName.trim() || state.copySettings.weddingDate.trim())) ||
      (state.copySettings.includeHashtags && state.copySettings.hashtags.trim());

    els.copyExtraBadge.hidden = !hasActiveExtra;
  }

  function renderCategorySelect() {
    els.newCaptionCategory.innerHTML = CATEGORIES.map(
      (cat) => `<option value="${escapeHtml(cat.id)}">${escapeHtml(cat.name)}</option>`
    ).join('');
  }

  function renderCategoryTabs() {
    const all = getAllCaptions();
    const counts = { all: all.length };
    CATEGORIES.forEach((c) => {
      counts[c.id] = all.filter((item) => item.category === c.id).length;
    });

    const tabs = [
      { id: 'all', label: 'Tất cả', count: counts.all },
      ...CATEGORIES.map((c) => ({
        id: c.id,
        label: c.shortName,
        count: counts[c.id] || 0,
      })),
    ];

    els.categoryTabs.innerHTML = tabs
      .map(
        (tab) => `
          <button
            type="button"
            class="cat-tab ${state.activeCategory === tab.id ? 'active' : ''}"
            data-category="${escapeHtml(tab.id)}"
          >
            <span>${escapeHtml(tab.label)}</span>
            <span class="tab-count">${tab.count}</span>
          </button>
        `
      )
      .join('');
  }

  function renderCounts() {
    els.favCount.textContent = state.favorites.size;
    els.usedCount.textContent = state.used.size;
    els.favOnlyBtn.setAttribute('aria-pressed', String(state.favOnly));
    els.hideUsedBtn.setAttribute('aria-pressed', String(state.hideUsed));
  }

  function buildCardHtml(item, displayIndex) {
    const isFav = state.favorites.has(item.id);
    const isUsed = state.used.has(item.id);
    const cat = categoryMap[item.category];
    const indexLabel = String(displayIndex).padStart(2, '0');

    return `
      <article class="caption-card ${isUsed ? 'is-used' : ''}" data-id="${escapeHtml(item.id)}">
        <div>
          <div class="card-top">
            <div class="card-meta-left">
              <span class="card-index">${indexLabel}</span>
              ${
                item.isCustom
                  ? '<span class="card-tag custom-tag">Tự thêm</span>'
                  : `<span class="card-tag">${escapeHtml(cat?.shortName || '')}</span>`
              }
            </div>
            <div class="card-top-actions">
              <button
                type="button"
                class="mini-action ${isFav ? 'is-fav' : ''}"
                data-action="fav"
                data-id="${escapeHtml(item.id)}"
                title="${isFav ? 'Bỏ yêu thích' : 'Lưu vào yêu thích'}"
                aria-label="${isFav ? 'Bỏ yêu thích' : 'Lưu vào yêu thích'}"
              >
                <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                </svg>
              </button>
              <button
                type="button"
                class="mini-action ${isUsed ? 'is-used-btn' : ''}"
                data-action="used"
                data-id="${escapeHtml(item.id)}"
                title="${isUsed ? 'Bỏ đánh dấu đã đăng' : 'Đánh dấu đã đăng'}"
                aria-label="${isUsed ? 'Bỏ đánh dấu đã đăng' : 'Đánh dấu đã đăng'}"
              >
                <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              </button>
              ${
                item.isCustom
                  ? `<button
                      type="button"
                      class="mini-action delete-btn"
                      data-action="delete"
                      data-id="${escapeHtml(item.id)}"
                      title="Xóa caption tự thêm"
                      aria-label="Xóa caption tự thêm"
                    >
                      <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                      </svg>
                    </button>`
                  : ''
              }
            </div>
          </div>

          <button
            type="button"
            class="caption-text-btn"
            data-action="copy"
            data-id="${escapeHtml(item.id)}"
            title="Chạm để sao chép nhanh"
          >
            <p class="caption-text">${escapeHtml(item.text)}</p>
          </button>
        </div>

        <div class="card-footer">
          <span class="char-count">${item.text.length} ký tự${isUsed ? ' • Đã đăng' : ''}</span>
          <button
            type="button"
            class="copy-btn"
            data-action="copy"
            data-id="${escapeHtml(item.id)}"
          >
            <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
              <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
              <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
            </svg>
            <span>Sao chép</span>
          </button>
        </div>
      </article>
    `;
  }

  function renderCaptions() {
    renderCounts();
    renderCategoryTabs();

    const filtered = getFilteredCaptions();
    const total = getAllCaptions().length;

    els.clearSearchBtn.hidden = !state.searchQuery;
    els.copyVisibleBtn.hidden = filtered.length === 0;

    if (filtered.length === 0) {
      els.captionsContainer.innerHTML = '';
      els.emptyState.hidden = false;
      els.resultSummary.textContent = `Hiển thị 0 / ${total} caption`;
      return;
    }

    els.emptyState.hidden = true;
    els.resultSummary.textContent = `Hiển thị ${filtered.length} / ${total} caption — chạm vào câu bất kỳ để sao chép ngay`;

    // Build global display order map so original 1..41 numbers stay familiar
    const allList = getAllCaptions();
    const indexById = new Map(allList.map((item, idx) => [item.id, idx + 1]));

    const groupedHtml = CATEGORIES.map((cat) => {
      const items = filtered.filter((item) => item.category === cat.id);
      if (items.length === 0) return '';

      return `
        <section class="category-section" aria-label="${escapeHtml(cat.name)}">
          <div class="section-heading">
            <div class="section-title-wrap">
              <h2 class="section-title">${escapeHtml(cat.name)}</h2>
              <p class="section-subtitle">${escapeHtml(cat.subtitle)}</p>
            </div>
            <span class="section-count">${items.length} câu</span>
          </div>
          <div class="cards-grid">
            ${items.map((item) => buildCardHtml(item, indexById.get(item.id))).join('')}
          </div>
        </section>
      `;
    }).join('');

    els.captionsContainer.innerHTML = groupedHtml;
  }

  // Actions
  function findCaptionById(rawId) {
    return getAllCaptions().find((item) => String(item.id) === String(rawId));
  }

  async function handleCopyCaption(rawId, cardEl) {
    const item = findCaptionById(rawId);
    if (!item) return;

    const finalText = formatCopyText(item.text);
    const ok = await copyToClipboard(finalText);
    if (!ok) {
      showToast('Không thể tự động sao chép, vui lòng thử lại.');
      return;
    }

    showToast('Đã sao chép caption — sẵn sàng dán để đăng bài!');

    if (cardEl) {
      const copyBtn = cardEl.querySelector('.copy-btn');
      cardEl.classList.add('just-copied');
      if (copyBtn) {
        copyBtn.classList.add('copied');
        const label = copyBtn.querySelector('span');
        if (label) label.textContent = 'Đã chép ✓';
        setTimeout(() => {
          cardEl.classList.remove('just-copied');
          copyBtn.classList.remove('copied');
          if (label) label.textContent = 'Sao chép';
        }, 1600);
      }
    }
  }

  function toggleFavorite(rawId) {
    const item = findCaptionById(rawId);
    if (!item) return;

    if (state.favorites.has(item.id)) {
      state.favorites.delete(item.id);
      showToast('Đã bỏ khỏi mục yêu thích');
    } else {
      state.favorites.add(item.id);
      showToast('Đã lưu vào mục yêu thích ♡');
    }
    saveJson(STORAGE_KEYS.favorites, Array.from(state.favorites));
    renderCaptions();
  }

  function toggleUsed(rawId) {
    const item = findCaptionById(rawId);
    if (!item) return;

    if (state.used.has(item.id)) {
      state.used.delete(item.id);
      showToast('Đã bỏ đánh dấu đã đăng');
    } else {
      state.used.add(item.id);
      showToast('Đã đánh dấu là đã đăng bài ✓');
    }
    saveJson(STORAGE_KEYS.used, Array.from(state.used));
    renderCaptions();
  }

  function deleteCustomCaption(rawId) {
    const idx = state.customCaptions.findIndex((c) => String(c.id) === String(rawId));
    if (idx === -1) return;

    const removed = state.customCaptions[idx];
    state.customCaptions.splice(idx, 1);
    state.favorites.delete(removed.id);
    state.used.delete(removed.id);

    saveJson(STORAGE_KEYS.custom, state.customCaptions);
    saveJson(STORAGE_KEYS.favorites, Array.from(state.favorites));
    saveJson(STORAGE_KEYS.used, Array.from(state.used));
    showToast('Đã xóa caption tự thêm');
    renderCaptions();
  }

  function pickRandomCaption() {
    const filtered = getFilteredCaptions();
    const pool = filtered.length > 0 ? filtered : getAllCaptions();
    if (pool.length === 0) return;

    let chosen = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1 && state.randomCaption && chosen.id === state.randomCaption.id) {
      const others = pool.filter((item) => item.id !== state.randomCaption.id);
      chosen = others[Math.floor(Math.random() * others.length)];
    }

    state.randomCaption = chosen;
    const cat = categoryMap[chosen.category];
    els.randomCategoryLabel.textContent = cat ? cat.name : 'Gợi ý dành cho bạn';
    els.randomQuoteText.textContent = `“${chosen.text}”`;
    els.randomMeta.textContent = `${chosen.text.length} ký tự`;
    els.randomModal.hidden = false;
  }

  function saveCopySettings() {
    state.copySettings = {
      includeSignature: els.includeSignatureToggle.checked,
      coupleName: els.coupleNameInput.value,
      weddingDate: els.weddingDateInput.value,
      includeHashtags: els.includeHashtagsToggle.checked,
      hashtags: els.customHashtagsInput.value,
    };
    saveJson(STORAGE_KEYS.settings, state.copySettings);
    updateCopyPreview();
  }

  // Event Listeners
  els.categoryTabs.addEventListener('click', (e) => {
    const btn = e.target.closest('.cat-tab');
    if (!btn) return;
    state.activeCategory = btn.dataset.category;
    renderCaptions();
  });

  els.searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderCaptions();
  });

  els.clearSearchBtn.addEventListener('click', () => {
    state.searchQuery = '';
    els.searchInput.value = '';
    els.searchInput.focus();
    renderCaptions();
  });

  els.favOnlyBtn.addEventListener('click', () => {
    state.favOnly = !state.favOnly;
    renderCaptions();
  });

  els.hideUsedBtn.addEventListener('click', () => {
    state.hideUsed = !state.hideUsed;
    renderCaptions();
  });

  els.resetFiltersBtn.addEventListener('click', () => {
    state.activeCategory = 'all';
    state.searchQuery = '';
    state.favOnly = false;
    state.hideUsed = false;
    els.searchInput.value = '';
    renderCaptions();
  });

  els.captionsContainer.addEventListener('click', (e) => {
    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;

    const action = actionEl.dataset.action;
    const id = actionEl.dataset.id;
    const cardEl = actionEl.closest('.caption-card');

    if (action === 'copy') {
      handleCopyCaption(id, cardEl);
    } else if (action === 'fav') {
      toggleFavorite(id);
    } else if (action === 'used') {
      toggleUsed(id);
    } else if (action === 'delete') {
      deleteCustomCaption(id);
    }
  });

  els.copyVisibleBtn.addEventListener('click', async () => {
    const filtered = getFilteredCaptions();
    if (filtered.length === 0) return;

    const text = filtered.map((item, idx) => `${idx + 1}. ${item.text}`).join('\n');
    const ok = await copyToClipboard(text);
    if (ok) {
      showToast(`Đã sao chép ${filtered.length} caption đang hiển thị!`);
    }
  });

  // Composer Drawer
  els.openSignatureBtn.addEventListener('click', () => {
    els.composerPanel.hidden = !els.composerPanel.hidden;
  });

  els.closeComposerBtn.addEventListener('click', () => {
    els.composerPanel.hidden = true;
  });

  [
    els.includeSignatureToggle,
    els.coupleNameInput,
    els.weddingDateInput,
    els.includeHashtagsToggle,
    els.customHashtagsInput,
  ].forEach((input) => {
    input.addEventListener('input', saveCopySettings);
    input.addEventListener('change', saveCopySettings);
  });

  els.hashtagPresets.addEventListener('click', (e) => {
    const chip = e.target.closest('.preset-chip');
    if (!chip) return;
    els.customHashtagsInput.value = chip.dataset.preset;
    els.includeHashtagsToggle.checked = true;
    saveCopySettings();
    showToast('Đã chọn bộ hashtag mẫu');
  });

  // Random Modal
  els.randomBtn.addEventListener('click', pickRandomCaption);
  els.rerollRandomBtn.addEventListener('click', pickRandomCaption);
  els.copyRandomBtn.addEventListener('click', async () => {
    if (!state.randomCaption) return;
    const ok = await copyToClipboard(formatCopyText(state.randomCaption.text));
    if (ok) {
      showToast('Đã sao chép caption gợi ý!');
      els.randomModal.hidden = true;
    }
  });

  // Add Custom Caption Modal
  els.openAddModalBtn.addEventListener('click', () => {
    els.addModal.hidden = false;
    setTimeout(() => els.newCaptionText.focus(), 50);
  });

  els.addCaptionForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = els.newCaptionText.value.trim();
    const category = els.newCaptionCategory.value;
    if (!text) return;

    const newItem = {
      id: `custom-${Date.now()}`,
      category,
      text,
      isCustom: true,
    };

    state.customCaptions.push(newItem);
    saveJson(STORAGE_KEYS.custom, state.customCaptions);

    els.newCaptionText.value = '';
    els.addModal.hidden = true;
    state.activeCategory = 'all';
    showToast('Đã thêm caption mới vào danh sách!');
    renderCaptions();
  });

  // Close Modals
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.closeModal);
      if (target) target.hidden = true;
    });
  });

  [els.randomModal, els.addModal].forEach((modal) => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        modal.hidden = true;
      }
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      els.randomModal.hidden = true;
      els.addModal.hidden = true;
    }
  });

  // Init
  renderComposerControls();
  renderCategorySelect();
  renderCaptions();
})();
