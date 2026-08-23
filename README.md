# SyncCode — LeetCode & Codeforces Global Analyzer 🚀

SyncCode is a 3-tier web application built with a modern Glassmorphism UI that syncs competitive programming profiles from **LeetCode** and **Codeforces**. It provides 100% accurate unique problem counts, difficulty breakdown metrics, programming language distribution statistics, and AI-driven coaching insights powered by Google Gemini.

---

## ✨ Features

- **Accurate Problem Statistics**: Direct GraphQL profile queries (`submitStatsGlobal`) ensuring exact unique problem counts (Easy, Medium, Hard).
- **Languages Breakdown Panel**: Dynamically visualizes problem counts per programming language (Python, Java, C++, JavaScript, Go, etc.) with animated progress bars.
- **Glassmorphism UI**: Built with CSS backdrop filters, neon glowing accents, topic filter pills, and language badges.
- **High-Speed Architecture**: Built-in 2-tier caching system (in-memory server TTL cache + client `sessionStorage`) for sub-second data loading.
- **AI Coaching Engine**: Integrated with Google Gemini API to analyze coding metrics and generate strategic growth assessments.

---

## 🛠️ Project Structure

```text
WEB PROJECT/
├── index.html        # Single-page application scaffolding & navigation
├── style.css         # Glassmorphism design system & responsive layout
├── app.js            # Main application logic, GraphQL parser & AI integration
├── script.js         # Lightweight execution script
├── server.py         # 3-Tier Python threaded proxy server with TTL cache
└── README.md         # Project documentation
```

---

## 🚀 How to Run Locally

### 1. Clone the Repository
```bash
git clone https://github.com/YOUR_USERNAME/SyncCode.git
cd SyncCode
```

### 2. Start the Backend Proxy Server
Run the threaded Python proxy server (`server.py`) to bypass browser CORS restrictions and enable high-speed caching:
```bash
python server.py
```
*The server will start at `http://localhost:8080`.*

### 3. Open in Browser
Open `http://localhost:8080` in any modern web browser, enter a LeetCode username (e.g. `RAVIVKSANKHAR`), and click **Analyze Profile**!

## 🔒 API Key & Secret Management (GitHub Safe)

To prevent your Google Gemini API key from being exposed on GitHub:

1. **Option A (Local config file)**:
   - Copy `config.example.js` to `config.js`:
     ```bash
     cp config.example.js config.js
     ```
   - Open `config.js` and add your Gemini API key:
     ```js
     const CONFIG = {
         GEMINI_API_KEY: "YOUR_GEMINI_API_KEY_HERE"
     };
     ```
   - `config.js` is automatically listed in `.gitignore` so your secrets will **NEVER** be committed to GitHub.

2. **Option B (Browser UI)**:
   - Navigate to the **AI Analysis** tab in the app UI and paste your key into the **API Key Setup** box. The key is stored safely in your browser's `localStorage` and never uploaded anywhere.

3. **Option C (Built-in Fallback)**:
   - If no API key is provided, SyncCode seamlessly uses its built-in analytical coaching engine to evaluate your profile metrics.

---

## 💻 Technologies Used

- **Frontend**: HTML5, Vanilla JavaScript (ES6+), Vanilla CSS3 (Glassmorphism design)
- **Backend Middleware**: Python (`http.server`, `socketserver`, `urllib`)
- **APIs & Data Sources**: LeetCode GraphQL API, Codeforces API, Google Gemini API

