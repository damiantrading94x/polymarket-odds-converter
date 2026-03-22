// Polymarket Decimal Odds Converter
// Converts cent (¢) and percentage (%) odds to decimal odds
// Formula: decimal_odds = 100 / price_in_cents
//
// Strategy: Find the smallest DOM elements whose textContent contains
// a cent value (e.g. "77¢"). Add a badge span as a child. On each scan,
// update existing badges and remove orphans. Works even when React
// splits text across multiple child spans.

(function () {
  "use strict";

  const BADGE_CLASS = "pm-decimal-odds";
  let enabled = true;
  let showMode = "append";

  // ─── Settings ───────────────────────────────────────────────────────

  chrome.storage.sync.get(["enabled", "showMode"], (result) => {
    enabled = result.enabled !== false;
    showMode = result.showMode || "append";
    if (enabled) boot();
  });

  chrome.storage.onChanged.addListener((changes) => {
    if (changes.enabled) {
      enabled = changes.enabled.newValue;
      if (!enabled) {
        removeAllBadges();
        stopLoop();
      } else {
        boot();
      }
    }
    if (changes.showMode) {
      showMode = changes.showMode.newValue;
      removeAllBadges();
      if (enabled) scan();
    }
  });

  // ─── Helpers ────────────────────────────────────────────────────────

  function toDecimal(value) {
    if (value <= 0 || value >= 100) return null;
    return (100 / value).toFixed(2);
  }

  const SKIP_TAGS = new Set([
    "SCRIPT", "STYLE", "NOSCRIPT", "IFRAME", "CANVAS", "SVG",
    "INPUT", "TEXTAREA", "SELECT", "OPTION", "CODE", "PRE",
  ]);

  function shouldSkipEl(el) {
    if (!el) return true;
    if (SKIP_TAGS.has(el.tagName)) return true;
    if (el.classList && el.classList.contains(BADGE_CLASS)) return true;
    if (el.isContentEditable) return true;
    return false;
  }

  // Detect the effective background color of an element by walking up ancestors
  function getEffectiveBgColor(el) {
    let node = el;
    while (node && node !== document.body) {
      const style = window.getComputedStyle(node);
      const bg = style.backgroundColor;
      if (bg && bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent") {
        return bg;
      }
      node = node.parentElement;
    }
    return null;
  }

  // Parse RGB(A) string into {r, g, b}
  function parseColor(colorStr) {
    if (!colorStr) return null;
    const match = colorStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (!match) return null;
    return { r: parseInt(match[1]), g: parseInt(match[2]), b: parseInt(match[3]) };
  }

  // Determine if background is light/warm and pick a contrasting badge style
  function getBadgeColorClass(el) {
    const bg = getEffectiveBgColor(el);
    const color = parseColor(bg);
    if (!color) return "pm-badge-dark"; // default for dark backgrounds

    const { r, g, b } = color;
    // Calculate perceived brightness (0-255)
    const brightness = (r * 299 + g * 587 + b * 114) / 1000;

    // Check if it's a warm color (red, orange, yellow, pink)
    const isReddish = r > 150 && r > g * 1.2;
    const isYellowish = r > 150 && g > 150 && b < 100;

    if (brightness > 140 || isReddish || isYellowish) {
      return "pm-badge-light"; // dark badge for light/warm backgrounds
    }
    return "pm-badge-dark"; // bright badge for dark backgrounds
  }

  // ─── Core scan ──────────────────────────────────────────────────────

  function scan() {
    if (!enabled || !document.body) return;

    const activeBadges = new Set();

    // Find ALL elements in the page that contain ¢ in their textContent.
    // We use a broad querySelectorAll then filter. This is the most
    // reliable way since React can split text any way it wants.
    const allEls = document.body.querySelectorAll("*");

    for (const el of allEls) {
      if (shouldSkipEl(el)) continue;

      const text = el.textContent || "";
      // Quick bailout
      if (text.indexOf("¢") === -1) continue;

      // Skip if text is too long (page-level container)
      if (text.length > 100) continue;

      // Skip non-odds contexts
      if (/spread|volume/i.test(text)) continue;

      // Check if this is a "leaf" — i.e. no child element also contains ¢
      // (we only want to badge the innermost/smallest container)
      let childHasCent = false;
      for (const child of el.children) {
        if (child.classList.contains(BADGE_CLASS)) continue;
        if ((child.textContent || "").indexOf("¢") !== -1) {
          childHasCent = true;
          break;
        }
      }
      if (childHasCent) continue;

      // Extract the cent value from the full textContent
      // Strip out any existing badge text first
      let cleanText = text;
      el.querySelectorAll("." + BADGE_CLASS).forEach((b) => {
        cleanText = cleanText.replace(b.textContent, "");
      });

      const match = cleanText.match(/(\d+(?:\.\d+)?)\s*¢/);
      if (!match) continue;

      const value = parseFloat(match[1]);
      if (value <= 0 || value >= 100) continue;

      const decimal = toDecimal(value);
      if (!decimal) continue;

      const label = " (" + decimal + ")";

      // Find existing badge or create one
      let badge = el.querySelector(":scope > ." + BADGE_CLASS);

      if (badge) {
        // Update if value changed
        if (badge.textContent !== label) {
          badge.textContent = label;
        }
      } else {
        badge = document.createElement("span");
        badge.className = BADGE_CLASS;
        badge.title = "Decimal odds";
        badge.textContent = label;
        try {
          el.appendChild(badge);
        } catch (e) {
          continue;
        }
      }

      // Adapt badge color to background
      const colorClass = getBadgeColorClass(el);
      badge.classList.remove("pm-badge-dark", "pm-badge-light");
      badge.classList.add(colorClass);

      activeBadges.add(badge);
    }

    // Clean up orphaned badges
    document.querySelectorAll("." + BADGE_CLASS).forEach((badge) => {
      if (!activeBadges.has(badge)) {
        badge.remove();
      }
    });
  }

  function removeAllBadges() {
    document.querySelectorAll("." + BADGE_CLASS).forEach((el) => el.remove());
  }

  // ─── Continuous scanning ────────────────────────────────────────────
  // We combine MutationObserver (for immediate reaction) with a slower
  // polling interval (as a safety net for anything the observer misses).

  let observer = null;
  let pollTimer = null;
  let scanScheduled = false;

  function scheduleScan() {
    if (scanScheduled) return;
    scanScheduled = true;
    requestAnimationFrame(() => {
      scanScheduled = false;
      scan();
    });
  }

  function boot() {
    // Initial scan with a small delay for page to settle
    setTimeout(() => {
      scan();
      startObserver();
      startPolling();
    }, 500);
  }

  function startObserver() {
    if (observer) return;

    observer = new MutationObserver((mutations) => {
      if (!enabled) return;

      // Check if any mutation is relevant (not just our own badges)
      for (const m of mutations) {
        // Skip mutations we caused (badge insertions)
        if (m.type === "childList") {
          for (const n of m.addedNodes) {
            if (n.nodeType === Node.ELEMENT_NODE && n.classList?.contains(BADGE_CLASS)) continue;
            scheduleScan();
            return;
          }
          for (const n of m.removedNodes) {
            if (n.nodeType === Node.ELEMENT_NODE && n.classList?.contains(BADGE_CLASS)) continue;
            scheduleScan();
            return;
          }
        }
        if (m.type === "characterData") {
          if (!m.target.parentElement?.classList?.contains(BADGE_CLASS)) {
            scheduleScan();
            return;
          }
        }
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  }

  function startPolling() {
    if (pollTimer) return;
    // Poll every 2 seconds as a safety net
    pollTimer = setInterval(() => {
      if (enabled) scan();
    }, 2000);
  }

  function stopLoop() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  // Also re-scan on navigation (Polymarket uses client-side routing)
  let lastUrl = location.href;
  const urlObserver = new MutationObserver(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      // Page navigated — wait for new content, then scan
      setTimeout(() => {
        if (enabled) scan();
      }, 800);
    }
  });
  urlObserver.observe(document.querySelector("head > title") || document.head, {
    childList: true,
    subtree: true,
    characterData: true,
  });
})();
