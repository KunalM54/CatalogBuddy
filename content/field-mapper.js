/**
 * CatalogBuddy - Universal Dynamic Field Mapper
 * Category-agnostic field detection and label extraction.
 * Dynamically discovers ALL standard inputs, textareas, selects,
 * and custom React/AntD/Meesho design system dropdowns across ANY category.
 */

window.MeeshoFieldMapper = (() => {
  /**
   * Normalize text by removing symbols, asterisks, punctuation, and redundant spaces
   */
  function normalizeText(text) {
    if (!text || typeof text !== "string") return "";
    return text
      .replace(/[\*\(\)\[\]\{\}:,;]/g, " ")
      .replace(/ⓘ|ℹ️|\(i\)/gi, " ")
      .replace(/[▼▲\u25BC\u25B2\u2193\u2191✕×\u00d7]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  /**
   * Alphanumeric only (no punctuation, no spaces) for fuzzy matching
   */
  function cleanAlphaNumeric(text) {
    if (!text || typeof text !== "string") return "";
    return text.toLowerCase().replace(/[^a-z0-9]/g, "");
  }

  /**
   * Clean human readable label suitable for display in single-page view
   */
  function cleanLabel(rawText) {
    if (!rawText) return "Field";
    return rawText
      .replace(/[\*]/g, "")
      .replace(/ⓘ|ℹ️|\(i\)/gi, "")
      .replace(/optional/gi, "")
      .replace(/^enter\s+/i, "")
      .replace(/^select\s+/i, "")
      .replace(/[▼▲\u25BC\u25B2\u2193✕×\u00d7]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  /**
   * Convert human label to a clean, stable key
   */
  function labelToKey(label) {
    const clean = cleanLabel(label).toLowerCase();
    return clean
      .replace(/[^a-z0-9]/g, "_")
      .replace(/_+/g, "_")
      .replace(/^_|_$/g, "")
      .slice(0, 45) || "field_" + Math.random().toString(36).slice(2, 7);
  }

  /**
   * Detect enclosing section heading (e.g. "Product, Size and Inventory", "Other Attributes")
   */
  function detectSectionName(element) {
    let current = element;
    while (current && current !== document.body) {
      let prev = current.previousElementSibling;
      while (prev) {
        const heading = prev.matches("h1, h2, h3, h4, h5, [class*='title'], [class*='heading'], [class*='header']")
          ? prev
          : prev.querySelector("h1, h2, h3, h4, h5, [class*='title'], [class*='heading']");

        if (heading && heading.textContent.trim().length > 2 && heading.textContent.trim().length < 60) {
          return cleanLabel(heading.textContent.trim());
        }

        // Handle Meesho v3 section dividers where heading is a short <p>/<div>/<span> without heading classes
        if (!prev.querySelector("input, select, textarea, [role='combobox'], [aria-haspopup='listbox']")) {
          const rawTxt = prev.textContent.trim();
          if (rawTxt.length >= 3 && rawTxt.length <= 45) {
            const style = window.getComputedStyle(prev);
            const fontWeight = parseInt(style.fontWeight, 10) || 400;
            const fontSize = parseFloat(style.fontSize) || 14;
            if (fontWeight >= 600 || fontSize >= 16) {
              return cleanLabel(rawTxt);
            }
          }
        }

        prev = prev.previousElementSibling;
      }
      current = current.parentElement;
    }
    return "General Details";
  }

  /**
   * Helper: extract clean candidate label text from a DOM node that shouldn't contain form controls
   */
  function extractCleanTextFromLabelNode(node) {
    if (!node) return "";
    // Clone or read text excluding character counters (e.g., "0/1400") and info icons
    const raw = (node.innerText || node.textContent || "")
      .replace(/\b\d+\s*\/\s*\d+\b/g, "")
      .trim();
    const cleaned = cleanLabel(raw);
    if (!cleaned || cleaned.length < 2 || cleaned.length > 65) return "";
    if (["select", "choose", "save", "submit", "clear", "cancel", "apply", "done", "ok", "search", "not required"].includes(cleaned.toLowerCase())) {
      return "";
    }
    return cleaned;
  }

  /**
   * Check whether a container holds at most one logical field control
   */
  function hasSingleFieldControl(container, targetEl) {
    if (!container) return false;
    const controls = Array.from(container.querySelectorAll(
      "input:not([type='hidden']), textarea, select, [role='combobox'], [aria-haspopup='listbox']"
    )).filter(c => {
      if (c === targetEl || targetEl.contains(c) || c.contains(targetEl)) return false;
      const r = c.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    return controls.length === 0;
  }

  const PRICING_HEADER_MATCHERS = [
    { regex: /\bmeesho\s*price\b/i, label: "Meesho Price", key: "meesho_price" },
    { regex: /wrong\s*[\/&,\-\s]*defective|defective\s*returns?\s*price|wrong\s*returns?\s*price|\breturns?\s*price\b/i, label: "Wrong/Defective Returns Price", key: "wrong_defective_returns_price" },
    { regex: /\bmrp\b|maximum\s*retail\s*price/i, label: "MRP", key: "mrp" },
    { regex: /\binventory\b/i, label: "Inventory", key: "inventory" },
    { regex: /\bsku\s*id\b|^sku$/i, label: "SKU ID", key: "sku_id" },
    { regex: /^size$/i, label: "Size", key: "size" }
  ];

  const PRICING_KEYS = new Set([
    "meesho_price",
    "wrong_return_price",
    "wrong_defective_returns_price",
    "wrong_defective_return_price",
    "mrp",
    "inventory",
    "sku_id"
  ]);

  function matchPricingHeaderText(rawText) {
    if (!rawText) return null;
    const cleaned = cleanLabel(String(rawText)).replace(/\s+/g, " ").trim();
    if (!cleaned || cleaned.length > 48) return null;
    // Exclude checkboxes/helper sentences like "Copy price details to all sizes"
    if (/copy\s+price/i.test(cleaned)) return null;
    for (const m of PRICING_HEADER_MATCHERS) {
      if (m.regex.test(cleaned)) return m;
    }
    return null;
  }

  /**
   * Robustly detect which Meesho Pricing & Inventory table column an input belongs to.
   * Works across semantic <table>, MUI MuiTableCell-root (without trapping on cell/row),
   * split sticky header/body containers, hashed Emotion classes, and horizontal scroll.
   */
  function detectMeeshoPricingColumn(element) {
    if (!element || element.tagName !== "INPUT") return null;
    const inputType = (element.type || "text").toLowerCase();
    if (inputType === "checkbox" || inputType === "radio" || inputType === "hidden" || inputType === "file" || inputType === "submit" || inputType === "button") {
      return null;
    }

    // Reject dropdown/select inputs immediately (never match Care Instructions, Closure Type, Color, Filling Material, etc.)
    const placeholder = (element.placeholder || "").trim().toLowerCase();
    if (
      element.readOnly ||
      element.getAttribute("role") === "combobox" ||
      placeholder === "select" ||
      placeholder.startsWith("select ") ||
      placeholder === "choose"
    ) {
      return null;
    }

    const elRect = element.getBoundingClientRect();
    if (elRect.width <= 0 || elRect.height <= 0) return null;
    const elCenterX = elRect.left + elRect.width / 2;

    // 1. Walk up to find the nearest container enclosing the pricing table headers
    //    AND verify this input sits in a multi-column table row (>= 3 inputs on the same Y line).
    let pricingContainer = null;
    let hasMultiColRow = false;
    let walker = element.parentElement;
    for (let depth = 0; depth < 10 && walker && walker !== document.body; depth++) {
      if (!hasMultiColRow) {
        const sameRowInputs = Array.from(walker.querySelectorAll("input:not([type='hidden']):not([type='checkbox']):not([type='radio']):not([type='file']):not([type='submit']):not([type='button'])"))
          .filter(inp => {
            const r = inp.getBoundingClientRect();
            return r.width > 10 && r.height > 10 && Math.abs(r.top - elRect.top) < 24;
          });
        if (sameRowInputs.length >= 3) {
          hasMultiColRow = true;
        }
      }

      const txt = (walker.textContent || "");
      const hasMeeshoPrice = /meesho\s*price/i.test(txt);
      const hasMrp = /\bmrp\b/i.test(txt);
      const hasInventory = /\binventory\b/i.test(txt);
      const hasWrongReturn = /wrong\s*[\/&,\-\s]*defective|returns?\s*price/i.test(txt);
      const hitCount = (hasMeeshoPrice ? 1 : 0) + (hasMrp ? 1 : 0) + (hasInventory ? 1 : 0) + (hasWrongReturn ? 1 : 0);

      if (hitCount >= 2) {
        // Must actually be in a >= 3 column pricing row (rejects 2-column "Product Details" rows right below the table!)
        if (!hasMultiColRow) return null;
        pricingContainer = walker;
        break;
      }
      if (walker.tagName === "FORM") break;
      walker = walker.parentElement;
    }

    if (!pricingContainer || !hasMultiColRow) return null;

    // 2. Collect innermost header nodes matching known Meesho pricing columns above this input
    const allNodes = Array.from(pricingContainer.querySelectorAll("th, [role='columnheader'], td, span, p, div, label, h1, h2, h3, h4, h5, h6"));
    const sectionDividerRects = allNodes
      .filter(n => {
        if (n.querySelector("input, select, textarea")) return false;
        const t = (n.innerText || n.textContent || "").trim().toLowerCase();
        return t === "product details" || t === "other attributes" || t === "manufacturer details";
      })
      .map(n => n.getBoundingClientRect())
      .filter(r => r.width > 0 && r.height > 0);

    const headerCandidates = [];
    for (const node of allNodes) {
      if (node === element || node.contains(element) || element.contains(node)) continue;
      if (node.querySelector("input, select, textarea")) continue;
      const nr = node.getBoundingClientRect();
      if (nr.width <= 0 || nr.height <= 0 || nr.height > 90) continue;
      // Must be vertically above the input (not a label on the same row or below)
      if (nr.bottom > elRect.top + 14) continue;
      // Keep within reasonable table header distance
      if (elRect.top - nr.bottom > 600) continue;
      // Never match a header if a section heading (like "Product Details") sits between the header and this input
      const crossedSection = sectionDividerRects.some(sr => sr.top >= nr.bottom - 4 && sr.bottom <= elRect.top + 4);
      if (crossedSection) continue;
      const match = matchPricingHeaderText(node.innerText || node.textContent || "");
      if (!match) continue;
      // Prefer innermost node for the same text
      const hasMatchingChild = Array.from(node.children).some(ch => {
        if (ch.querySelector("input, select, textarea")) return false;
        const cr = ch.getBoundingClientRect();
        if (cr.width <= 0 || cr.height <= 0) return false;
        return !!matchPricingHeaderText(ch.innerText || ch.textContent || "");
      });
      if (hasMatchingChild) continue;
      headerCandidates.push({ node, rect: nr, match, area: nr.width * nr.height });
    }

    if (headerCandidates.length < 2) return null;

    // 3. Match by horizontal X-overlap / center-X distance (immune to split thead/tbody & sticky cols)
    let best = null;
    let bestScore = -Infinity;
    for (const hc of headerCandidates) {
      const hr = hc.rect;
      // Use the header cell wrapper rect if the text node itself is narrow inside a wider <th>/<div>
      const cellAncestor = hc.node.closest("th, [role='columnheader']") ||
        (hc.node.parentElement && hc.node.parentElement.getBoundingClientRect().width <= Math.max(elRect.width * 2.2, 260) &&
         hc.node.parentElement.getBoundingClientRect().height <= 90 &&
         !hc.node.parentElement.querySelector("input, select, textarea")
          ? hc.node.parentElement
          : hc.node);
      const cr = cellAncestor.getBoundingClientRect();
      const refRect = (cr.width > hr.width && cr.width <= Math.max(elRect.width * 2.2, 260)) ? cr : hr;

      const overlap = Math.min(elRect.right, refRect.right) - Math.max(elRect.left, refRect.left);
      const hCenterX = refRect.left + refRect.width / 2;
      const centerDist = Math.abs(elCenterX - hCenterX);
      const distY = Math.max(0, elRect.top - refRect.bottom);

      // Must overlap horizontally or have center within the header column tolerance
      if (overlap <= -10 && centerDist > Math.max(elRect.width * 0.6, refRect.width * 0.6)) continue;

      // Score favors high horizontal overlap, then small center distance, then closer Y row
      const score = (overlap > 0 ? overlap * 4 : -centerDist * 2) - centerDist - distY * 0.15;
      if (score > bestScore) {
        bestScore = score;
        best = hc;
      }
    }

    if (best) return best.match;

    // 4. Semantic <td>/<th> cellIndex fallback (respecting colSpan) inside real <table>
    const table = element.closest("table");
    const cell = element.closest("td, th");
    const row = cell ? cell.closest("tr") : null;
    if (table && cell && row) {
      const cells = Array.from(row.children).filter(c => c.tagName === "TD" || c.tagName === "TH");
      const targetCol = cells.reduce((acc, c) => {
        if (acc.found) return acc;
        if (c === cell) return { col: acc.col, found: true };
        return { col: acc.col + (c.colSpan || 1), found: false };
      }, { col: 0, found: false }).col;

      const headerRows = Array.from(table.querySelectorAll("thead tr, tr"));
      for (const hrEl of headerRows) {
        if (hrEl === row) continue;
        const hCells = Array.from(hrEl.children).filter(c => c.tagName === "TH" || c.tagName === "TD");
        if (hCells.length < 3) continue;
        let colCursor = 0;
        for (const hcEl of hCells) {
          const span = hcEl.colSpan || 1;
          if (targetCol >= colCursor && targetCol < colCursor + span) {
            const match = matchPricingHeaderText(hcEl.innerText || hcEl.textContent || "");
            if (match) return match;
            break;
          }
          colCursor += span;
        }
      }
    }

    return null;
  }

  /**
   * Find enclosing table container without mistakenly trapping on cell/row/tbody classes like MuiTableCell-root
   */
  function findTableContainer(element) {
    const semanticTable = element.closest("table, [role='table']");
    if (semanticTable) return semanticTable;

    let cur = element.parentElement;
    for (let i = 0; i < 8 && cur && cur !== document.body; i++) {
      const cls = String(cur.className || "").toLowerCase();
      const isCellOrRow = /\b(cell|row|tbody|thead|tfoot|col|item|input|wrap)\b/.test(cls) ||
        cls.includes("tablecell") || cls.includes("tablerow") || cls.includes("tablebody") || cls.includes("tablehead");
      if (!isCellOrRow && (cls.includes("table") || cls.includes("grid"))) {
        if (cur.querySelector("th, [role='columnheader'], thead, [class*='header' i]")) {
          return cur;
        }
      }
      cur = cur.parentElement;
    }
    return null;
  }

  /**
   * Extract label text for an element using multiple heuristics
   */
  function extractLabel(element) {
    if (!element) return "";

    // 00. Dedicated Meesho Pricing & Inventory table column detection
    const pricingCol = detectMeeshoPricingColumn(element);
    if (pricingCol) {
      return pricingCol.label;
    }

    // 0. Table column header detection (for general table cells, avoiding MuiTableCell/row traps)
    const table = findTableContainer(element);
    if (table) {
      // 0a. Match by horizontal X-coordinate alignment against column headers (immune to nested wrapper divs)
      const elRect = element.getBoundingClientRect();
      if (elRect.width > 0 && elRect.height > 0) {
        const elCenterX = elRect.left + elRect.width / 2;
        const headerContainer = table.querySelector("thead tr, [role='rowgroup']:first-child [role='row'], tr:first-child, [role='row']:first-child, [class*='thead' i], [class*='header' i]");
        let headerCells = Array.from(table.querySelectorAll("th, [role='columnheader']"));
        if (headerCells.length <= 1 && headerContainer) {
          const rowCandidate = headerContainer.children.length === 1 && headerContainer.firstElementChild?.children.length > 1
            ? headerContainer.firstElementChild
            : headerContainer;
          if (rowCandidate.children.length > 1) {
            headerCells = Array.from(rowCandidate.children);
          }
        }

        let bestHeader = null;
        let bestOverlap = 0;
        for (const h of headerCells) {
          const hr = h.getBoundingClientRect();
          if (hr.width <= 0 || hr.height <= 0) continue;
          if (hr.bottom > elRect.top + 8) continue;
          const overlap = Math.min(elRect.right, hr.right) - Math.max(elRect.left, hr.left);
          if (overlap > bestOverlap || (elCenterX >= hr.left && elCenterX <= hr.right && overlap >= 0 && bestOverlap === 0)) {
            bestOverlap = overlap;
            bestHeader = h;
          }
        }
        if (bestHeader) {
          const headerText = (bestHeader.innerText || bestHeader.textContent || "").trim();
          if (headerText && headerText.length >= 2 && headerText.length <= 60) {
            return cleanLabel(headerText);
          }
        }
      }

      // 0b. Fallback to DOM cellIndex ONLY for semantic <td>/<tr> or [role='cell']/[role='row'] tables
      const cell = element.closest("td, [role='cell']");
      const row = cell ? cell.closest("tr, [role='row']") : null;
      if (cell && row) {
        const cellIndex = Array.from(row.children).indexOf(cell);
        if (cellIndex >= 0) {
          const headerRow = table.querySelector("thead tr, tr:first-child, [role='row']:first-child");
          const headers = headerRow && headerRow.children.length > 1
            ? Array.from(headerRow.children)
            : Array.from(table.querySelectorAll("th, [role='columnheader']"));
          if (headers[cellIndex]) {
            const headerText = headers[cellIndex].textContent.trim();
            if (headerText && headerText.length >= 2 && headerText.length <= 60) {
              return cleanLabel(headerText);
            }
          }
        }
      }
    }

    // 0c. Geometry-based multi-column row header detection (for hashed Emotion/MUI div tables with no <table>/<th>)
    {
      const elRect = element.getBoundingClientRect();
      if (elRect.width > 0 && elRect.height > 0) {
        const elCenterX = elRect.left + elRect.width / 2;
        let rowAncestor = element.parentElement;
        let multiColContainer = null;

        for (let depth = 0; depth < 6 && rowAncestor && rowAncestor !== document.body; depth++) {
          const siblingInputs = Array.from(rowAncestor.querySelectorAll("input:not([type='hidden']):not([type='checkbox']):not([type='radio']), select, textarea"))
            .filter(inp => {
              const r = inp.getBoundingClientRect();
              return r.width > 10 && r.height > 10 && Math.abs(r.top - elRect.top) < 20;
            });
          if (siblingInputs.length >= 3) {
            multiColContainer = rowAncestor;
            break;
          }
          rowAncestor = rowAncestor.parentElement;
        }

        if (multiColContainer) {
          // Walk up up to 6 levels in case the header row is in a sibling wrapper of the body row
          let searchRoot = multiColContainer;
          for (let up = 0; up < 6 && searchRoot && searchRoot !== document.body; up++) {
            const candidates = Array.from(searchRoot.querySelectorAll("th, [role='columnheader'], td, span, p, div, label, h1, h2, h3, h4, h5, h6"))
              .filter(node => {
                if (node === element || node.contains(element) || element.contains(node)) return false;
                if (node.querySelector("input, select, textarea")) return false;
                const nr = node.getBoundingClientRect();
                if (nr.width <= 0 || nr.height <= 0 || nr.height > 80) return false;
                if (nr.width > Math.max(elRect.width * 2.5, 280)) return false;
                if (nr.bottom > elRect.top + 8 || (elRect.top - nr.bottom) > 160) return false;
                const horizOverlap = Math.min(elRect.right, nr.right) - Math.max(elRect.left, nr.left);
                return horizOverlap > 0 || (elCenterX >= nr.left - 12 && elCenterX <= nr.right + 12);
              });

            if (candidates.length > 0) {
              // Pick the closest header vertically above the input, preferring higher horizontal overlap and innermost node
              candidates.sort((a, b) => {
                const ar = a.getBoundingClientRect();
                const br = b.getBoundingClientRect();
                const distDiff = (elRect.top - ar.bottom) - (elRect.top - br.bottom);
                if (Math.abs(distDiff) > 8) return distDiff;
                const aOverlap = Math.min(elRect.right, ar.right) - Math.max(elRect.left, ar.left);
                const bOverlap = Math.min(elRect.right, br.right) - Math.max(elRect.left, br.left);
                if (Math.abs(bOverlap - aOverlap) > 12) return bOverlap - aOverlap;
                return (ar.width * ar.height) - (br.width * br.height);
              });
              for (const c of candidates) {
                const txt = extractCleanTextFromLabelNode(c);
                if (txt) return txt;
              }
            }
            searchRoot = searchRoot.parentElement;
          }
        }
      }
    }

    // 1. Label by for attribute
    if (element.id && typeof document !== "undefined") {
      try {
        const safeId = (typeof CSS !== "undefined" && CSS.escape) ? CSS.escape(element.id) : element.id.replace(/["\\]/g, "\\$&");
        const labelFor = document.querySelector(`label[for="${safeId}"]`);
        if (labelFor && labelFor.textContent.trim()) {
          return cleanLabel(labelFor.textContent);
        }
      } catch (e) {}
    }

    // 2. Parent / Ancestor <label>
    const parentLabel = element.closest("label");
    if (parentLabel && parentLabel.textContent.trim()) {
      return cleanLabel(parentLabel.textContent);
    }

    // 3. aria-label or placeholder
    if (element.getAttribute("aria-label")) {
      return cleanLabel(element.getAttribute("aria-label"));
    }
    if (element.placeholder && !["select", "enter", "type", "search"].includes(element.placeholder.toLowerCase().trim())) {
      return cleanLabel(element.placeholder);
    }

    // 4. Preceding sibling label (direct)
    let prev = element.previousElementSibling;
    while (prev) {
      if (!prev.querySelector("input, select, textarea")) {
        const isExplicitLabel = prev.tagName === "LABEL" || String(prev.className).toLowerCase().includes("label");
        const candidate = extractCleanTextFromLabelNode(prev);
        if (candidate && (isExplicitLabel || prev.tagName === "SPAN" || prev.tagName === "P" || prev.tagName === "DIV")) {
          return candidate;
        }
      }
      prev = prev.previousElementSibling;
    }

    // 5. Walk up up to 4 ancestor wrappers (for React/MUI/Emotion horizontal & vertical field rows)
    let walker = element.parentElement;
    for (let depth = 0; depth < 4 && walker && walker !== document.body; depth++) {
      // 5a. Preceding sibling of current wrapper (e.g., <div labelCol>Brand</div><div inputCol>...</div>)
      let pPrev = walker.previousElementSibling;
      while (pPrev) {
        if (!pPrev.querySelector("input:not([type='hidden']), select, textarea, [role='combobox'], [aria-haspopup='listbox']")) {
          const candidate = extractCleanTextFromLabelNode(pPrev);
          if (candidate) return candidate;
        }
        pPrev = pPrev.previousElementSibling;
      }

      // 5b. Check if this wrapper itself is a single-field row/group containing a label node
      if (hasSingleFieldControl(walker, element)) {
        const explicitLabels = walker.querySelectorAll(
          "label, [class*='label' i]:not([class*='icon' i]), p, span"
        );
        for (const cl of explicitLabels) {
          if (cl === element || cl.contains(element) || element.contains(cl)) continue;
          if (cl.closest("button, [role='option'], [role='listbox']")) continue;
          const candidate = extractCleanTextFromLabelNode(cl);
          if (candidate) return candidate;
        }
      }

      walker = walker.parentElement;
    }

    // 6. Form row / Grid container label search (scoped strictly to form-group wrappers)
    const container = element.closest(
      "[class*='formGroup'], [class*='FormGroup'], [class*='form-group'], [class*='form-item'], [class*='form-field'], [class*='field-wrapper'], [class*='control-wrapper']"
    );

    if (container) {
      const candidateLabels = container.querySelectorAll(
        "label, [class*='label']:not([class*='icon']), [class*='Label']:not([class*='Icon'])"
      );

      for (const cl of candidateLabels) {
        if (cl === element || cl.contains(element) || element.contains(cl)) continue;
        const candidate = extractCleanTextFromLabelNode(cl);
        if (candidate) return candidate;
      }
    }

    // 7. Name or ID attribute fallback
    if (element.name) return cleanLabel(element.name);
    if (element.id) return cleanLabel(element.id);

    return "";
  }

  /**
   * Check if an element represents an arrow/dropdown indicator icon (NOT an info ⓘ icon!)
   */
  function isDropdownArrowIcon(el) {
    if (!el) return false;
    const tag = el.tagName ? el.tagName.toLowerCase() : "";
    const cls = String(el.className || "").toLowerCase();
    const aria = String(el.getAttribute("aria-label") || "").toLowerCase();

    // Reject info icons immediately
    if (cls.includes("info") || aria.includes("info") || cls.includes("help") || cls.includes("tooltip")) {
      return false;
    }

    if (cls.includes("arrow") || cls.includes("chevron") || cls.includes("caret") || cls.includes("down") || cls.includes("angle")) {
      return true;
    }

    if (tag === "svg") {
      const dataIcon = String(el.getAttribute("data-icon") || "").toLowerCase();
      if (dataIcon.includes("down") || dataIcon.includes("arrow") || dataIcon.includes("caret")) return true;
    }

    return false;
  }

  /**
   * Checks if an element is a custom React/Meesho dropdown container
   */
  function isCustomDropdown(el) {
    if (!el || el.nodeType !== Node.ELEMENT_NODE) return false;
    if (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT") return false;
    if (el.closest("[role='listbox'], [role='menu'], [role='option']")) return false;

    const role = el.getAttribute("role");
    const hasPopup = el.getAttribute("aria-haspopup");
    if (role === "combobox" || role === "listbox" || hasPopup === "listbox" || hasPopup === "true") {
      const rect = el.getBoundingClientRect();
      return rect.width > 40 && rect.height > 18 && rect.height < 120;
    }

    const className = String(el.className || "").toLowerCase();
    const isDropdownClass = className.includes("select") ||
                            className.includes("dropdown") ||
                            className.includes("picker") ||
                            className.includes("combobox");

    const text = el.textContent.trim();
    const hasArrow = Array.from(el.querySelectorAll("svg, i, span")).some(isDropdownArrowIcon);
    const isSelectPlaceholder = text.startsWith("Select") || text === "Choose" || text.endsWith("Select");

    if ((isDropdownClass || hasArrow || isSelectPlaceholder) && text.length < 120) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 50 && rect.height > 20 && rect.height < 100) {
        return true;
      }
    }

    return false;
  }

  /**
   * Check whether a container holds an already-visited visible standard input/select/textarea
   */
  function containsVisitedVisibleControl(el, visitedElements) {
    const innerControls = Array.from(el.querySelectorAll("input:not([type='hidden']), select, textarea"));
    for (const ctrl of innerControls) {
      if (visitedElements.has(ctrl)) return true;
      const rect = ctrl.getBoundingClientRect();
      const style = window.getComputedStyle(ctrl);
      // Ignore 0x0 / opacity:0 / aria-hidden native inputs that MUI/rc-select embed inside custom dropdowns
      if (rect.width > 10 && rect.height > 10 && style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0") {
        return true;
      }
    }
    return false;
  }

  /**
   * Scan page and return ALL listing fields (inputs, selects, textareas, radio groups, custom dropdowns)
   */
  function getAllListingFields(root = document) {
    const fields = [];
    const visitedElements = new Set();
    const radioGroups = new Map();

    // 1. All standard inputs, textareas, selects
    const standardInputs = Array.from(root.querySelectorAll(
      "input:not([type='hidden']):not([type='submit']):not([type='button']):not([type='file']), textarea, select, [contenteditable='true']"
    ));

    for (const el of standardInputs) {
      if (el.closest("#meesho-autolisting-host") || el.closest(".meesho-autolisting-ignore")) continue;

      const rect = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0" || rect.width <= 2 || rect.height <= 2) {
        continue;
      }

      // Group radio buttons by name (or closest radiogroup/row) into one logical field
      if (el.tagName === "INPUT" && (el.type || "").toLowerCase() === "radio") {
        visitedElements.add(el);
        const groupKey = el.name
          ? `name:${el.name}`
          : `dom:${(el.closest("[role='radiogroup'], [class*='radio' i], [class*='row' i]") || el.parentElement)?.tagName || "grp"}`;

        if (!radioGroups.has(groupKey)) {
          const groupContainer = el.closest("[role='radiogroup']") || el.parentElement?.parentElement || el.parentElement || el;
          const rawLabel = extractLabel(groupContainer) || extractLabel(el);
          const humanLabel = rawLabel || el.name || "Option";
          radioGroups.set(groupKey, {
            element: el,
            radioElements: [el],
            isCustomDropdown: false,
            isDropdown: false,
            type: "radio-group",
            label: humanLabel,
            key: labelToKey(humanLabel),
            section: detectSectionName(el)
          });
        } else {
          radioGroups.get(groupKey).radioElements.push(el);
        }
        continue;
      }

      visitedElements.add(el);
      const pricingCol = detectMeeshoPricingColumn(el);
      const rawLabel = pricingCol ? pricingCol.label : extractLabel(el);
      const humanLabel = rawLabel || el.placeholder || el.name || el.id || "Field";
      const key = pricingCol ? pricingCol.key : labelToKey(humanLabel);
      const section = pricingCol ? "Pricing Details" : detectSectionName(el);

      const inputType = (el.type || "").toLowerCase();
      const isPricingControl = !!pricingCol || PRICING_KEYS.has(key);
      const inTableCell = isPricingControl || !!el.closest("td, [role='cell'], [class*='cell' i]");
      const inExplicitDropdown = !!el.closest(".ant-select, [role='combobox'], [aria-haspopup='listbox']");
      const hasDirectArrow = el.parentElement ? Array.from(el.parentElement.querySelectorAll("svg, i, span")).some(isDropdownArrowIcon) : false;
      const isInputDropdown = el.tagName === "SELECT" ||
        (!isPricingControl && inputType !== "number" && inputType !== "checkbox" && inputType !== "radio" && (
          el.getAttribute("role") === "combobox" ||
          el.readOnly ||
          (el.placeholder && el.placeholder.toLowerCase().startsWith("select")) ||
          inExplicitDropdown ||
          (!inTableCell && !!el.closest("[class*='select' i]:not([class*='selected']), [class*='dropdown' i], [class*='picker' i]")) ||
          hasDirectArrow
        ));

      fields.push({
        element: el,
        isCustomDropdown: false,
        isDropdown: isInputDropdown,
        type: el.tagName === "SELECT" ? "select" : (isInputDropdown ? "dropdown-input" : (el.type || el.tagName.toLowerCase())),
        label: humanLabel,
        key: key,
        section: section
      });
    }

    for (const rg of radioGroups.values()) {
      fields.push(rg);
    }

    // 2. Scan for custom React/MUI/Meesho dropdowns (including hashed Emotion/MUI triggers)
    const potentialDropdowns = Array.from(root.querySelectorAll(
      "[role='combobox'], [aria-haspopup='listbox'], [role='button'][aria-expanded], [class*='select' i], [class*='dropdown' i], [class*='Select'], [class*='Dropdown'], [tabindex='0']"
    ));

    for (const el of potentialDropdowns) {
      if (visitedElements.has(el)) continue;
      if (el.closest("#meesho-autolisting-host") || el.closest(".meesho-autolisting-ignore")) continue;
      if (el.tagName === "BUTTON" && !el.getAttribute("aria-haspopup")) continue;

      // Skip if an already-visited visible input/select/textarea is inside (avoid double-counting)
      if (containsVisitedVisibleControl(el, visitedElements)) {
        continue;
      }

      // Skip if a child or parent custom dropdown was already added
      if (Array.from(visitedElements).some(v => v.contains(el) || el.contains(v))) {
        continue;
      }

      if (isCustomDropdown(el)) {
        visitedElements.add(el);
        const rawLabel = extractLabel(el);
        const humanLabel = rawLabel || "Select Option";
        const key = labelToKey(humanLabel);
        const section = detectSectionName(el);

        fields.push({
          element: el,
          isCustomDropdown: true,
          isDropdown: true,
          type: "custom-select",
          label: humanLabel,
          key: key,
          section: section
        });
      }
    }

    return fields;
  }

  /**
   * Common alias dictionary mapping similar labels / keys
   */
  const FIELD_ALIASES = {
    gst: ["gst_percentage", "gst_rate", "tax"],
    gst_percentage: ["gst", "gst_rate", "tax"],
    hsn_code: ["hsn", "hsn_number", "find_relevant_hsn_code"],
    hsn: ["hsn_code", "hsn_number"],
    net_weight: ["weight", "package_weight", "net_weight_gms", "enter_net_weight_gms", "net_weight_grams"],
    net_weight_gms: ["net_weight", "weight", "net_weight_grams", "enter_net_weight_gms"],
    style_code: ["product_id", "style_code_product_id", "sku", "sku_id", "style_code_product_id_optional"],
    style_code_product_id: ["style_code", "product_id", "sku", "sku_id", "style_code_product_id_optional"],
    product_name: ["title", "catalog_title", "product_title", "name"],
    sizes: ["size", "sizes_available", "size_variation", "free_size"],
    size: ["sizes", "sizes_available", "size_variation", "free_size"],
    free_size: ["size", "sizes", "free_size"],
    copy_price_details_to_all_sizes: ["copy_price", "copy_price_to_all_sizes", "copy_details"],
    size_variation: ["size_variation_optional"],
    meesho_price: ["price", "customer_price", "meesho_price_inr"],
    wrong_return_price: ["wrong_defective_return_price", "wrong_defective_returns_price", "discounted_price", "defective_return_price"],
    wrong_defective_returns_price: ["wrong_return_price", "wrong_defective_return_price", "discounted_price", "defective_return_price"],
    mrp: ["maximum_retail_price", "maximum_retail_price_mrp", "mrp_inr"],
    inventory: ["stock", "qty", "quantity", "available_inventory", "inventory_count"],
    sku_id: ["sku", "style_code", "style_code_product_id", "product_id"],
    care_instructions: ["care", "fabric_care", "wash_care"],
    closure_type: ["closure"],
    color: ["colour", "product_color"],
    filling_material: ["filling"],
    generic_name: ["generic", "item_name"],
    material: ["fabric", "material_fabric"],
    net_quantity: ["quantity", "net_quantity_n", "qty", "pack_of"],
    net_quantity_n: ["net_quantity", "quantity", "pack_of"],
    pattern: ["print", "pattern_type"],
    product_breadth: ["breadth", "width", "item_breadth", "product_width", "item_width"],
    breadth: ["product_breadth", "width", "item_breadth", "product_width", "item_width"],
    width: ["product_breadth", "breadth", "item_breadth", "product_width", "item_width"],
    product_height: ["height", "item_height"],
    height: ["product_height", "item_height"],
    product_length: ["length", "item_length"],
    length: ["product_length", "item_length"],
    product_unit: ["dimension_unit", "dimensions_unit"],
    weight_unit: ["unit_of_weight", "weight_measurement_unit"],
    product_weight: ["item_weight"],
    water_resistance_level: ["water_resistance", "waterproof_level", "water_resistance_level"],
    importer_name: ["enter_importer_name", "importer_details", "importer"],
    importer_address: ["enter_importer_address", "importer_address_details"],
    manufacturer_name: ["enter_manufacturer_name", "manufacturer_details", "manufacturer"],
    manufacturer_address: ["enter_manufacturer_address", "mfg_address", "manufacturer_details"],
    packer_name: ["enter_packer_name", "packer_details", "packer"],
    packer_address: ["enter_packer_address", "packer_details"],
    country_of_origin: ["country", "origin", "origin_country"]
  };

  function getAliases(key) {
    const cleanK = labelToKey(key);
    return FIELD_ALIASES[cleanK] || [];
  }

  const FIELD_DEFINITIONS = [
    // Product, Size and Inventory
    { key: "gst", label: "GST Percentage", category: "Product, Size and Inventory" },
    { key: "hsn_code", label: "HSN Code", category: "Product, Size and Inventory" },
    { key: "net_weight_gms", label: "Net Weight (gms)", category: "Product, Size and Inventory" },
    { key: "style_code", label: "Style Code / Product ID", category: "Product, Size and Inventory" },
    { key: "product_name", label: "Product Name", category: "Product, Size and Inventory" },
    { key: "size", label: "Size", category: "Product, Size and Inventory" },
    { key: "copy_price_details_to_all_sizes", label: "Copy price details to all sizes", category: "Product, Size and Inventory" },

    // Pricing Details
    { key: "meesho_price", label: "Meesho Price (₹)", category: "Pricing Details" },
    { key: "wrong_return_price", label: "Wrong/Defective Return Price (₹)", category: "Pricing Details" },
    { key: "mrp", label: "Maximum Retail Price (MRP ₹)", category: "Pricing Details" },
    { key: "inventory", label: "Inventory", category: "Pricing Details" },
    { key: "sku_id", label: "SKU ID", category: "Pricing Details" },

    // Product Details
    { key: "care_instructions", label: "Care Instructions", category: "Product Details" },
    { key: "closure_type", label: "Closure Type", category: "Product Details" },
    { key: "color", label: "Color", category: "Product Details" },
    { key: "filling_material", label: "Filling Material", category: "Product Details" },
    { key: "generic_name", label: "Generic Name", category: "Product Details" },
    { key: "material", label: "Material / Fabric", category: "Product Details" },
    { key: "net_quantity", label: "Net Quantity (Pack of)", category: "Product Details" },
    { key: "pattern", label: "Pattern / Print", category: "Product Details" },
    { key: "product_length", label: "Product Length", category: "Product Details" },
    { key: "product_breadth", label: "Product Breadth", category: "Product Details" },
    { key: "product_height", label: "Product Height", category: "Product Details" },
    { key: "product_unit", label: "Product Dimension Unit", category: "Product Details" },
    { key: "product_weight", label: "Product Weight", category: "Product Details" },
    { key: "weight_unit", label: "Weight Unit", category: "Product Details" },
    { key: "water_resistance_level", label: "Water Resistance Level", category: "Product Details" },
    { key: "description", label: "Product Description", category: "Product Details" },
    { key: "brand_seller_code", label: "Brand / Seller Code", category: "Product Details" },

    // Manufacturer & Importer Details
    { key: "country_of_origin", label: "Country of Origin", category: "Manufacturer & Importer Details" },
    { key: "manufacturer_name", label: "Manufacturer Name", category: "Manufacturer & Importer Details" },
    { key: "manufacturer_address", label: "Manufacturer Address", category: "Manufacturer & Importer Details" },
    { key: "packer_name", label: "Packer Name", category: "Manufacturer & Importer Details" },
    { key: "packer_address", label: "Packer Address", category: "Manufacturer & Importer Details" },
    { key: "importer_name", label: "Importer Name", category: "Manufacturer & Importer Details" },
    { key: "importer_address", label: "Importer Address", category: "Manufacturer & Importer Details" }
  ];

  /**
   * Identify a given DOM element against custom mappings or standard field definitions
   */
  function identifyField(element, customMappings = {}) {
    if (!element || element.nodeType !== 1) return null;

    // 1. Check customMappings first
    if (customMappings && typeof customMappings === "object") {
      for (const [key, mapping] of Object.entries(customMappings)) {
        if (!mapping) continue;
        if (mapping.id && element.id === mapping.id) {
          return { key, label: mapping.label || cleanLabel(key), category: "Custom Mapping" };
        }
        if (mapping.name && element.name === mapping.name) {
          return { key, label: mapping.label || cleanLabel(key), category: "Custom Mapping" };
        }
        if (mapping.selector) {
          try {
            if (element.matches(mapping.selector)) {
              return { key, label: mapping.label || cleanLabel(key), category: "Custom Mapping" };
            }
          } catch (e) {}
        }
      }
    }

    // 2. Extract label and section
    const rawLabel = extractLabel(element) || element.name || element.id || element.placeholder || "";
    if (!rawLabel) return null;

    const humanLabel = cleanLabel(rawLabel);
    const key = labelToKey(humanLabel);
    const section = detectSectionName(element);

    // 3. Match against FIELD_DEFINITIONS
    const directMatch = FIELD_DEFINITIONS.find(f => f.key === key);
    if (directMatch) {
      return { key: directMatch.key, label: directMatch.label, category: section || directMatch.category };
    }

    // 4. Match against aliases
    const aliases = getAliases(key);
    for (const def of FIELD_DEFINITIONS) {
      if (aliases.includes(def.key)) {
        return { key: def.key, label: def.label, category: section || def.category };
      }
      const defAliases = getAliases(def.key);
      if (defAliases.includes(key)) {
        return { key: def.key, label: def.label, category: section || def.category };
      }
    }

    // 5. Default fallback to detected key & label
    return {
      key: key,
      label: humanLabel,
      category: section || "General Details"
    };
  }

  return {
    normalizeText,
    cleanAlphaNumeric,
    cleanLabel,
    labelToKey,
    extractLabel,
    detectMeeshoPricingColumn,
    detectSectionName,
    isCustomDropdown,
    getAllListingFields,
    getAliases,
    identifyField,
    FIELD_DEFINITIONS
  };
})();
