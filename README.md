# Polymarket Decimal Odds Converter

Chrome extension that converts Polymarket cent-based odds (e.g. 79¢) and percentage odds (e.g. 79%) into decimal odds format used in traditional betting.

## How it works

| Polymarket | Decimal Odds |
|-----------|-------------|
| 79¢ | 1.27 |
| 65¢ | 1.54 |
| 50% | 2.00 |
| 15¢ | 6.67 |
| 7¢ | 14.29 |

**Formula:** `Decimal Odds = 100 ÷ price_in_cents`

## Features

- Converts all cent (¢) and percentage (%) prices on Polymarket pages
- Works on the order book, market cards, positions, and buttons
- Two display modes:
  - **Append** — shows both: `79¢ (1.27)`
  - **Replace** — shows only decimal: `1.27`
- Toggle on/off from the extension popup
- Auto-updates when navigating between markets (SPA-aware via MutationObserver)

## Installation

1. Open Chrome and go to `chrome://extensions/`
2. Enable **Developer mode** (toggle in top-right corner)
3. Click **Load unpacked**
4. Select the `polymarket-odds-converter` folder
5. Navigate to [polymarket.com](https://polymarket.com) — odds will be converted automatically

## Settings

Click the extension icon in your browser toolbar to:
- Enable/disable the converter
- Switch between "show both" and "replace" display modes
