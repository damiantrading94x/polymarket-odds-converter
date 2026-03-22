// Popup script for Polymarket Decimal Odds Converter

document.addEventListener("DOMContentLoaded", () => {
  const enableToggle = document.getElementById("enableToggle");
  const modeRadios = document.querySelectorAll('input[name="showMode"]');

  // Load saved settings
  chrome.storage.sync.get(["enabled", "showMode"], (result) => {
    enableToggle.checked = result.enabled !== false; // default true
    const mode = result.showMode || "append";
    modeRadios.forEach((radio) => {
      radio.checked = radio.value === mode;
    });
  });

  // Save enable/disable
  enableToggle.addEventListener("change", () => {
    chrome.storage.sync.set({ enabled: enableToggle.checked });
  });

  // Save display mode
  modeRadios.forEach((radio) => {
    radio.addEventListener("change", () => {
      chrome.storage.sync.set({ showMode: radio.value });
    });
  });
});
