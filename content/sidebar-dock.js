/**
 * CatalogBuddy - Docked On-Page Sidebar
 * Design System: Skylearn (Friendly, rounded, accessible edtech aesthetic)
 */

window.MeeshoSidebar = (() => {
  let sidebarHost = null;
  let isOpen = false;
  let profilesList = [];
  let currentProfileId = null;
  let lastStatus = { text: "", type: "idle" };

  // Purge any legacy floating elements
  function purgeLegacyFloatingElements() {
    document.querySelectorAll(
      "#meesho-sidebar-toggle-tab, #meesho-widget-card, #meesho-widget-header, [id*='toggle-tab'], [class*='toggle-tab']"
    ).forEach(el => el.remove());
  }

  function isExtensionValid() {
    try {
      return Boolean(typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id);
    } catch (e) {
      return false;
    }
  }

  function handleContextInvalidated() {
    setStatus("Extension updated. Please refresh page (F5).", "warning");
    alert("CatalogBuddy extension was updated or reloaded.\n\nPlease refresh this tab (F5) to reconnect.");
  }

  async function init() {
    purgeLegacyFloatingElements();
    if (!isExtensionValid()) return;

    try {
      const data = await chrome.storage.local.get(["profiles", "activeProfileId", "settings"]);
      profilesList = data.profiles || [];
      currentProfileId = data.activeProfileId || (profilesList[0] ? profilesList[0].id : null);
      render();
    } catch (err) {
      console.warn("[CatalogBuddy] Extension context not available:", err);
    }
  }

  function getActiveProfile() {
    return profilesList.find(p => p.id === currentProfileId) || profilesList[0] || null;
  }

  function open() {
    isOpen = true;
    const panel = sidebarHost?.querySelector("#meesho-sidebar-panel");
    if (panel) {
      panel.className = "open";
    }
  }

  function close() {
    isOpen = false;
    const panel = sidebarHost?.querySelector("#meesho-sidebar-panel");
    if (panel) {
      panel.className = "closed";
    }
  }

  function toggle() {
    if (isOpen) {
      close();
    } else {
      open();
    }
  }

  function render() {
    purgeLegacyFloatingElements();
    if (sidebarHost) sidebarHost.remove();

    const activeProfile = getActiveProfile();

    sidebarHost = document.createElement("div");
    sidebarHost.id = "meesho-autolisting-host";
    sidebarHost.className = "meesho-autolisting-ignore";

    sidebarHost.innerHTML = `
      <!-- Main Docked Sidebar -->
      <aside id="meesho-sidebar-panel" class="${isOpen ? "open" : "closed"}">
        <!-- Sidebar Header -->
        <div class="meesho-sb-header">
          <div class="meesho-sb-brand">
            <div class="brand-icon-box" aria-hidden="true">
              <img src="${chrome.runtime.getURL('icons/logo.png')}" alt="CatalogBuddy Logo" class="meesho-sb-logo-img">
            </div>
            <div class="brand-text-col">
              <span class="brand-title">CatalogBuddy</span>
              <span class="brand-tag">Catalog Assistant</span>
            </div>
          </div>
          <div class="meesho-sb-header-actions">
            <button id="meesho-sb-btn-manager" class="meesho-header-btn" title="Open Profile Manager">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                <polyline points="15 3 21 3 21 9"></polyline>
                <line x1="10" y1="14" x2="21" y2="3"></line>
              </svg>
              <span>Manager</span>
            </button>
            <button id="meesho-sb-close-btn" class="meesho-icon-btn" title="Close Sidebar" aria-label="Close">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>
        </div>

        <!-- Profile Selector Bar -->
        <div class="meesho-sb-profile-bar">
          <div class="profile-select-label-row">
            <label for="meesho-sb-profile-select">Active Profile</label>
            <span id="meesho-sb-profile-count" class="profile-pill">${profilesList.length} ${profilesList.length === 1 ? "Profile" : "Profiles"}</span>
          </div>
          <div class="profile-select-row">
            <select id="meesho-sb-profile-select" class="meesho-sb-select">
              ${profilesList.length === 0 ? `<option value="">No profiles yet (click + to create)</option>` : ""}
              ${profilesList.map(p => `
                <option value="${p.id}" ${p.id === currentProfileId ? "selected" : ""}>
                  ${escapeHtml(p.name)} (${escapeHtml(p.category || "General")})
                </option>
              `).join("")}
            </select>
            <button id="meesho-sb-btn-new-profile" class="meesho-sb-btn-add" title="Create New Profile" aria-label="New Profile">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
              </svg>
            </button>
          </div>
        </div>

        <!-- Primary Action Center -->
        <div class="meesho-sb-actions">
          <button id="meesho-sb-btn-autofill" class="meesho-btn-autofill" ${!activeProfile ? "disabled" : ""}>
            <svg class="btn-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
            </svg>
            <span class="btn-text">Autofill Form</span>
          </button>

          <button id="meesho-sb-btn-capture" class="meesho-btn-capture" title="Extract all inputs and dropdowns from page">
            <svg class="btn-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
              <circle cx="12" cy="13" r="4"></circle>
            </svg>
            <span>Capture Page Fields</span>
          </button>
        </div>

        <!-- Live Status Banner -->
        <div id="meesho-sb-status" class="meesho-status-box idle">
          <span class="status-box-tag">Status</span>
          <span class="status-text"></span>
        </div>
      </aside>
    `;

    document.body.appendChild(sidebarHost);
    bindEvents();
    applyStatusToDom();
  }

  function bindEvents() {
    const closeBtn = sidebarHost.querySelector("#meesho-sb-close-btn");
    const profileSelect = sidebarHost.querySelector("#meesho-sb-profile-select");
    const newProfileBtn = sidebarHost.querySelector("#meesho-sb-btn-new-profile");
    const autofillBtn = sidebarHost.querySelector("#meesho-sb-btn-autofill");
    const captureBtn = sidebarHost.querySelector("#meesho-sb-btn-capture");
    const managerBtn = sidebarHost.querySelector("#meesho-sb-btn-manager");

    // Close button
    closeBtn?.addEventListener("click", () => {
      close();
    });

    // Profile switch
    profileSelect?.addEventListener("change", async (e) => {
      currentProfileId = e.target.value;
      if (!isExtensionValid()) {
        handleContextInvalidated();
        return;
      }
      try {
        await chrome.storage.local.set({ activeProfileId: currentProfileId });
      } catch (err) {
        handleContextInvalidated();
      }
      render();
    });

    // Create New Profile
    newProfileBtn?.addEventListener("click", async () => {
      if (!isExtensionValid()) {
        handleContextInvalidated();
        return;
      }
      const name = prompt("Enter a name for the new profile (e.g. Baby Godadi, Festive Sarees):");
      if (!name || !name.trim()) return;

      const newP = {
        id: "profile_" + Date.now(),
        name: name.trim(),
        category: "General",
        updatedAt: new Date().toISOString(),
        fields: {},
        customMappings: {}
      };

      profilesList.push(newP);
      currentProfileId = newP.id;
      try {
        await chrome.storage.local.set({ profiles: profilesList, activeProfileId: currentProfileId });
        updateProfiles(profilesList, currentProfileId);
        setStatus(`Created profile "${newP.name}".`, "success");
      } catch (err) {
        handleContextInvalidated();
      }
    });

    // Autofill Now (With 1-Click Stop Feature)
    autofillBtn?.addEventListener("click", async () => {
      if (window.MeeshoAutofillEngine.isRunning()) {
        setStatus("Stopping autofill process...", "warning");
        window.MeeshoAutofillEngine.stopAutofill();
        autofillBtn.innerHTML = '<span class="btn-text">Stopping...</span>';
        return;
      }

      const profile = getActiveProfile();
      if (!profile) {
        setStatus("Select or create a profile first.", "error");
        return;
      }

      // Switch button to Stop mode
      autofillBtn.classList.add("btn-stopping");
      autofillBtn.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="6" y="6" width="12" height="12" rx="2"></rect>
        </svg>
        <span class="btn-text">Stop Autofill</span>
      `;
      setStatus("Starting autofill...", "info");

      try {
        const result = await window.MeeshoAutofillEngine.autofillAllFields(profile, {
          highlight: true,
          delayMs: 220,
          onProgress: (cur, total, label) => {
            setStatus(`Filling (${cur}/${total}): ${escapeHtml(label)}...`, "info");
          }
        });

        if (result.stopped) {
          setStatus(`Stopped (${result.filledCount} of ${result.totalDetected} fields filled).`, "warning");
        } else if (result.success) {
          if (result.filledCount > 0) {
            const ratio = Math.round((result.filledCount / result.totalDetected) * 100);
            setStatus(`Filled ${result.filledCount} of ${result.totalDetected} fields (${ratio}%).`, "success");
          } else {
            setStatus("No matching fields found for this profile.", "warning");
          }
        } else {
          setStatus(`Error: ${result.error}`, "error");
        }
      } catch (err) {
        setStatus(`Error during autofill: ${err.message}`, "error");
      } finally {
        // Reset button back to normal
        autofillBtn.classList.remove("btn-stopping");
        autofillBtn.innerHTML = `
          <svg class="btn-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
          </svg>
          <span class="btn-text">Autofill Form</span>
        `;
      }
    });

    // Auto Capture ALL Fields
    captureBtn?.addEventListener("click", async () => {
      if (!isExtensionValid()) {
        handleContextInvalidated();
        return;
      }
      let profile = getActiveProfile();

      if (!profile) {
        const name = prompt("Enter profile title for captured product:", "New Product");
        if (!name || !name.trim()) return;

        profile = {
          id: "profile_" + Date.now(),
          name: name.trim(),
          category: "General",
          updatedAt: new Date().toISOString(),
          fields: {},
          customMappings: {}
        };
        profilesList.push(profile);
        currentProfileId = profile.id;
      }

      setStatus("Capturing fields from page...", "info");
      const captureResult = window.MeeshoAutofillEngine.captureAllFields();

      if (captureResult.success && captureResult.totalDetected > 0) {
        profile.fields = window.MeeshoAutofillEngine.mergeCapturedFields(
          profile.fields,
          captureResult.fields
        );
        profile.updatedAt = new Date().toISOString();

        const idx = profilesList.findIndex(p => p.id === profile.id);
        if (idx !== -1) profilesList[idx] = profile;

        try {
          await chrome.storage.local.set({ profiles: profilesList, activeProfileId: profile.id });
          updateProfiles(profilesList, profile.id);
          setStatus(`Captured ${captureResult.totalDetected} fields into "${profile.name}".`, "success");
        } catch (err) {
          handleContextInvalidated();
        }
      } else {
        setStatus("No listing form fields found on this page.", "warning");
      }
    });

    // Full Profile Manager
    managerBtn?.addEventListener("click", () => {
      if (!isExtensionValid()) {
        handleContextInvalidated();
        return;
      }
      try {
        chrome.runtime.sendMessage({ type: "OPEN_OPTIONS_PAGE" }, () => {
          if (chrome.runtime.lastError) {
            handleContextInvalidated();
          }
        });
      } catch (err) {
        handleContextInvalidated();
      }
    });
  }

  let statusTimeout = null;
  function applyStatusToDom() {
    const box = sidebarHost?.querySelector("#meesho-sb-status");
    if (!box) return;
    if (!lastStatus.text || lastStatus.type === "idle") {
      box.className = "meesho-status-box idle";
      const textEl = box.querySelector(".status-text");
      if (textEl) textEl.textContent = "";
      return;
    }
    box.className = `meesho-status-box ${lastStatus.type}`;
    const textEl = box.querySelector(".status-text");
    if (textEl) {
      textEl.textContent = lastStatus.text;
    } else {
      box.textContent = lastStatus.text;
    }
  }

  function setStatus(text, type = "idle") {
    if (statusTimeout) {
      clearTimeout(statusTimeout);
      statusTimeout = null;
    }
    lastStatus = { text: text || "", type: text ? type : "idle" };
    applyStatusToDom();

    if (lastStatus.type === "success" || lastStatus.type === "warning") {
      statusTimeout = setTimeout(() => {
        lastStatus = { text: "", type: "idle" };
        applyStatusToDom();
      }, 4000);
    }
  }

  function updateProfiles(newProfiles, newActiveId) {
    profilesList = newProfiles;
    if (newActiveId) currentProfileId = newActiveId;

    // Update profile dropdown & count in place so active status banner never flashes/disappears
    const select = sidebarHost?.querySelector("#meesho-sb-profile-select");
    const countPill = sidebarHost?.querySelector("#meesho-sb-profile-count");
    const autofillBtn = sidebarHost?.querySelector("#meesho-sb-btn-autofill");
    if (select) {
      select.innerHTML =
        (profilesList.length === 0 ? `<option value="">No profiles yet (click + to create)</option>` : "") +
        profilesList.map(p => `
          <option value="${p.id}" ${p.id === currentProfileId ? "selected" : ""}>
            ${escapeHtml(p.name)} (${escapeHtml(p.category || "General")})
          </option>
        `).join("");
      if (countPill) {
        countPill.textContent = `${profilesList.length} ${profilesList.length === 1 ? "Profile" : "Profiles"}`;
      }
      if (autofillBtn) {
        autofillBtn.disabled = !getActiveProfile();
      }
      return;
    }
    render();
  }

  function escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  return {
    init,
    open,
    close,
    toggle,
    isOpen: () => isOpen,
    updateProfiles,
    setStatus
  };
})();
