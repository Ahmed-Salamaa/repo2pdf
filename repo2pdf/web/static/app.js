(() => {
  "use strict";

  const state = {
    schema: [],
    presets: {},
    projectId: null,
    tree: null,
    profile: null,
    activeCatId: "project",
    activeFileRel: null,
    expandedDirs: new Set([""]),
    fileCache: new Map(),
    prefetchedImages: new Set(),
    job: null,
    activeArtifactIdx: 0,
    activePage: 1,
    zoomPct: 100,
    viewMode: "sheet",
    pollTimer: null,
    compileStartMs: 0,
    elapsedTimer: null,
    profileSaveTimer: null,
    blueprintRaf: 0,
    maxUploadBytes: 128 * 1024 * 1024,
    isUploading: false,
    openMenuEl: null,
    openMenuTrigger: null,
    menuTargetNode: null,
    renameOldPath: null,
  };

  const STORAGE_KEYS = {
    theme: "repo2pdf.theme",
    uiStyle: "repo2pdf.uiStyle",
    savedStyle: "repo2pdf.savedStyle",
    savedDocStyles: "repo2pdf.savedDocStyles",
    workspaceProfiles: "repo2pdf.workspaceProfiles",
    lastProjectId: "repo2pdf.lastProjectId",
    lastView: "repo2pdf.lastView",
  };
  const LEGACY_STORAGE_KEYS = {
    theme: "cp2pdf.theme",
    savedStyle: "cp2pdf.savedStyle",
    workspaceProfiles: "cp2pdf.workspaceProfiles",
    lastProjectId: "cp2pdf.lastProjectId",
    lastView: "cp2pdf.lastView",
  };

  function migrateLegacyStorage() {
    try {
      for (const [k, newKey] of Object.entries(STORAGE_KEYS)) {
        const oldKey = LEGACY_STORAGE_KEYS[k];
        if (!oldKey) continue;
        if (window.localStorage.getItem(newKey) === null) {
          const oldVal = window.localStorage.getItem(oldKey);
          if (oldVal !== null) window.localStorage.setItem(newKey, oldVal);
        }
      }
    } catch (_e) {
    }
  }

  const UI_THEMES = {
    "paper-light": {
      name: "Paper Light",
      desc: "Warm editorial paper",
      isDark: false,
      ground: "#F8F7F4",
      surface: "#FFFFFF",
      ink: "#141413",
      accent: "#C43B25",
      border: "#D8D5CE",
    },
    "slate-dark": {
      name: "Slate Dark",
      desc: "Low-glare studio slate",
      isDark: true,
      ground: "#121417",
      surface: "#1A1D22",
      ink: "#F3F2EE",
      accent: "#E0533C",
      border: "#2D323B",
    },
    "nord-frost": {
      name: "Nord Frost",
      desc: "Cool arctic blue",
      isDark: false,
      ground: "#ECEFF4",
      surface: "#FFFFFF",
      ink: "#2E3440",
      accent: "#3B6EA5",
      border: "#CBD3E1",
    },
    "solarized-warm": {
      name: "Solarized Warm",
      desc: "Cream parchment ink",
      isDark: false,
      ground: "#FDF6E3",
      surface: "#FFFDF6",
      ink: "#073642",
      accent: "#B54900",
      border: "#D9D1BA",
    },
    "github-clean": {
      name: "GitHub Clean",
      desc: "Neutral crisp developer",
      isDark: false,
      ground: "#F6F8FA",
      surface: "#FFFFFF",
      ink: "#1F2328",
      accent: "#0969DA",
      border: "#D0D7DE",
    },
    "tokyo-night": {
      name: "Tokyo Night",
      desc: "Deep indigo midnight",
      isDark: true,
      ground: "#16161E",
      surface: "#1A1B26",
      ink: "#E0E6F8",
      accent: "#7AA2F7",
      border: "#323852",
    },
    "high-contrast": {
      name: "High Contrast",
      desc: "Accessible sharp edges",
      isDark: false,
      ground: "#FFFFFF",
      surface: "#FFFFFF",
      ink: "#000000",
      accent: "#0044CC",
      border: "#262626",
    },
  };

  function getDefaultUiStyle() {
    let legacyTheme = "paper-light";
    try {
      const t = window.localStorage.getItem(STORAGE_KEYS.theme);
      if (t === "dark") legacyTheme = "slate-dark";
      else if (t && UI_THEMES[t]) legacyTheme = t;
    } catch (_e) {
    }
    return {
      themeId: legacyTheme,
      tokens: {},
      customCss: "",
    };
  }

  function loadUiStyleState() {
    const def = getDefaultUiStyle();
    const stored = loadLocalJson(STORAGE_KEYS.uiStyle, null);
    if (!stored || typeof stored !== "object") return def;
    return {
      themeId: UI_THEMES[stored.themeId] ? stored.themeId : def.themeId,
      tokens: stored.tokens && typeof stored.tokens === "object" ? stored.tokens : {},
      customCss: typeof stored.customCss === "string" ? stored.customCss : "",
    };
  }

  function saveUiStyleState(uiStyle) {
    saveLocalJson(STORAGE_KEYS.uiStyle, uiStyle);
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, uiStyle.themeId);
    } catch (_e) {
    }
  }

  function applyUiStyleState(uiStyle) {
    const themeId = UI_THEMES[uiStyle.themeId] ? uiStyle.themeId : "paper-light";
    const themeMeta = UI_THEMES[themeId];
    document.documentElement.setAttribute("data-theme", themeId === "paper-light" ? "light" : themeId);
    if ($("btn-toggle-theme")) {
      $("btn-toggle-theme").textContent = themeMeta.isDark ? "Light Mode" : "Dark Mode";
    }
    const tok = uiStyle.tokens || {};
    const vars = [];
    if (tok.ground) vars.push(`  --bg-ground: ${tok.ground};`);
    if (tok.surface) vars.push(`  --bg-surface: ${tok.surface};`);
    if (tok.ink) vars.push(`  --ink: ${tok.ink};`);
    if (tok.accent) {
      vars.push(`  --accent: ${tok.accent};`);
      vars.push(`  --accent-hover: ${tok.accent};`);
    }
    if (tok.border) vars.push(`  --border: ${tok.border};`);
    if (tok.radius !== undefined && tok.radius !== null && tok.radius !== "") {
      const r = Number(tok.radius);
      if (!Number.isNaN(r)) {
        vars.push(`  --radius-sm: ${r}px;`);
        vars.push(`  --radius-md: ${r + 2}px;`);
        vars.push(`  --radius-lg: ${r + 5}px;`);
      }
    }
    if (tok.fontSize !== undefined && tok.fontSize !== null && tok.fontSize !== "") {
      const fs = Number(tok.fontSize);
      if (!Number.isNaN(fs)) vars.push(`  font-size: ${fs}px;`);
    }
    const cssParts = [];
    if (vars.length) cssParts.push(`:root {\n${vars.join("\n")}\n}`);
    if (uiStyle.customCss && uiStyle.customCss.trim()) cssParts.push(uiStyle.customCss);
    const styleEl = $("repo2pdf-user-style");
    if (styleEl) styleEl.textContent = cssParts.join("\n\n");
    syncUiStyleModalInputs(uiStyle);
  }

  function syncUiStyleModalInputs(uiStyle) {
    const themeMeta = UI_THEMES[uiStyle.themeId] || UI_THEMES["paper-light"];
    const tok = uiStyle.tokens || {};
    if ($("ui-tok-ground")) $("ui-tok-ground").value = tok.ground || themeMeta.ground;
    if ($("ui-tok-surface")) $("ui-tok-surface").value = tok.surface || themeMeta.surface;
    if ($("ui-tok-ink")) $("ui-tok-ink").value = tok.ink || themeMeta.ink;
    if ($("ui-tok-accent")) $("ui-tok-accent").value = tok.accent || themeMeta.accent;
    if ($("ui-tok-border")) $("ui-tok-border").value = tok.border || themeMeta.border;
    const rad = tok.radius !== undefined && tok.radius !== "" ? String(tok.radius) : "5";
    if ($("ui-tok-radius")) $("ui-tok-radius").value = rad;
    if ($("ui-tok-radius-val")) $("ui-tok-radius-val").textContent = `${rad}px`;
    const fs = tok.fontSize !== undefined && tok.fontSize !== "" ? String(tok.fontSize) : "14";
    if ($("ui-tok-font")) $("ui-tok-font").value = fs;
    if ($("ui-tok-font-val")) $("ui-tok-font-val").textContent = `${fs}px`;
    if ($("custom-ui-css") && $("custom-ui-css").value !== (uiStyle.customCss || "")) {
      $("custom-ui-css").value = uiStyle.customCss || "";
    }
    document.querySelectorAll("#ui-theme-grid .theme-swatch-card").forEach((card) => {
      card.classList.toggle("active", card.dataset.themeId === uiStyle.themeId);
    });
  }

  function renderUiThemeGrid() {
    const grid = $("ui-theme-grid");
    if (!grid) return;
    const cur = loadUiStyleState();
    grid.innerHTML = "";
    for (const [id, info] of Object.entries(UI_THEMES)) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `theme-swatch-card${cur.themeId === id ? " active" : ""}`;
      btn.dataset.themeId = id;
      btn.innerHTML =
        `<div class="theme-swatch-dots">` +
        `<span style="background:${info.ground}"></span>` +
        `<span style="background:${info.surface}"></span>` +
        `<span style="background:${info.accent}"></span>` +
        `</div>` +
        `<div class="theme-swatch-name">${escapeHtml(info.name)}</div>` +
        `<div class="theme-swatch-desc">${escapeHtml(info.desc)}</div>`;
      btn.addEventListener("click", () => {
        const next = { ...loadUiStyleState(), themeId: id, tokens: {} };
        saveUiStyleState(next);
        applyUiStyleState(next);
        showToast(`UI Theme: ${info.name}`);
      });
      grid.appendChild(btn);
    }
  }

  function loadSavedDocStyles() {
    const list = loadLocalJson(STORAGE_KEYS.savedDocStyles, []);
    return Array.isArray(list) ? list : [];
  }

  function saveSavedDocStyles(list) {
    saveLocalJson(STORAGE_KEYS.savedDocStyles, list);
  }

  function renderPresetSelect(preferredValue) {
    const sel = $("preset-select");
    if (!sel) return;
    const prev = preferredValue || sel.value;
    sel.innerHTML = "";
    const builtInGroup = document.createElement("optgroup");
    builtInGroup.label = "Built-in Presets";
    for (const [key, info] of Object.entries(state.presets || {})) {
      const opt = document.createElement("option");
      opt.value = key;
      opt.textContent = info.name;
      builtInGroup.appendChild(opt);
    }
    sel.appendChild(builtInGroup);

    const customStyles = loadSavedDocStyles();
    if (customStyles.length) {
      const customGroup = document.createElement("optgroup");
      customGroup.label = "My Saved Styles";
      for (const item of customStyles) {
        const opt = document.createElement("option");
        opt.value = `custom:${item.id}`;
        opt.textContent = item.name;
        customGroup.appendChild(opt);
      }
      sel.appendChild(customGroup);
    }
    const allVals = Array.from(sel.options).map((o) => o.value);
    if (prev && allVals.includes(prev)) {
      sel.value = prev;
    }
  }
  const STYLE_SECTIONS = [
    "cover", "toc", "page", "typography", "sections", "header_footer", "code", "content",
  ];

  function loadLocalJson(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_e) {
      return fallback;
    }
  }

  function saveLocalJson(key, val) {
    try {
      window.localStorage.setItem(key, JSON.stringify(val));
    } catch (_e) {
    }
  }

  function extractStyleSnapshot(profile) {
    if (!profile) return null;
    const snap = {};
    for (const sec of STYLE_SECTIONS) {
      if (profile[sec]) snap[sec] = JSON.parse(JSON.stringify(profile[sec]));
    }
    if (profile.project) {
      const pClone = JSON.parse(JSON.stringify(profile.project));
      delete pClone.target_dir;
      delete pClone.output_dir;
      snap.project = pClone;
    }
    return snap;
  }

  function mergeStyleSnapshot(targetProfile, snap) {
    if (!targetProfile || !snap) return targetProfile;
    for (const sec of STYLE_SECTIONS) {
      if (snap[sec] && typeof snap[sec] === "object") {
        targetProfile[sec] = { ...(targetProfile[sec] || {}), ...snap[sec] };
      }
    }
    if (snap.project && typeof snap.project === "object") {
      const keepTarget = targetProfile.project && targetProfile.project.target_dir;
      const keepOutput = targetProfile.project && targetProfile.project.output_dir;
      targetProfile.project = { ...(targetProfile.project || {}), ...snap.project };
      if (keepTarget !== undefined) targetProfile.project.target_dir = keepTarget;
      if (keepOutput !== undefined) targetProfile.project.output_dir = keepOutput;
    }
    return targetProfile;
  }

  function saveLocalProfileState() {
    if (!state.profile) return;
    const snap = extractStyleSnapshot(state.profile);
    if (snap) {
      saveLocalJson(STORAGE_KEYS.savedStyle, {
        presetKey: $("preset-select") ? $("preset-select").value : "default",
        style: snap,
      });
    }
    if (!state.projectId) return;
    const map = loadLocalJson(STORAGE_KEYS.workspaceProfiles, {});
    map[state.projectId] = {
      profile: state.profile,
      activeCatId: state.activeCatId,
      updatedAt: Date.now(),
    };
    const entries = Object.entries(map).sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0)).slice(0, 15);
    saveLocalJson(STORAGE_KEYS.workspaceProfiles, Object.fromEntries(entries));
    try {
      window.localStorage.setItem(STORAGE_KEYS.lastProjectId, state.projectId);
    } catch (_e) {
    }
  }

  function applySavedSelectionsToTree(treeRoot, selectedRelPaths) {
    if (!treeRoot || !Array.isArray(selectedRelPaths)) return;
    const set = new Set(selectedRelPaths);
    function walk(node) {
      if (!node.is_dir && node.rel_path) {
        node.selected = set.has(node.rel_path);
      }
      for (const ch of node.children || []) walk(ch);
    }
    walk(treeRoot);
  }

  const $ = (id) => document.getElementById(id);

  function showToast(msg, opts = {}) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.toggle("error", Boolean(opts.error));
    t.classList.add("show");
    clearTimeout(t._tid);
    t._tid = setTimeout(() => t.classList.remove("show"), opts.error ? 4800 : 2600);
  }

  function formatBytes(bytes) {
    const b = Number(bytes) || 0;
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / (1024 * 1024)).toFixed(1)} MB`;
  }

  function setUploadControlsDisabled(disabled) {
    const ids = [
      "btn-landing-folder", "btn-landing-zip", "btn-landing-github",
      "btn-upload-folder", "btn-upload-zip", "btn-open-github", "btn-submit-github",
    ];
    for (const id of ids) {
      const el = $(id);
      if (el) el.disabled = Boolean(disabled);
    }
  }

  function setUploadBanner({ active, title = "", detail = "", pct = 0, indeterminate = false }) {
    const banner = $("upload-banner");
    const dz = $("dropzone");
    if (!banner) return;
    if (!active) {
      banner.classList.add("hidden");
      if (dz) dz.classList.remove("uploading");
      return;
    }
    banner.classList.remove("hidden");
    if (dz) dz.classList.add("uploading");
    $("upload-banner-title").textContent = title || "Uploading...";
    $("upload-banner-detail").textContent = detail || "Please keep this tab open until upload completes.";
    const pctEl = $("upload-banner-pct");
    const fillEl = $("upload-progress-fill");
    if (indeterminate) {
      pctEl.textContent = "";
      fillEl.style.width = "";
      fillEl.classList.add("indeterminate");
    } else {
      const clamped = Math.max(0, Math.min(100, Math.round(pct)));
      pctEl.textContent = `${clamped}%`;
      fillEl.classList.remove("indeterminate");
      fillEl.style.width = `${clamped}%`;
    }
  }

  function confirmAction({ title = "Confirm Delete", message = "", confirmLabel = "Delete" }) {
    const dlg = $("modal-confirm");
    if (!dlg || typeof dlg.showModal !== "function") {
      return Promise.resolve(window.confirm(message || title));
    }
    $("confirm-title").textContent = title;
    $("confirm-message").textContent = message;
    $("btn-confirm-ok").textContent = confirmLabel;

    return new Promise((resolve) => {
      let settled = false;
      const cleanup = (result) => {
        if (settled) return;
        settled = true;
        okBtn.removeEventListener("click", onOk);
        cancelBtn.removeEventListener("click", onCancel);
        dlg.removeEventListener("cancel", onDialogCancel);
        if (dlg.open) dlg.close();
        resolve(result);
      };
      const onOk = () => cleanup(true);
      const onCancel = () => cleanup(false);
      const onDialogCancel = (ev) => {
        ev.preventDefault();
        cleanup(false);
      };
      const okBtn = $("btn-confirm-ok");
      const cancelBtn = $("btn-confirm-cancel");
      okBtn.addEventListener("click", onOk);
      cancelBtn.addEventListener("click", onCancel);
      dlg.addEventListener("cancel", onDialogCancel);
      dlg.showModal();
    });
  }

  function clearEditorState() {
    state.activeFileRel = null;
    $("editor-file-label").textContent = "Select a file from the Repository rail";
    $("editor-file-label").title = "";
    $("code-editor").value = "";
    $("code-editor").readOnly = false;
    $("btn-save-file").disabled = true;
    $("btn-delete-file").disabled = true;
    if ($("btn-tree-rename")) $("btn-tree-rename").disabled = true;
    if ($("btn-tree-duplicate")) $("btn-tree-duplicate").disabled = true;
    if ($("btn-tree-delete")) $("btn-tree-delete").disabled = true;
    $("ov-title").value = "";
    $("ov-complexity").value = "";
    $("ov-language").value = "";
    $("ov-notes").value = "";
    $("ov-page-break").checked = false;
    $("ov-col-break").checked = false;
  }

  function closeAllMenus() {
    if (state.openMenuEl) state.openMenuEl.classList.add("hidden");
    if (state.openMenuTrigger) state.openMenuTrigger.setAttribute("aria-expanded", "false");
    state.openMenuEl = null;
    state.openMenuTrigger = null;
  }

  function openPopoverMenu(menuEl, anchorOrPoint, triggerEl = null) {
    if (!menuEl) return;
    const alreadyOpen = state.openMenuEl === menuEl && (!triggerEl || state.openMenuTrigger === triggerEl);
    closeAllMenus();
    if (alreadyOpen && triggerEl) return;

    menuEl.classList.remove("hidden");
    const rect = menuEl.getBoundingClientRect();
    let x = 12;
    let y = 56;
    if (anchorOrPoint && typeof anchorOrPoint.getBoundingClientRect === "function") {
      const ar = anchorOrPoint.getBoundingClientRect();
      x = ar.left;
      y = ar.bottom + 4;
      if (x + rect.width > window.innerWidth - 8) {
        x = Math.max(8, ar.right - rect.width);
      }
    } else if (anchorOrPoint && typeof anchorOrPoint.x === "number") {
      x = anchorOrPoint.x;
      y = anchorOrPoint.y;
    }
    x = Math.max(8, Math.min(x, window.innerWidth - rect.width - 8));
    if (y + rect.height > window.innerHeight - 8) {
      y = Math.max(8, window.innerHeight - rect.height - 8);
    }
    menuEl.style.left = `${Math.round(x)}px`;
    menuEl.style.top = `${Math.round(y)}px`;
    state.openMenuEl = menuEl;
    state.openMenuTrigger = triggerEl;
    if (triggerEl) triggerEl.setAttribute("aria-expanded", "true");
  }

  function buildPortableProfileForCI() {
    if (!state.profile) return null;
    const clone = JSON.parse(JSON.stringify(state.profile));
    clone.project = clone.project || {};
    clone.project.target_dir = ".";
    clone.project.output_dir = "dist";
    clone.selected_rel_paths = null;
    return clone;
  }

  function downloadTextFile(filename, content, mime = "text/plain;charset=utf-8") {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }

  function buildGithubWorkflowYaml() {
    const mode = ($("ci-mode-select") && $("ci-mode-select").value) || "artifact";
    const branch = (($("ci-branch") && $("ci-branch").value) || "main").trim() || "main";
    const outputDir = (($("ci-output-dir") && $("ci-output-dir").value) || "dist").trim() || "dist";
    const basename = (($("ci-basename") && $("ci-basename").value) || "Repo2PDF_Output").trim() || "Repo2PDF_Output";
    const useCustom = $("ci-use-custom-profile") ? $("ci-use-custom-profile").checked : true;
    const rawPreset = ($("preset-select") && $("preset-select").value) || "default";
    const preset = rawPreset.startsWith("custom:") ? "default" : rawPreset;
    const needsWrite = mode === "commit" || mode === "release";

    const lines = [
      "name: Build Repository PDF",
      "",
      "on:",
      "  push:",
      `    branches: [${JSON.stringify(branch)}]`,
      '    paths-ignore: ["**/*.pdf", "**/*.tex"]',
      "  workflow_dispatch:",
      "",
      "permissions:",
      `  contents: ${needsWrite ? "write" : "read"}`,
      "",
      "jobs:",
      "  build-pdf:",
      "    runs-on: ubuntu-latest",
      "    steps:",
      "      - uses: actions/checkout@v4",
      "",
      "      - uses: Ahmed-Salamaa/repo2pdf@v3",
      "        with:",
    ];
    if (useCustom) lines.push('          profile: "repo2pdf.profile.json"');
    lines.push(`          preset: ${JSON.stringify(preset)}`);
    lines.push(`          output_dir: ${JSON.stringify(outputDir)}`);
    lines.push(`          basename: ${JSON.stringify(basename)}`);
    lines.push('          format: "pdf"');
    if (mode === "commit") {
      lines.push("          commit: true");
    } else if (mode === "release") {
      lines.push('          release_tag: "latest-pdf"');
    }
    return lines.join("\n") + "\n";
  }

  function openGithubCiModal() {
    closeAllMenus();
    if ($("ci-basename") && state.profile && state.profile.project && state.profile.project.output_basename) {
      $("ci-basename").value = state.profile.project.output_basename;
    }
    if ($("ci-workflow-preview")) {
      $("ci-workflow-preview").textContent = buildGithubWorkflowYaml();
    }
    $("modal-github-ci").showModal();
  }

  async function api(url, opts = {}) {
    const res = await fetch(url, opts);
    const ctype = res.headers.get("content-type") || "";
    const data = ctype.includes("application/json") ? await res.json() : null;
    if (!res.ok) {
      const err = new Error((data && data.error) || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  function setView(viewName) {
    const isStudio = viewName === "studio";
    document.body.classList.toggle("in-studio", isStudio);
    $("landing-view").classList.toggle("hidden", isStudio);
    $("studio-view").classList.toggle("hidden", !isStudio);
    $("studio-topbar-controls").classList.toggle("hidden", !isStudio);
    $("btn-switch-studio").textContent = isStudio ? "Overview" : "Studio";
    try {
      window.localStorage.setItem(STORAGE_KEYS.lastView, isStudio ? "studio" : "landing");
    } catch (_e) {
    }
  }

  async function init() {
    migrateLegacyStorage();
    applyUiStyleState(loadUiStyleState());

    const [health, schemaRes] = await Promise.all([api("/api/health"), api("/api/schema")]);
    state.schema = schemaRes.schema;
    state.presets = schemaRes.presets;
    if (health && health.version) {
      if ($("brand-ver")) $("brand-ver").textContent = `v${health.version}`;
      document.title = `Repo2PDF v${health.version} — Universal Repository-to-PDF Studio`;
    }
    if (health && health.max_upload_mb) {
      state.maxUploadBytes = Number(health.max_upload_mb) * 1024 * 1024;
    }

    const tb = $("toolchain-bar");
    tb.innerHTML = "";
    for (const [tool, ok] of Object.entries(health.tools || {})) {
      const span = document.createElement("span");
      span.className = `tool-chip ${ok ? "ok" : "miss"}`;
      span.textContent = tool;
      tb.appendChild(span);
    }

    const sel = $("preset-select");
    const grid = $("landing-preset-grid");
    grid.innerHTML = "";
    for (const [key, info] of Object.entries(state.presets)) {
      const p = info.profile || {};
      const pg = p.page || {};
      const ty = p.typography || {};
      const card = document.createElement("div");
      card.className = "preset-card";
      card.innerHTML =
        `<div>` +
        `<h3>${escapeHtml(info.name)}</h3>` +
        `<p>${escapeHtml(info.description)}</p>` +
        `<div class="preset-tags">` +
        `<span class="preset-tag">${escapeHtml(String(pg.columns || 2))} col</span>` +
        `<span class="preset-tag">${escapeHtml(pg.orientation || "portrait")}</span>` +
        `<span class="preset-tag">${escapeHtml(ty.font_size || "10pt")}</span>` +
        `</div>` +
        `</div>`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-secondary";
      btn.textContent = "Open in Studio";
      const demoMode = (key === "tech_docs" || key === "codebase_handbook" || key === "academic_notes") ? "demo_docs" : "demo";
      btn.addEventListener("click", () => createProject({ mode: demoMode, preset: key }, { explicitPreset: true }));
      card.appendChild(btn);
      grid.appendChild(card);
    }

    const savedStyleObj = loadLocalJson(STORAGE_KEYS.savedStyle, null);
    renderPresetSelect(savedStyleObj && savedStyleObj.presetKey ? savedStyleObj.presetKey : "default");
    renderUiThemeGrid();

    wireEvents();
    const projListData = await refreshWorkspaceList();
    if (window.location.hash === "#studio") {
      await createProject({ mode: "demo", preset: "default" }, { explicitPreset: true });
    } else if (window.location.hash.startsWith("#project=")) {
      const pid = window.location.hash.slice("#project=".length).trim();
      if (pid) {
        try {
          const proj = await api(`/api/projects/${encodeURIComponent(pid)}`);
          applyProjectPayload(proj, true);
          setView("studio");
          prefetchProjectFiles(proj.project_id, proj.tree);
        } catch (err) {
          window.location.hash = "";
          showToast("Workspace files expired on server; your browser styles remain saved.");
        }
      }
    } else {
      let resumePid = null;
      if (projListData && projListData.active_job && projListData.active_job.project_id) {
        resumePid = projListData.active_job.project_id;
      } else {
        try {
          if (window.localStorage.getItem(STORAGE_KEYS.lastView) === "studio") {
            const lastPid = window.localStorage.getItem(STORAGE_KEYS.lastProjectId);
            const projs = (projListData && projListData.projects) || [];
            if (lastPid && projs.some((p) => p.project_id === lastPid)) {
              resumePid = lastPid;
            }
          }
        } catch (_e) {
        }
      }
      if (resumePid) {
        try {
          const proj = await api(`/api/projects/${encodeURIComponent(resumePid)}`);
          applyProjectPayload(proj, true);
          setView("studio");
          prefetchProjectFiles(proj.project_id, proj.tree);
        } catch (_err) {
        }
      }
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function wireEvents() {
    $("btn-go-landing").addEventListener("click", () => {
      window.location.hash = "";
      setView("landing");
    });
    $("workspace-select").addEventListener("change", async (e) => {
      const pid = e.target.value;
      if (!pid || pid === state.projectId) return;
      try {
        const proj = await api(`/api/projects/${encodeURIComponent(pid)}`);
        applyProjectPayload(proj, true);
        setView("studio");
        prefetchProjectFiles(proj.project_id, proj.tree);
      } catch (err) {
        showToast(err.message);
      }
    });
    $("btn-switch-studio").addEventListener("click", async () => {
      if ($("studio-view").classList.contains("hidden")) {
        if (state.projectId) {
          setView("studio");
          return;
        }
        const opts = Array.from($("workspace-select").options).map((o) => o.value).filter(Boolean);
        let lastPid = null;
        try {
          lastPid = window.localStorage.getItem(STORAGE_KEYS.lastProjectId);
        } catch (_e) {
        }
        const targetPid = (lastPid && opts.includes(lastPid)) ? lastPid : opts[0];
        if (targetPid) {
          try {
            const proj = await api(`/api/projects/${encodeURIComponent(targetPid)}`);
            applyProjectPayload(proj, true);
            setView("studio");
            prefetchProjectFiles(proj.project_id, proj.tree);
            return;
          } catch (_err) {
          }
        }
        await createProject({ mode: "demo", preset: "default" });
      } else {
        setView("landing");
      }
    });

    $("btn-toggle-theme").addEventListener("click", () => {
      const cur = loadUiStyleState();
      const curMeta = UI_THEMES[cur.themeId] || UI_THEMES["paper-light"];
      const nextId = curMeta.isDark ? "paper-light" : "slate-dark";
      const next = { ...cur, themeId: nextId, tokens: {} };
      saveUiStyleState(next);
      applyUiStyleState(next);
    });

    if ($("btn-ui-theme")) {
      $("btn-ui-theme").addEventListener("click", () => {
        renderUiThemeGrid();
        syncUiStyleModalInputs(loadUiStyleState());
        $("modal-ui-style").showModal();
      });
    }

    [
      ["ui-tok-ground", "ground"],
      ["ui-tok-surface", "surface"],
      ["ui-tok-ink", "ink"],
      ["ui-tok-accent", "accent"],
      ["ui-tok-border", "border"],
    ].forEach(([elId, tokKey]) => {
      const el = $(elId);
      if (!el) return;
      el.addEventListener("input", () => {
        const st = loadUiStyleState();
        st.tokens = { ...(st.tokens || {}), [tokKey]: el.value };
        saveUiStyleState(st);
        applyUiStyleState(st);
      });
    });

    if ($("ui-tok-radius")) {
      $("ui-tok-radius").addEventListener("input", () => {
        const st = loadUiStyleState();
        st.tokens = { ...(st.tokens || {}), radius: Number($("ui-tok-radius").value) };
        saveUiStyleState(st);
        applyUiStyleState(st);
      });
    }
    if ($("ui-tok-font")) {
      $("ui-tok-font").addEventListener("input", () => {
        const st = loadUiStyleState();
        st.tokens = { ...(st.tokens || {}), fontSize: Number($("ui-tok-font").value) };
        saveUiStyleState(st);
        applyUiStyleState(st);
      });
    }
    if ($("custom-ui-css")) {
      $("custom-ui-css").addEventListener("input", () => {
        const st = loadUiStyleState();
        st.customCss = $("custom-ui-css").value;
        saveUiStyleState(st);
        applyUiStyleState(st);
      });
    }
    if ($("btn-import-ui-theme")) {
      $("btn-import-ui-theme").addEventListener("click", () => triggerFilePicker($("input-import-ui-theme")));
    }
    if ($("input-import-ui-theme")) {
      $("input-import-ui-theme").addEventListener("change", async (e) => {
        const file = e.target.files[0];
        try {
          if (!file) return;
          const text = await file.text();
          const st = loadUiStyleState();
          if (file.name.toLowerCase().endsWith(".json")) {
            const parsed = JSON.parse(text);
            const next = {
              themeId: UI_THEMES[parsed.themeId] ? parsed.themeId : st.themeId,
              tokens: parsed.tokens && typeof parsed.tokens === "object" ? parsed.tokens : {},
              customCss: typeof parsed.customCss === "string" ? parsed.customCss : "",
            };
            saveUiStyleState(next);
            applyUiStyleState(next);
            renderUiThemeGrid();
            showToast(`Loaded UI theme: ${file.name}`);
          } else {
            const next = { ...st, customCss: text };
            saveUiStyleState(next);
            applyUiStyleState(next);
            showToast(`Loaded custom CSS: ${file.name}`);
          }
        } catch (err) {
          showToast("Failed to load UI theme: " + err.message, { error: true });
        } finally {
          e.target.value = "";
        }
      });
    }
    if ($("btn-export-ui-theme")) {
      $("btn-export-ui-theme").addEventListener("click", () => {
        downloadTextFile("repo2pdf-ui-theme.json", JSON.stringify(loadUiStyleState(), null, 2), "application/json");
        showToast("Exported repo2pdf-ui-theme.json.");
      });
    }
    if ($("btn-reset-ui-theme")) {
      $("btn-reset-ui-theme").addEventListener("click", () => {
        const next = { themeId: "paper-light", tokens: {}, customCss: "" };
        saveUiStyleState(next);
        applyUiStyleState(next);
        renderUiThemeGrid();
        showToast("Reset UI appearance to Paper Light default.");
      });
    }
    if ($("btn-close-ui-style")) {
      $("btn-close-ui-style").addEventListener("click", () => $("modal-ui-style").close());
    }

    $("btn-start-demo").addEventListener("click", () => createProject({ mode: "demo", preset: "default" }));
    if ($("btn-start-docs-demo")) {
      $("btn-start-docs-demo").addEventListener("click", () => createProject({ mode: "demo_docs", preset: "tech_docs" }, { explicitPreset: true }));
    }
    $("btn-start-blank").addEventListener("click", () => createProject({ mode: "empty", preset: "default" }));
    $("btn-landing-folder").addEventListener("click", () => triggerFilePicker($("input-folder-upload")));
    $("btn-landing-zip").addEventListener("click", () => triggerFilePicker($("input-zip-upload")));

    $("btn-repo-add-menu").addEventListener("click", (e) => {
      e.stopPropagation();
      openPopoverMenu($("menu-repo-add"), e.currentTarget, e.currentTarget);
    });
    $("btn-repo-options-menu").addEventListener("click", (e) => {
      e.stopPropagation();
      const curSort = (state.profile && state.profile.project && state.profile.project.sort_order) || "dirs_first_alpha";
      document.querySelectorAll("#menu-repo-options [data-sort]").forEach((btn) => {
        btn.classList.toggle("active-opt", btn.dataset.sort === curSort);
      });
      openPopoverMenu($("menu-repo-options"), e.currentTarget, e.currentTarget);
    });
    $("btn-profile-menu").addEventListener("click", (e) => {
      e.stopPropagation();
      openPopoverMenu($("menu-profile"), e.currentTarget, e.currentTarget);
    });

    document.addEventListener("click", (e) => {
      if (state.openMenuEl && !state.openMenuEl.contains(e.target)) {
        closeAllMenus();
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeAllMenus();
    });
    window.addEventListener("resize", closeAllMenus);

    $("btn-upload-folder").addEventListener("click", () => {
      closeAllMenus();
      triggerFilePicker($("input-folder-upload"));
    });
    $("btn-upload-zip").addEventListener("click", () => {
      closeAllMenus();
      triggerFilePicker($("input-zip-upload"));
    });
    $("btn-add-files").addEventListener("click", () => {
      closeAllMenus();
      triggerFilePicker($("input-add-files"));
    });
    $("input-add-files").addEventListener("change", async (e) => {
      const files = Array.from(e.target.files || []);
      try {
        if (!files.length || !state.projectId) return;
        const rawEntries = files.map((f) => ({ file: f, rawPath: f.name }));
        await uploadFileEntries(rawEntries, { intoExistingProjectId: state.projectId });
      } finally {
        e.target.value = "";
      }
    });
    $("btn-delete-workspace").addEventListener("click", deleteCurrentWorkspace);
    $("btn-menu-delete-workspace").addEventListener("click", () => {
      closeAllMenus();
      deleteCurrentWorkspace();
    });

    $("form-landing-github").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (state.isUploading) return;
      const url = $("landing-github-url").value.trim();
      if (!url) return;
      const btn = $("btn-landing-github");
      btn.textContent = "Importing...";
      state.isUploading = true;
      setUploadControlsDisabled(true);
      setUploadBanner({
        active: true,
        title: `Importing ${url}...`,
        detail: "Fetching archive from GitHub — please keep this tab open.",
        indeterminate: true,
      });
      try {
        const proj = await createProject({ mode: "github", github_url: url, preset: "default" });
        if (proj) showToast("Imported GitHub repository.");
      } finally {
        state.isUploading = false;
        setUploadBanner({ active: false });
        setUploadControlsDisabled(false);
        btn.textContent = "Import GitHub Repo";
      }
    });

    $("btn-open-github").addEventListener("click", () => {
      closeAllMenus();
      if (!state.isUploading) $("modal-github").showModal();
    });
    $("btn-cancel-github").addEventListener("click", () => $("modal-github").close());
    $("form-studio-github").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (state.isUploading) return;
      const url = $("studio-github-url").value.trim();
      if (!url) return;
      const btn = $("btn-submit-github");
      btn.textContent = "Importing...";
      state.isUploading = true;
      setUploadControlsDisabled(true);
      setUploadBanner({
        active: true,
        title: `Importing ${url}...`,
        detail: "Fetching archive from GitHub — please keep this tab open.",
        indeterminate: true,
      });
      try {
        const proj = await createProject({ mode: "github", github_url: url, preset: $("preset-select").value || "default" });
        if (proj) {
          $("modal-github").close();
          showToast("Imported GitHub repository.");
        }
      } finally {
        state.isUploading = false;
        setUploadBanner({ active: false });
        setUploadControlsDisabled(false);
        btn.textContent = "Import Repo";
      }
    });

    $("input-folder-upload").addEventListener("change", handleFolderUpload);
    $("input-zip-upload").addEventListener("change", handleZipUpload);

    const dz = $("dropzone");
    dz.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("drag-over"); });
    dz.addEventListener("dragleave", () => dz.classList.remove("drag-over"));
    dz.addEventListener("drop", async (e) => {
      e.preventDefault();
      dz.classList.remove("drag-over");
      if (state.isUploading) {
        showToast("Please wait for the current upload to finish.");
        return;
      }
      const dt = e.dataTransfer;
      if (!dt) return;
      const files = Array.from(dt.files || []);
      const items = dt.items ? Array.from(dt.items) : [];
      const hasDirectoryEntry = items.some((it) => {
        if (typeof it.webkitGetAsEntry !== "function") return false;
        const entry = it.webkitGetAsEntry();
        return Boolean(entry && entry.isDirectory);
      });
      if (!hasDirectoryEntry && files.length === 1 && files[0].name.toLowerCase().endsWith(".zip")) {
        await uploadZipFile(files[0]);
        return;
      }
      try {
        const extracted = await extractDroppedEntries(dt);
        if (!extracted.entries.length) {
          showToast("No files found in dropped selection.", { error: true });
          return;
        }
        if (extracted.hasDirectory || !state.projectId) {
          await uploadFileEntries(extracted.entries, { folderName: extracted.folderName });
        } else {
          await uploadFileEntries(extracted.entries, { intoExistingProjectId: state.projectId });
        }
      } catch (err) {
        showToast(err.message || "Failed to read dropped items.", { error: true });
      }
    });

    $("btn-apply-preset").addEventListener("click", async () => {
      const key = $("preset-select").value;
      if (!key || !state.profile) return;
      let sourceProfile = null;
      let appliedLabel = key;
      if (key.startsWith("custom:")) {
        const cid = key.slice("custom:".length);
        const found = loadSavedDocStyles().find((s) => s.id === cid);
        if (!found) return;
        sourceProfile = JSON.parse(JSON.stringify(state.profile));
        mergeStyleSnapshot(sourceProfile, found.style);
        appliedLabel = found.name;
      } else if (state.presets[key]) {
        sourceProfile = JSON.parse(JSON.stringify(state.presets[key].profile));
        appliedLabel = state.presets[key].name;
      } else {
        return;
      }
      sourceProfile.item_overrides = state.profile.item_overrides || {};
      sourceProfile.selected_rel_paths = state.profile.selected_rel_paths || null;
      state.profile = sourceProfile;
      renderCategoryTabs();
      renderSchemaForm();
      scheduleBlueprint();
      await persistProfile(false);
      showToast(`Applied style: ${appliedLabel}`);
    });

    if ($("btn-save-custom-style")) {
      $("btn-save-custom-style").addEventListener("click", () => {
        closeAllMenus();
        if (!state.profile) return;
        if ($("custom-style-name")) $("custom-style-name").value = "";
        $("modal-save-style").showModal();
      });
    }
    if ($("btn-cancel-save-style")) {
      $("btn-cancel-save-style").addEventListener("click", () => $("modal-save-style").close());
    }
    if ($("form-save-style")) {
      $("form-save-style").addEventListener("submit", (e) => {
        e.preventDefault();
        if (!state.profile) return;
        const name = ($("custom-style-name").value || "").trim();
        if (!name) return;
        const snap = extractStyleSnapshot(state.profile);
        const list = loadSavedDocStyles();
        const existing = list.find((item) => item.name.toLowerCase() === name.toLowerCase());
        let targetId;
        if (existing) {
          existing.name = name;
          existing.style = snap;
          targetId = existing.id;
        } else {
          targetId = `s_${Date.now().toString(36)}`;
          list.push({ id: targetId, name, style: snap });
        }
        saveSavedDocStyles(list);
        renderPresetSelect(`custom:${targetId}`);
        $("modal-save-style").close();
        showToast(`Saved custom style: ${name}`);
      });
    }
    if ($("btn-delete-custom-style")) {
      $("btn-delete-custom-style").addEventListener("click", () => {
        closeAllMenus();
        const sel = $("preset-select");
        if (!sel || !sel.value.startsWith("custom:")) {
          showToast("Select a custom style under 'My Saved Styles' first.", { error: true });
          return;
        }
        const cid = sel.value.slice("custom:".length);
        const next = loadSavedDocStyles().filter((item) => item.id !== cid);
        saveSavedDocStyles(next);
        renderPresetSelect("default");
        showToast("Deleted saved custom style.");
      });
    }

    $("btn-export-profile").addEventListener("click", () => {
      closeAllMenus();
      if (!state.profile) return;
      downloadTextFile("repo2pdf.profile.json", JSON.stringify(state.profile, null, 2), "application/json");
      showToast("Exported repo2pdf.profile.json.");
    });

    $("btn-export-ci-profile").addEventListener("click", () => {
      closeAllMenus();
      const portable = buildPortableProfileForCI();
      if (!portable) return;
      downloadTextFile("repo2pdf.profile.json", JSON.stringify(portable, null, 2), "application/json");
      showToast("Exported portable CI layout (repo2pdf.profile.json).");
    });

    $("btn-open-gh-ci").addEventListener("click", openGithubCiModal);
    $("btn-topbar-gh-ci").addEventListener("click", openGithubCiModal);
    ["ci-mode-select", "ci-branch", "ci-output-dir", "ci-basename", "ci-use-custom-profile"].forEach((id) => {
      const el = $(id);
      if (el) {
        el.addEventListener("input", () => { $("ci-workflow-preview").textContent = buildGithubWorkflowYaml(); });
        el.addEventListener("change", () => { $("ci-workflow-preview").textContent = buildGithubWorkflowYaml(); });
      }
    });
    $("btn-ci-download-profile").addEventListener("click", () => {
      const portable = buildPortableProfileForCI();
      if (!portable) return;
      downloadTextFile("repo2pdf.profile.json", JSON.stringify(portable, null, 2), "application/json");
      showToast("Downloaded repo2pdf.profile.json.");
    });
    $("btn-ci-download-yml").addEventListener("click", () => {
      downloadTextFile("repo2pdf.yml", buildGithubWorkflowYaml(), "text/yaml;charset=utf-8");
      showToast("Downloaded repo2pdf.yml.");
    });
    $("btn-ci-copy").addEventListener("click", async () => {
      await navigator.clipboard.writeText($("ci-workflow-preview").textContent || "");
      showToast("Copied GitHub Actions workflow YAML.");
    });
    $("btn-close-gh-ci").addEventListener("click", () => $("modal-github-ci").close());

    $("btn-import-profile").addEventListener("click", () => {
      closeAllMenus();
      triggerFilePicker($("input-import-profile"));
    });
    $("input-import-profile").addEventListener("change", async (e) => {
      const file = e.target.files[0];
      try {
        if (!file) return;
        const parsed = JSON.parse(await file.text());
        state.profile = parsed;
        renderCategoryTabs();
        renderSchemaForm();
        scheduleBlueprint();
        await persistProfile(true);
        showToast("Imported JSON profile.");
      } catch (err) {
        showToast("Invalid profile JSON: " + err.message, { error: true });
      } finally {
        e.target.value = "";
      }
    });

    document.querySelectorAll(".stage-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".stage-tab").forEach((b) => b.classList.remove("active"));
        document.querySelectorAll(".stage-panel").forEach((p) => p.classList.remove("active"));
        btn.classList.add("active");
        $("stage-" + btn.dataset.stage).classList.add("active");
        if (btn.dataset.stage === "tex") refreshTexPreview();
      });
    });

    $("tree-search").addEventListener("input", renderFileTree);
    $("btn-sel-all").addEventListener("click", () => { closeAllMenus(); setAllSelected(true); });
    $("btn-sel-none").addEventListener("click", () => { closeAllMenus(); setAllSelected(false); });
    $("btn-sel-invert").addEventListener("click", () => { closeAllMenus(); invertSelection(); });
    $("btn-sel-code").addEventListener("click", () => { closeAllMenus(); selectByKind("code"); });
    $("btn-sel-docs").addEventListener("click", () => { closeAllMenus(); selectByKind("docs"); });
    $("btn-expand-all").addEventListener("click", () => { closeAllMenus(); setAllExpanded(true); });
    $("btn-collapse-all").addEventListener("click", () => { closeAllMenus(); setAllExpanded(false); });
    document.querySelectorAll("#menu-repo-options [data-sort]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        closeAllMenus();
        if (!state.profile || !state.profile.project) return;
        state.profile.project.sort_order = btn.dataset.sort;
        if (state.activeCatId === "project") renderSchemaForm();
        await persistProfile(true);
        showToast(`Sorted by: ${btn.textContent.replace("Sort: ", "")}`);
      });
    });
    $("btn-reset-order").addEventListener("click", async () => {
      closeAllMenus();
      if (!state.profile) return;
      if (state.profile.item_overrides) {
        for (const k of Object.keys(state.profile.item_overrides)) {
          delete state.profile.item_overrides[k].order_index;
        }
      }
      if (state.profile.project) state.profile.project.sort_order = "dirs_first_alpha";
      if (state.activeCatId === "project") renderSchemaForm();
      await persistProfile(true);
      showToast("Reset custom ordering.");
    });
    $("btn-rescan-repo").addEventListener("click", async () => {
      closeAllMenus();
      await persistProfile(true);
      showToast("Rescanned repository.");
    });
    $("btn-download-workspace").addEventListener("click", () => {
      closeAllMenus();
      if (!state.projectId) return;
      const a = document.createElement("a");
      a.href = `/api/projects/${encodeURIComponent(state.projectId)}/archive.zip`;
      a.download = "";
      document.body.appendChild(a);
      a.click();
      a.remove();
    });
    $("btn-move-up").addEventListener("click", () => moveFocusedItem(-1));
    $("btn-move-down").addEventListener("click", () => moveFocusedItem(1));
    $("btn-tree-rename").addEventListener("click", () => {
      if (state.activeFileRel) openRenameModal(state.activeFileRel);
    });
    $("btn-tree-duplicate").addEventListener("click", () => {
      if (state.activeFileRel) duplicateFilePath(state.activeFileRel);
    });

    $("btn-new-file").addEventListener("click", () => {
      closeAllMenus();
      $("modal-new-file").showModal();
    });
    $("btn-cancel-new-file").addEventListener("click", () => $("modal-new-file").close());
    $("form-new-file").addEventListener("submit", async (e) => {
      e.preventDefault();
      const rel = $("new-file-path").value.trim().replace(/\\/g, "/").replace(/^\/+/, "");
      if (!rel || !state.projectId) return;
      try {
        const initialContent = "// New template\n";
        const proj = await api(`/api/projects/${state.projectId}/file`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path: rel, content: initialContent }),
        });
        state.fileCache.set(rel, { binary: false, content: initialContent });
        if (state.profile && Array.isArray(state.profile.selected_rel_paths) && !state.profile.selected_rel_paths.includes(rel)) {
          state.profile.selected_rel_paths.push(rel);
          saveLocalProfileState();
        }
        $("modal-new-file").close();
        $("new-file-path").value = "";
        applyProjectPayload(proj, false);
        await openFileInEditor(rel);
        showToast(`Created ${rel}`);
      } catch (err) {
        showToast(err.message, { error: true });
      }
    });

    $("btn-new-folder").addEventListener("click", () => {
      closeAllMenus();
      $("modal-new-folder").showModal();
    });
    $("btn-cancel-new-folder").addEventListener("click", () => $("modal-new-folder").close());
    $("form-new-folder").addEventListener("submit", async (e) => {
      e.preventDefault();
      const folder = $("new-folder-path").value.trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
      const starter = ($("new-folder-starter").value.trim() || "template.cpp").replace(/\\/g, "/").replace(/^\/+/, "");
      if (!folder || !state.projectId) return;
      const rel = `${folder}/${starter}`;
      try {
        const initialContent = `// ${folder}\n`;
        const proj = await api(`/api/projects/${state.projectId}/file`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path: rel, content: initialContent }),
        });
        state.expandedDirs.add(folder);
        state.fileCache.set(rel, { binary: false, content: initialContent });
        if (state.profile && Array.isArray(state.profile.selected_rel_paths) && !state.profile.selected_rel_paths.includes(rel)) {
          state.profile.selected_rel_paths.push(rel);
          saveLocalProfileState();
        }
        $("modal-new-folder").close();
        $("new-folder-path").value = "";
        applyProjectPayload(proj, false);
        await openFileInEditor(rel);
        showToast(`Created folder ${folder}`);
      } catch (err) {
        showToast(err.message, { error: true });
      }
    });

    $("btn-cancel-rename").addEventListener("click", () => $("modal-rename").close());
    $("form-rename").addEventListener("submit", async (e) => {
      e.preventDefault();
      const oldPath = state.renameOldPath;
      const newPath = $("rename-new-path").value.trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
      if (!oldPath || !newPath || !state.projectId) return;
      if (oldPath === newPath) {
        $("modal-rename").close();
        return;
      }
      try {
        const proj = await api(`/api/projects/${encodeURIComponent(state.projectId)}/rename`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ old_path: oldPath, new_path: newPath }),
        });
        remapLocalPaths(oldPath, newPath);
        $("modal-rename").close();
        applyProjectPayload(proj, false);
        if (state.activeFileRel && findTreeNode(state.tree, state.activeFileRel)) {
          const movedNode = findTreeNode(state.tree, state.activeFileRel);
          if (movedNode && !movedNode.is_dir) {
            $("editor-file-label").textContent = state.activeFileRel;
            $("editor-file-label").title = state.activeFileRel;
          }
        }
        if ($("stage-tex").classList.contains("active")) refreshTexPreview();
        showToast(`Renamed to ${newPath}`);
      } catch (err) {
        showToast(err.message, { error: true });
      }
    });

    $("item-act-rename").addEventListener("click", () => {
      const target = state.menuTargetNode;
      closeAllMenus();
      if (target) openRenameModal(target.rel_path);
    });
    $("item-act-duplicate").addEventListener("click", () => {
      const target = state.menuTargetNode;
      closeAllMenus();
      if (target && !target.is_dir) duplicateFilePath(target.rel_path);
    });
    $("item-act-copy-path").addEventListener("click", async () => {
      const target = state.menuTargetNode;
      closeAllMenus();
      if (!target) return;
      await navigator.clipboard.writeText(target.rel_path);
      showToast(`Copied: ${target.rel_path}`);
    });
    $("item-act-delete").addEventListener("click", () => {
      const target = state.menuTargetNode;
      closeAllMenus();
      if (target) deleteItemPath(target.rel_path, target.is_dir, target);
    });

    $("btn-save-file").addEventListener("click", saveActiveFile);
    $("btn-delete-file").addEventListener("click", deleteActiveFile);
    $("btn-tree-delete").addEventListener("click", deleteActiveFile);
    $("code-editor").addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (!$("btn-save-file").disabled) saveActiveFile();
      }
    });

    ["ov-title", "ov-complexity", "ov-language", "ov-notes", "ov-page-break", "ov-col-break"].forEach((id) => {
      $(id).addEventListener("change", saveActiveItemOverride);
    });

    $("btn-refresh-tex").addEventListener("click", refreshTexPreview);
    $("btn-copy-tex").addEventListener("click", async () => {
      await navigator.clipboard.writeText($("tex-preview").textContent || "");
      showToast("LaTeX source copied.");
    });

    $("btn-compile-pdf").addEventListener("click", compilePdf);
    $("btn-view-mode").addEventListener("click", () => {
      state.viewMode = state.viewMode === "sheet" ? "native" : "sheet";
      $("btn-view-mode").textContent = state.viewMode === "sheet" ? "Vector PDF" : "Sheet View";
      renderPdfPage();
    });
    $("artifact-select").addEventListener("change", () => {
      state.activeArtifactIdx = Number($("artifact-select").value) || 0;
      state.activePage = 1;
      renderPdfPage();
    });
    $("btn-prev-page").addEventListener("click", () => {
      if (state.activePage > 1) { state.activePage--; renderPdfPage(); }
    });
    $("btn-next-page").addEventListener("click", () => {
      const art = getActiveArtifact();
      if (art && state.activePage < art.page_count) { state.activePage++; renderPdfPage(); }
    });
    $("btn-zoom-out").addEventListener("click", () => {
      state.zoomPct = Math.max(50, state.zoomPct - 15);
      $("pdf-page-img").style.width = `${state.zoomPct}%`;
    });
    $("btn-zoom-in").addEventListener("click", () => {
      state.zoomPct = Math.min(200, state.zoomPct + 15);
      $("pdf-page-img").style.width = `${state.zoomPct}%`;
    });

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && state.job && (state.job.status === "queued" || state.job.status === "running")) {
        pollJob(state.job.job_id, 0, true);
      }
    });
  }

  async function createProject(bodyObj, opts = {}) {
    try {
      if (bodyObj.preset && $("preset-select")) {
        $("preset-select").value = bodyObj.preset;
      }
      const proj = await api("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyObj),
      });
      if (!opts.explicitPreset) {
        const savedStyleObj = loadLocalJson(STORAGE_KEYS.savedStyle, null);
        if (savedStyleObj && savedStyleObj.style) {
          mergeStyleSnapshot(proj.profile, savedStyleObj.style);
        }
      }
      applyProjectPayload(proj, true, { saveStyleNow: true });
      setView("studio");
      prefetchProjectFiles(proj.project_id, proj.tree);
      return proj;
    } catch (err) {
      showToast(err.message, { error: true });
      return null;
    }
  }

  function triggerFilePicker(inputEl) {
    if (!inputEl) return;
    if (state.isUploading) {
      showToast("Please wait for the current upload to finish.");
      return;
    }
    inputEl.value = "";
    inputEl.click();
  }

  function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    const chunkSize = 0x8000;
    const parts = [];
    for (let i = 0; i < bytes.length; i += chunkSize) {
      parts.push(String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize)));
    }
    return btoa(parts.join(""));
  }

  const SKIP_UPLOAD_DIRS = new Set([
    ".git", ".hg", ".svn", "node_modules", ".venv", "venv",
    "__pycache__", ".pytest_cache", ".mypy_cache", ".tox",
    ".vscode", ".idea", "__macosx",
  ]);
  const SKIP_UPLOAD_FILES = new Set([".ds_store", "thumbs.db", "desktop.ini"]);
  const SKIP_UPLOAD_EXTS = [
    ".pyc", ".pyo", ".o", ".obj", ".a", ".so", ".dylib",
    ".dll", ".exe", ".class", ".aux", ".fls", ".fdb_latexmk",
    ".synctex.gz", ".toc",
  ];

  function shouldSkipUploadPath(relPath) {
    const parts = relPath.split("/").filter(Boolean);
    if (!parts.length) return true;
    for (let i = 0; i < parts.length - 1; i++) {
      if (SKIP_UPLOAD_DIRS.has(parts[i].toLowerCase())) return true;
    }
    const base = parts[parts.length - 1].toLowerCase();
    if (SKIP_UPLOAD_FILES.has(base)) return true;
    return SKIP_UPLOAD_EXTS.some((ext) => base.endsWith(ext));
  }

  async function readAllDirectoryEntries(dirEntry) {
    const reader = dirEntry.createReader();
    const out = [];
    while (true) {
      const batch = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
      if (!batch || !batch.length) break;
      out.push(...batch);
    }
    return out;
  }

  async function collectEntryFiles(entry, prefix = "") {
    if (!entry) return [];
    if (entry.isFile) {
      const file = await new Promise((resolve, reject) => entry.file(resolve, reject));
      return [{ file, rawPath: prefix ? `${prefix}/${entry.name}` : entry.name }];
    }
    if (entry.isDirectory) {
      if (SKIP_UPLOAD_DIRS.has(entry.name.toLowerCase())) return [];
      const nextPrefix = prefix ? `${prefix}/${entry.name}` : entry.name;
      const children = await readAllDirectoryEntries(entry);
      const out = [];
      for (const ch of children) {
        const sub = await collectEntryFiles(ch, nextPrefix);
        out.push(...sub);
      }
      return out;
    }
    return [];
  }

  async function extractDroppedEntries(dataTransfer) {
    const items = dataTransfer && dataTransfer.items ? Array.from(dataTransfer.items) : [];
    const hasGetAsEntry = items.some((it) => typeof it.webkitGetAsEntry === "function");
    if (hasGetAsEntry) {
      const roots = items.map((it) => it.webkitGetAsEntry()).filter(Boolean);
      const hasDirectory = roots.some((r) => r.isDirectory);
      const entries = [];
      for (const root of roots) {
        const collected = await collectEntryFiles(root, "");
        entries.push(...collected);
      }
      const folderName = (hasDirectory && roots.length === 1 && roots[0].isDirectory) ? roots[0].name : "";
      return { entries, hasDirectory, folderName };
    }
    const files = Array.from((dataTransfer && dataTransfer.files) || []);
    return {
      entries: files.map((f) => ({ file: f, rawPath: f.webkitRelativePath || f.name })),
      hasDirectory: false,
      folderName: "",
    };
  }

  async function uploadFileEntries(rawEntries, opts = {}) {
    if (state.isUploading) return;
    if (!rawEntries || !rawEntries.length) return;

    const intoExistingPid = opts.intoExistingProjectId || null;
    let folderName = opts.folderName || "";

    const cleaned = rawEntries.map((item) => ({
      file: item.file,
      rawPath: String(item.rawPath || (item.file && item.file.name) || "").replace(/\\/g, "/").replace(/^\/+|\/+$/g, ""),
    })).filter((x) => x.file && x.rawPath);

    let stripPrefix = "";
    if (!intoExistingPid && cleaned.length && cleaned.every((x) => x.rawPath.includes("/"))) {
      const roots = new Set(cleaned.map((x) => x.rawPath.split("/", 1)[0]));
      if (roots.size === 1) {
        const rootSeg = Array.from(roots)[0];
        stripPrefix = rootSeg + "/";
        if (!folderName) folderName = rootSeg;
      }
    }

    const entries = [];
    let skippedIgnored = 0;
    let totalBytes = 0;
    for (const item of cleaned) {
      const rel = (stripPrefix && item.rawPath.startsWith(stripPrefix))
        ? item.rawPath.slice(stripPrefix.length)
        : item.rawPath;
      if (!rel || shouldSkipUploadPath(rel)) {
        skippedIgnored++;
        continue;
      }
      entries.push({ file: item.file, relPath: rel, size: Number(item.file.size) || 0 });
      totalBytes += Number(item.file.size) || 0;
    }

    if (!entries.length) {
      showToast("No uploadable files found in folder (ignored/system files were skipped).", { error: true });
      return;
    }
    if (totalBytes > state.maxUploadBytes) {
      showToast(
        `Folder size (${formatBytes(totalBytes)}) exceeds server limit (${formatBytes(state.maxUploadBytes)}).`,
        { error: true }
      );
      return;
    }

    const label = folderName || (intoExistingPid ? "current workspace" : `${entries.length} files`);
    state.isUploading = true;
    setUploadControlsDisabled(true);
    setUploadBanner({
      active: true,
      title: `Uploading ${label}...`,
      detail: `Preparing ${entries.length} files (${formatBytes(totalBytes)}) — keep this tab open.`,
      pct: 1,
    });

    let createdPid = null;
    let targetPid = intoExistingPid;
    try {
      const preset = $("preset-select") ? ($("preset-select").value || "default") : "default";
      if (!targetPid) {
        const created = await api("/api/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "files", preset, files: [], source_name: folderName || null }),
        });
        createdPid = created.project_id;
        targetPid = createdPid;
      }

      const maxBatchBytes = 1200 * 1024;
      const maxBatchFiles = 30;
      const batches = [];
      let curBatch = [];
      let curBytes = 0;
      for (const item of entries) {
        if (curBatch.length >= maxBatchFiles || (curBatch.length > 0 && curBytes + item.size > maxBatchBytes)) {
          batches.push(curBatch);
          curBatch = [];
          curBytes = 0;
        }
        curBatch.push(item);
        curBytes += item.size;
      }
      if (curBatch.length) batches.push(curBatch);

      let uploadedCount = 0;
      let uploadedBytes = 0;
      let failedReads = 0;
      const uploadedPaths = [];

      for (let bi = 0; bi < batches.length; bi++) {
        const batch = batches[bi];
        const batchPayload = [];
        for (const item of batch) {
          try {
            const buf = await item.file.arrayBuffer();
            batchPayload.push({
              path: item.relPath,
              content_b64: arrayBufferToBase64(buf),
            });
            uploadedPaths.push(item.relPath);
          } catch (_readErr) {
            failedReads++;
          }
        }
        if (!batchPayload.length) continue;

        const pctBefore = Math.max(2, Math.min(92, Math.round((uploadedCount / entries.length) * 90) + 2));
        setUploadBanner({
          active: true,
          title: `Uploading ${label} (${bi + 1}/${batches.length})...`,
          detail: `${uploadedCount} / ${entries.length} files (${formatBytes(uploadedBytes)} / ${formatBytes(totalBytes)}) · Keep this tab open.`,
          pct: pctBefore,
        });

        await api(`/api/projects/${encodeURIComponent(targetPid)}/files`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ files: batchPayload }),
        });

        uploadedCount += batchPayload.length;
        for (const item of batch) uploadedBytes += item.size;
        const pctAfter = Math.max(5, Math.min(95, Math.round((uploadedCount / entries.length) * 92) + 3));
        setUploadBanner({
          active: true,
          title: `Uploading ${label}...`,
          detail: `${uploadedCount} / ${entries.length} files (${formatBytes(uploadedBytes)} / ${formatBytes(totalBytes)}) · Keep this tab open.`,
          pct: pctAfter,
        });
      }

      if (uploadedCount === 0) {
        if (createdPid) {
          await api(`/api/projects/${encodeURIComponent(createdPid)}`, { method: "DELETE" }).catch(() => {});
        }
        showToast("Could not read any files from the selected folder.", { error: true });
        return;
      }

      setUploadBanner({
        active: true,
        title: `Scanning ${uploadedCount} uploaded files...`,
        detail: "Building repository tree and finalizing workspace.",
        pct: 98,
      });

      if (intoExistingPid) {
        if (state.profile && Array.isArray(state.profile.selected_rel_paths)) {
          const selSet = new Set(state.profile.selected_rel_paths);
          for (const p of uploadedPaths) selSet.add(p);
          state.profile.selected_rel_paths = Array.from(selSet);
          saveLocalProfileState();
        }
        const scanRes = await api(`/api/projects/${encodeURIComponent(targetPid)}/scan`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ profile: state.profile }),
        });
        if (scanRes.tree) {
          state.tree = scanRes.tree;
          if (state.profile && Array.isArray(state.profile.selected_rel_paths)) {
            applySavedSelectionsToTree(state.tree, state.profile.selected_rel_paths);
          }
          renderFileTree();
          prefetchProjectFiles(targetPid, state.tree);
        }
        if ($("stage-tex").classList.contains("active")) refreshTexPreview();
        showToast(`Added ${uploadedCount} files to workspace.`);
      } else {
        const proj = await api(`/api/projects/${encodeURIComponent(targetPid)}`);
        const savedStyleObj = loadLocalJson(STORAGE_KEYS.savedStyle, null);
        if (savedStyleObj && savedStyleObj.style) {
          mergeStyleSnapshot(proj.profile, savedStyleObj.style);
        }
        applyProjectPayload(proj, true, { saveStyleNow: true });
        setView("studio");
        prefetchProjectFiles(proj.project_id, proj.tree);

        const skipNotes = [];
        if (skippedIgnored > 0) skipNotes.push(`${skippedIgnored} ignored skipped`);
        if (failedReads > 0) skipNotes.push(`${failedReads} unreadable skipped`);
        const suffix = skipNotes.length ? ` (${skipNotes.join(", ")})` : "";
        if ((proj.selected_count || 0) === 0) {
          showToast(
            `Uploaded ${uploadedCount} files, but 0 match Supported Extensions. Check Project settings.`,
            { error: true }
          );
        } else {
          showToast(`Uploaded ${uploadedCount} files${suffix}.`);
        }
      }
    } catch (err) {
      if (createdPid) {
        await api(`/api/projects/${encodeURIComponent(createdPid)}`, { method: "DELETE" }).catch(() => {});
      }
      showToast(err.message || "Folder upload failed.", { error: true });
    } finally {
      state.isUploading = false;
      setUploadBanner({ active: false });
      setUploadControlsDisabled(false);
    }
  }

  async function handleFolderUpload(e) {
    const files = Array.from(e.target.files || []);
    try {
      if (!files.length) return;
      const rawEntries = files.map((f) => ({ file: f, rawPath: f.webkitRelativePath || f.name }));
      await uploadFileEntries(rawEntries);
    } finally {
      e.target.value = "";
    }
  }

  async function handleZipUpload(e) {
    const file = e.target.files && e.target.files[0];
    try {
      if (file) await uploadZipFile(file);
    } finally {
      e.target.value = "";
    }
  }

  function uploadBinaryWithProgress(url, blob, contentType, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", url, true);
      xhr.setRequestHeader("Content-Type", contentType);
      if (xhr.upload && typeof onProgress === "function") {
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) onProgress(ev.loaded, ev.total);
        };
      }
      xhr.onload = () => {
        let data = null;
        try {
          data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
        } catch (_e) {
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(data);
        } else {
          reject(new Error((data && data.error) || `Upload failed (${xhr.status})`));
        }
      };
      xhr.onerror = () => reject(new Error("Network error during upload."));
      xhr.send(blob);
    });
  }

  async function uploadZipFile(file) {
    if (state.isUploading) return;
    if (file.size > state.maxUploadBytes) {
      showToast(
        `Archive (${formatBytes(file.size)}) exceeds server limit (${formatBytes(state.maxUploadBytes)}).`,
        { error: true }
      );
      return;
    }

    state.isUploading = true;
    setUploadControlsDisabled(true);
    setUploadBanner({
      active: true,
      title: `Uploading ${file.name}...`,
      detail: `0 B / ${formatBytes(file.size)} — please keep this tab open.`,
      pct: 2,
    });

    try {
      const preset = $("preset-select") ? ($("preset-select").value || "default") : "default";
      const url = `/api/projects?preset=${encodeURIComponent(preset)}&name=${encodeURIComponent(file.name)}`;
      const proj = await uploadBinaryWithProgress(url, file, "application/zip", (loaded, total) => {
        const pct = total ? Math.round((loaded / total) * 90) : 50;
        if (total && loaded >= total) {
          setUploadBanner({
            active: true,
            title: `Extracting ${file.name}...`,
            detail: "Unpacking archive and scanning repository on server.",
            indeterminate: true,
          });
        } else {
          setUploadBanner({
            active: true,
            title: `Uploading ${file.name}...`,
            detail: `${formatBytes(loaded)} / ${formatBytes(total || file.size)} — please keep this tab open.`,
            pct,
          });
        }
      });

      const savedStyleObj = loadLocalJson(STORAGE_KEYS.savedStyle, null);
      if (savedStyleObj && savedStyleObj.style) {
        mergeStyleSnapshot(proj.profile, savedStyleObj.style);
      }
      applyProjectPayload(proj, true, { saveStyleNow: true });
      setView("studio");
      prefetchProjectFiles(proj.project_id, proj.tree);
      if ((proj.selected_count || 0) === 0) {
        showToast(
          `Loaded ${file.name}, but 0 files match Supported Extensions. Check Project settings.`,
          { error: true }
        );
      } else {
        showToast(`Loaded archive: ${file.name}`);
      }
    } catch (err) {
      showToast(err.message || "Archive upload failed.", { error: true });
    } finally {
      state.isUploading = false;
      setUploadBanner({ active: false });
      setUploadControlsDisabled(false);
    }
  }

  async function refreshWorkspaceList() {
    try {
      const data = await api("/api/projects");
      const sel = $("workspace-select");
      if (!sel) return;
      sel.innerHTML = "";
      const list = data.projects || [];
      if (!list.length) {
        const opt = document.createElement("option");
        opt.value = "";
        opt.textContent = "Workspace";
        sel.appendChild(opt);
        if ($("btn-delete-workspace")) $("btn-delete-workspace").disabled = true;
        return data;
      }
      for (const item of list) {
        const opt = document.createElement("option");
        opt.value = item.project_id;
        const label = item.source_repo || item.title || item.project_id;
        opt.textContent = `${label} (${item.project_id.slice(0, 5)})`;
        if (item.project_id === state.projectId) opt.selected = true;
        sel.appendChild(opt);
      }
      if ($("btn-delete-workspace")) $("btn-delete-workspace").disabled = !state.projectId;
      return data;
    } catch (_e) {
      return null;
    }
  }

  function applyProjectPayload(proj, clearCache, opts = {}) {
    if (clearCache) {
      state.fileCache.clear();
      state.prefetchedImages.clear();
      state.expandedDirs = new Set([""]);
      clearEditorState();
    }
    state.projectId = proj.project_id;
    state.tree = proj.tree;
    const savedWorkspaces = loadLocalJson(STORAGE_KEYS.workspaceProfiles, {});
    const localEntry = !opts.saveStyleNow ? savedWorkspaces[proj.project_id] : null;
    if (localEntry && localEntry.profile) {
      state.profile = mergeStyleSnapshot(JSON.parse(JSON.stringify(proj.profile)), localEntry.profile);
      state.profile.item_overrides = localEntry.profile.item_overrides || proj.profile.item_overrides || {};
      if (Array.isArray(localEntry.profile.selected_rel_paths)) {
        state.profile.selected_rel_paths = localEntry.profile.selected_rel_paths;
        applySavedSelectionsToTree(state.tree, localEntry.profile.selected_rel_paths);
      }
      if (localEntry.activeCatId) state.activeCatId = localEntry.activeCatId;
    } else {
      state.profile = proj.profile;
    }
    saveLocalProfileState();
    if (window.location.hash !== "#studio") {
      window.history.replaceState(null, "", `#project=${encodeURIComponent(proj.project_id)}`);
    }
    refreshWorkspaceList();
    renderCategoryTabs();
    renderSchemaForm();
    scheduleBlueprint();
    renderFileTree();
    if (clearCache) {
      resetBuildView();
      if (proj.latest_job) {
        restoreProjectJob(proj.latest_job, true);
      }
    } else if (!state.job) {
      updateBudgetPill(null);
    }
  }

  function prefetchProjectFiles(projectId, treeRoot) {
    const rels = [];
    function collect(node) {
      if (!node.is_dir && node.rel_path && node.ext !== ".pdf") rels.push(node.rel_path);
      for (const ch of node.children || []) collect(ch);
    }
    collect(treeRoot);
    const limited = rels.slice(0, 24);
    Promise.all(
      limited.map((rel) =>
        api(`/api/projects/${projectId}/file?path=${encodeURIComponent(rel)}`)
          .then((d) => {
            if (state.projectId === projectId) state.fileCache.set(rel, d);
          })
          .catch(() => {})
      )
    );
  }

  function renderCategoryTabs() {
    const wrap = $("cat-tabs");
    wrap.innerHTML = "";
    const frag = document.createDocumentFragment();
    for (const cat of state.schema) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `cat-tab ${cat.id === state.activeCatId ? "active" : ""}`;
      btn.textContent = cat.title;
      btn.addEventListener("click", () => {
        state.activeCatId = cat.id;
        renderCategoryTabs();
        renderSchemaForm();
      });
      frag.appendChild(btn);
    }
    wrap.appendChild(frag);
  }

  function renderSchemaForm() {
    const form = $("schema-form");
    form.innerHTML = "";
    const cat = state.schema.find((c) => c.id === state.activeCatId) || state.schema[0];
    if (!cat || !state.profile) return;

    const frag = document.createDocumentFragment();

    if (cat.id === "header_footer") {
      const tok = document.createElement("div");
      tok.className = "token-helper";
      tok.textContent = "Tokens: {title} {team} {institution} {authors} {section} {page} {total_pages} {date}";
      frag.appendChild(tok);
    }

    for (const fd of cat.fields) {
      if (fd.kind === "dir") continue;
      const row = document.createElement("div");
      row.className = "field-row";

      const lbl = document.createElement("div");
      lbl.className = "field-label";
      lbl.innerHTML = `${escapeHtml(fd.label)}<span class="field-help">${escapeHtml(fd.help || "")}</span>`;

      const ctrl = document.createElement("div");
      ctrl.className = "field-control";
      const val = state.profile[fd.section][fd.key];

      if (fd.kind === "bool") {
        const inp = document.createElement("input");
        inp.type = "checkbox";
        inp.checked = Boolean(val);
        inp.dataset.sec = fd.section;
        inp.dataset.key = fd.key;
        inp.addEventListener("change", () => updateProfileField(fd.section, fd.key, inp.checked));
        ctrl.appendChild(inp);
      } else if (fd.kind === "choice") {
        const sel = document.createElement("select");
        sel.dataset.sec = fd.section;
        sel.dataset.key = fd.key;
        for (const ch of fd.choices) {
          const opt = document.createElement("option");
          opt.value = ch;
          opt.textContent = ch;
          if (String(val) === String(ch)) opt.selected = true;
          sel.appendChild(opt);
        }
        sel.addEventListener("change", () => updateProfileField(fd.section, fd.key, sel.value));
        ctrl.appendChild(sel);
      } else if (fd.kind === "int" || fd.kind === "float") {
        const inp = document.createElement("input");
        inp.type = "number";
        inp.value = val;
        inp.dataset.sec = fd.section;
        inp.dataset.key = fd.key;
        if (fd.min !== undefined) inp.min = fd.min;
        if (fd.max !== undefined) inp.max = fd.max;
        if (fd.kind === "float") inp.step = "0.05";
        inp.addEventListener("change", () => {
          const parsed = fd.kind === "int" ? parseInt(inp.value, 10) : parseFloat(inp.value);
          if (!Number.isNaN(parsed)) updateProfileField(fd.section, fd.key, parsed);
        });
        ctrl.appendChild(inp);
      } else if (fd.kind === "color") {
        const pair = document.createElement("div");
        pair.className = "color-pair";
        const picker = document.createElement("input");
        picker.type = "color";
        picker.value = /^#[0-9a-f]{6}$/i.test(val) ? val : "#141413";
        picker.dataset.sec = fd.section;
        picker.dataset.key = fd.key;
        picker.dataset.role = "picker";
        const hex = document.createElement("input");
        hex.type = "text";
        hex.value = val;
        hex.dataset.sec = fd.section;
        hex.dataset.key = fd.key;
        hex.dataset.role = "hex";
        picker.addEventListener("input", () => {
          hex.value = picker.value.toUpperCase();
          state.profile[fd.section][fd.key] = hex.value;
          scheduleBlueprint();
        });
        picker.addEventListener("change", () => {
          hex.value = picker.value.toUpperCase();
          updateProfileField(fd.section, fd.key, hex.value);
        });
        hex.addEventListener("change", () => {
          let v = hex.value.trim();
          if (!v.startsWith("#")) v = "#" + v;
          if (/^#[0-9a-f]{6}$/i.test(v)) {
            picker.value = v;
            updateProfileField(fd.section, fd.key, v.toUpperCase());
          }
        });
        pair.append(picker, hex);
        ctrl.appendChild(pair);
      } else if (fd.kind === "multiline") {
        const ta = document.createElement("textarea");
        ta.value = val || "";
        ta.dataset.sec = fd.section;
        ta.dataset.key = fd.key;
        ta.addEventListener("change", () => updateProfileField(fd.section, fd.key, ta.value));
        ctrl.appendChild(ta);
      } else {
        const inp = document.createElement("input");
        inp.type = "text";
        inp.value = Array.isArray(val) ? val.join(", ") : (val ?? "");
        inp.dataset.sec = fd.section;
        inp.dataset.key = fd.key;
        inp.addEventListener("change", () => {
          const out = fd.kind === "list"
            ? inp.value.split(",").map((s) => s.trim()).filter(Boolean)
            : inp.value;
          updateProfileField(fd.section, fd.key, out);
        });
        ctrl.appendChild(inp);
      }

      row.append(lbl, ctrl);
      frag.appendChild(row);
    }
    form.appendChild(frag);
  }

  function syncCodeThemeInputsInPlace() {
    const form = $("schema-form");
    const keys = [
      "code_bg_color", "code_border_color", "code_title_bg_color", "code_title_fg_color",
      "keyword_color", "type_color", "comment_color", "string_color", "number_color", "identifier_color",
    ];
    for (const k of keys) {
      const val = state.profile.code[k];
      if (!val) continue;
      const picker = form.querySelector(`input[data-sec="code"][data-key="${k}"][data-role="picker"]`);
      const hex = form.querySelector(`input[data-sec="code"][data-key="${k}"][data-role="hex"]`);
      if (picker && /^#[0-9a-f]{6}$/i.test(val)) picker.value = val;
      if (hex) hex.value = val;
    }
  }

  function updateProfileField(section, key, val) {
    state.profile[section][key] = val;
    if (section === "code" && key === "code_style") {
      const allPresets = Object.values(state.presets).map((p) => p.profile);
      const matched = allPresets.find((p) => p.code.code_style === val);
      if (matched) {
        Object.assign(state.profile.code, {
          code_bg_color: matched.code.code_bg_color,
          code_border_color: matched.code.code_border_color,
          code_title_bg_color: matched.code.code_title_bg_color,
          code_title_fg_color: matched.code.code_title_fg_color,
          keyword_color: matched.code.keyword_color,
          type_color: matched.code.type_color,
          comment_color: matched.code.comment_color,
          string_color: matched.code.string_color,
          number_color: matched.code.number_color,
          identifier_color: matched.code.identifier_color,
        });
        syncCodeThemeInputsInPlace();
      }
    }
    scheduleBlueprint();
    const needsRescan = section === "project" && (key === "supported_extensions" || key === "exclude_names" || key === "sort_order");
    clearTimeout(state.profileSaveTimer);
    state.profileSaveTimer = setTimeout(() => persistProfile(needsRescan), 250);
  }

  async function persistProfile(reloadTree) {
    if (!state.projectId || !state.profile) return;
    saveLocalProfileState();
    if (reloadTree) {
      const scanRes = await api(`/api/projects/${state.projectId}/scan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: state.profile }),
      });
      if (scanRes.tree) {
        state.tree = scanRes.tree;
        if (Array.isArray(state.profile.selected_rel_paths)) {
          applySavedSelectionsToTree(state.tree, state.profile.selected_rel_paths);
        }
        renderFileTree();
      }
    }
    if ($("stage-tex").classList.contains("active")) {
      refreshTexPreview();
    }
  }

  function scheduleBlueprint() {
    if (state.blueprintRaf) return;
    state.blueprintRaf = requestAnimationFrame(() => {
      state.blueprintRaf = 0;
      renderBlueprint();
    });
  }

  function renderBlueprint() {
    if (!state.profile) return;
    const pg = state.profile.page;
    const cov = state.profile.cover;
    const toc = state.profile.toc;
    const typo = state.profile.typography;
    const code = state.profile.code;
    const sec = state.profile.sections;

    $("blueprint-summary").textContent = `${pg.page_format.replace("paper", "").toUpperCase()} ${pg.orientation} · ${pg.columns} Cols · ${typo.font_size}`;
    $("blueprint-sub").textContent = `${cov.include_cover_page ? "Cover" : (cov.compact_title_banner ? "Banner" : "No Cover")} · ${toc.include_toc ? "TOC" : "No TOC"} · ${code.code_style}`;

    const svg = $("layout-blueprint");
    const isLand = pg.orientation === "landscape";
    const w = isLand ? 120 : 82;
    const h = isLand ? 82 : 110;
    const x0 = (220 - w) / 2;
    const y0 = (120 - h) / 2;
    const pad = 7;
    const innerW = w - pad * 2;
    const innerH = h - pad * 2;
    const cols = Math.max(1, Math.min(4, Number(pg.columns) || 1));
    const colW = (innerW - (cols - 1) * 3) / cols;

    let inner = "";
    if (cov.compact_title_banner && !cov.include_cover_page) {
      inner += `<rect x="${x0 + pad}" y="${y0 + pad}" width="${innerW}" height="5" fill="${cov.cover_accent_color || "#141413"}"/>`;
    }
    for (let c = 0; c < cols; c++) {
      const cx = x0 + pad + c * (colW + 3);
      const cy = y0 + pad + (cov.compact_title_banner ? 8 : 2);
      inner += `<rect x="${cx}" y="${cy}" width="${colW}" height="3" fill="${sec.heading_color || "#141413"}"/>`;
      inner += `<rect x="${cx}" y="${cy + 5}" width="${colW}" height="${Math.max(18, innerH * 0.45)}" fill="${code.code_bg_color || "#F6F8FA"}" stroke="${code.code_border_color || "#D0D7DE"}" stroke-width="0.7"/>`;
      inner += `<rect x="${cx}" y="${cy + 5}" width="${colW}" height="4" fill="${code.code_title_bg_color || "#EAEEF2"}"/>`;
      if (c < cols - 1 && parseFloat(pg.column_sep_rule) > 0) {
        const rx = cx + colW + 1.5;
        inner += `<line x1="${rx}" y1="${y0 + pad}" x2="${rx}" y2="${y0 + h - pad}" stroke="${pg.column_sep_rule_color || "#CBD5E1"}" stroke-width="0.7"/>`;
      }
    }
    svg.innerHTML = `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="2" fill="#FFFFFF" stroke="#141413" stroke-width="1"/>${inner}`;
  }

  function getFolderSelectionState(node) {
    let anySelected = false;
    let anyUnselected = false;
    function walk(n) {
      if (!n.is_dir) {
        if (n.selected) anySelected = true;
        else anyUnselected = true;
        return;
      }
      for (const ch of n.children || []) walk(ch);
    }
    walk(node);
    if (anySelected && !anyUnselected) return "all";
    if (!anySelected) return "none";
    return "partial";
  }

  function setSubtreeSelected(node, checked) {
    if (!node.is_dir) {
      node.selected = checked;
      return;
    }
    for (const ch of node.children || []) {
      setSubtreeSelected(ch, checked);
    }
  }

  function setAllExpanded(expanded) {
    state.expandedDirs = new Set([""]);
    if (expanded && state.tree) {
      function collectDirs(n) {
        if (n.is_dir && n.rel_path) state.expandedDirs.add(n.rel_path);
        for (const ch of n.children || []) collectDirs(ch);
      }
      collectDirs(state.tree);
    }
    renderFileTree();
  }

  function findTreeNode(node, relPath) {
    if (!node || !relPath) return null;
    if (node.rel_path === relPath) return node;
    for (const ch of node.children || []) {
      const hit = findTreeNode(ch, relPath);
      if (hit) return hit;
    }
    return null;
  }

  function countFilesInTreeNode(node) {
    if (!node) return 0;
    if (!node.is_dir) return 1;
    let cnt = 0;
    for (const ch of node.children || []) cnt += countFilesInTreeNode(ch);
    return cnt;
  }

  function countSelectedAndTotal(treeRoot) {
    let selected = 0;
    let total = 0;
    function walk(node) {
      if (!node) return;
      if (!node.is_dir && node.rel_path) {
        total++;
        if (node.selected) selected++;
      }
      for (const ch of node.children || []) walk(ch);
    }
    walk(treeRoot);
    return { selected, total };
  }

  function updateTreeToolbarState() {
    const counts = countSelectedAndTotal(state.tree);
    if ($("repo-count-pill")) $("repo-count-pill").textContent = `${counts.selected}/${counts.total}`;
    if ($("tree-selection-meta")) $("tree-selection-meta").textContent = `${counts.selected} of ${counts.total} selected`;
    const activeNode = state.activeFileRel ? findTreeNode(state.tree, state.activeFileRel) : null;
    if ($("btn-tree-delete")) $("btn-tree-delete").disabled = !activeNode;
    if ($("btn-tree-rename")) $("btn-tree-rename").disabled = !activeNode;
    if ($("btn-tree-duplicate")) $("btn-tree-duplicate").disabled = !activeNode || Boolean(activeNode.is_dir);
  }

  function makeTreeNodeIconSvg(node) {
    if (node.is_dir) {
      return `<svg class="tree-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>`;
    }
    if (node.ext === ".md" || node.ext === ".tex") {
      return `<svg class="tree-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>`;
    }
    if (node.ext === ".pdf") {
      return `<svg class="tree-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>`;
    }
    return `<svg class="tree-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`;
  }

  function renderFileTree() {
    const container = $("file-tree");
    container.innerHTML = "";
    updateTreeToolbarState();
    if (!state.tree) return;
    const q = ($("tree-search").value || "").trim().toLowerCase();
    const frag = document.createDocumentFragment();
    let visibleCount = 0;

    function matches(node) {
      if (!q) return true;
      if (node.name.toLowerCase().includes(q) || node.rel_path.toLowerCase().includes(q)) return true;
      return (node.children || []).some(matches);
    }

    function renderNode(node, depth) {
      if (node.rel_path && !matches(node)) return;
      if (node.rel_path) {
        visibleCount++;
        const row = document.createElement("div");
        row.className = `tree-row ${state.activeFileRel === node.rel_path ? "active" : ""}`;
        row.style.paddingLeft = `${6 + Math.min(depth, 8) * 12}px`;
        row.title = node.rel_path;

        const chk = document.createElement("input");
        chk.type = "checkbox";
        chk.addEventListener("click", (e) => e.stopPropagation());

        if (node.is_dir) {
          const fold = document.createElement("span");
          fold.className = "tree-fold";
          fold.textContent = state.expandedDirs.has(node.rel_path) || q ? "▾" : "▸";
          fold.addEventListener("click", (e) => {
            e.stopPropagation();
            if (state.expandedDirs.has(node.rel_path)) state.expandedDirs.delete(node.rel_path);
            else state.expandedDirs.add(node.rel_path);
            renderFileTree();
          });
          row.appendChild(fold);

          const st = getFolderSelectionState(node);
          chk.checked = st === "all";
          chk.indeterminate = st === "partial";
          chk.title = "Include or exclude entire folder";
          chk.addEventListener("change", () => {
            setSubtreeSelected(node, chk.checked);
            renderFileTree();
            syncSelectedPathsFromTree();
          });
          row.appendChild(chk);
        } else {
          const spacer = document.createElement("span");
          spacer.className = "tree-fold";
          spacer.textContent = "";
          row.appendChild(spacer);

          chk.checked = Boolean(node.selected);
          chk.addEventListener("change", () => {
            node.selected = chk.checked;
            renderFileTree();
            syncSelectedPathsFromTree();
          });
          row.appendChild(chk);
        }

        const iconWrap = document.createElement("span");
        iconWrap.style.display = "inline-flex";
        iconWrap.innerHTML = makeTreeNodeIconSvg(node);
        row.appendChild(iconWrap);

        const nameSpan = document.createElement("span");
        nameSpan.className = "tree-name";
        nameSpan.textContent = node.name;
        row.appendChild(nameSpan);

        const ov = state.profile.item_overrides && state.profile.item_overrides[node.rel_path];
        if (ov && (ov.title || ov.complexity || ov.page_break_before || ov.column_break_before)) {
          const b = document.createElement("span");
          b.className = "tree-badge";
          b.textContent = ov.complexity || "ov";
          row.appendChild(b);
        }

        const actWrap = document.createElement("span");
        actWrap.className = "tree-row-actions";

        const moreBtn = document.createElement("button");
        moreBtn.type = "button";
        moreBtn.className = "tree-act-btn";
        moreBtn.title = `More actions for ${node.name}`;
        moreBtn.setAttribute("aria-label", moreBtn.title);
        moreBtn.innerHTML = `<svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="3" cy="8" r="1.4"/><circle cx="8" cy="8" r="1.4"/><circle cx="13" cy="8" r="1.4"/></svg>`;
        moreBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          openTreeItemMenu(node, moreBtn);
        });
        actWrap.appendChild(moreBtn);

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "tree-del-btn";
        delBtn.title = node.is_dir ? `Delete folder ${node.name}` : `Delete ${node.name}`;
        delBtn.setAttribute("aria-label", delBtn.title);
        delBtn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>`;
        delBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          deleteItemPath(node.rel_path, node.is_dir, node);
        });
        actWrap.appendChild(delBtn);
        row.appendChild(actWrap);

        row.addEventListener("contextmenu", (e) => {
          e.preventDefault();
          e.stopPropagation();
          openTreeItemMenu(node, { x: e.clientX, y: e.clientY });
        });

        row.addEventListener("click", () => {
          if (node.is_dir) {
            if (state.expandedDirs.has(node.rel_path)) state.expandedDirs.delete(node.rel_path);
            else state.expandedDirs.add(node.rel_path);
            state.activeFileRel = node.rel_path;
            loadOverrideFields(node.rel_path, true);
            renderFileTree();
          } else {
            openFileInEditor(node.rel_path);
          }
        });
        frag.appendChild(row);
      }

      if (node.is_dir && (node.rel_path === "" || state.expandedDirs.has(node.rel_path) || q)) {
        for (const ch of node.children || []) {
          renderNode(ch, node.rel_path === "" ? 0 : depth + 1);
        }
      }
    }

    renderNode(state.tree, 0);
    if (visibleCount === 0) {
      const emptyEl = document.createElement("div");
      emptyEl.className = "tree-empty";
      emptyEl.textContent = q
        ? "No files match your filter."
        : "No matching files in workspace. Open + Add, drop files here, or check Supported Extensions under Project.";
      frag.appendChild(emptyEl);
    }
    container.appendChild(frag);
  }

  function openTreeItemMenu(node, anchorOrPoint) {
    state.menuTargetNode = node;
    const dupBtn = $("item-act-duplicate");
    if (dupBtn) dupBtn.classList.toggle("hidden", Boolean(node.is_dir));
    openPopoverMenu($("menu-tree-item"), anchorOrPoint);
  }

  function openRenameModal(relPath) {
    if (!relPath) return;
    state.renameOldPath = relPath;
    $("rename-old-path").textContent = relPath;
    $("rename-new-path").value = relPath;
    $("modal-rename").showModal();
    setTimeout(() => {
      $("rename-new-path").focus();
      $("rename-new-path").select();
    }, 30);
  }

  function remapLocalPaths(oldPath, newPath) {
    const prefixOld = oldPath + "/";
    for (const [k, v] of Array.from(state.fileCache.entries())) {
      if (k === oldPath) {
        state.fileCache.delete(k);
        state.fileCache.set(newPath, v);
      } else if (k.startsWith(prefixOld)) {
        state.fileCache.delete(k);
        state.fileCache.set(newPath + "/" + k.slice(prefixOld.length), v);
      }
    }
    const nextDirs = new Set();
    for (const d of state.expandedDirs) {
      if (d === oldPath) nextDirs.add(newPath);
      else if (d.startsWith(prefixOld)) nextDirs.add(newPath + "/" + d.slice(prefixOld.length));
      else nextDirs.add(d);
    }
    state.expandedDirs = nextDirs;
    if (state.activeFileRel === oldPath) {
      state.activeFileRel = newPath;
    } else if (state.activeFileRel && state.activeFileRel.startsWith(prefixOld)) {
      state.activeFileRel = newPath + "/" + state.activeFileRel.slice(prefixOld.length);
    }
    if (state.profile) {
      if (state.profile.item_overrides) {
        const nextOv = {};
        for (const [k, v] of Object.entries(state.profile.item_overrides)) {
          if (k === oldPath) nextOv[newPath] = v;
          else if (k.startsWith(prefixOld)) nextOv[newPath + "/" + k.slice(prefixOld.length)] = v;
          else nextOv[k] = v;
        }
        state.profile.item_overrides = nextOv;
      }
      if (Array.isArray(state.profile.selected_rel_paths)) {
        state.profile.selected_rel_paths = state.profile.selected_rel_paths.map((p) => {
          if (p === oldPath) return newPath;
          if (p.startsWith(prefixOld)) return newPath + "/" + p.slice(prefixOld.length);
          return p;
        });
      }
      saveLocalProfileState();
    }
  }

  async function duplicateFilePath(relPath) {
    if (!state.projectId || !relPath) return;
    const node = findTreeNode(state.tree, relPath);
    if (!node || node.is_dir) return;
    const slashIdx = relPath.lastIndexOf("/");
    const dir = slashIdx >= 0 ? relPath.slice(0, slashIdx) : "";
    const base = slashIdx >= 0 ? relPath.slice(slashIdx + 1) : relPath;
    const dotIdx = base.lastIndexOf(".");
    const stem = dotIdx > 0 ? base.slice(0, dotIdx) : base;
    const ext = dotIdx > 0 ? base.slice(dotIdx) : "";
    let copyRel = "";
    for (let n = 1; n <= 50; n++) {
      const suffix = n === 1 ? "_copy" : `_copy${n}`;
      const cand = dir ? `${dir}/${stem}${suffix}${ext}` : `${stem}${suffix}${ext}`;
      if (!findTreeNode(state.tree, cand)) {
        copyRel = cand;
        break;
      }
    }
    if (!copyRel) return;
    try {
      let data = state.fileCache.get(relPath);
      if (!data) {
        data = await api(`/api/projects/${state.projectId}/file?path=${encodeURIComponent(relPath)}`);
        state.fileCache.set(relPath, data);
      }
      if (data.binary) {
        showToast("Binary PDF assets cannot be duplicated cleanly as text.", { error: true });
        return;
      }
      const proj = await api(`/api/projects/${state.projectId}/file`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: copyRel, content: data.content }),
      });
      state.fileCache.set(copyRel, { binary: false, content: data.content });
      if (state.profile && Array.isArray(state.profile.selected_rel_paths) && !state.profile.selected_rel_paths.includes(copyRel)) {
        state.profile.selected_rel_paths.push(copyRel);
        saveLocalProfileState();
      }
      applyProjectPayload(proj, false);
      await openFileInEditor(copyRel);
      showToast(`Duplicated as ${copyRel}`);
    } catch (err) {
      showToast(err.message, { error: true });
    }
  }

  function invertSelection() {
    if (!state.tree) return;
    function walk(node) {
      if (!node.is_dir && node.rel_path) node.selected = !node.selected;
      for (const ch of node.children || []) walk(ch);
    }
    walk(state.tree);
    renderFileTree();
    syncSelectedPathsFromTree();
  }

  function selectByKind(kind) {
    if (!state.tree) return;
    const docExts = new Set([".md", ".tex", ".pdf"]);
    function walk(node) {
      if (!node.is_dir && node.rel_path) {
        const isDoc = docExts.has((node.ext || "").toLowerCase());
        node.selected = kind === "docs" ? isDoc : !isDoc;
      }
      for (const ch of node.children || []) walk(ch);
    }
    walk(state.tree);
    renderFileTree();
    syncSelectedPathsFromTree();
  }

  function syncSelectedPathsFromTree() {
    const selected = [];
    function walk(node) {
      if (!node.is_dir && node.selected && node.rel_path) selected.push(node.rel_path);
      for (const ch of node.children || []) walk(ch);
    }
    walk(state.tree);
    state.profile.selected_rel_paths = selected;
    persistProfile(false);
  }

  function setAllSelected(val) {
    if (!state.tree) return;
    function walk(node) {
      if (!node.is_dir) node.selected = val;
      for (const ch of node.children || []) walk(ch);
    }
    walk(state.tree);
    renderFileTree();
    syncSelectedPathsFromTree();
  }

  function moveFocusedItem(delta) {
    if (!state.tree || !state.activeFileRel) return;
    function findParent(node) {
      for (const ch of node.children || []) {
        if (ch.rel_path === state.activeFileRel) return node;
        const deeper = findParent(ch);
        if (deeper) return deeper;
      }
      return null;
    }
    const parent = findParent(state.tree);
    if (!parent) return;
    const idx = parent.children.findIndex((c) => c.rel_path === state.activeFileRel);
    const target = idx + delta;
    if (target < 0 || target >= parent.children.length) return;
    const tmp = parent.children[idx];
    parent.children[idx] = parent.children[target];
    parent.children[target] = tmp;

    state.profile.project.sort_order = "custom";
    state.profile.item_overrides = state.profile.item_overrides || {};
    parent.children.forEach((sib, i) => {
      const ov = state.profile.item_overrides[sib.rel_path] || {};
      ov.order_index = i;
      state.profile.item_overrides[sib.rel_path] = ov;
    });
    renderFileTree();
    persistProfile(false);
  }

  function loadOverrideFields(relPath, isDir) {
    const ov = (state.profile.item_overrides && state.profile.item_overrides[relPath]) || {};
    $("ov-title").value = ov.title || "";
    $("ov-complexity").value = ov.complexity || "";
    $("ov-language").value = ov.language || "";
    $("ov-notes").value = ov.notes_before || "";
    $("ov-page-break").checked = Boolean(ov.page_break_before);
    $("ov-col-break").checked = Boolean(ov.column_break_before);
    $("editor-file-label").textContent = relPath;
    $("editor-file-label").title = relPath || "";
    $("btn-delete-file").disabled = !relPath;
    if (isDir) {
      $("code-editor").value = "// Folder selected — customize heading title or break rules above.";
      $("code-editor").readOnly = true;
      $("btn-save-file").disabled = true;
    }
  }

  async function saveActiveItemOverride() {
    if (!state.activeFileRel || !state.profile) return;
    state.profile.item_overrides = state.profile.item_overrides || {};
    const prev = state.profile.item_overrides[state.activeFileRel] || {};
    state.profile.item_overrides[state.activeFileRel] = {
      ...prev,
      title: $("ov-title").value.trim(),
      complexity: $("ov-complexity").value.trim(),
      language: $("ov-language").value.trim(),
      notes_before: $("ov-notes").value.trim(),
      page_break_before: $("ov-page-break").checked,
      column_break_before: $("ov-col-break").checked,
    };
    renderFileTree();
    await persistProfile(false);
  }

  function applyEditorData(data) {
    if (data.binary) {
      $("code-editor").value = "(Binary PDF asset — stitched directly via pdfpages)";
      $("code-editor").readOnly = true;
      $("btn-save-file").disabled = true;
    } else {
      $("code-editor").value = data.content;
      $("code-editor").readOnly = false;
      $("btn-save-file").disabled = false;
    }
  }

  async function openFileInEditor(relPath) {
    state.activeFileRel = relPath;
    renderFileTree();
    loadOverrideFields(relPath, false);

    document.querySelectorAll(".stage-tab").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".stage-panel").forEach((p) => p.classList.remove("active"));
    document.querySelector('.stage-tab[data-stage="editor"]').classList.add("active");
    $("stage-editor").classList.add("active");

    const cached = state.fileCache.get(relPath);
    if (cached) {
      applyEditorData(cached);
      return;
    }

    try {
      const data = await api(`/api/projects/${state.projectId}/file?path=${encodeURIComponent(relPath)}`);
      state.fileCache.set(relPath, data);
      if (state.activeFileRel === relPath) applyEditorData(data);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function saveActiveFile() {
    if (!state.projectId || !state.activeFileRel) return;
    const rel = state.activeFileRel;
    const content = $("code-editor").value;
    state.fileCache.set(rel, { binary: false, content });
    try {
      await api(`/api/projects/${state.projectId}/file`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: rel, content }),
      });
      showToast(`Saved ${rel}`);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function deleteItemPath(relPath, isDir, nodeRef = null) {
    if (!state.projectId || !relPath) return;
    const node = nodeRef || findTreeNode(state.tree, relPath);
    const actualIsDir = node ? Boolean(node.is_dir) : Boolean(isDir);
    const fileCount = actualIsDir && node ? countFilesInTreeNode(node) : 0;

    const ok = await confirmAction({
      title: actualIsDir ? "Delete Folder" : "Delete File",
      message: actualIsDir
        ? `Delete folder "${relPath}"${fileCount ? ` and its ${fileCount} file(s)` : ""} from this workspace?`
        : `Delete file "${relPath}" from this workspace?`,
      confirmLabel: "Delete",
    });
    if (!ok) return;

    try {
      const proj = await api(`/api/projects/${encodeURIComponent(state.projectId)}/file?path=${encodeURIComponent(relPath)}`, {
        method: "DELETE",
      });
      const prefix = relPath + "/";
      for (const k of Array.from(state.fileCache.keys())) {
        if (k === relPath || k.startsWith(prefix)) state.fileCache.delete(k);
      }
      if (state.profile) {
        if (state.profile.item_overrides) {
          for (const k of Object.keys(state.profile.item_overrides)) {
            if (k === relPath || k.startsWith(prefix)) delete state.profile.item_overrides[k];
          }
        }
        if (Array.isArray(state.profile.selected_rel_paths)) {
          state.profile.selected_rel_paths = state.profile.selected_rel_paths.filter(
            (p) => p !== relPath && !p.startsWith(prefix)
          );
        }
        saveLocalProfileState();
      }
      if (state.activeFileRel === relPath || (state.activeFileRel && state.activeFileRel.startsWith(prefix))) {
        clearEditorState();
      }
      applyProjectPayload(proj, false);
      if ($("stage-tex").classList.contains("active")) refreshTexPreview();
      showToast(`Deleted ${actualIsDir ? "folder" : "file"}: ${relPath}`);
    } catch (err) {
      showToast(err.message, { error: true });
    }
  }

  async function deleteActiveFile() {
    if (!state.projectId || !state.activeFileRel) return;
    const node = findTreeNode(state.tree, state.activeFileRel);
    await deleteItemPath(state.activeFileRel, node ? node.is_dir : false, node);
  }

  async function deleteCurrentWorkspace() {
    if (!state.projectId) return;
    if (state.isUploading) {
      showToast("Wait for the current upload to finish before deleting this workspace.");
      return;
    }
    const pid = state.projectId;
    const sel = $("workspace-select");
    const opt = sel && sel.selectedOptions && sel.selectedOptions[0];
    const wsLabel = (opt && opt.textContent) || pid;

    const ok = await confirmAction({
      title: "Delete Workspace",
      message: `Permanently delete workspace "${wsLabel}" and all of its files and compiled PDFs?`,
      confirmLabel: "Delete Workspace",
    });
    if (!ok) return;

    try {
      await api(`/api/projects/${encodeURIComponent(pid)}`, { method: "DELETE" });

      const map = loadLocalJson(STORAGE_KEYS.workspaceProfiles, {});
      delete map[pid];
      saveLocalJson(STORAGE_KEYS.workspaceProfiles, map);
      try {
        if (window.localStorage.getItem(STORAGE_KEYS.lastProjectId) === pid) {
          window.localStorage.removeItem(STORAGE_KEYS.lastProjectId);
        }
      } catch (_e) {
      }

      state.projectId = null;
      state.tree = null;
      state.fileCache.clear();
      clearEditorState();
      resetBuildView();

      const listData = await refreshWorkspaceList();
      const nextProj = listData && listData.projects && listData.projects[0];
      if (nextProj) {
        const loaded = await api(`/api/projects/${encodeURIComponent(nextProj.project_id)}`);
        applyProjectPayload(loaded, true);
        setView("studio");
        prefetchProjectFiles(loaded.project_id, loaded.tree);
      } else {
        window.history.replaceState(null, "", window.location.pathname);
        setView("landing");
      }
      showToast("Workspace deleted.");
    } catch (err) {
      showToast(err.message, { error: true });
    }
  }

  async function refreshTexPreview() {
    if (!state.projectId || !state.profile) return;
    clearTimeout(state.profileSaveTimer);
    try {
      const data = await api(`/api/projects/${state.projectId}/preview-tex`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: state.profile }),
      });
      $("tex-preview").textContent = data.tex;
      $("tex-stats").textContent = `${data.stats.files} files · ${data.stats.lines} lines`;
    } catch (err) {
      $("tex-preview").textContent = "% Error generating preview: " + err.message;
    }
  }

  function setBuildStatusText(text) {
    const el = $("build-status-text");
    if (!el) return;
    el.textContent = text;
    el.title = text;
  }

  function renderCompileLog(job, autoScroll) {
    const logEl = $("compile-log");
    if (!logEl || !job) return;
    const logParts = [...(job.progress || [])];
    if (job.compile_log) logParts.push("\n" + job.compile_log);
    logEl.textContent = logParts.join("\n");
    if (autoScroll) {
      logEl.scrollTop = logEl.scrollHeight;
    }
  }

  function resetBuildView() {
    clearTimeout(state.pollTimer);
    state.pollTimer = null;
    clearInterval(state.elapsedTimer);
    state.elapsedTimer = null;
    state.job = null;
    state.activeArtifactIdx = 0;
    state.activePage = 1;
    $("btn-compile-pdf").disabled = false;
    $("dl-pdf").classList.add("disabled");
    $("dl-pdf").removeAttribute("href");
    $("dl-tex").classList.add("disabled");
    $("dl-tex").removeAttribute("href");
    $("dl-zip").classList.add("disabled");
    $("dl-zip").removeAttribute("href");
    $("artifact-select").innerHTML = "";
    $("artifact-select").classList.add("hidden");
    setBuildStatusText("Idle");
    $("compile-log").textContent = "Ready.";
    updateBudgetPill(null);
    renderPdfPage();
  }

  function restoreProjectJob(job, immediatePoll = true) {
    if (!job) return;
    clearTimeout(state.pollTimer);
    state.pollTimer = null;
    clearInterval(state.elapsedTimer);
    state.elapsedTimer = null;
    state.job = job;
    const isActive = job.status === "queued" || job.status === "running";
    renderCompileLog(job, isActive);

    if (isActive) {
      $("btn-compile-pdf").disabled = true;
      const srvNow = Number(job.server_time) || (Date.now() / 1000);
      const created = Number(job.created_at) || srvNow;
      const elapsedMs = Math.max(0, (srvNow - created) * 1000);
      state.compileStartMs = performance.now() - elapsedMs;
      const updateActiveStatus = () => {
        const s = ((performance.now() - state.compileStartMs) / 1000).toFixed(1);
        const cur = state.job;
        if (cur && cur.status === "queued") {
          const qpos = cur.queue_position > 0 ? `#${cur.queue_position} · ` : "";
          setBuildStatusText(`Queued (${qpos}${s}s)...`);
        } else {
          setBuildStatusText(`Compiling (${s}s)...`);
        }
      };
      updateActiveStatus();
      state.elapsedTimer = setInterval(updateActiveStatus, 250);
      pollJob(job.job_id, 0, immediatePoll);
      return;
    }

    $("btn-compile-pdf").disabled = false;
    setBuildStatusText(
      job.status === "completed"
        ? `Done (${job.duration_seconds}s · ${job.total_lines} lines)`
        : `Failed (${(job.errors && job.errors[0]) || "see log"})`
    );
    updateBudgetPill(job);
    populateArtifacts(job);
  }

  async function compilePdf() {
    if (!state.projectId || !state.profile) return;
    clearTimeout(state.profileSaveTimer);
    const btn = $("btn-compile-pdf");
    btn.disabled = true;
    state.compileStartMs = performance.now();
    clearInterval(state.elapsedTimer);
    state.elapsedTimer = setInterval(() => {
      const s = ((performance.now() - state.compileStartMs) / 1000).toFixed(1);
      const cur = state.job;
      if (cur && cur.status === "queued") {
        const qpos = cur.queue_position > 0 ? `#${cur.queue_position} · ` : "";
        setBuildStatusText(`Queued (${qpos}${s}s)...`);
      } else {
        setBuildStatusText(`Compiling (${s}s)...`);
      }
    }, 250);
    setBuildStatusText("Starting...");
    $("compile-log").textContent = "Starting LaTeX build...";

    try {
      const job = await api(`/api/projects/${state.projectId}/build`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: state.profile }),
      });
      restoreProjectJob(job, false);
    } catch (err) {
      clearInterval(state.elapsedTimer);
      state.elapsedTimer = null;
      btn.disabled = false;
      if (err.status === 429 && err.data && err.data.active_job_id) {
        showToast(err.message);
        try {
          const activeJob = await api(`/api/jobs/${encodeURIComponent(err.data.active_job_id)}`);
          if (!state.projectId || activeJob.project_id === state.projectId) {
            restoreProjectJob(activeJob, true);
            return;
          }
        } catch (_e2) {
        }
      }
      setBuildStatusText("Error");
      showToast(err.message);
    }
  }

  function pollJob(jobId, retryCount = 0, immediate = false) {
    clearTimeout(state.pollTimer);
    state.pollTimer = setTimeout(async () => {
      try {
        const job = await api(`/api/jobs/${encodeURIComponent(jobId)}`);
        if (state.projectId && job.project_id && job.project_id !== state.projectId) {
          return;
        }
        state.job = job;
        const isActive = job.status === "queued" || job.status === "running";
        renderCompileLog(job, isActive);

        if (isActive) {
          pollJob(jobId, 0, false);
          return;
        }

        clearInterval(state.elapsedTimer);
        state.elapsedTimer = null;
        $("btn-compile-pdf").disabled = false;
        setBuildStatusText(
          job.status === "completed"
            ? `Done (${job.duration_seconds}s · ${job.total_lines} lines)`
            : `Failed (${(job.errors && job.errors[0]) || "see log"})`
        );

        updateBudgetPill(job);
        populateArtifacts(job);
      } catch (err) {
        if (retryCount < 5) {
          const backoff = Math.min(3000, 800 * (retryCount + 1));
          state.pollTimer = setTimeout(() => pollJob(jobId, retryCount + 1, true), backoff);
          return;
        }
        clearInterval(state.elapsedTimer);
        state.elapsedTimer = null;
        $("btn-compile-pdf").disabled = false;
        setBuildStatusText(err.message);
      }
    }, immediate ? 0 : 650);
  }

  function updateBudgetPill(job) {
    const pill = $("budget-pill");
    const limit = Number(state.profile && state.profile.page && state.profile.page.page_budget_limit) || 25;
    if (!job) {
      pill.textContent = `Pages: -- / ${limit}`;
      pill.className = "budget-pill";
      return;
    }
    pill.textContent = `Pages: ${job.total_pages} / ${limit}`;
    pill.className = `budget-pill ${job.total_pages > limit || job.status !== "completed" ? "warn" : "ok"}`;
  }

  function getActiveArtifact() {
    if (!state.job || !state.job.artifacts || !state.job.artifacts.length) return null;
    return state.job.artifacts[state.activeArtifactIdx] || state.job.artifacts[0];
  }

  function populateArtifacts(job) {
    const sel = $("artifact-select");
    sel.innerHTML = "";
    const arts = job.artifacts || [];
    arts.forEach((a, i) => {
      const opt = document.createElement("option");
      opt.value = i;
      opt.textContent = `${a.label} (${a.page_count}p)`;
      sel.appendChild(opt);
    });
    sel.classList.toggle("hidden", arts.length <= 1);
    state.activeArtifactIdx = 0;
    state.activePage = 1;
    renderPdfPage();
  }

  function prefetchAdjacentPages(jobId, art, curPage) {
    for (const p of [curPage + 1, curPage - 1]) {
      if (p >= 1 && p <= art.page_count) {
        const url = `/api/jobs/${jobId}/page/${art.id}/${p}.png`;
        if (!state.prefetchedImages.has(url)) {
          state.prefetchedImages.add(url);
          const pre = new Image();
          pre.src = url;
        }
      }
    }
  }

  function renderPdfPage() {
    const art = getActiveArtifact();
    const img = $("pdf-page-img");
    const frame = $("pdf-native-frame");
    const empty = $("pdf-empty");

    if (!art || !state.job) {
      img.classList.add("hidden");
      frame.classList.add("hidden");
      empty.classList.remove("hidden");
      $("page-counter").textContent = "0 / 0";
      return;
    }

    const dlZip = $("dl-zip");
    dlZip.href = `/api/jobs/${state.job.job_id}/download/bundle.zip`;
    dlZip.classList.remove("disabled");

    const dlPdf = $("dl-pdf");
    if (art.has_pdf) {
      dlPdf.href = `/api/jobs/${state.job.job_id}/download/${encodeURIComponent(art.pdf_name)}`;
      dlPdf.classList.remove("disabled");
    } else {
      dlPdf.classList.add("disabled");
    }

    const dlTex = $("dl-tex");
    if (art.has_tex) {
      dlTex.href = `/api/jobs/${state.job.job_id}/download/${encodeURIComponent(art.tex_name)}`;
      dlTex.classList.remove("disabled");
    } else {
      dlTex.classList.add("disabled");
    }

    if (!art.has_pdf || art.page_count < 1) {
      img.classList.add("hidden");
      frame.classList.add("hidden");
      empty.classList.remove("hidden");
      $("page-counter").textContent = "0 / 0";
      return;
    }

    empty.classList.add("hidden");

    if (state.viewMode === "native") {
      img.classList.add("hidden");
      frame.classList.remove("hidden");
      const inlineUrl = `/api/jobs/${state.job.job_id}/inline/${encodeURIComponent(art.pdf_name)}`;
      if (frame.getAttribute("src") !== inlineUrl) frame.src = inlineUrl;
      $("page-counter").textContent = `${art.page_count}p`;
      return;
    }

    frame.classList.add("hidden");
    img.classList.remove("hidden");
    $("page-counter").textContent = `${state.activePage} / ${art.page_count}`;
    const pageUrl = `/api/jobs/${state.job.job_id}/page/${art.id}/${state.activePage}.png`;
    img.src = pageUrl;
    img.style.width = `${state.zoomPct}%`;
    prefetchAdjacentPages(state.job.job_id, art, state.activePage);
  }

  init().catch((err) => {
    console.error(err);
    showToast("Failed to initialize studio: " + err.message);
  });
})();
