# RukuCakeBerry — প্রতিটি কামড়ে মিষ্টি ভালোবাসা (Protiti kamore misty valobasa)

**Owner:** Rokeya Begum  
**Brand:** RukuCakeBerry (Bakery & Food Processing E-Commerce)  
**Website:** https://www.rukucakeberry.com  
**Architecture:** Unified 4-Pillar Platform (**Frontend Web + PWA & Mobile App**, **Backend API + SQLite**, **Agentic AI**, **Automation & Facebook Growth Engine**)

## What's Inside

1. **`web/` — Next.js 15 Full-Stack Web App, PWA, Backend API, Agentic AI & Automation**
   - **Bilingual UI (`বাংলা` / `EN`)** with Cash on Delivery (COD) checkout
   - **28 Seeded Items** across 5 categories:
     - Winter Special Cakes (7 items — Khejur Gur Cake, Orange Almond, Chocolate Lava, Nolen Gur Tres Leches, etc.)
     - Signature & Custom Cakes (5 items)
     - Pastry & Dessert Slices (6 items)
     - Singara, Somocha & Hot Snacks (6 items — Aloo Singara, Kolija Singara, Chicken/Beef Somocha, Rolls, Patties)
     - Food Processing & Homemade Pantry (4 items — Cake Rusk, Frozen Singara/Somocha Pack, Artisanal Achar, Masala Tea Premix)
   - **Agentic AI Concierge (`/api/agent/chat`)**: Understands Bangla, Banglish, and English; runs catalog search, custom cake quotes, combo curation, order tracking, and Facebook boost post drafting.
   - **Automation & Facebook Page Growth (`/admin`, `/api/automation`, `/api/facebook/catalog`)**: Generates bilingual Facebook Page & Boost captions with UTM links (`?utm_source=facebook&utm_medium=boost...`), tracks Facebook visitor arrivals & order conversions, logs automated kitchen tickets + COD confirmation payloads + low-stock alerts, and exports a 28-item Meta Catalog JSON feed.
   - **Installable PWA**: `manifest.webmanifest`, `public/sw.js`, `public/icon.svg`.

2. **`mobile/` — Expo React Native Mobile App**
   - Shares the same RukuCakeBerry Backend API (`/api/products`, `/api/orders`, `/api/agent/chat`)
   - Bilingual (`বাংলা` / `EN`) tabs: Menu, Cart & COD Checkout, RukuCakeBerry AI Agent, and Order Tracking.

## Running Locally

### 1. Start Web + Backend + AI + Automation (`http://localhost:3000`)
```powershell
cd web
npm install
npm run dev
```
- Storefront: `http://localhost:3000`
- Facebook Ad Landing Preview: `http://localhost:3000/?utm_source=facebook&utm_medium=boost&utm_campaign=winter-khejur-gur-2026&category=winter-cakes`
- Rokeya Begum's Owner & Automation Hub: `http://localhost:3000/admin`
- Meta Catalog Feed: `http://localhost:3000/api/facebook/catalog`

### 2. Run Backend Tests
```powershell
cd web
npm test
```

### 3. Run Mobile App (Expo React Native)
```powershell
cd mobile
npm install
npm start
```
(Set `EXPO_PUBLIC_API_URL=http://<your-lan-ip>:3000` when testing on a physical phone.)
