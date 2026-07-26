// == HC Tour — Full 12-step console edition ==
// Paste into Chrome DevTools on app.slack.com. Never sends messages.
(() => {
  if (window.__hcT) return console.log("Tour already running");
  window.__hcT = true;

  const $ = (s, p) => (p || document).querySelector(s);
  const $$ = (s, p) => (p || document).querySelectorAll(s);
  const sleep = (t) => new Promise((r) => setTimeout(r, t));

  const mentionsChristian = (t) => { const l = t.toLowerCase(); return l.includes("christian") || l.includes("(cin)"); };
  const chanId = () => { const m = location.href.match(/\/client\/[A-Z0-9]+\/([A-Z0-9]+)/); return m?.[1] || ""; };
  const inChristianDM = () => {
    if (!location.href.match(/\/client\/[A-Z0-9]+\/(D[A-Z0-9]+)/)) return false;
    const c = $('[role="textbox"][aria-label*="Message to "]') || $('[data-qa="message_input"]');
    return c && mentionsChristian(c.getAttribute("aria-label") || "");
  };
  const waitFor = (sel, to = 15e3) => new Promise((res) => { const s = Date.now(); const iv = setInterval(() => { const e = typeof sel === "string" ? $(sel) : sel(); if (e || Date.now() - s > to) { clearInterval(iv); res(e || null); } }, 200); });
  const waitNav = (id, to = 60e3) => new Promise((res) => { const s = Date.now(); const iv = setInterval(() => { if (chanId() === id || Date.now() - s > to) { clearInterval(iv); res(chanId() === id); } }, 300); });
  const getMsgCount = () => { const lists = $$('[role="list"]'); for (const l of lists) { const la = (l.getAttribute("aria-label") || ""); if (la.includes("(direct message") || la.includes("channel")) return l.querySelectorAll('[role="listitem"]').length; } const c = $(".c-message_list, [data-qa='message_pane'] .c-virtual_list__body"); return c ? c.querySelectorAll('[data-qa="message_container"], .c-message_kit__message').length : 0; };
  const waitMsg = (to = 180e3) => { const init = getMsgCount(); const s = Date.now(); return new Promise((res) => { const iv = setInterval(() => { if (!inChristianDM()) return; if (getMsgCount() > init || Date.now() - s > to) { clearInterval(iv); res(getMsgCount() > init); } }, 500); }); };
  const waitAnyMsg = (to = 180e3) => { const init = getMsgCount(); const s = Date.now(); return new Promise((res) => { const iv = setInterval(() => { if (getMsgCount() > init || Date.now() - s > to) { clearInterval(iv); res(getMsgCount() > init); } }, 500); }); };
  const waitDM = (to = 60e3) => new Promise((res) => { const s = Date.now(); const iv = setInterval(() => { if (inChristianDM() || Date.now() - s > to) { clearInterval(iv); res(inChristianDM()); } }, 300); });
  const findChan = (id) => { const name = { C07TM4C0AQ5: "help", C0266FRGV: "lounge", C0A9PMV58R5: "welcome-to-hack-club" }[id]; if (!name) return null; const sel = `[data-qa="sidebar_channel_${name}"], .p-sidebar_treeitem [aria-label*="${name}" i], [data-qa="channel_sidebar_name_${name}"]`; let el = $(sel); if (!el) { for (const t of $$('[role="treeitem"]')) { const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); if (new RegExp("\\b" + esc + "\\b", "i").test(t.textContent || "")) { el = t; break; } } } return el; };
  const findSearchUser = (name, to = 30e3) => new Promise((res) => { const s = Date.now(); const iv = setInterval(() => { for (const o of $$('[role="option"]')) { const txt = (o.getAttribute("aria-label") || o.textContent || ""); const lc = txt.toLowerCase(); if (!lc.includes(", direct message") || lc.includes("(you)") || /^(search for|show results for)/i.test(lc)) continue; const display = txt.split(",")[0].trim(); if (new RegExp("\\b" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i").test(display)) { clearInterval(iv); res(o); return; } } if (Date.now() - s > to) { clearInterval(iv); res(null); } }, 300); });

  // UI
  const s = document.createElement("style");
  s.textContent = `.hcd{position:fixed;inset:0;z-index:2147483646;background:rgba(0,0,0,.4);pointer-events:none}.hcs{position:fixed;z-index:2147483647;border:3px solid #ec3750;border-radius:12px;box-shadow:0 0 0 9999px rgba(0,0,0,.4);transition:all .3s;pointer-events:none;display:none}.hcg{animation:hcp 1.5s ease-in-out infinite;border-radius:6px}@keyframes hcp{0%,100%{box-shadow:0 0 0 3px #ec3750}50%{box-shadow:0 0 0 8px #ec3750,0 0 20px rgba(236,55,80,.4)}}.hcc{position:fixed;bottom:90px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#1a1d23;color:#fff;padding:20px 28px;border-radius:14px;border:1px solid #333;max-width:420px;font:14px/1.5 system-ui,sans-serif;box-shadow:0 8px 32px rgba(0,0,0,.6)}.hcc .t{font-size:18px;font-weight:700;margin-bottom:6px}.hcc b{color:#ec3750}.hcc .bs{display:flex;gap:8px;margin-top:14px;justify-content:flex-end}.hcc button{padding:6px 16px;border-radius:8px;border:1px solid #444;background:#2a2e3d;color:#fff;cursor:pointer;font-size:13px}.hcc button:hover{background:#3a3e4d}.hcc button.p{background:#ec3750;border-color:#ec3750}.hcc button.p:hover{background:#d63048}.hcw{position:fixed;inset:0;z-index:2147483645;display:flex;align-items:center;justify-content:center;pointer-events:none}.hcw img{width:240px;filter:drop-shadow(0 8px 24px rgba(0,0,0,.5))}`;
  document.head.appendChild(s);

  const dim = Object.assign(document.createElement("div"), { className: "hcd" });
  const spot = Object.assign(document.createElement("div"), { className: "hcs" });
  const card = Object.assign(document.createElement("div"), { className: "hcc" });
  document.body.append(dim, spot, card);

  let step = 1, sub = 0, glow = null;
  const setTarget = (el) => { if (!el) { spot.style.display = "none"; return; } const r = el.getBoundingClientRect(); spot.style.cssText = `display:block;left:${r.left-6}px;top:${r.top-6}px;width:${r.width+12}px;height:${r.height+12}px;border-radius:12px;border-color:#ec3750;box-shadow:0 0 0 9999px rgba(0,0,0,.4)`; };
  const setGlow = (el) => { if (glow) glow.classList.remove("hcg"); glow = el; if (el) el.classList.add("hcg"); };
  const showCard = (emoji, title, body, btns) => { card.style.display = "block"; card.innerHTML = `<div class="t">${emoji} ${title}</div><div>${body}</div><div class="bs">${btns.map(b => `<button class="${b.p?"p":""}" data-a="${b.l}">${b.l}</button>`).join("")}</div>`; card.querySelectorAll("button").forEach(b => { b.onclick = () => { const cb = btns.find(x => x.l === b.dataset.a); if (cb && cb.fn) cb.fn(); }; }); };
  const hideCard = () => { card.style.display = "none"; };
  const cleanup = () => { dim.remove(); spot.remove(); card.remove(); if (glow) glow.classList.remove("hcg"); window.__hcT = false; };

  // confetti
  const celebrate = () => { const l = document.createElement("div"); l.style.cssText = "position:fixed;inset:0;z-index:2147483647;pointer-events:none;overflow:hidden"; const cols = ["#ec3750","#ff8c37","#ffd23f","#33d6a6","#338eda","#7c5cbf"]; for (let i=0;i<80;i++) { const p = document.createElement("div"); const c = cols[i%cols.length]; p.style.cssText = `position:absolute;top:-10px;left:${Math.random()*100}%;width:${5+Math.random()*8}px;height:${6+Math.random()*10}px;background:${c};border-radius:${Math.random()>.5?"50%":"2px"};animation:${Math.random()*2+1.5}s linear ${Math.random()*.8}s infinite;transform:rotate(${Math.random()*360}deg)`; p.textContent = "confetti"; p.style.color = "transparent"; l.appendChild(p); } document.body.appendChild(l); setTimeout(()=>l.remove(),5000); };

  // steps
  const go = (n) => { step = n; sub = 0; render(); };

  async function render() {
    const fns = {
      1: async () => {
        if (sub === 2) return run1p2();
        setTarget(null);
        showCard("👋", "Welcome to Hack Club!", `You're in <b>#welcome</b> — this channel is for new members to get oriented, ask questions, and meet people who can help.<br><br>Let's start now! Say hi to the community.`, [{l:"Introduce myself →",p:true,fn:()=>{sub=2;render()}},{l:"Skip",fn:()=>{hideCard();cleanup()}}]);
      },
      2: async () => {
        setTarget(null);
        const sb = document.querySelector('[role="tree"][aria-label*="Channels"], .p-channel_sidebar [role="tree"], [role="tree"]');
        if (sb && sb.getBoundingClientRect().width > 100) setTarget(sb);
        showCard("📂", "Sidebar & Channels", `The left panel is the <b>sidebar</b>. Every channel with a <b>#</b> is a conversation you can jump into.`, [{l:"← Back",fn:()=>go(1)},{l:"Next →",p:true,fn:()=>go(3)},{l:"Skip",fn:()=>{hideCard();cleanup()}}]);
      },
      3: async () => {
        setTarget(null);
        const sb = document.querySelector('[data-qa="top_nav_search"], [aria-label="Search"], button[aria-label*="Search"]');
        if (sb) setTarget(sb);
        showCard("🔍", "Search", `The search bar at the top is your superpower. Find <b>channels</b>, <b>people</b>, and <b>messages</b> instantly.`, [{l:"← Back",fn:()=>go(2)},{l:"Next →",p:true,fn:()=>go(4)},{l:"Skip",fn:()=>{hideCard();cleanup()}}]);
      },
      4: async () => {
        setTarget(null);
        showCard("➕", "Join More Channels", `Click the channel name at the top, then pick "Join". Or from the sidebar click <b>Add channels</b>.`, [{l:"← Back",fn:()=>go(3)},{l:"Next →",p:true,fn:()=>go(5)},{l:"Skip",fn:()=>{hideCard();cleanup()}}]);
      },
      5: async () => {
        setTarget(null);
        const ch = findChan("C07TM4C0AQ5");
        if (ch) { setGlow(ch); setTarget(ch); }
        showCard("🆘", "Need help? Check #help", `If you're ever stuck, <b>#help</b> is the place to go. Click <b>#help</b> in the sidebar to open it.`, [{l:"← Back",fn:()=>go(4)},{l:"Skip",fn:()=>{hideCard();cleanup()}}]);
        const ok = await waitNav("C07TM4C0AQ5");
        if (ok) go(6);
      },
      6: async () => {
        if (sub === 2) return run6p2();
        setTarget(null);
        if (inChristianDM()) { sub = 2; render(); return; }
        showCard("💬", "DM Christian", `Click the <b>search bar</b>, type <b>"Christian"</b>, then click their name to open a DM.`, [{l:"← Back",fn:()=>go(5)},{l:"Skip",fn:()=>{hideCard();cleanup()}}]);
        const sb = await waitFor('[aria-label="Search"], [data-qa="top_nav_search"], button[aria-label*="Search"]');
        if (sb) setTarget(sb);
        (async () => { const q = await waitFor('[role="combobox"][aria-label="Query"]',60e3); if (q) setTarget(q); })();
        (async () => { const r = await findSearchUser("christian",30e3); if (r) { setGlow(r); setTarget(r); } })();
        const dm = await waitDM(60e3);
        if (dm) { sub = 2; render(); }
      },
      7: async () => {
        setTarget(null);
        showCard("🧵", "Threads & Reactions", `Hover any message and click <b>💬</b> to start a thread, or <b>😊</b> to add a reaction.`, [{l:"← Back",fn:()=>go(6)},{l:"Next →",p:true,fn:()=>go(8)},{l:"Skip",fn:()=>{hideCard();cleanup()}}]);
      },
      8: async () => {
        setTarget(null);
        showCard("🎨", "Make It Fancy", `Slack supports formatting:<br><br><b>*bold*</b> · <i>_italic_</i> · \`code\` · &gt; blockquotes`, [{l:"← Back",fn:()=>go(7)},{l:"Next →",p:true,fn:()=>go(9)},{l:"Skip",fn:()=>{hideCard();cleanup()}}]);
      },
      9: async () => {
        setTarget(null);
        const ch = findChan("C0266FRGV");
        if (ch) { setGlow(ch); setTarget(ch); }
        showCard("🛋️", "Say hi in #lounge", `Time to say hello! <b>#lounge</b> is our hangout spot.`, [{l:"← Back",fn:()=>go(8)},{l:"Skip",fn:()=>{hideCard();cleanup()}}]);
        const ok = await waitNav("C0266FRGV");
        if (ok) go(10);
      },
      10: async () => {
        setTarget(null);
        const n = document.querySelector('button[aria-label="Edit notifications"], button[aria-label="Mute conversation"], button[aria-label*="notification" i], button[aria-label*="Notification"]');
        if (n) { n.classList.add("hcg"); setTarget(n); }
        showCard("🔔", "Don't let Slack own you", `Channels can get noisy, but you're in control. The <b>Edit notifications</b> button highlighted above lets you <b>mute</b> a channel or tune its alerts. You can also set <b>Do Not Disturb</b> hours in your profile.`, [{l:"← Back",fn:()=>go(9)},{l:"Next →",p:true,fn:()=>go(11)},{l:"Skip",fn:()=>{hideCard();cleanup()}}]);
      },
      11: async () => {
        setTarget(null);
        showCard("🤝", "Code of Conduct", `Hack Club works because everyone is kind. Read the full CoC at hackclub.com/conduct.<br><br>If something feels wrong, tell <b>@Shroud</b> — anonymouos, every report gets read.`, [{l:"← Back",fn:()=>go(10)},{l:"I've read it →",p:true,fn:()=>go(12)},{l:"Skip",fn:()=>{hideCard();cleanup()}}]);
      },
      12: async () => {
        setTarget(null);
        showCard("🎉", "You're all set!", `You know the basics. Be kind, have fun, and build cool stuff. 💚`, [{l:"Finish 🎉",p:true,fn:()=>{hideCard();cleanup()}}]);
        celebrate();
      },
    };

    async function run1p2() {
      setTarget(null);
      showCard("✍️", "Say hello!", `Type a message introducing yourself — your name, where you're from, what you're into — and press <b>Enter</b> to send it.`, [{l:"← Back",fn:()=>{sub=1;render()}},{l:"Skip",fn:()=>{hideCard();cleanup()}}]);
      const mb = await waitFor('[data-qa="message_input"], [role="textbox"][aria-label*="Message"]',30e3);
      if (mb) setTarget(mb);
      const sent = await waitAnyMsg(180e3);
      if (sent) go(2);
    }

    async function run6p2() {
      setTarget(null);
      showCard("✍️", "Send a message", `You're in Christian's DMs! Type <b>"SAy hi!!"</b> and press Enter.`, [{l:"← Back",fn:()=>go(5)},{l:"Next →",p:true,fn:()=>go(9)},{l:"Skip",fn:()=>{hideCard();cleanup()}}]);
      const mb = await waitFor('[data-qa="message_input"], [role="textbox"][aria-label*="Message"]',30e3);
      if (mb) setTarget(mb);
      const sent = await waitMsg(180e3);
      if (sent) go(9);
    }

    const fn = fns[step];
    if (fn) fn();
    else cleanup();
  }

  console.log("%c🎓 HC Tour (console) — 12 steps", "font-size:18px;font-weight:bold;color:#ec3750");
  if (inChristianDM()) { sub = 2; }
  render();
})();
