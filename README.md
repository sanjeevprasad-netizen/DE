
# AI Predictive Insights:  IoT prototype


## Run it
Double-click `index.html`. No build step or server is needed. 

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
5. **Asset health**: gauge, indicative remaining-life range, then **P-124** (new pump, still collecting data).
6. Sign out and sign in as a vendor: every screen shows only that vendor's pumps.
7. Empty state: choose filters that match nothing (for example North + Offline + Hillcrest). A loading skeleton shows briefly on each page change.

## Seeded stories
| Story | Pump |
|---|---|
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
js/screens/*.js       login, overview, insight, consumption, maintenance, health


js/app.js             sign-in gate, top navigation, router, pagination events
vendor/chart.umd.js   Chart.js 4.4.1 (MIT), offline fallback
```
<img width="1830" height="1065" alt="Screenshot from 2026-12-01 10-36-04" src="https://github.com/user-attachments/assets/cd5af326-47bc-4c5f-9e6a-672820acab37" />
<img width="1830" height="1065" alt="Screenshot from 2026-12-01 10-36-27" src="https://github.com/user-attachments/assets/ba13ed0c-5e0a-42cc-8561-8a5edacf305a" />
<img width="1830" height="1065" alt="Screenshot from 2026-12-01 10-36-40" src="https://github.com/user-attachments/assets/ab402c1f-3f36-4f9b-809b-9ce2ac6232bf" />
<img width="1830" height="1065" alt="Screenshot from 2026-12-01 10-36-59" src="https://github.com/user-attachments/assets/ea6bc9a4-eb72-46e2-9063-ca7cdabdd60e" />
<img width="1830" height="1065" alt="Screenshot from 2026-12-01 10-37-11" src="https://github.com/user-attachments/assets/76ab1107-06e4-4b5c-937b-84d307224ae8" />

