// sidebar.js

let appState = {
  promptsData: null,
  pinned: [],
  recents: [],
  preferences: { defaultCategory: "learning", autoInject: false },
  usage: {},
  activeCategory: "learning",
  searchQuery: "",
  expandedCardId: null
};

// DOM Elements
const els = {
  mainView: document.getElementById('main-view'),
  settingsView: document.getElementById('settings-view'),
  categoryTabs: document.getElementById('category-tabs'),
  promptList: document.getElementById('prompt-list'),
  categoryContent: document.getElementById('category-content'),
  searchInput: document.getElementById('search-input'),
  btnClearSearch: document.getElementById('btn-clear-search'),
  promptCount: document.getElementById('prompt-count'),
  pinnedSection: document.getElementById('pinned-section'),
  pinnedHeader: document.getElementById('pinned-header'),
  pinnedContent: document.getElementById('pinned-content'),
  pinnedCount: document.getElementById('pinned-count'),
  recentSection: document.getElementById('recent-section'),
  recentHeader: document.getElementById('recent-header'),
  recentContent: document.getElementById('recent-content'),
  btnSettings: document.getElementById('btn-settings'),
  btnBack: document.getElementById('btn-back'),
  toggleAutoInject: document.getElementById('toggle-autoinject'),
  selectDefaultCat: document.getElementById('select-default-cat'),
  btnClearRecents: document.getElementById('btn-clear-recents'),
  btnClearUsage: document.getElementById('btn-clear-usage'),
  toast: document.getElementById('toast')
};

// Init
async function init() {
  try {
    const res = await fetch(chrome.runtime.getURL('data/prompts.json'));
    appState.promptsData = await res.json();
    
    const storage = await chrome.storage.local.get(['pinned', 'recents', 'preferences', 'usage']);
    if (storage.pinned) appState.pinned = storage.pinned;
    if (storage.recents) appState.recents = storage.recents;
    if (storage.preferences) appState.preferences = storage.preferences;
    if (storage.usage) appState.usage = storage.usage;

    appState.activeCategory = appState.preferences.defaultCategory || "learning";

    setupListeners();
    renderSettings();
    renderTabs();
    renderAll();
  } catch (error) {
    showToast("Error loading prompts");
    console.error(error);
  }
}

// Render UI
function renderTabs() {
  els.categoryTabs.innerHTML = '';
  
  // "All" tab
  const allTab = document.createElement('div');
  allTab.className = `tab ${appState.activeCategory === 'all' ? 'active' : ''}`;
  allTab.innerHTML = `<i class="ti ti-apps"></i><span>All</span>`;
  allTab.onclick = () => selectCategory('all');
  els.categoryTabs.appendChild(allTab);

  appState.promptsData.categories.forEach(cat => {
    const tab = document.createElement('div');
    tab.className = `tab ${appState.activeCategory === cat.id ? 'active' : ''}`;
    tab.innerHTML = `<i class="ti ti-${cat.icon}"></i><span>${cat.label}</span>`;
    tab.onclick = () => selectCategory(cat.id);
    els.categoryTabs.appendChild(tab);
  });
}

function selectCategory(id) {
  appState.activeCategory = id;
  appState.expandedCardId = null;
  renderTabs();
  renderAll();
}

function getAllPrompts() {
  let all = [];
  appState.promptsData.categories.forEach(cat => {
    all = all.concat(cat.prompts);
  });
  return all;
}

function getPromptById(id) {
  return getAllPrompts().find(p => p.id === id);
}

function renderAll() {
  let allPrompts = getAllPrompts();
  let filtered = allPrompts;

  // Filter by category
  if (appState.activeCategory !== 'all') {
    const cat = appState.promptsData.categories.find(c => c.id === appState.activeCategory);
    filtered = cat ? [...cat.prompts] : [];
  }

  // Filter by search
  if (appState.searchQuery) {
    const q = appState.searchQuery.toLowerCase();
    filtered = allPrompts.filter(p => 
      p.title.toLowerCase().includes(q) || 
      p.description.toLowerCase().includes(q) ||
      p.tags.some(t => t.toLowerCase().includes(q))
    );
  }

  // Sort by usage
  filtered.sort((a, b) => (appState.usage[b.id] || 0) - (appState.usage[a.id] || 0));

  els.promptCount.textContent = `${filtered.length} prompts`;

  // Render Pinned
  if (appState.pinned.length > 0 && !appState.searchQuery) {
    els.pinnedSection.classList.remove('hidden');
    els.pinnedCount.textContent = appState.pinned.length;
    els.pinnedContent.innerHTML = '';
    appState.pinned.forEach(id => {
      const p = getPromptById(id);
      if (p) els.pinnedContent.appendChild(createPromptCard(p));
    });
  } else {
    els.pinnedSection.classList.add('hidden');
  }

  // Render Recents
  if (appState.recents.length > 0 && !appState.searchQuery) {
    els.recentSection.classList.remove('hidden');
    els.recentContent.innerHTML = '';
    appState.recents.forEach(id => {
      const p = getPromptById(id);
      if (p && !appState.pinned.includes(id)) {
        els.recentContent.appendChild(createPromptCard(p));
      }
    });
  } else {
    els.recentSection.classList.add('hidden');
  }

  // Render Category/Search results
  els.categoryContent.innerHTML = '';
  filtered.forEach(p => {
    // Only show if not pinned/recent in normal view, unless searching
    if (appState.searchQuery || (!appState.pinned.includes(p.id) && !appState.recents.includes(p.id))) {
      els.categoryContent.appendChild(createPromptCard(p));
    }
  });
}

function createPromptCard(prompt) {
  const isExpanded = appState.expandedCardId === prompt.id;
  const isPinned = appState.pinned.includes(prompt.id);
  const usageCount = appState.usage[prompt.id] || 0;
  
  const card = document.createElement('div');
  card.className = `card ${isExpanded ? 'expanded' : ''} ${isPinned ? 'pinned-card' : ''}`;
  card.id = `card-${prompt.id}`;
  
  // Card click to expand
  card.onclick = (e) => {
    if (e.target.closest('button') || e.target.closest('input')) return;
    appState.expandedCardId = isExpanded ? null : prompt.id;
    renderAll();
    if (!isExpanded) {
      setTimeout(() => document.getElementById(`card-${prompt.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
    }
  };

  let tagsHtml = prompt.tags.map(t => `<span class="tag">${t}</span>`).join('');
  if (usageCount > 5) {
    tagsHtml = `<span class="badge popular">Popular</span>` + tagsHtml;
  }

  let variablesHtml = '';
  if (prompt.variables && prompt.variables.length > 0) {
    variablesHtml = `
      <div class="variables-container">
        ${prompt.variables.map(v => `
          <div class="var-input-group">
            <label>${v}</label>
            <input type="text" class="var-input" data-var="${v}" placeholder="Enter ${v}">
          </div>
        `).join('')}
      </div>
    `;
  }

  const highlightPrompt = prompt.prompt.replace(/\[(.*?)\]/g, '<strong>[$1]</strong>');

  card.innerHTML = `
    <div class="card-header">
      <div class="card-title">${prompt.title}</div>
      <div class="card-actions">
        <button class="icon-btn pin-btn" title="${isPinned ? 'Unpin' : 'Pin'}">
          <i class="ti ${isPinned ? 'ti-pin-filled' : 'ti-pin'}"></i>
        </button>
      </div>
    </div>
    <div class="card-desc">${prompt.description}</div>
    <div class="card-tags">${tagsHtml}</div>
    
    <div class="card-expanded-content">
      <div class="full-prompt">${highlightPrompt}</div>
      ${variablesHtml}
      <div class="card-buttons">
        <button class="btn btn-primary copy-btn"><i class="ti ti-copy"></i> Copy</button>
        <button class="btn btn-outline inject-btn"><i class="ti ti-bolt"></i> Inject</button>
      </div>
    </div>
  `;

  // Pin action
  const pinBtn = card.querySelector('.pin-btn');
  pinBtn.onclick = async (e) => {
    e.stopPropagation();
    if (isPinned) {
      appState.pinned = appState.pinned.filter(id => id !== prompt.id);
    } else {
      appState.pinned.push(prompt.id);
    }
    await chrome.storage.local.set({ pinned: appState.pinned });
    renderAll();
  };

  // Copy action
  const copyBtn = card.querySelector('.copy-btn');
  copyBtn.onclick = async (e) => {
    e.stopPropagation();
    await handleCopyInject(prompt, card, copyBtn, false);
  };

  // Inject action
  const injectBtn = card.querySelector('.inject-btn');
  injectBtn.onclick = async (e) => {
    e.stopPropagation();
    await handleCopyInject(prompt, card, injectBtn, true);
  };

  return card;
}

async function handleCopyInject(prompt, cardEl, btnEl, doInject) {
  let finalPrompt = prompt.prompt;
  let missingVars = false;

  const inputs = cardEl.querySelectorAll('.var-input');
  inputs.forEach(input => {
    const varName = input.getAttribute('data-var');
    const val = input.value.trim();
    if (!val) {
      input.classList.add('error');
      missingVars = true;
    } else {
      input.classList.remove('error');
      finalPrompt = finalPrompt.split(`[${varName}]`).join(val);
    }
  });

  if (missingVars) {
    showToast("Please fill all variables");
    return;
  }

  // Update storage
  appState.usage[prompt.id] = (appState.usage[prompt.id] || 0) + 1;
  appState.recents = [prompt.id, ...appState.recents.filter(id => id !== prompt.id)].slice(0, 10);
  
  try {
    await chrome.storage.local.set({ usage: appState.usage, recents: appState.recents });
  } catch (e) { console.error(e); }

  // Auto-inject logic
  const shouldInject = doInject || appState.preferences.autoInject;

  if (shouldInject) {
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tabs || !tabs[0]) throw new Error("No active tab");
      
      const res = await chrome.tabs.sendMessage(tabs[0].id, { action: 'injectPrompt', text: finalPrompt }).catch(() => null);
      
      if (res && res.success) {
        btnTextFeedback(btnEl, "Injected!");
      } else {
        await copyToClipboard(finalPrompt);
        btnTextFeedback(btnEl, "Copied!");
        showToast("Open ChatGPT, Claude, or Gemini first");
      }
    } catch (e) {
      await copyToClipboard(finalPrompt);
      btnTextFeedback(btnEl, "Copied!");
      showToast("Open ChatGPT, Claude, or Gemini first");
    }
  } else {
    await copyToClipboard(finalPrompt);
    btnTextFeedback(btnEl, "Copied!");
  }
}

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (e) {
    console.error("Clipboard error", e);
  }
}

function btnTextFeedback(btn, text) {
  const originalHtml = btn.innerHTML;
  btn.innerHTML = text;
  setTimeout(() => { btn.innerHTML = originalHtml; }, 1500);
}

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove('hidden');
  setTimeout(() => els.toast.classList.add('hidden'), 3000);
}

// Settings
function renderSettings() {
  els.toggleAutoInject.checked = appState.preferences.autoInject;
  
  els.selectDefaultCat.innerHTML = `<option value="all">All</option>`;
  if (appState.promptsData) {
    appState.promptsData.categories.forEach(cat => {
      els.selectDefaultCat.innerHTML += `<option value="${cat.id}">${cat.label}</option>`;
    });
  }
  els.selectDefaultCat.value = appState.preferences.defaultCategory;
}

// Listeners
function setupListeners() {
  els.btnSettings.onclick = () => {
    els.mainView.classList.add('hidden');
    els.settingsView.classList.remove('hidden');
  };

  els.btnBack.onclick = () => {
    els.settingsView.classList.add('hidden');
    els.mainView.classList.remove('hidden');
  };

  els.searchInput.addEventListener('input', (e) => {
    appState.searchQuery = e.target.value;
    if (appState.searchQuery) {
      els.btnClearSearch.classList.remove('hidden');
    } else {
      els.btnClearSearch.classList.add('hidden');
    }
    renderAll();
  });

  els.btnClearSearch.onclick = () => {
    appState.searchQuery = "";
    els.searchInput.value = "";
    els.btnClearSearch.classList.add('hidden');
    renderAll();
  };

  els.pinnedHeader.onclick = () => {
    els.pinnedSection.classList.toggle('collapsed');
  };

  els.recentHeader.onclick = () => {
    els.recentSection.classList.toggle('collapsed');
  };

  // Settings inputs
  els.toggleAutoInject.onchange = async (e) => {
    appState.preferences.autoInject = e.target.checked;
    await chrome.storage.local.set({ preferences: appState.preferences });
  };

  els.selectDefaultCat.onchange = async (e) => {
    appState.preferences.defaultCategory = e.target.value;
    await chrome.storage.local.set({ preferences: appState.preferences });
    appState.activeCategory = appState.preferences.defaultCategory;
    renderTabs();
    renderAll();
  };

  els.btnClearRecents.onclick = async () => {
    appState.recents = [];
    await chrome.storage.local.set({ recents: appState.recents });
    showToast("Recents cleared");
    renderAll();
  };

  els.btnClearUsage.onclick = async () => {
    appState.usage = {};
    await chrome.storage.local.set({ usage: appState.usage });
    showToast("Usage data cleared");
    renderAll();
  };

  // Keyboard
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== els.searchInput) {
      e.preventDefault();
      els.searchInput.focus();
    }
    if (e.key === 'Escape') {
      if (document.activeElement === els.searchInput && els.searchInput.value) {
        els.btnClearSearch.click();
      } else if (appState.expandedCardId) {
        appState.expandedCardId = null;
        renderAll();
      }
    }
  });
}

// Start
document.addEventListener('DOMContentLoaded', init);
