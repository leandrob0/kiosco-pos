# 🏪 KioscoPOS

A fast, offline-first Point of Sale system built specifically for Argentine *kioscos* (convenience stores).

Built with **Tauri v2** (Rust backend + React frontend) for native desktop performance without internet dependency.

## ✨ Features

- **⚡ High-speed checkout** — Keyboard-first UI with barcode scanner support. F-key shortcuts for every action.
- **📈 Inflation management** — Bulk percentage price updates by category/supplier with Argentina-specific rounding ($5/$10).
- **📒 Fiado (current accounts)** — Track trusted customer credit, register payments, view full ledger.
- **💰 Caja registradora** — Cash register open/close sessions with expected vs. actual cash reconciliation.
- **📦 Inventory** — Stock tracking with low-stock alerts, product CRUD with barcode, IVA rates.
- **📊 Reports** — Daily summary, top products, sales by category, payment method breakdown.
- **🇦🇷 Argentina-native** — IVA tax rates (0%, 10.5%, 21%, 27%), ARS formatting, 13 pre-loaded kiosco categories.

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| **Desktop runtime** | [Tauri v2](https://v2.tauri.app) |
| **Backend** | Rust (SQLite via rusqlite, rust_decimal for monetary math) |
| **Frontend** | React 19 + TypeScript + Vite 6 |
| **State** | Zustand 5 |
| **Styling** | TailwindCSS v4 (dark POS theme) |
| **Database** | SQLite (WAL mode, single file, zero config) |

## 📁 Project Structure

```
kiosco-pos/
├── src/                          # React frontend
│   ├── pages/
│   │   ├── PosPage.tsx           # Main checkout (barcode scanner, cart, payment)
│   │   ├── InventoryPage.tsx     # Product CRUD, low stock, bulk pricing
│   │   ├── FiadoPage.tsx         # Customer credit accounts & payments
│   │   ├── CajaPage.tsx          # Cash register open/close
│   │   └── ReportsPage.tsx       # Daily stats & analytics
│   ├── stores/                   # Zustand state (cart, caja, toasts)
│   ├── lib/
│   │   ├── tauri.ts              # Type-safe IPC wrappers (33 commands)
│   │   ├── format.ts             # ARS currency & date formatting
│   │   └── constants.ts          # IVA rates, payment methods, shortcuts
│   ├── App.tsx                   # Sidebar nav + routing
│   └── index.css                 # Dark theme design system
├── src-tauri/                    # Rust backend
│   ├── src/
│   │   ├── lib.rs                # Tauri setup, DB init, command registration
│   │   ├── error.rs              # Domain error types
│   │   ├── models/               # Data structs & DTOs (8 modules)
│   │   ├── services/             # Business logic (8 modules)
│   │   ├── commands/             # Tauri IPC handlers (9 modules, 33 commands)
│   │   └── db/                   # SQLite connection & migrations
│   └── Cargo.toml
├── package.json
└── vite.config.ts
```

## ⌨️ Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `F1` | Focus product search |
| `F2` | Open checkout / payment |
| `F3` | Navigate to Fiado |
| `F4` | Toggle fiado mode |
| `F5` | Navigate to Caja |
| `F8` | Remove last item |
| `Ctrl+Z` | Clear cart |
| `Esc` | Cancel / close modal |
| `↑↓ Enter` | Navigate & select search results |

## 🚀 Getting Started

### Prerequisites

- [Rust](https://rustup.rs) (1.70+)
- [Node.js](https://nodejs.org) (18+)
- [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) with C++ workload (Windows only)

### Install & Run

```bash
# Clone
git clone https://github.com/YOUR_USERNAME/kiosco-pos.git
cd kiosco-pos

# Install frontend dependencies
npm install

# Run in dev mode (opens desktop window with hot-reload)
npm run tauri dev

# Build for production
npm run tauri build
```

> **Note (Windows):** If `cargo` can't find `link.exe`, run from a *Developer Command Prompt* or source `vcvars64.bat` first.

## 🗄 Database

SQLite with WAL mode. Single file at `%APPDATA%/com.kioscopos.app/kioscopos.db`.

**Tables:** categories, suppliers, products, customers, cash_sessions, sales, sale_items, payments, price_updates

**Seed data:** 13 typical Argentine kiosco categories (Bebidas, Golosinas, Galletitas, Snacks, Lácteos, Fiambres, Panadería, Limpieza, Higiene, Cigarrillos, Almacén, Heladería, Varios).

## 📄 License

MIT
