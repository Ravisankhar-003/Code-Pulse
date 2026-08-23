let globalState = {
    lcUser: "",
    cfUser: "",
    lcSolved: 0,
    lcEasy: 0,
    lcMedium: 0,
    lcHard: 0,
    cfSolved: 0,
    languages: [],
    tagsMap: { "All Topics": 0 },
    apiKey: ""
};

function getGeminiApiKey() {
    if (typeof CONFIG !== "undefined" && CONFIG && CONFIG.GEMINI_API_KEY) {
        return CONFIG.GEMINI_API_KEY.trim();
    }
    const savedKey = localStorage.getItem("synccode_gemini_api_key");
    if (savedKey) return savedKey.trim();
    return (globalState.apiKey || "").trim();
}


const LANG_COLORS = {
    "Python": "#3776ab",
    "Python3": "#3776ab",
    "python": "#3776ab",
    "python3": "#3776ab",
    "Java": "#b07219",
    "java": "#b07219",
    "C++": "#f34b7d",
    "cpp": "#f34b7d",
    "C": "#555555",
    "C#": "#178600",
    "csharp": "#178600",
    "JavaScript": "#f1e05a",
    "javascript": "#f1e05a",
    "TypeScript": "#3178c6",
    "typescript": "#3178c6",
    "Go": "#00add8",
    "golang": "#00add8",
    "Rust": "#dea584",
    "rust": "#dea584",
    "Kotlin": "#a97bff",
    "kotlin": "#a97bff",
    "Swift": "#f05138",
    "swift": "#f05138",
    "SQL": "#e38c00",
    "mysql": "#e38c00",
    "Ruby": "#701516",
    "ruby": "#701516",
    "PHP": "#4f5d95"
};

function showView(viewId) {
    document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
    document.getElementById(viewId + '-view').classList.remove('hidden');

    if(viewId === 'home') {
        document.getElementById("main-nav").classList.add("hidden");
    } else {
        document.getElementById("main-nav").classList.remove("hidden");
        document.querySelectorAll(".nav-link").forEach(l => l.classList.remove("active"));
        if(document.getElementById("nav-" + viewId)) {
            document.getElementById("nav-" + viewId).classList.add("active");
        }
    }
}

function saveCustomApiKey() {
    const input = document.getElementById("custom-api-key");
    if (!input) return;
    const val = input.value.trim();
    if (val) {
        localStorage.setItem("synccode_gemini_api_key", val);
        alert("API key saved locally to your browser!");
    } else {
        localStorage.removeItem("synccode_gemini_api_key");
        alert("Saved API key removed from browser storage.");
    }
}

window.addEventListener("DOMContentLoaded", () => {
    const params = new URLSearchParams(window.location.search);
    const lcUser = params.get("lc_user") || params.get("lc");
    const cfUser = params.get("cf_user") || params.get("cf");
    
    const keyInput = document.getElementById("custom-api-key");
    if (keyInput) {
        keyInput.value = localStorage.getItem("synccode_gemini_api_key") || "";
    }

    if (lcUser) document.getElementById("lc_user").value = lcUser.trim();

    if (cfUser) document.getElementById("cf_user").value = cfUser.trim();

    if (lcUser || cfUser) {
        startApp();
    }
});

async function startApp() {
    let lc = document.getElementById("lc_user").value.trim();
    let cf = document.getElementById("cf_user").value.trim();
    let err = document.getElementById("error-msg");

    if(!lc && !cf) {
        err.innerText = "Please enter at least one username.";
        return;
    }
    
    err.innerText = "Synchronizing profile data...";
    document.getElementById("start-btn").disabled = true;

    globalState.lcUser = lc;
    globalState.cfUser = cf;
    globalState.lcSolved = 0;
    globalState.lcEasy = 0;
    globalState.lcMedium = 0;
    globalState.lcHard = 0;
    globalState.cfSolved = 0;
    globalState.languages = [];
    globalState.tagsMap = { "All Topics": 0 };

    let syncResult = await fetchUserDataParallel();
    
    document.getElementById("start-btn").disabled = false;

    if (syncResult && !syncResult.success) {
        err.innerText = syncResult.error;
        return;
    }

    err.innerText = "";
    showView("dashboard");
     
    let langSummary = globalState.languages.map(l => `${l.languageName}: ${l.problemsSolved}`).join(", ") || "None";
    document.getElementById("ai-stats").innerHTML = `
        <span style="color:#f59e0b">LeetCode: ${globalState.lcSolved} (Easy: ${globalState.lcEasy}, Med: ${globalState.lcMedium}, Hard: ${globalState.lcHard})</span><br>
        <span style="color:#3b82f6">Codeforces: ${globalState.cfSolved}</span><br>
        <strong>Languages: ${langSummary}</strong><br>
        <strong>Topics Indexed: ${Math.max(0, Object.keys(globalState.tagsMap).length - 1)}</strong>
    `;
}

const LEETCODE_FULL_PROFILE_QUERY = `
query fullUserProfile($username: String!) {
  matchedUser(username: $username) {
    username
    submitStatsGlobal {
      acSubmissionNum {
        difficulty
        count
        submissions
      }
    }
    languageProblemCount {
      languageName
      problemsSolved
    }
    tagProblemCounts {
      advanced { tagName tagSlug problemsSolved }
      intermediate { tagName tagSlug problemsSolved }
      fundamental { tagName tagSlug problemsSolved }
    }
  }
  recentAcSubmissionList(username: $username, limit: 20) {
    id
    title
    titleSlug
    timestamp
    lang
  }
}
`;

async function fetchLeetCodeGraphQL(operationName, query, variables) {
    // Strategy 1: Attempt local proxy ONLY if running locally / via HTTP
    const isLocal = window.location.hostname === "localhost" || 
                    window.location.hostname === "127.0.0.1" || 
                    window.location.protocol === "http:";

    if (isLocal) {
        const localEndpoints = [
            "http://localhost:8080/api/leetcode",
            "http://127.0.0.1:8080/api/leetcode",
            "/api/leetcode"
        ];

        for (let ep of localEndpoints) {
            try {
                let controller = new AbortController();
                let timeoutId = setTimeout(() => controller.abort(), 1500);
                let res = await fetch(ep, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ operationName, query, variables }),
                    signal: controller.signal
                });
                clearTimeout(timeoutId);
                if (res.ok) {
                    let json = await res.json();
                    if (json && (json.data || json.errors)) return json;
                }
            } catch(e) {}
        }
    }

    // Strategy 2: Client-side CORS Proxy Fallbacks for GitHub Pages & Static Hosting
    const params = new URLSearchParams({
        operationName: operationName,
        query: query,
        variables: JSON.stringify(variables)
    }).toString();

    const getUrl = `https://leetcode.com/graphql?${params}`;

    const fallbacks = [
        { 
            url: `https://corsproxy.io/?url=${encodeURIComponent("https://leetcode.com/graphql")}`, 
            options: { 
                method: "POST", 
                headers: { "Content-Type": "application/json" }, 
                body: JSON.stringify({ operationName, query, variables }) 
            } 
        },
        { 
            url: `https://api.allorigins.win/raw?url=${encodeURIComponent(getUrl)}`, 
            options: { method: "GET" } 
        },
        { 
            url: getUrl, 
            options: { method: "GET" } 
        }
    ];

    for (let strat of fallbacks) {
        try {
            let controller = new AbortController();
            let timeoutId = setTimeout(() => controller.abort(), 4000);
            let res = await fetch(strat.url, { ...strat.options, signal: controller.signal });
            clearTimeout(timeoutId);
            if (res.ok) {
                let text = await res.text();
                let json = JSON.parse(text);
                if (json && (json.data || json.errors)) return json;
            }
        } catch (err) {}
    }
    return null;
}

async function fetchUserDataParallel() {
    let list = document.getElementById("list");
    list.innerHTML = "";

    let cacheKey = `synccode_cache_${globalState.lcUser}_${globalState.cfUser}`;
    let cached = sessionStorage.getItem(cacheKey);
    if (cached) {
        try {
            let parsed = JSON.parse(cached);
            if (Date.now() - parsed.timestamp < 180000) { // 3-min TTL
                globalState = parsed.state;
                renderDashboardUI(parsed.submissionsHtml);
                return { success: true };
            }
        } catch(e) {}
    }

    let leetCodeTask = (async () => {
        if (!globalState.lcUser) return { user: null, submissions: [], errorMsg: null };
        try {
            let fullProfileRes = await fetchLeetCodeGraphQL("fullUserProfile", LEETCODE_FULL_PROFILE_QUERY, { username: globalState.lcUser });
            let user = fullProfileRes?.data?.matchedUser;
            let submissions = fullProfileRes?.data?.recentAcSubmissionList || [];
            
            let errorMsg = "";
            if (!fullProfileRes) {
                errorMsg = "Unable to connect to LeetCode API. If on GitHub Pages, public proxy services may be busy. Try running server.py locally or try again.";
            } else if (fullProfileRes?.errors && fullProfileRes.errors.length > 0) {
                errorMsg = fullProfileRes.errors[0].message || `LeetCode user '${globalState.lcUser}' not found.`;
            } else if (!user) {
                errorMsg = `LeetCode user '${globalState.lcUser}' not found. Please check spelling.`;
            }

            return { user, submissions, errorMsg };
        } catch(e) {
            return { user: null, submissions: [], errorMsg: "Network error fetching LeetCode profile." };
        }
    })();

    let codeforcesTask = (async () => {
        if (!globalState.cfUser) return { result: [], errorMsg: "" };
        try {
            let cfRes = await fetch(`https://codeforces.com/api/user.status?handle=${globalState.cfUser}`);
            let cfData = await cfRes.json();
            if (cfData.status === "OK") return { result: cfData.result, errorMsg: "" };
            return { result: [], errorMsg: cfData.comment || `Codeforces user '${globalState.cfUser}' not found.` };
        } catch(e) {
            return { result: [], errorMsg: "Network error fetching Codeforces profile." };
        }
    })();

    // Run parallel fetch tasks
    let [lcResult, cfResult] = await Promise.all([leetCodeTask, codeforcesTask]);

    if (globalState.lcUser && lcResult.errorMsg) {
        return { success: false, error: lcResult.errorMsg };
    }
    if (globalState.cfUser && cfResult.errorMsg) {
        return { success: false, error: cfResult.errorMsg };
    }

    let lcTags = [];
    if (lcResult.user) {
        let acStats = lcResult.user.submitStatsGlobal?.acSubmissionNum || [];
        acStats.forEach(stat => {
            if (stat.difficulty === "All") globalState.lcSolved = stat.count;
            if (stat.difficulty === "Easy") globalState.lcEasy = stat.count;
            if (stat.difficulty === "Medium") globalState.lcMedium = stat.count;
            if (stat.difficulty === "Hard") globalState.lcHard = stat.count;
        });

        globalState.languages = lcResult.user.languageProblemCount || [];

        let tagCounts = lcResult.user.tagProblemCounts;
        if (tagCounts) {
            ["fundamental", "intermediate", "advanced"].forEach(cat => {
                if (Array.isArray(tagCounts[cat])) {
                    tagCounts[cat].forEach(t => {
                        if (t.tagName && t.problemsSolved > 0) {
                            globalState.tagsMap[t.tagName] = (globalState.tagsMap[t.tagName] || 0) + t.problemsSolved;
                            globalState.tagsMap["All Topics"] = (globalState.tagsMap["All Topics"] || 0) + t.problemsSolved;
                            lcTags.push(t.tagName);
                        }
                    });
                }
            });
        }
    }

    let submissionsList = [];

    // Process LeetCode Submissions
    if (lcResult.submissions.length > 0) {
        let solved = new Set();
        let lcTagsStr = lcTags.length > 0 ? lcTags.join(",") : "LeetCode Topics";
        lcResult.submissions.forEach(sub => {
            if (!solved.has(sub.title)) {
                solved.add(sub.title);
                let timeInfo = sub.timestamp ? ` — <small>${new Date(parseInt(sub.timestamp) * 1000).toLocaleDateString()}</small>` : "";
                let langDisplay = sub.lang ? sub.lang.charAt(0).toUpperCase() + sub.lang.slice(1) : "Accepted";
                let langColor = LANG_COLORS[sub.lang] || LANG_COLORS[langDisplay] || "#9d4edd";
                
                submissionsList.push({
                    type: 'lc',
                    title: sub.title,
                    tags: "LeetCode Topics," + lcTagsStr,
                    html: `<li class="platform-item lc-item fade-in" data-tags="LeetCode Topics,${lcTagsStr}">
                        <span class="tag tag-lc">LeetCode</span> 
                        <span>${sub.title}${timeInfo}</span>
                        <span class="lang-badge" style="border-color: ${langColor}; color: ${langColor};">${langDisplay}</span>
                    </li>`
                });
            }
        });
    }

    // Process Codeforces Submissions
    let cfSubs = cfResult.result || [];
    if (cfSubs.length > 0) {
        let solved = new Set();
        cfSubs.forEach(sub => {
            if(sub.verdict === "OK" && !solved.has(sub.problem.name)) {
                solved.add(sub.problem.name);
                let tags = sub.problem.tags || ["Uncategorized"];
                tags.forEach(t => {
                    let fmt = t.charAt(0).toUpperCase() + t.slice(1);
                    if(!globalState.tagsMap[fmt]) globalState.tagsMap[fmt] = 0;
                    globalState.tagsMap[fmt]++;
                });
                globalState.tagsMap["All Topics"]++;

                submissionsList.push({
                    type: 'cf',
                    title: sub.problem.name,
                    tags: tags.join(","),
                    html: `<li class="platform-item cf-item fade-in" data-tags="${tags.join(",")}">
                        <span class="tag tag-cf">Codeforces</span> 
                        <span>${sub.problem.name} — <small>${sub.programmingLanguage}</small></span>
                        <span class="lang-badge" style="border-color: #3b82f6; color: #3b82f6;">${sub.programmingLanguage}</span>
                    </li>`
                });
            }
        });
        globalState.cfSolved = solved.size;
    }

    let subHtml = submissionsList.map(s => s.html).join("");
    renderDashboardUI(subHtml);

    // Save session cache
    try {
        sessionStorage.setItem(cacheKey, JSON.stringify({
            timestamp: Date.now(),
            state: globalState,
            submissionsHtml: subHtml
        }));
    } catch(e) {}

    return { success: true };
}

function renderDashboardUI(submissionsHtml) {
    let list = document.getElementById("list");
    list.innerHTML = submissionsHtml || `<li class="loading-state">No recent submissions found.</li>`;

    let tot = globalState.lcSolved + globalState.cfSolved;
    document.getElementById("lc").innerText = globalState.lcSolved;
    document.getElementById("lc-easy").innerText = globalState.lcEasy;
    document.getElementById("lc-medium").innerText = globalState.lcMedium;
    document.getElementById("lc-hard").innerText = globalState.lcHard;
    
    document.getElementById("cf").innerText = globalState.cfSolved;
    document.getElementById("total").innerText = tot;

    let rank = "Beginner";
    if(tot > 100) rank = "Intermediate";
    if(tot > 300) rank = "Advanced";
    if(tot > 700) rank = "Expert";
    if(tot > 1500) rank = "Legend";
    document.getElementById("rank").innerText = rank;
    globalState.rank = rank;

    renderLanguagesBreakdown();
    renderFilters();
}

function renderLanguagesBreakdown() {
    let grid = document.getElementById("languages-grid");
    if (!grid) return;
    grid.innerHTML = "";

    if (!globalState.languages || globalState.languages.length === 0) {
        grid.innerHTML = `<div class="loading-state" style="grid-column: 1/-1;">No programming language statistics available.</div>`;
        return;
    }

    let totalLangSolved = globalState.languages.reduce((acc, l) => acc + l.problemsSolved, 0);

    let sortedLangs = [...globalState.languages].sort((a,b) => b.problemsSolved - a.problemsSolved);

    sortedLangs.forEach(lang => {
        let name = lang.languageName;
        let count = lang.problemsSolved;
        let pct = totalLangSolved > 0 ? Math.round((count / totalLangSolved) * 100) : 0;
        let color = LANG_COLORS[name] || LANG_COLORS[name.toLowerCase()] || "#9d4edd";

        let card = document.createElement("div");
        card.className = "lang-card fade-in";
        card.innerHTML = `
            <div class="lang-header">
                <span class="lang-title"><span class="lang-dot" style="background: ${color};"></span>${name}</span>
                <span class="lang-count">${count} ${count === 1 ? 'problem' : 'problems'} (${pct}%)</span>
            </div>
            <div class="lang-progress-bg">
                <div class="lang-progress-fill" style="width: ${pct}%; background: ${color};"></div>
            </div>
        `;
        grid.appendChild(card);
    });
}

function renderFilters() {
    let container = document.getElementById("filters-container");
    container.innerHTML = "";
    
    let sortedTags = Object.keys(globalState.tagsMap).sort((a,b) => {
        if(a === "All Topics") return -1;
        if(b === "All Topics") return 1;
        return globalState.tagsMap[b] - globalState.tagsMap[a];
    });

    sortedTags.forEach(tag => {
        let pill = document.createElement("button");
        pill.className = tag === "All Topics" ? "filter-pill active" : "filter-pill";
        pill.innerHTML = `${tag} <span class="count">${globalState.tagsMap[tag]}</span>`;
        pill.onclick = () => {
            document.querySelectorAll(".filter-pill").forEach(p => p.classList.remove("active"));
            pill.classList.add("active");
            document.querySelectorAll("#list li.platform-item").forEach(li => {
                let tStr = (li.dataset.tags || "").toLowerCase();
                if(tag === "All Topics" || tStr.includes(tag.toLowerCase())) {
                    li.classList.remove("hidden");
                } else {
                    li.classList.add("hidden");
                }
            });
        };
        container.appendChild(pill);
    });
}
 
async function runGeminiAnalysis() {
    let key = getGeminiApiKey();
    
    let writer = document.getElementById("ai-writer");
    let statusText = document.getElementById("ai-status-text");
    let dot = document.getElementById("ai-status-dot");
    let btn = document.getElementById("run-ai-btn");
    
    writer.innerHTML = "";
    statusText.innerText = "Analyzing...";
    dot.style.backgroundColor = "#9d4edd";
    dot.style.boxShadow = "0 0 12px #9d4edd";
    btn.disabled = true;
    
    let total = globalState.lcSolved + globalState.cfSolved;
    let rank = globalState.rank || "Beginner";
    let topics = JSON.parse(JSON.stringify(globalState.tagsMap));
    delete topics["All Topics"];
    delete topics["Uncategorized"];
    delete topics["LeetCode Topics"];
    let topicsStr = Object.entries(topics).map(([k,v]) => `${k} (${v})`).join(", ");
    let langStr = globalState.languages.map(l => `${l.languageName} (${l.problemsSolved})`).join(", ") || "Unspecified";

    let aiText = "";
    if (key) {
        let prompt = `You are an expert AI competitive programming coach named SyncCode. Analyze the user's coding statistics:
Rank: ${rank}
Total Solved: ${total} (LeetCode: ${globalState.lcSolved} [Easy: ${globalState.lcEasy}, Med: ${globalState.lcMedium}, Hard: ${globalState.lcHard}], Codeforces: ${globalState.cfSolved}).
Languages Used: ${langStr}.
Top Topics solved: ${topicsStr}.

Provide a highly analytical, professional coaching review directly to the user (use 'you'). Keep it within 3 short paragraphs.
1. Highlight their strengths based on primary programming language (${langStr}) and top topic solved.
2. Identify strategic weaknesses or missing critical areas (e.g. Medium/Hard problem ratios).
3. Recommend next steps.
Do not use markdown like ** or ##, just use plain text paragraphs separated by empty lines. Limit to 100 words.`;

        try {
            let res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${key}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
            });
            
            if(res.ok) {
                let data = await res.json();
                aiText = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
            }
        } catch(err) {
            console.log("Gemini API call failed, generating SyncCode analytical assessment", err);
        }
    }
    
    if(!aiText) {
        let primaryLang = globalState.languages[0]?.languageName || "Python";
        let topTopics = Object.entries(topics).sort((a,b) => b[1] - a[1]).slice(0, 3).map(([k,v]) => k).join(", ") || "Foundational Algorithms";
        aiText = `SyncCode Analytical Assessment:\n\n` +
                 `You have achieved ${total} total problems solved across platforms using ${primaryLang} (${globalState.lcEasy} Easy, ${globalState.lcMedium} Medium, ${globalState.lcHard} Hard). ` +
                 `Your core algorithmic proficiency centers around ${topTopics}.\n\n` +
                 `Strategic Opportunity: Shift your focus toward Medium and Hard difficulty problems to elevate your rank beyond ${rank}.\n\n` +
                 `Action Plan: Practice daily targeted dynamic programming and graph problems in ${primaryLang}.`;
    }


    statusText.innerText = "Diagnosis Complete.";
    dot.style.backgroundColor = "#10b981";
    dot.style.boxShadow = "0 0 12px #10b981";
    
    typewriterEffect(aiText, writer);
    btn.disabled = false;
}

let typeInterval = null;
function typewriterEffect(text, el) {
    if(typeInterval) clearInterval(typeInterval);
    let i = 0;
    el.innerText = "";
    typeInterval = setInterval(() => {
        if(i < text.length) {
            el.innerText += text.charAt(i);
            i++;
        } else {
            clearInterval(typeInterval);
        }
    }, 5);
}
