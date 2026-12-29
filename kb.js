(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);

  const CATEGORIES = [
    "All",
    "Internet",
    "Voice",
    "Layer 1",
    "DNS",
    "Legacy",
    "Escalation"
  ];

  const PLAYBOOKS = [
    {
      id: "int-bgp-down",
      category: "Internet",
      severity: "High / Down",
      title: "BGP Neighbor Down or Idle",
      summary: "Step-by-step triage when a BGP peering session is stuck in Idle/Active or flapping.",
      keywords: "bgp peer neighbor idle active prefix route internet mpls",
      checklist: [
        "Confirm Layer 1 reachability: check power, cabling, and optical/WAN LEDs.",
        "Verify the point-to-point IP (next-hop) is reachable via ping before troubleshooting BGP.",
        "Ask if any recent firewall, router, or ACL changes were made on the customer edge.",
        "Check SMP for active/scheduled maintenance and verify power outage status."
      ],
      cli: `show ip bgp summary\nshow ip bgp neighbors <peer-ip> | include BGP state|Last reset\nping <peer-ip> source <local-ip> count 10`,
      note: "If the underlying interface is up/up with 0% packet loss but BGP stays Idle, verify ASN mismatch, MD5 auth, or TTL/port 179 filtering."
    },
    {
      id: "int-packet-loss",
      category: "Internet",
      severity: "Degraded",
      title: "Slow Speeds / Packet Loss / Intermittent Drops",
      summary: "Isolate duplex mismatches, CRC errors, bandwidth saturation, or last-mile flaps.",
      keywords: "slow packet loss latency jitter crc drops flapping dia mpls",
      checklist: [
        "Confirm scope: entire site vs single VLAN/user, wired Ethernet vs Wi-Fi.",
        "Check interface counters for input/CRC errors, runts, or interface resets.",
        "Compare ping/traceroute results from core edge vs customer LAN.",
        "Ask if peak-hour utilization correlates with the slowdown."
      ],
      cli: `show interfaces <int> | include errors|CRC|resets|rate\ntraceroute <destination-ip>`,
      note: "Rising CRC/input errors on a physical port usually point to a bad patch cable, dirty fiber optic, or failing SFP."
    },
    {
      id: "voice-one-way",
      category: "Voice",
      severity: "High / Quality",
      title: "SIP / VoIP One-Way Audio or Choppy Calls",
      summary: "Diagnose NAT/ALG issues, blocked RTP ports, and collect valid call samples.",
      keywords: "voice sip one-way audio choppy static jitter rtp alg nat call example",
      checklist: [
        "Collect at least 2–3 recent Call Examples (Date/Time, Calling #, Called #, Bad/Good).",
        "Confirm whether the issue affects inbound, outbound, or internal calls.",
        "Check if SIP ALG is enabled on the customer firewall/router (common cause of one-way audio).",
        "Verify QoS/bandwidth utilization and test from wired Ethernet (bypassing VPN/Wi-Fi)."
      ],
      cli: `show sip-ua register status\nshow call active voice brief`,
      note: "Always log call examples in Slide 4 (New Intake) or Slide 2 (Existing Ticket Follow-Up) before escalating to Tier 2 Voice."
    },
    {
      id: "l1-led-guide",
      category: "Layer 1",
      severity: "Reference",
      title: "Common Equipment LED Status Guide (Adtran / NID / Cisco)",
      summary: "Quick interpretation for Power, WAN/Optical, Alarm, and Sync/LOS LEDs.",
      keywords: "led lights adtran 908 amn nid cisco me 3400 solid red blinking green amber off los",
      checklist: [
        "Power LED Off: confirm outlet/UPS has power and AC adapter is firmly seated.",
        "WAN / Optical Red or Off: suspect fiber cut, unplugged patch cord, or upstream outage.",
        "Sync / LOS Solid or Blinking Red: Loss of Signal on last-mile carrier circuit.",
        "Alarm Solid Amber/Red: check local SmartJack/CSU logs and remote monitoring alarms."
      ],
      cli: `Power: Green = OK | Off = No Power\nWAN/Optical: Solid Green = Link Up | Blinking = Activity | Red/Off = Down\nAlarm: Off = Normal | Red/Amber = Active Fault`,
      note: "Document the exact LED color and blink state inside Slide 3's Interactive LED Status Lights panel."
    },
    {
      id: "dns-mx-email",
      category: "DNS",
      severity: "Normal / High",
      title: "DNS Resolution & Email Delivery (MX / SPF / TXT)",
      summary: "Verify public DNS records, NXDOMAIN errors, and mail bounce-back details.",
      keywords: "dns email domain mx spf dkim txt cname nxdomain bounce propagation",
      checklist: [
        "Confirm the exact domain name and record type affected (A, CNAME, MX, TXT, NS).",
        "Ask if a recent DNS change was made (allow for TTL/propagation window).",
        "Collect the exact bounce-back error code (e.g., 550 5.1.1, NXDOMAIN, SERVFAIL).",
        "Skip physical Layer 1 checks unless the customer's site internet is also down."
      ],
      cli: `nslookup -type=MX example.com\nnslookup -type=TXT example.com\ndig example.com ANY +short`,
      note: "DNS issues typically escalate straight to Tier 2 once the domain, record type, and exact error are captured."
    },
    {
      id: "legacy-ds1-alarms",
      category: "Legacy",
      severity: "High / Down",
      title: "DS1 / DS3 SmartJack Alarms (LOS, LOF, AIS, RAI)",
      summary: "Decode T1/T3 alarms to isolate carrier last-mile vs customer equipment issues.",
      keywords: "legacy ds1 ds3 t1 t3 smartjack csu dsu los lof ais yellow rai crc bpv",
      checklist: [
        "LOS (Loss of Signal): no signal detected — check physical cable/demarc first.",
        "LOF (Loss of Frame): signal present, framing lost — verify ESF/B8ZS config match.",
        "AIS (Blue Alarm): upstream carrier fault generating all-1s pattern.",
        "RAI (Yellow Alarm): far end is reporting an inbound fault."
      ],
      cli: `show controllers T1 <slot/port>\nshow service-module T1 <slot/port>`,
      note: "Always ask for intrusive testing authorization & maintenance window (Slide 4) before running loopbacks on a DS1/DS3."
    },
    {
      id: "esc-checklist",
      category: "Escalation",
      severity: "Standard",
      title: "Clean Escalation & Dispatch Handoff Checklist",
      summary: "What must be in your Internal Worknote before dispatching or escalating.",
      keywords: "escalation tier 2 dispatch field tech carrier referral handoff authorized contact",
      checklist: [
        "Caller identity, callback number, email, and Authorized User status verified.",
        "Circuit ID (CID), site address, and Power Outage / SMP maintenance check logged.",
        "Local contact name/number and site access hours/dates confirmed.",
        "Dispatch charge acceptance documented (if Authorized User = Yes).",
        "Intrusive testing authorization + approved window recorded (if circuit tests needed)."
      ],
      cli: `--- Handoff Summary Template ---\nCID: <circuit-id>\nImpact: <hard down / degraded / scope>\nChecks: Power=<ok> | Cabling=<ok> | SMP=<none>\nAccess: <hours/dates> | Local: <name/phone>\nAction: <Tier 2 / Dispatch / Carrier Referral>`,
      note: "Use the P.I.N.G Intake Form to auto-generate both the Internal Worknote and Customer Note with zero missed fields."
    }
  ];

  let activeCategory = "All";
  let toastTimer = null;

  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2000);
  }

  function copyText(text, label) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      toast(label || "Copied to clipboard.");
    } catch (e) {
      toast("Select text and press Ctrl+C.");
    }
    document.body.removeChild(ta);
  }

  /* Theme Toggle */
  function applyTheme(dark) {
    document.body.classList.toggle("dark-mode", dark);
    $("themeLabel").textContent = dark ? "Light" : "Dark";
    $("themeIcon").innerHTML = dark
      ? '<circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>'
      : '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>';
  }

  $("themeToggle").addEventListener("click", () => {
    applyTheme(!document.body.classList.contains("dark-mode"));
  });

  /* Sidebar Filters */
  function renderFilters() {
    const list = $("filterList");
    list.innerHTML = "";
    CATEGORIES.forEach((cat) => {
      const count = cat === "All"
        ? PLAYBOOKS.length
        : PLAYBOOKS.filter((p) => p.category === cat).length;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "filter-btn" + (activeCategory === cat ? " active" : "");
      btn.innerHTML = `<span>${cat}</span><span class="filter-count">${count}</span>`;
      btn.addEventListener("click", () => {
        activeCategory = cat;
        renderFilters();
        renderArticles();
      });
      list.appendChild(btn);
    });
  }

  /* Render Playbooks */
  function renderArticles() {
    const q = $("kbSearch").value.trim().toLowerCase();
    const container = $("articlesList");
    const filtered = PLAYBOOKS.filter((p) => {
      const catOk = activeCategory === "All" || p.category === activeCategory;
      if (!catOk) return false;
      if (!q) return true;
      const hay = `${p.title} ${p.summary} ${p.category} ${p.keywords} ${p.checklist.join(" ")} ${p.cli} ${p.note}`.toLowerCase();
      return hay.includes(q);
    });

    $("resultsMeta").textContent = `${filtered.length} playbook${filtered.length === 1 ? "" : "s"}`;
    container.innerHTML = "";

    if (!filtered.length) {
      container.innerHTML = `
        <div class="empty-state">
          <strong>No matching playbooks found.</strong>
          <p style="margin:6px 0 0;">Try clearing your search or switching categories.</p>
        </div>`;
      return;
    }

    filtered.forEach((p, idx) => {
      const card = document.createElement("details");
      card.className = "article-card";
      if (idx === 0 && (q || activeCategory !== "All")) card.open = true;

      const itemsHtml = p.checklist
        .map((step) => `<li><input type="checkbox" /><span>${step}</span></li>`)
        .join("");

      card.innerHTML = `
        <summary>
          <div>
            <div class="article-meta">
              <span class="cat-pill">${p.category}</span>
              <span class="sev-pill">${p.severity}</span>
            </div>
            <h2 class="article-title">${p.title}</h2>
            <p class="article-summary">${p.summary}</p>
          </div>
          <span class="chev" aria-hidden="true">▼</span>
        </summary>
        <div class="article-body">
          <div>
            <h4>Troubleshooting Checklist</h4>
            <ul class="checklist">${itemsHtml}</ul>
          </div>
          <div>
            <h4>Quick Commands / Reference</h4>
            <div class="code-wrap">
              <button type="button" class="copy-btn">Copy</button>
              <pre>${p.cli.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</pre>
            </div>
          </div>
          <div class="callout-box">
            <strong>NOC Tip:</strong> ${p.note}
          </div>
        </div>
      `;

      card.querySelector(".copy-btn").addEventListener("click", (e) => {
        e.stopPropagation();
        copyText(p.cli, "Copied commands.");
      });

      container.appendChild(card);
    });
  }

  /* Landing Page Controls */
  function enterKB(category = "All", query = "") {
    activeCategory = category;
    $("kbSearch").value = query;
    renderFilters();
    renderArticles();
    $("kbLanding").classList.add("fade-out");
  }

  $("kbHomeBtn").addEventListener("click", () => {
    $("kbLanding").classList.remove("fade-out");
    $("landingSearchInput").focus();
  });

  $("landingSearchInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      enterKB("All", e.target.value.trim());
    }
  });

  $("kbSearch").addEventListener("input", renderArticles);

  /* Hamburger Menu & Modals */
  const kbMenuBtn = $("kbMenuBtn");
  const kbDropdown = $("kbDropdown");
  const kbMenuWrap = $("kbMenuWrap");

  const closeKbMenu = () => {
    kbDropdown.classList.add("hidden");
    kbMenuBtn.setAttribute("aria-expanded", "false");
  };

  kbMenuBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = kbDropdown.classList.toggle("hidden") === false;
    kbMenuBtn.setAttribute("aria-expanded", String(isOpen));
  });

  document.addEventListener("click", (e) => {
    if (kbMenuWrap && !kbMenuWrap.contains(e.target)) closeKbMenu();
  });

  $("kbMenuFeedbackBtn").addEventListener("click", () => {
    closeKbMenu();
    $("kbFeedbackModal").classList.remove("hidden");
  });
  $("kbFbCancelBtn").addEventListener("click", () => $("kbFeedbackModal").classList.add("hidden"));
  $("kbFbCopyBtn").addEventListener("click", () => {
    const msg = $("kbFbMessage").value.trim();
    if (!msg) return toast("Please enter some feedback first.");
    copyText(`[P.I.N.G KB ${$("kbFbType").value}]\n${msg}`, "Feedback copied to clipboard.");
    $("kbFbMessage").value = "";
    $("kbFeedbackModal").classList.add("hidden");
  });

  $("kbMenuAboutBtn").addEventListener("click", () => {
    closeKbMenu();
    $("kbAboutModal").classList.remove("hidden");
  });
  $("kbAboutCloseBtn").addEventListener("click", () => $("kbAboutModal").classList.add("hidden"));

  // Init
  renderFilters();
  renderArticles();
})();