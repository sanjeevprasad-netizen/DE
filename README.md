# AI Predictive Insights: BCH IoT Phase 2 prototype

A clickable demo of the Phase 2 predictive module (consumption, maintenance, asset lifespan). All data is synthetic and generated from a fixed seed, so every load shows the same numbers. The app itself does not label the data as simulated, so mention it when presenting.

## Run it
Double-click `index.html`. No build step or server is needed. Chart.js loads from the CDN, and if you are offline it falls back to the copy in `vendor/`.

## Demo sign-in (static, for the demo only)
| Account | Email | Password | Sees |
|---|---|---|---|
| Vendor A | vendor.a@bch.demo | VendorA@123 | P-101 to P-108 |
| Vendor B | vendor.b@bch.demo | VendorB@123 | P-109 to P-116 |
| Vendor C | vendor.c@bch.demo | VendorC@123 | P-117 to P-124 |
| BCH Officer | officer@bch.demo | Officer@123 | All 24 pumps, all vendors |

The account decides the role. Use **Sign out** (top right) to switch accounts. The session lasts until you sign out or close the tab.

## Demo path (about 5 minutes)
1. Sign in as **BCH Officer**. The Overview shows KPIs and the latest insights, most urgent first (use the Vendor filter to drill into one vendor).
2. Open **Phase voltage imbalance (P-104)**: plain-language explanation, the phase voltage chart, then Acknowledge and Resolve.
3. **Consumption**: switch between Day, Week and Month, chart **P-112** (above its usual level), and turn on "Cost estimate (TBC)".
4. **Maintenance outlook**: P-104 and P-119 have trip risk above 80%, and P-102, P-109 and P-121 have a service due.
5. **Assets**: open **P-104**. You see overall and electrical-device health with 30/90-day predictions, the components (click Starter / controller for its sub-components), the 15-minute device readings (it opens in **Live** mode: one reading every second, scrolling, with Pause; click a card to change the reading, or switch to 24 hours / 7 days / 30 days) and the maintenance history. Then open **P-124** (new pump, still collecting data).
6. Sign out and sign in as a vendor: every screen shows only that vendor's pumps.
7. **Insights assistant**: click the round chat button (bottom right). Pick a predefined question such as "Which pumps need attention right now?", "What’s wrong with P-104?" or "Which services are due in the next 2 weeks?", or type one. Answers come from the same data as the screens, link to the pumps, and only cover the signed-in account's pumps.
8. Empty state: choose filters that match nothing (for example North + Offline + Hillcrest). A loading skeleton shows briefly on each page change.

## Seeded stories
| Story | Pump |
|---|---|
| Starter contactor wearing out (component) | P-121 |
| Motor winding under stress (component) | P-104 |
| Pump seals wearing from dry running (component) | P-119 |
| IoT unit losing signal before going offline | P-107 |
| Phase voltage imbalance (High) | P-104 |
| Rising current and falling flow: probable pump wear | P-109 |
| Falling flow and falling current: probable bore water decline | P-118 |
| Trip risk above 80% in the next 7 days | P-104, P-119 |
| Service due within 14 days | P-102, P-109, P-121 |
| Consumption well above its own baseline | P-112 |
| New pump, not enough data yet | P-124 |

## Code layout
```
index.html            entry point (plain <script> tags, works from file://)
css/styles.css        design tokens (light/dark), layout, components
js/util.js            seeded random, dates, formatting
js/auth.js            static demo accounts + session
js/data.js            synthetic fleet + story injection
js/insights.js        rules + plain-language templates → insight objects
js/store.js           UI state, role scoping, shared definitions (bands, at-risk)
js/series.js          Day/Week/Month consumption buckets + forecast
js/charts.js          Chart.js wrapper (theme-aware)
js/components.js      badges, cards, gauge, states, filter bar
js/assets-data.js     components → sub-components, health predictions, maintenance history, 15-minute readings
js/screens/*.js       login, overview, insight, consumption, maintenance, assets
js/chatbot.js         insights assistant (predefined questions + keyword matching)
js/app.js             sign-in gate, top navigation, router, pagination events
vendor/chart.umd.js   Chart.js 4.4.1 (MIT), offline fallback
```

## Asset model
- A pump set has four components: Motor, Pump end, Starter / controller and IoT unit. The **electrical device** is the motor, the starter / controller and the IoT unit together.
- Each component has 3–4 sub-components. Component scores combine (weights 30/30/25/15%) into the pump's overall health score.
- Predictions assume the recent decline partly continues and slowly levels off. They are shown as ranges.
- The 15-minute readings cover the last 7 days, and each day's energy adds up to that day's kWh. The 30-day view uses daily values.
- Maintenance history matches the run-hours since the last service.

## Working definitions (proposed, for BCH to confirm)
- Health bands: Good 70–100, Watch 40–69, Critical below 40.
- At-risk pump: trip risk of 60% or more in the next 7 days, or a Critical health score.
- Confidence is kept in each insight's data but is not shown to users.
- Pagination: 5 insights per page; 8 rows per page in tables.
- Trend: change in the insight's main signal compared with last month.
- Cost: a placeholder tariff of ₹6.50/kWh, labelled TBC.
