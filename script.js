const params = new URLSearchParams(window.location.search);
const lcUser = params.get("lc_user");
const cfUser = params.get("cf_user");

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
    const params = new URLSearchParams({
        operationName: operationName,
        query: query,
        variables: JSON.stringify(variables)
    }).toString();

    const getUrl = `https://leetcode.com/graphql?${params}`;

    const strategies = [
        { 
            url: "/api/leetcode", 
            options: { 
                method: "POST", 
                headers: { "Content-Type": "application/json" }, 
                body: JSON.stringify({ operationName, query, variables }) 
            } 
        },
        { url: getUrl, options: { method: "GET" } },
        { 
            url: "https://leetcode.com/graphql/", 
            options: { 
                method: "POST", 
                headers: { "Content-Type": "application/json" }, 
                body: JSON.stringify({ operationName, query, variables }) 
            } 
        },
        { url: "https://api.allorigins.win/raw?url=" + encodeURIComponent(getUrl), options: { method: "GET" } },
        { url: "https://corsproxy.io/?" + encodeURIComponent(getUrl), options: { method: "GET" } }
    ];

    for (let strat of strategies) {
        try {
            let res = await fetch(strat.url, strat.options);
            if (res.ok) {
                let json = await res.json();
                if (json && (json.data || json.errors)) {
                    return json;
                }
            }
        } catch (err) {
            console.log(`GraphQL strategy failed for ${operationName} at ${strat.url}:`, err);
        }
    }
    return null;
}

async function load() {
    let lcSolved = 0;
    let lcEasy = 0;
    let lcMedium = 0;
    let lcHard = 0;
    let cfSolved = 0;
    let languages = [];

    let list = document.getElementById("list");
    if (list) list.innerHTML = ""; 
    let tagsMap = { "All Topics": 0 };

    if (lcUser) {
        try {
            let fullProfileRes = await fetchLeetCodeGraphQL("fullUserProfile", LEETCODE_FULL_PROFILE_QUERY, { username: lcUser });
            let user = fullProfileRes?.data?.matchedUser;
            let submissions = fullProfileRes?.data?.recentAcSubmissionList || [];

            let lcTags = [];
            if (user) {
                let acStats = user.submitStatsGlobal?.acSubmissionNum || [];
                acStats.forEach(stat => {
                    if (stat.difficulty === "All") lcSolved = stat.count;
                    if (stat.difficulty === "Easy") lcEasy = stat.count;
                    if (stat.difficulty === "Medium") lcMedium = stat.count;
                    if (stat.difficulty === "Hard") lcHard = stat.count;
                });

                languages = user.languageProblemCount || [];

                let tagCounts = user.tagProblemCounts;
                if (tagCounts) {
                    ["fundamental", "intermediate", "advanced"].forEach(cat => {
                        if (Array.isArray(tagCounts[cat])) {
                            tagCounts[cat].forEach(t => {
                                if (t.tagName && t.problemsSolved > 0) {
                                    tagsMap[t.tagName] = (tagsMap[t.tagName] || 0) + t.problemsSolved;
                                    tagsMap["All Topics"] = (tagsMap["All Topics"] || 0) + t.problemsSolved;
                                    lcTags.push(t.tagName);
                                }
                            });
                        }
                    });
                }
            }

            if (submissions.length > 0 && list) {
                let solved = new Set();
                let lcTagsStr = lcTags.length > 0 ? lcTags.join(",") : "LeetCode Topics";
                submissions.forEach(sub => {
                    if (!solved.has(sub.title)) {
                        solved.add(sub.title);
                        let li = document.createElement("li");
                        li.className = "platform-item lc-item fade-in";
                        let timeInfo = sub.timestamp ? ` — <small>${new Date(parseInt(sub.timestamp) * 1000).toLocaleDateString()}</small>` : "";
                        let langDisplay = sub.lang ? sub.lang.charAt(0).toUpperCase() + sub.lang.slice(1) : "Accepted";
                        let langColor = LANG_COLORS[sub.lang] || LANG_COLORS[langDisplay] || "#9d4edd";
                        
                        li.innerHTML = `
                            <span class="tag tag-lc">LeetCode</span> 
                            <span>${sub.title}${timeInfo}</span>
                            <span class="lang-badge" style="border-color: ${langColor}; color: ${langColor};">${langDisplay}</span>
                        `;
                        li.dataset.tags = "LeetCode Topics," + lcTagsStr;
                        list.appendChild(li);
                    }
                });
            }
        } catch(e) { console.error("LC Error", e); }
    }

    if (cfUser) {
        try {
            let cfRes = await fetch(`https://codeforces.com/api/user.status?handle=${cfUser}`);
            let cfData = await cfRes.json();
            if(cfData.status === "OK") {
                let solved = new Set();
                cfData.result.forEach(sub => {
                    if(sub.verdict === "OK" && !solved.has(sub.problem.name)) {
                        solved.add(sub.problem.name);
                        if (list) {
                            let li = document.createElement("li");
                            li.className = "platform-item cf-item fade-in";
                            li.innerHTML = `
                                <span class="tag tag-cf">Codeforces</span> 
                                <span>${sub.problem.name} — <small>${sub.programmingLanguage}</small></span>
                                <span class="lang-badge" style="border-color: #3b82f6; color: #3b82f6;">${sub.programmingLanguage}</span>
                            `;
                            
                            let tags = sub.problem.tags || ["Uncategorized"];
                            li.dataset.tags = tags.join(",");
                            tags.forEach(t => {
                                let fmt = t.charAt(0).toUpperCase() + t.slice(1);
                                if(!tagsMap[fmt]) tagsMap[fmt] = 0;
                                tagsMap[fmt]++;
                            });
                            tagsMap["All Topics"]++;
                            list.appendChild(li);
                        }
                    }
                });
                cfSolved = solved.size;
            }
        } catch(e) { console.error("CF Error", e); }
    }

    let tot = lcSolved + cfSolved;
    if (document.getElementById("lc")) document.getElementById("lc").innerText = lcSolved;
    if (document.getElementById("lc-easy")) document.getElementById("lc-easy").innerText = lcEasy;
    if (document.getElementById("lc-medium")) document.getElementById("lc-medium").innerText = lcMedium;
    if (document.getElementById("lc-hard")) document.getElementById("lc-hard").innerText = lcHard;

    if (document.getElementById("cf")) document.getElementById("cf").innerText = cfSolved;
    if (document.getElementById("total")) document.getElementById("total").innerText = tot;
}

if (lcUser || cfUser) {
    load();
}