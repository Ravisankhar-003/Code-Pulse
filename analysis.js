document.addEventListener("DOMContentLoaded", async () => {
    
    let rawTags = sessionStorage.getItem("syncCode_tagsMap");
    let lcSolved = sessionStorage.getItem("syncCode_lcSolved") || 0;
    let cfSolved = sessionStorage.getItem("syncCode_cfSolved") || 0;
    let total = sessionStorage.getItem("syncCode_totalSolved") || 0;
    let rank = sessionStorage.getItem("syncCode_rank") || "Beginner";
    
    let writer = document.getElementById("ai-writer");
    let strengthEl = document.getElementById("top-strength");
    let weaknessEl = document.getElementById("biggest-weakness");

    if (!rawTags) {
        writer.innerHTML = "Error: No data found. Please navigate back to the Dashboard to fetch your profile data before requesting an AI Analysis.";
        strengthEl.innerText = "N/A";
        weaknessEl.innerText = "N/A";
        return;
    }

    let tagsMap = JSON.parse(rawTags);
    delete tagsMap["All Topics"];
    delete tagsMap["LeetCode Topics"]; 
 
    let tagKeys = Object.keys(tagsMap);
    
    let topStrength = "Consistent Practice";
    let biggestWeakness = "Advanced Algorithms";
    let strengthCount = 0;
    let weaknessCount = 9999;

    if (tagKeys.length > 0) {
        tagKeys.forEach(t => {
            if (tagsMap[t] > strengthCount) {
                strengthCount = tagsMap[t];
                topStrength = t;
            }
            if (tagsMap[t] < weaknessCount) {
                weaknessCount = tagsMap[t];
                biggestWeakness = t;
            }
        });
    }

    strengthEl.innerText = `${topStrength} (${strengthCount} solved)`;
    weaknessEl.innerText = `${biggestWeakness} (Needs focus)`;
 
    let script = [];
    script.push("INITIALIZING SYNC_CODE AI ANALYSIS ENGINE...");
    script.push(`>> Target Profile Identified.`);
    script.push(`>> Current Global Tier Rating: [${rank.toUpperCase()}]`);
    script.push(`>> Aggregate Problem Set: ${total} problems neutralized.`);
    script.push(` `);
    
    if (total == 0) {
        script.push("ANALYSIS: Profile is inactive. You need to start solving problems to generate a performance matrix.");
    } else {
        const getGeminiApiKey = () => {
            if (typeof CONFIG !== "undefined" && CONFIG && CONFIG.GEMINI_API_KEY) return CONFIG.GEMINI_API_KEY.trim();
            const savedKey = localStorage.getItem("synccode_gemini_api_key");
            return savedKey ? savedKey.trim() : "";
        };

        const apiKey = getGeminiApiKey();
        let aiText = "";

        if (apiKey) {
            try {
                const prompt = `You are the SyncCode AI Analysis Engine, a strict, cyber-styled competitive programming coach.\nThe user has:\n- ${total} total solved problems\n- ${lcSolved} LeetCode solved\n- ${cfSolved} Codeforces solved\n- Global Rank: ${rank}\n- Strongest Topic: ${topStrength} (${strengthCount} solved)\n- Weakest Topic: ${biggestWeakness} (needs focus)\n\nBased on these stats, write a 3 paragraph analysis. Be direct, hacker-esque, and give actionable advice. Do not use Markdown formatting like **bold** or bullet points, just plain text paragraphs separated by newlines.`;
                
                const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        contents: [{ parts: [{ text: prompt }] }]
                    })
                });
                const data = await response.json();
                
                if (data.candidates && data.candidates.length > 0) {
                    aiText = data.candidates[0].content.parts[0].text;
                }
            } catch (e) {
                console.error("Gemini API Error:", e);
            }
        }

        if (aiText) {
            script.push(aiText.trim());
        } else {
            script.push(
                `ANALYSIS MATRIX EVALUATION:\n` +
                `Primary vector confirmed: High proficiency in ${topStrength} with ${strengthCount} completed tasks.\n` +
                `Critical bottleneck identified: ${biggestWeakness} requires immediate algorithm optimization.\n` +
                `RECOMMENDED TACTIC: Elevate problem complexity. Focus on dynamic programming and graph structures to breach ${rank.toUpperCase()} tier.`
            );
        }
        
        writer.innerHTML = "";  
    }
    
    script.push(` `);
    script.push(`>> DIAGNOSTIC COMPLETE. KEEP GRINDING. <<`);
 
    let fullText = script.join("\n");
    let charIndex = 0;
    
    function typeWriter() {
        if (charIndex < fullText.length) {
            writer.innerHTML += fullText.charAt(charIndex);
            charIndex++; 
            let typingSpeed = Math.random() * 20 + 10;
           
            if (fullText.charAt(charIndex) === "\n") typingSpeed += 300; 
            setTimeout(typeWriter, typingSpeed);
        }
    }

    setTimeout(typeWriter, 500);
});
