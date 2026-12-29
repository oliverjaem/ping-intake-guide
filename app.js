(function () {
      "use strict";

      const $ = (id) => document.getElementById(id);
      const val = (id) => ($(id) ? $(id).value.trim() : "");

      const SLIDE_NAMES = [
        "Caller & Authorization",
        "Service, Issue Details & Probing",
        "Layer 1 & Diagnostics",
        "Access & Authorization Actions",
        "Resolution & Next Steps"
      ];

      const EX_SLIDE_NAMES = [
        "Caller & Ticket",
        "Tests & Call Samples",
        "Status & Next Steps"
      ];

      const EX_SLIDE_SUBS = [
        "Verify caller details and enter the existing ticket number",
        "Log issue type, test output/findings, and bad/good call samples",
        "Record the current status update and next action"
      ];

      const PRODUCT_CONFIG = {
        "Internet": {
          subTypes: ["MPLS", "BGP", "OSPF", "DIA / Broadband", "Static IP"],
          issues: ["Circuit Down", "Slow / Packet Loss", "Routing / Peering Issue", "Intermittent Drops"],
          probes: [
            { title: "Scope & Impact", q: "Is the entire site affected or specific users/VLANs?", chips: ["Entire site down", "Single user/VLAN", "Multiple sites affected"] },
            { title: "Symptom Timing & Changes", q: "Constant or intermittent? Any recent firewall/ISP/config changes?", chips: ["Hard down (constant)", "Intermittent flapping", "No recent changes", "Recent change reported"] },
            { title: "Routing / Next-Hop Check", q: "For BGP/OSPF: is the neighbor session down or missing prefixes?", chips: ["BGP peer down", "OSPF neighbor down", "Missing prefix", "N/A"] }
          ]
        },
        "Voice": {
          subTypes: ["POTS", "SIP", "UC/UCCV", "MEL", "Toll-Free"],
          issues: ["No Dial Tone / Down", "Inbound Failing", "Outbound Failing", "One-Way Audio / Quality"],
          probes: [
            { title: "Call Direction & Scope", q: "Is inbound, outbound, or both failing? Single number or all lines?", chips: ["All calls down", "Inbound only", "Outbound only", "Single DID affected"] },
            { title: "Audio & Error Symptoms", q: "Fast busy, dead air, one-way audio, choppy, or dropped calls?", chips: ["Dead air", "Fast busy", "One-way audio", "Choppy / static", "Calls dropping"] },
            { title: "Equipment / Registration", q: "POTS tested at NID or SIP/PBX registration status checked?", chips: ["PBX unregistered", "D-channel down", "Tested at NID", "N/A"] }
          ]
        },
        "DNS": {
          subTypes: ["Email", "Domain"],
          issues: ["DNS Resolution Failing", "Email Send/Receive Issue", "Record Change / Propagation", "Domain Transfer / Lock"],
          probes: [
            { title: "Record & Domain Scope", q: "Which domain or record type (A, MX, CNAME, TXT, NS) is affected?", chips: ["A / CNAME record", "MX / Email record", "TXT / SPF / DKIM", "Domain transfer / EPP"] },
            { title: "Error / Bounce Code", q: "Any exact bounce-back message, NXDOMAIN, or propagation delay?", chips: ["NXDOMAIN", "Mail bouncing", "Recent DNS change", "Propagation pending"] }
          ]
        },
        "Legacy": {
          subTypes: ["DS1", "DS3"],
          issues: ["Hard Down", "CRC / Slip Errors", "Flapping / Degraded", "Alarm on CSU/DSU"],
          probes: [
            { title: "CSU/DSU / SmartJack Alarms", q: "Are any LOS, LOF, AIS, or Yellow/RAI alarms visible?", chips: ["LOS alarm", "LOF / AIS alarm", "Yellow / RAI", "No alarms visible"] },
            { title: "Stability & Errors", q: "Constant down or intermittent flaps/errors?", chips: ["Hard down", "Flapping", "CRC / BPV errors"] }
          ]
        },
        "Managed Services": {
          subTypes: ["QoS", "RingCentral", "OOMA"],
          issues: ["App / Login Issue", "Call Quality / Jitter", "Cloud vs Underlay Isolation", "Policy / Config Request"],
          probes: [
            { title: "Connection Isolation", q: "Does the issue persist on wired Ethernet vs Wi-Fi/VPN/mobile data?", chips: ["Fails on wired Ethernet", "Wi-Fi / VPN only", "Works on mobile data"] },
            { title: "Cloud vs Underlay", q: "Are other internet apps working normally?", chips: ["Other internet OK", "All internet slow", "Provider outage suspected"] }
          ]
        }
      };

      const LED_INDICATORS = ["Power", "Link / LAN", "WAN / Optical", "Alarm", "Sync / LOS", "Voice / FXS"];
      const LED_STATES = [
        { label: "Solid Green", dot: "dot-green" },
        { label: "Blinking Green", dot: "dot-green dot-blink" },
        { label: "Solid Amber", dot: "dot-amber" },
        { label: "Blinking Amber", dot: "dot-amber dot-blink" },
        { label: "Solid Red", dot: "dot-red" },
        { label: "Blinking Red", dot: "dot-red dot-blink" },
        { label: "Off", dot: "dot-off" }
      ];

      /* =========================================================
         INPUT VALIDATION HELPERS (NO OTHER FUNCTIONALITY CHANGED)
         ========================================================= */
      const MARKUP_OR_SCRIPT_RE = /<\s*\/?\s*(script|iframe|object|embed|svg|math|style|link|meta|base|form|img|video|audio)\b|<[^>]*>/i;
      const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

      function setFieldValidation(inputId, errorId, message) {
        const inp = $(inputId);
        const err = $(errorId);
        if (inp) {
          inp.classList.toggle("input-invalid", Boolean(message));
          inp.setCustomValidity(message || "");
        }
        if (err) err.textContent = message || "";
      }

      function validateTextField(raw, label, { maxLen = 200, allowNewlines = false, pattern = null, patternMsg = "" } = {}) {
        const v = String(raw || "");
        if (!v.trim()) return "";
        if (CONTROL_CHARS_RE.test(v)) return `${label} contains invalid control characters.`;
        if (!allowNewlines && /[\r\n]/.test(v)) return `${label} cannot contain line breaks.`;
        if (v.length > maxLen) return `${label} must be ${maxLen} characters or fewer.`;
        if (MARKUP_OR_SCRIPT_RE.test(v)) {
          const lower = label.toLowerCase();
          if (lower === "email") {
            return "Please enter a valid email address (e.g., name@company.com).";
          }
          if (/account|company/i.test(label)) {
            return "Please enter an account or company name.";
          }
          return `Please enter a valid ${lower}.`;
        }
        if (pattern && !pattern.test(v.trim())) return patternMsg || `${label} format is invalid.`;
        return "";
      }

      function validatePhoneField(raw, label) {
        const v = String(raw || "").trim();
        if (!v) return "";
        if (!/^\d{7,15}$/.test(v)) return `${label} must be 7–15 digits.`;
        return "";
      }

      function validateEmailField() {
        const emailEl = $("emailAddress");
        if (!emailEl) return "";
        const v = emailEl.value.trim();
        let msg = "";
        if (v) {
          msg = validateTextField(v, "Email", { maxLen: 160 });
          if (!msg && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
            msg = "Enter a valid email address (e.g., name@company.com).";
          }
        }
        setFieldValidation("emailAddress", "emailAddressError", msg);
        return msg;
      }

      function validateAllFields() {
        const cbMsg = phoneSyncMap.callbackNumber ? phoneSyncMap.callbackNumber() : validatePhoneField($("callbackNumber")?.value, "Callback number");
        const localPhoneMsg = phoneSyncMap.localContactPhone ? phoneSyncMap.localContactPhone() : validatePhoneField($("localContactPhone")?.value, "Local contact number");
        const fwdFromMsg = phoneSyncMap.fwdFromNumber ? phoneSyncMap.fwdFromNumber() : validatePhoneField($("fwdFromNumber")?.value, "Forward from number");
        const fwdToMsg = phoneSyncMap.fwdToNumber ? phoneSyncMap.fwdToNumber() : validatePhoneField($("fwdToNumber")?.value, "Forward to number");

        const checks = [
          validateTextField($("callerName")?.value, "Caller name", {
            maxLen: 100,
            pattern: /^[A-Za-z][A-Za-z\s.'-]*$/,
            patternMsg: "Caller name must contain letters only."
          }),
          cbMsg,
          validateEmailField(),
          validateTextField($("accountName")?.value, "Account / company name", { maxLen: 120 }),
          validateTextField($("siteAddress")?.value, "Site address", { maxLen: 200 }),
          validateTextField($("existingTicketNum")?.value, "Ticket number", {
            maxLen: 40,
            pattern: /^[A-Za-z0-9._-]+$/,
            patternMsg: "Ticket number may only contain letters, numbers, '.', '_' or '-'."
          }),
          validateTextField($("existingVendorRef")?.value, "Vendor reference", { maxLen: 60 }),
          validateTextField($("existingTestNotes")?.value, "Test notes", { maxLen: 2000, allowNewlines: true }),
          validateTextField($("existingStatus")?.value, "Status update", { maxLen: 1500, allowNewlines: true }),
          validateTextField($("circuitId")?.value, "Circuit ID", { maxLen: 80 }),
          validateTextField($("issueDesc")?.value, "Issue summary", { maxLen: 1500, allowNewlines: true }),
          validateTextField($("monitoringAlarms")?.value, "Monitoring alarms", { maxLen: 400 }),
          validateTextField($("localContactName")?.value, "Local contact name", {
            maxLen: 100,
            pattern: /^[A-Za-z][A-Za-z\s.'-]*$/,
            patternMsg: "Local contact name must contain letters only."
          }),
          localPhoneMsg,
          validateTextField($("accessHoursDates")?.value, "Access hours & dates", { maxLen: 200 }),
          validateTextField($("intrusiveTime")?.value, "Intrusive test time", { maxLen: 120 }),
          validateTextField($("intrusiveDays")?.value, "Intrusive test days", { maxLen: 120 }),
          fwdFromMsg,
          fwdToMsg,
          validateTextField($("newTicketNum")?.value, "Ticket number", {
            maxLen: 40,
            pattern: /^[A-Za-z0-9._-]+$/,
            patternMsg: "Ticket number may only contain letters, numbers, '.', '_' or '-'."
          }),
          validateTextField($("additionalNotes")?.value, "Additional notes", { maxLen: 2000, allowNewlines: true })
        ];

        const callerErr = callerNameMarkupFlag ? "Please enter a valid caller name." : checks[0];
        setFieldValidation("callerName", "callerNameError", callerErr);
        // callbackNumber, localContactPhone, fwdFromNumber, fwdToNumber synced via phoneSyncMap
        setFieldValidation("accountName", "accountNameError", checks[3]);
        setFieldValidation("siteAddress", "siteAddressError", checks[4]);
        setFieldValidation("existingTicketNum", "existingTicketNumError", checks[5]);
        setFieldValidation("existingVendorRef", "existingVendorRefError", checks[6]);
        setFieldValidation("existingTestNotes", "existingTestNotesError", checks[7]);
        setFieldValidation("existingStatus", "existingStatusError", checks[8]);
        setFieldValidation("circuitId", "circuitIdError", checks[9]);
        setFieldValidation("issueDesc", "issueDescError", checks[10]);
        setFieldValidation("monitoringAlarms", "monitoringAlarmsError", checks[11]);
        const localErr = localContactMarkupFlag ? "Please enter a valid local contact name." : checks[12];
        setFieldValidation("localContactName", "localContactNameError", localErr);
        setFieldValidation("accessHoursDates", "accessHoursDatesError", checks[14]);
        setFieldValidation("intrusiveTime", "intrusiveTimeError", checks[15]);
        setFieldValidation("intrusiveDays", "intrusiveDaysError", checks[16]);
        setFieldValidation("newTicketNum", "newTicketNumError", checks[19]);
        setFieldValidation("additionalNotes", "additionalNotesError", checks[20]);

        let probeValid = true;
        document.querySelectorAll("#probingContainer details.probe-acc").forEach((det) => {
          const inp = det.querySelector("input[type='text']");
          const errEl = det.querySelector(".field-error");
          const sumText = det.querySelector("summary")?.textContent?.trim() || "Probe";
          if (!inp) return;
          const msg = validateTextField(inp.value, sumText, { maxLen: 500 });
          inp.classList.toggle("input-invalid", Boolean(msg));
          inp.setCustomValidity(msg || "");
          if (errEl) errEl.textContent = msg || "";
          if (msg) probeValid = false;
        });

        let callValid = true;
        document.querySelectorAll("#callExamplesContainer .call-row, #exCallExamplesContainer .call-row").forEach((r) => {
          const f = r.querySelector(".ce-from, .ex-ce-from");
          const t = r.querySelector(".ce-to, .ex-ce-to");
          if (f && typeof f._syncValidation === "function" && f._syncValidation()) callValid = false;
          if (t && typeof t._syncValidation === "function" && t._syncValidation()) callValid = false;
        });

        return checks.every((m) => !m) && probeValid && callValid;
      }

      function getActiveEquipmentList() {
        return [...selectedEquipment, ...customEquipment];
      }

      function renderCustomEquipTags() {
        const list = $("customEquipList");
        if (!list) return;
        list.innerHTML = "";
        customEquipment.forEach((name, idx) => {
          const tag = document.createElement("button");
          tag.type = "button";
          tag.className = "chip selected";
          tag.textContent = `${name} ×`;
          tag.title = "Click to remove";
          tag.addEventListener("click", () => {
            customEquipment.splice(idx, 1);
            delete equipDiagnostics[name];
            renderCustomEquipTags();
            renderPerEquipmentDiagnostics();
            generateNote();
          });
          list.appendChild(tag);
        });
      }

      function renderPerEquipmentDiagnostics() {
        const container = $("perEquipContainer");
        const defaultWrap = $("defaultL1Wrap");
        if (!container || !defaultWrap) return;
        const list = getActiveEquipmentList();
        if (!list.length) {
          container.classList.add("hidden");
          container.innerHTML = "";
          defaultWrap.classList.remove("hidden");
          return;
        }
        defaultWrap.classList.add("hidden");
        container.classList.remove("hidden");
        container.innerHTML = "";
        list.forEach((name) => {
          if (!equipDiagnostics[name]) {
            equipDiagnostics[name] = { power: "", cabling: "", reach: "", access: "", reboot: "", leds: {} };
          }
          const d = equipDiagnostics[name];
          const card = document.createElement("details");
          card.className = "equip-diag-card";
          card.open = true;
          const summary = document.createElement("summary");
          const titleSpan = document.createElement("span");
          titleSpan.textContent = name;
          const hintSpan = document.createElement("span");
          hintSpan.className = "hint";
          hintSpan.textContent = "Per-device Layer 1";
          summary.append(titleSpan, hintSpan);
          card.appendChild(summary);
          const grid = document.createElement("div");
          grid.className = "grid-2";

          const makeSelect = (labelText, key, options) => {
            const field = document.createElement("div");
            field.className = "field";
            const lbl = document.createElement("label");
            lbl.textContent = labelText;
            const sel = document.createElement("select");
            sel.innerHTML = `<option value="">— Select —</option>` + options.map((o) => `<option value="${o}">${o}</option>`).join("");
            sel.value = d[key] || "";
            sel.addEventListener("change", () => {
              d[key] = sel.value;
              if (key === "access") renderPerEquipmentDiagnostics();
              generateNote();
            });
            field.appendChild(lbl);
            field.appendChild(sel);
            return field;
          };

          grid.appendChild(makeSelect("Power Check", "power", ["Confirmed On & Normal", "No Power / Issue Found", "Unable to Verify", "N/A"]));
          grid.appendChild(makeSelect("Cabling Check", "cabling", ["Seated & No Damage", "Loose / Damaged / Issue Found", "Unable to Verify", "N/A"]));
          grid.appendChild(makeSelect("Remote Reachability Check", "reach", ["Reachable", "Unreachable", "Flapping / Intermittent", "N/A (Unmanaged)"]));
          grid.appendChild(makeSelect("Customer Can Access Equipment?", "access", ["Yes", "No"]));
          card.appendChild(grid);

          if (d.access === "Yes") {
            const ledWrap = document.createElement("div");
            ledWrap.className = "led-container";
            ledWrap.innerHTML = `<div class="led-header-row"><strong style="font-size:12px;color:var(--text-strong);">LED Status Lights (${name})</strong></div>`;
            LED_INDICATORS.forEach((ind) => {
              const row = document.createElement("div");
              row.className = "led-row";
              const lbl = document.createElement("div");
              lbl.className = "led-label";
              lbl.textContent = ind;
              const grp = document.createElement("div");
              grp.className = "led-btn-group";
              LED_STATES.forEach((st) => {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "led-btn" + (d.leds[ind] === st.label ? " selected" : "");
                btn.innerHTML = `<span class="led-dot ${st.dot}"></span><span>${st.label}</span>`;
                btn.addEventListener("click", () => {
                  if (d.leds[ind] === st.label) delete d.leds[ind];
                  else d.leds[ind] = st.label;
                  renderPerEquipmentDiagnostics();
                  generateNote();
                });
                grp.appendChild(btn);
              });
              row.appendChild(lbl);
              row.appendChild(grp);
              ledWrap.appendChild(row);
            });
            card.appendChild(ledWrap);

            const rebootField = makeSelect("Manual Reboot / Power Cycle", "reboot", ["Performed - Restored", "Performed - No Change", "Declined", "Not Applicable"]);
            rebootField.style.marginTop = "10px";
            card.appendChild(rebootField);
          }

          container.appendChild(card);
        });
      }

      let currentSlide = 0;
      let currentExSlide = 0;
      let ticketMode = "new"; // "new" | "existing"
      let exCallRowCounter = 0;
      let ledState = {};
      let selectedEquipment = [];
      let customEquipment = [];
      let equipDiagnostics = {}; // { [equipName]: { power, cabling, reach, access, reboot, leds: {} } }
      let probeValues = {};
      let callRowCounter = 0;
      let authBypassed = false;
      let currentRecommendation = "Monitor / Follow-Up";
      let toastTimer;
      const phoneSyncMap = {};
      let callerNameMarkupFlag = false;
      let localContactMarkupFlag = false;

      function toast(msg) {
        const el = $("toast");
        el.textContent = msg;
        el.classList.add("show");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove("show"), 2000);
      }

      /* =========================================================
         THEME TOGGLE (LIGHT / DARK)
         ========================================================= */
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

      /* =========================================================
         SLIDE NAVIGATION
         ========================================================= */
      function goToSlide(idx) {
        if (idx < 0 || idx >= SLIDE_NAMES.length) return;
        currentSlide = idx;
        document.querySelectorAll(".slide").forEach((s, i) => s.classList.toggle("active", i === idx));
        document.querySelectorAll("#stepPills .step-pill").forEach((p, i) => {
          p.classList.toggle("active", i === idx);
          p.classList.toggle("done", i < idx);
        });
        if (ticketMode === "new") {
          $("stepperLabel").textContent = `Slide ${idx + 1} of ${SLIDE_NAMES.length} — ${SLIDE_NAMES[idx]}`;
          $("stepperProgressText").textContent = `Step ${idx + 1} / ${SLIDE_NAMES.length}`;
          $("progressFill").style.width = `${((idx + 1) / SLIDE_NAMES.length) * 100}%`;
          $("prevBtn").disabled = idx === 0;
          $("nextBtn").textContent = idx === SLIDE_NAMES.length - 1 ? "Finish ✓" : "Next →";
        }
      }

      function goToExSlide(idx) {
        if (idx < 0 || idx >= EX_SLIDE_NAMES.length) return;
        currentExSlide = idx;
        const callerWrap = $("callerFieldsWrap");
        if (callerWrap) callerWrap.classList.toggle("hidden", idx !== 0);
        document.querySelectorAll(".ex-slide").forEach((s, i) => s.classList.toggle("hidden", i !== idx));
        document.querySelectorAll("#exStepPills .step-pill").forEach((p, i) => {
          p.classList.toggle("active", i === idx);
          p.classList.toggle("done", i < idx);
        });
        if (ticketMode === "existing") {
          $("slide1Badge").textContent = String(idx + 1);
          $("slide1Title").textContent = EX_SLIDE_NAMES[idx];
          $("slide1Sub").textContent = EX_SLIDE_SUBS[idx];
          $("stepperLabel").textContent = `Slide ${idx + 1} of ${EX_SLIDE_NAMES.length} — ${EX_SLIDE_NAMES[idx]}`;
          $("stepperProgressText").textContent = `Step ${idx + 1} / ${EX_SLIDE_NAMES.length}`;
          $("progressFill").style.width = `${((idx + 1) / EX_SLIDE_NAMES.length) * 100}%`;
          $("prevBtn").disabled = idx === 0;
          $("nextBtn").textContent = idx === EX_SLIDE_NAMES.length - 1 ? "Finish ✓" : "Next →";
        }
      }

      document.querySelectorAll("#stepPills .step-pill").forEach((pill) => {
        pill.addEventListener("click", () => goToSlide(Number(pill.dataset.slide)));
      });
      document.querySelectorAll("#exStepPills .step-pill").forEach((pill) => {
        pill.addEventListener("click", () => goToExSlide(Number(pill.dataset.exSlide)));
      });
      $("prevBtn").addEventListener("click", () => {
        if (ticketMode === "existing") goToExSlide(currentExSlide - 1);
        else goToSlide(currentSlide - 1);
      });
      $("nextBtn").addEventListener("click", () => {
        if (ticketMode === "existing") {
          if (currentExSlide < EX_SLIDE_NAMES.length - 1) goToExSlide(currentExSlide + 1);
          else saveNoteToFile();
        } else {
          if (currentSlide < SLIDE_NAMES.length - 1) goToSlide(currentSlide + 1);
          else saveNoteToFile();
        }
      });

      $("customerAccess").addEventListener("change", () => {
        renderPerEquipmentDiagnostics();
        updateConditionalFields();
        generateNote();
      });

      /* =========================================================
         SLIDE 2: SEARCH, SUB-TYPES & EXPANDABLE PROBING
         ========================================================= */
      function populateSubTypes() {
        const group = val("productGroup");
        const sel = $("productSubType");
        if (!sel) return;
        sel.innerHTML = '<option value="">— Select Sub-Type —</option>';
        if (PRODUCT_CONFIG[group]) {
          PRODUCT_CONFIG[group].subTypes.forEach((st) => {
            const opt = document.createElement("option");
            opt.value = st;
            opt.textContent = st;
            sel.appendChild(opt);
          });
        }
      }

      function renderProbes() {
        const group = val("productGroup");
        const container = $("probingContainer");
        if (!container) return;
        container.innerHTML = "";
        if (!group || !PRODUCT_CONFIG[group]) {
          container.innerHTML = '<p class="hint" style="margin:6px 0 0;">Select a Product Group above to load tailored probing questions.</p>';
          return;
        }
        PRODUCT_CONFIG[group].probes.forEach((p, idx) => {
          const key = `${group}||${idx}`;
          const det = document.createElement("details");
          det.className = "probe-acc";
          if (idx === 0) det.open = true;

          const sum = document.createElement("summary");
          sum.textContent = p.title;
          det.appendChild(sum);

          const lbl = document.createElement("label");
          lbl.textContent = p.q;
          det.appendChild(lbl);

          const inp = document.createElement("input");
          inp.type = "text";
          inp.maxLength = 500;
          inp.placeholder = "Customer answer or select a chip below...";
          inp.style.marginTop = "4px";
          inp.value = probeValues[key] || "";

          const errSpan = document.createElement("span");
          errSpan.className = "field-error";
          errSpan.setAttribute("role", "status");

          const syncProbeValidation = () => {
            const msg = validateTextField(inp.value, p.title, { maxLen: 500 });
            inp.classList.toggle("input-invalid", Boolean(msg));
            inp.setCustomValidity(msg || "");
            errSpan.textContent = msg || "";
            return msg;
          };

          inp.addEventListener("input", () => {
            probeValues[key] = inp.value;
            syncProbeValidation();
            generateNote();
          });
          det.appendChild(inp);
          det.appendChild(errSpan);
          syncProbeValidation();

          const chipRow = document.createElement("div");
          chipRow.className = "chip-row";
          p.chips.forEach((ch) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "chip";
            btn.textContent = ch;
            btn.addEventListener("click", () => {
              inp.value = ch;
              probeValues[key] = ch;
              syncProbeValidation();
              generateNote();
            });
            chipRow.appendChild(btn);
          });
          det.appendChild(chipRow);
          container.appendChild(det);
        });
      }

      if ($("toggleAllProbesBtn")) {
        $("toggleAllProbesBtn").addEventListener("click", () => {
          const accs = document.querySelectorAll("#probingContainer details.probe-acc");
          if (!accs.length) return;
          const anyClosed = Array.from(accs).some((d) => !d.open);
          accs.forEach((d) => { d.open = anyClosed; });
          $("toggleAllProbesBtn").textContent = anyClosed ? "Collapse All" : "Expand All";
        });
      }

      function runSearch() {
        const q = val("flowSearch").toLowerCase();
        const res = $("searchResults");
        if (!res) return;
        res.innerHTML = "";
        if (!q) {
          $("searchCount").textContent = "";
          return;
        }
        const matches = [];
        Object.entries(PRODUCT_CONFIG).forEach(([group, cfg]) => {
          cfg.subTypes.forEach((st) => {
            if (`${group} ${st}`.toLowerCase().includes(q)) {
              matches.push({ group, subType: st, label: `${group} — ${st}` });
            }
          });
          cfg.issues.forEach((iss) => {
            if (`${group} ${iss}`.toLowerCase().includes(q)) {
              matches.push({ group, subType: "", label: `${group}: ${iss}`, issue: iss });
            }
          });
        });
        $("searchCount").textContent = matches.length
          ? `${matches.length} quick match${matches.length === 1 ? "" : "es"}`
          : "No matches found.";
        matches.slice(0, 6).forEach((m) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "chip";
          btn.textContent = m.label;
          btn.addEventListener("click", () => {
            $("productGroup").value = m.group;
            populateSubTypes();
            if (m.subType) $("productSubType").value = m.subType;
            if (m.issue && !val("issueDesc")) $("issueDesc").value = m.issue;
            renderProbes();
            updateConditionalFields();
            generateNote();
            toast(`Selected ${m.label}`);
          });
          res.appendChild(btn);
        });
      }

      if ($("flowSearch")) $("flowSearch").addEventListener("input", runSearch);
      if ($("productGroup")) {
        $("productGroup").addEventListener("change", () => {
          populateSubTypes();
          renderProbes();
          updateConditionalFields();
          generateNote();
        });
      }

      /* =========================================================
         SLIDE 3: ONSITE EQUIPMENT CHIPS & CUSTOM ADD
         ========================================================= */
      document.querySelectorAll(".equip-chip").forEach((btn) => {
        btn.addEventListener("click", () => {
          const name = btn.dataset.equip;
          const idx = selectedEquipment.indexOf(name);
          if (idx === -1) {
            selectedEquipment.push(name);
            btn.classList.add("selected");
          } else {
            selectedEquipment.splice(idx, 1);
            delete equipDiagnostics[name];
            btn.classList.remove("selected");
          }
          renderPerEquipmentDiagnostics();
          updateConditionalFields();
          generateNote();
        });
      });

      function addCustomEquipment() {
        const input = $("equipmentCustom");
        const err = validateTextField(input.value, "Equipment name", { maxLen: 80 });
        setFieldValidation("equipmentCustom", "equipmentCustomError", err);
        if (err) return;
        const name = input.value.trim();
        if (!name) return;
        if (!customEquipment.includes(name) && !selectedEquipment.includes(name)) {
          customEquipment.push(name);
          renderCustomEquipTags();
          renderPerEquipmentDiagnostics();
          updateConditionalFields();
          generateNote();
        }
        input.value = "";
      }

      if ($("addCustomEquipBtn")) {
        $("addCustomEquipBtn").addEventListener("click", addCustomEquipment);
      }
      if ($("equipmentCustom")) {
        $("equipmentCustom").addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            addCustomEquipment();
          }
        });
      }

      /* =========================================================
         SLIDE 3: DEFAULT SINGLE-DEVICE LED STATUS LIGHTS
         ========================================================= */
      function renderLedGrid() {
        const grid = $("ledGrid");
        grid.innerHTML = "";
        LED_INDICATORS.forEach((ind) => {
          const row = document.createElement("div");
          row.className = "led-row";
          const lbl = document.createElement("div");
          lbl.className = "led-label";
          lbl.textContent = ind;
          row.appendChild(lbl);

          const group = document.createElement("div");
          group.className = "led-btn-group";
          LED_STATES.forEach((st) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "led-btn" + (ledState[ind] === st.label ? " selected" : "");
            btn.innerHTML = `<span class="led-dot ${st.dot}"></span><span>${st.label}</span>`;
            btn.addEventListener("click", () => {
              if (ledState[ind] === st.label) delete ledState[ind];
              else ledState[ind] = st.label;
              renderLedGrid();
              generateNote();
            });
            group.appendChild(btn);
          });
          row.appendChild(group);
          grid.appendChild(row);
        });
      }

      $("clearLedsBtn").addEventListener("click", () => {
        ledState = {};
        renderLedGrid();
        generateNote();
      });

      /* =========================================================
         SLIDE 4: CALL EXAMPLES MULTI-ROW LOGGER
         ========================================================= */
      function bindPhoneValidation(input, errEl, label) {
        let markupFlag = false;
        const sync = () => {
          const raw = input.value;
          const cleaned = raw.replace(/\D/g, "").slice(0, 15);
          if (raw !== cleaned) input.value = cleaned;
          let msg = "";
          if (markupFlag) {
            msg = `Please enter a valid ${label.toLowerCase()}.`;
          } else {
            msg = validatePhoneField(input.value, label);
          }
          input.classList.toggle("input-invalid", Boolean(msg));
          input.setCustomValidity(msg || "");
          if (errEl) errEl.textContent = msg || "";
          return msg;
        };
        input.addEventListener("input", (e) => {
          const raw = e.target.value;
          if (MARKUP_OR_SCRIPT_RE.test(raw) || /[<>]/.test(raw)) {
            markupFlag = true;
          } else if (!raw.trim()) {
            markupFlag = false;
          }
          sync();
          generateNote();
        });
        input.addEventListener("blur", () => {
          if (!input.value.trim()) markupFlag = false;
          sync();
        });
        input._syncValidation = sync;
        return sync;
      }

      function addCallExampleRow() {
        callRowCounter += 1;
        const row = document.createElement("div");
        row.className = "call-row";
        row.innerHTML = `
          <div class="call-row-head">
            <span>Call Example #${callRowCounter}</span>
            <button type="button" class="btn btn-danger-outline btn-sm remove-call">Remove</button>
          </div>
          <div class="grid-3">
            <div class="field">
              <label>Date &amp; Time</label>
              <input type="datetime-local" class="ce-dt">
            </div>
            <div class="field">
              <label>From (Calling) Number</label>
              <input type="tel" class="ce-from" inputmode="numeric" maxlength="15" placeholder="e.g., 5551112222">
              <span class="field-error ce-from-err" role="status"></span>
            </div>
            <div class="field">
              <label>To (Called) Number</label>
              <input type="tel" class="ce-to" inputmode="numeric" maxlength="15" placeholder="e.g., 5553334444">
              <span class="field-error ce-to-err" role="status"></span>
            </div>
          </div>
        `;
        row.querySelector(".remove-call").addEventListener("click", () => {
          row.remove();
          generateNote();
        });
        const dtInp = row.querySelector(".ce-dt");
        const fromInp = row.querySelector(".ce-from");
        const toInp = row.querySelector(".ce-to");
        const fromErr = row.querySelector(".ce-from-err");
        const toErr = row.querySelector(".ce-to-err");
        bindPhoneValidation(fromInp, fromErr, "From number");
        bindPhoneValidation(toInp, toErr, "To number");
        dtInp.addEventListener("input", generateNote);
        $("callExamplesContainer").appendChild(row);
      }

      $("addCallExampleBtn").addEventListener("click", () => {
        addCallExampleRow();
        generateNote();
      });

      /* =========================================================
         STRICT CONDITIONAL GATING & CLEAR HIDDEN VALUES
         ========================================================= */
      function updateConditionalFields() {
        const isAuth = val("authorizedUser") === "Yes";
        const group = val("productGroup");
        const sub = val("productSubType");
        const powerOutage = val("powerOutageCheck");
        const maintCheck = val("maintenanceCheck");
        const power = val("powerCheck");
        const reach = val("remoteReachability");
        const access = val("customerAccess");
        const siteAddr = val("siteAddress");

        // Slide 1 notice
        $("unauthNotice").classList.toggle("hidden", val("authorizedUser") !== "No");

        // Slide 3 DNS notice & default single-device access gating
        $("dnsSkipNotice").classList.toggle("hidden", group !== "DNS");
        const showAccessOnly = access === "Yes";
        $("accessOnlyWrap").classList.toggle("hidden", !showAccessOnly);
        if (!showAccessOnly) {
          ledState = {};
          $("manualReboot").value = "";
        }

        // Slide 3 Power Outage Address Lookup
        $("powerOutageLookupWrap").classList.toggle("hidden", !siteAddr);
        if (siteAddr) {
          $("powerOutageAddressLink").href = `https://www.google.com/search?q=${encodeURIComponent(`power outage ${siteAddr} site:poweroutage.us`)}`;
        }

        // Slide 4 Access & Intrusive Testing gating
        const s4Local = val("slide4LocalContact");
        const showLocalContact = s4Local === "No";
        $("localContactNameWrap").classList.toggle("hidden", !showLocalContact);
        $("localContactPhoneWrap").classList.toggle("hidden", !showLocalContact);
        if (!showLocalContact) {
          $("localContactName").value = "";
          $("localContactPhone").value = "";
        }

        const showIntrusive = val("intrusiveAuth") === "Yes";
        $("intrusiveTimeWrap").classList.toggle("hidden", !showIntrusive);
        $("intrusiveDaysWrap").classList.toggle("hidden", !showIntrusive);
        if (!showIntrusive) {
          $("intrusiveTime").value = "";
          $("intrusiveDays").value = "";
        }

        // Slide 4 auth gating notice
        const effectiveAuth = isAuth || authBypassed;
        $("authGateNotice").classList.toggle("hidden", effectiveAuth);
        $("authBypassBanner").classList.toggle("hidden", !(authBypassed && !isAuth));

        // Dispatch Charge Acceptance: visible whenever Authorized User === Yes (or bypassed)
        const showDispatch = effectiveAuth;
        $("dispatchWrap").classList.toggle("hidden", !showDispatch);
        if (!showDispatch) $("dispatchAcceptance").value = "";

        // Call Forwarding: Auth === Yes (or bypassed) AND (Voice OR RingCentral/OOMA OR site/equipment down/unreachable/no power OR bypassed)
        const isVoiceOrCloudVoice = group === "Voice" || sub === "RingCentral" || sub === "OOMA";
        const isSiteDown = reach === "Unreachable" || power === "No Power / Issue Found";
        const showFwd = effectiveAuth && (authBypassed || isVoiceOrCloudVoice || isSiteDown);
        $("callForwardingWrap").classList.toggle("hidden", !showFwd);
        if (!showFwd) $("callForwardingOffered").value = "";

        // Forward From / To numbers
        const fwdVal = val("callForwardingOffered");
        const showFwdNums = showFwd && ["Yes", "Requested", "Enabled"].includes(fwdVal);
        $("fwdFromWrap").classList.toggle("hidden", !showFwdNums);
        $("fwdToWrap").classList.toggle("hidden", !showFwdNums);
        if (!showFwdNums) {
          $("fwdFromNumber").value = "";
          $("fwdToNumber").value = "";
        }

        // Call Examples toggle
        const showCE = val("callExamplesNeeded") === "Yes";
        $("callExamplesWrap").classList.toggle("hidden", !showCE);
        if (showCE && $("callExamplesContainer").children.length === 0) {
          addCallExampleRow();
        }

        updateRecommendation();
      }

      /* =========================================================
         EVIDENCE-BASED RECOMMENDATION ENGINE
         ========================================================= */
      function updateRecommendation() {
        const powerOutage = val("powerOutageCheck");
        const maintCheck = val("maintenanceCheck");
        const power = val("powerCheck");
        const cabling = val("cablingCheck");
        const reach = val("remoteReachability");
        const reboot = val("manualReboot");
        const group = val("productGroup");

        let action = "Monitor / Follow-Up";
        let reason = "Based on current entries, continue monitoring or gather remaining details.";

        if (reboot === "Performed - Restored") {
          action = "Close - Restored";
          reason = "Manual reboot/power cycle restored service.";
        } else if (powerOutage === "Known Power Outage") {
          action = "Monitor / Follow-Up";
          reason = "Known Power Outage identified; monitor and update customer once power is restored.";
        } else if (maintCheck.includes("Maintenance Found in SMP")) {
          action = "Monitor / Follow-Up";
          reason = `${maintCheck}; monitor and update customer once maintenance completes.`;
        } else if (power === "No Power / Issue Found" || cabling === "Loose / Damaged / Issue Found") {
          action = "Pending Customer Verification";
          reason = "Local power or cabling issue detected; verify on-site before escalating.";
        } else if (group === "DNS") {
          action = "Escalate to Tier 2";
          reason = "DNS / Email issues typically require Tier 2 review of records/logs.";
        } else if (reach === "Unreachable" && reboot === "Performed - No Change") {
          action = group === "Legacy" ? "Carrier / Last-Mile Referral" : "Dispatch Field Tech";
          reason = "Equipment remains unreachable after power cycle.";
        } else if (reach === "Unreachable") {
          action = "Carrier / Last-Mile Referral";
          reason = "Managed equipment is unreachable; check last-mile/carrier status.";
        }

        currentRecommendation = action;
        $("recActionText").textContent = action;
        $("recReasonText").textContent = reason;
      }

      $("useRecBtn").addEventListener("click", () => {
        $("nextAction").value = currentRecommendation;
        generateNote();
        toast(`Applied: ${currentRecommendation}`);
      });

      $("bypassAuthBtn").addEventListener("click", () => {
        authBypassed = true;
        updateConditionalFields();
        generateNote();
        toast("Authorized actions unlocked (override active).");
      });

      $("clearBypassBtn").addEventListener("click", () => {
        authBypassed = false;
        callerNameMarkupFlag = false;
        localContactMarkupFlag = false;
        updateConditionalFields();
        generateNote();
        toast("Authorized actions re-locked.");
      });

      /* =========================================================
         NOTE GENERATION (OMITS ALL BLANK / HIDDEN / INVALID FIELDS)
         ========================================================= */
      function generateNote() {
        const isFormValid = validateAllFields();

        const internal = [];
        const add = (label, value) => {
          if (value && value.trim() !== "") internal.push(`${label}: ${value.trim()}`);
        };

        const caller = (callerNameMarkupFlag || validateTextField(val("callerName"), "Caller name", {
          maxLen: 100,
          pattern: /^[A-Za-z][A-Za-z\s.'-]*$/
        })) ? "" : val("callerName");
        const firstName = caller ? caller.split(/\s+/)[0] : "";
        const callback = validatePhoneField(val("callbackNumber"), "Callback") ? "" : val("callbackNumber");
        const rawEmail = val("emailAddress");
        const emailErr = $("emailAddressError")?.textContent || "";
        const email = rawEmail && !emailErr ? rawEmail : "";
        const auth = val("authorizedUser");
        const account = validateTextField(val("accountName"), "Account", { maxLen: 120 }) ? "" : val("accountName");
        const siteAddr = validateTextField(val("siteAddress"), "Site address", { maxLen: 200 }) ? "" : val("siteAddress");

        // EXISTING TICKET FOLLOW-UP MODE
        if (ticketMode === "existing") {
          const tkt = validateTextField(val("existingTicketNum"), "Ticket", { maxLen: 40, pattern: /^[A-Za-z0-9._-]+$/ }) ? "" : val("existingTicketNum");
          const vRef = validateTextField(val("existingVendorRef"), "Vendor ref", { maxLen: 60 }) ? "" : val("existingVendorRef");
          const exStatus = validateTextField(val("existingStatus"), "Status", { maxLen: 1500, allowNewlines: true }) ? "" : val("existingStatus");
          const exNext = val("existingNextAction");
          const exType = val("existingIssueType");
          const exTestNotes = validateTextField(val("existingTestNotes"), "Test notes", { maxLen: 2000, allowNewlines: true }) ? "" : val("existingTestNotes");

          internal.push("[EXISTING TICKET FOLLOW-UP]");
          add("Ticket / Case #", tkt);
          add("Carrier / Vendor Ref #", vRef);
          add("Caller", caller);
          add("Authorized user", auth);
          add("Callback", callback);
          add("Email for update", email);
          add("Account", account);
          add("Site address", siteAddr);
          add("Issue type", exType);
          add("Current status / update", exStatus);
          add("Test output / findings", exTestNotes);

          const exCalls = [];
          document.querySelectorAll("#exCallExamplesContainer .call-row").forEach((r, i) => {
            const sample = r.querySelector(".ex-ce-type").value.trim();
            const dt = r.querySelector(".ex-ce-dt").value.trim();
            const f = validatePhoneField(r.querySelector(".ex-ce-from").value, "From") ? "" : r.querySelector(".ex-ce-from").value.trim();
            const t = validatePhoneField(r.querySelector(".ex-ce-to").value, "To") ? "" : r.querySelector(".ex-ce-to").value.trim();
            const parts = [];
            if (sample) parts.push(`[${sample}]`);
            if (dt) parts.push(dt.replace("T", " "));
            if (f) parts.push(`From ${f}`);
            if (t) parts.push(`To ${t}`);
            if (parts.length) exCalls.push(`- #${i + 1}: ${parts.join(" | ")}`);
          });
          if (exCalls.length) internal.push("", "New Call Examples:", ...exCalls);

          add("Next Action", exNext);

          const exInternalText = internal.join("\n").trim();
          $("internalNote").value = exInternalText;
          $("workLen").textContent = `${exInternalText.length} chars`;

          const exCust = [];
          exCust.push(firstName ? `Hi ${firstName},` : "Hi,");
          exCust.push("");
          exCust.push(`Thank you for following up with us${tkt ? ` regarding ticket ${tkt}` : ""}.`);
          if (exStatus) exCust.push(`Current status: ${exStatus}.`);
          if (exNext) exCust.push(`Next step: ${exNext}.`);
          exCust.push("");
          exCust.push("We will keep you updated as soon as more information is available. Thank you for your patience.");

          const exCustText = exCust.join("\n").replace(/\n{3,}/g, "\n\n").trim();
          $("customerNote").value = exCustText;
          $("custLen").textContent = `${exCustText.length} chars`;
          return;
        }

        const group = val("productGroup");
        const sub = val("productSubType");
        const cid = validateTextField(val("circuitId"), "CID", { maxLen: 80 }) ? "" : val("circuitId");
        const desc = validateTextField(val("issueDesc"), "Issue", { maxLen: 1500, allowNewlines: true }) ? "" : val("issueDesc");

        add("Caller", caller);
        add("Callback", callback);
        add("Email for update", email);
        add("Authorized user", auth);
        add("Account", account);
        add("Site address", siteAddr);

        const prodLine = [group, sub].filter(Boolean).join(" / ");
        add("Product", prodLine);
        add("Circuit ID (CID)", cid);
        add("Issue", desc);

        // Probing answers (omit invalid/markup payloads)
        const probes = [];
        Object.entries(probeValues).forEach(([k, v]) => {
          if (v && v.trim() && k.startsWith(`${group}||`)) {
            const idx = Number(k.split("||")[1]);
            const qTitle = PRODUCT_CONFIG[group]?.probes[idx]?.title || "Probe";
            if (!validateTextField(v, qTitle, { maxLen: 500 })) {
              probes.push(`- ${qTitle}: ${v.trim()}`);
            }
          }
        });
        if (probes.length) {
          internal.push("", "Probing:", ...probes);
        }

        // L1 outcomes
        const equipList = getActiveEquipmentList();
        const power = val("powerCheck");
        const cabling = val("cablingCheck");
        const reach = val("remoteReachability");
        const powerOutage = val("powerOutageCheck");
        const maintCheck = val("maintenanceCheck");
        const alarms = validateTextField(val("monitoringAlarms"), "Alarms", { maxLen: 400 }) ? "" : val("monitoringAlarms");
        const access = val("customerAccess");
        const reboot = val("manualReboot");
        const ledEntries = Object.entries(ledState).map(([k, v]) => `${k}=${v}`);

        const l1 = [];
        if (powerOutage) l1.push(`Power outage check: ${powerOutage}`);
        if (maintCheck) l1.push(`Maintenance check (SMP): ${maintCheck}`);
        if (alarms) l1.push(`Alarms: ${alarms}`);

        if (equipList.length) {
          l1.push(`Onsite equipment: ${equipList.join(", ")}`);
          equipList.forEach((name) => {
            const d = equipDiagnostics[name];
            if (!d) return;
            const parts = [];
            if (d.power) parts.push(`Power: ${d.power}`);
            if (d.cabling) parts.push(`Cabling: ${d.cabling}`);
            if (d.reach) parts.push(`Remote: ${d.reach}`);
            if (d.access) parts.push(`Access: ${d.access}`);
            const dLeds = Object.entries(d.leds || {}).map(([k, v]) => `${k}=${v}`);
            if (dLeds.length) parts.push(`LEDs: ${dLeds.join(", ")}`);
            if (d.reboot) parts.push(`Reboot: ${d.reboot}`);
            if (parts.length) l1.push(`[${name}] ${parts.join(" | ")}`);
          });
        } else {
          if (power) l1.push(`Power: ${power}`);
          if (cabling) l1.push(`Cabling: ${cabling}`);
          if (reach) l1.push(`Remote reachability: ${reach}`);
          if (access) l1.push(`Customer access: ${access}`);
          if (ledEntries.length) l1.push(`LEDs: ${ledEntries.join(", ")}`);
          if (reboot) l1.push(`Manual reboot: ${reboot}`);
        }

        if (l1.length) {
          internal.push("", "Layer 1 & Diagnostics:", ...l1.map((x) => `- ${x}`));
        }

        // Access & Authorization Actions (Slide 4)
        const s4Local = val("slide4LocalContact");
        const localName = validateTextField(val("localContactName"), "Local contact", { maxLen: 100, pattern: /^[A-Za-z][A-Za-z\s.'-]*$/ }) ? "" : val("localContactName");
        const localPhone = validatePhoneField(val("localContactPhone"), "Local phone") ? "" : val("localContactPhone");
        const accessHD = validateTextField(val("accessHoursDates"), "Access hours", { maxLen: 200 }) ? "" : val("accessHoursDates");
        const intrusive = val("intrusiveAuth");
        const intrTime = validateTextField(val("intrusiveTime"), "Intrusive time", { maxLen: 120 }) ? "" : val("intrusiveTime");
        const intrDays = validateTextField(val("intrusiveDays"), "Intrusive days", { maxLen: 120 }) ? "" : val("intrusiveDays");
        const accessLines = [];
        if (s4Local) {
          if (s4Local === "No" && (localName || localPhone)) {
            accessLines.push(`Caller is local contact: No (Local contact: ${[localName, localPhone].filter(Boolean).join(" / ")})`);
          } else {
            accessLines.push(`Caller is local contact: ${s4Local}`);
          }
        }
        if (accessHD) accessLines.push(`Access hours & dates: ${accessHD}`);
        if (intrusive) {
          if (intrusive === "Yes" && (intrTime || intrDays)) {
            accessLines.push(`Intrusive testing authorized: Yes (${[intrTime ? `Time: ${intrTime}` : "", intrDays ? `Days: ${intrDays}` : ""].filter(Boolean).join(", ")})`);
          } else {
            accessLines.push(`Intrusive testing authorized: ${intrusive}`);
          }
        }
        if (accessLines.length) {
          internal.push("", "Access & Authorization:", ...accessLines.map((x) => `- ${x}`));
        }

        // Authorized actions (only non-empty, since hidden fields are cleared)
        const dispatch = val("dispatchAcceptance");
        const fwd = val("callForwardingOffered");
        const fwdFrom = validatePhoneField(val("fwdFromNumber"), "Forward from") ? "" : val("fwdFromNumber");
        const fwdTo = validatePhoneField(val("fwdToNumber"), "Forward to") ? "" : val("fwdToNumber");
        const authLines = [];
        if (authBypassed && auth !== "Yes" && (dispatch || fwd)) {
          authLines.push("Note: Authorization check bypassed for documentation.");
        }
        if (dispatch) authLines.push(`Dispatch charge acceptance: ${dispatch}`);
        if (fwd) {
          const nums = [fwdFrom, fwdTo].filter(Boolean);
          authLines.push(nums.length ? `Call forwarding offered: ${fwd} (${nums.join(" -> ")})` : `Call forwarding offered: ${fwd}`);
        }
        if (authLines.length) {
          internal.push("", ...authLines);
        }

        // Call examples
        if (val("callExamplesNeeded") === "Yes") {
          const rows = [];
          document.querySelectorAll("#callExamplesContainer .call-row").forEach((r, i) => {
            const dt = r.querySelector(".ce-dt").value.trim();
            const f = validatePhoneField(r.querySelector(".ce-from").value, "From") ? "" : r.querySelector(".ce-from").value.trim();
            const t = validatePhoneField(r.querySelector(".ce-to").value, "To") ? "" : r.querySelector(".ce-to").value.trim();
            const parts = [];
            if (dt) parts.push(dt.replace("T", " "));
            if (f) parts.push(`From ${f}`);
            if (t) parts.push(`To ${t}`);
            if (parts.length) rows.push(`- #${i + 1}: ${parts.join(" | ")}`);
          });
          if (rows.length) internal.push("", "Call Examples:", ...rows);
        }

        const nextAct = val("nextAction");
        const addNotes = validateTextField(val("additionalNotes"), "Additional notes", { maxLen: 2000, allowNewlines: true }) ? "" : val("additionalNotes");
        const newTkt = validateTextField(val("newTicketNum"), "Ticket", { maxLen: 40, pattern: /^[A-Za-z0-9._-]+$/ }) ? "" : val("newTicketNum");
        if (newTkt || nextAct || addNotes) internal.push("");
        add("Ticket / Case #", newTkt);
        add("Next Action", nextAct);
        add("Additional Notes", addNotes);

        const internalText = internal.join("\n").replace(/\n{3,}/g, "\n\n").trim();
        $("internalNote").value = internalText;
        $("workLen").textContent = `${internalText.length} chars`;

        // Customer Note (outcome-driven, polite, no internal jargon)
        const cust = [];
        cust.push(firstName ? `Hi ${firstName},` : "Hi,");
        cust.push("");
        cust.push(`Thank you for contacting us regarding the ${prodLine || "service"} issue${cid ? ` on ${cid}` : ""}.`);

        const findings = [];
        if (power) findings.push(`power check showed ${power.toLowerCase()}`);
        if (cabling) findings.push(`cabling check showed ${cabling.toLowerCase()}`);
        if (powerOutage) findings.push(`power outage review indicated ${powerOutage.toLowerCase()}`);
        if (maintCheck) findings.push(`maintenance review indicated ${maintCheck.toLowerCase()}`);
        if (reach && reach !== "N/A (Unmanaged)") findings.push(`remote reachability is currently ${reach.toLowerCase()}`);
        if (reboot && reboot !== "Not Applicable") findings.push(`manual reboot/power cycle: ${reboot.toLowerCase()}`);
        if (findings.length) {
          cust.push(`During our review, ${findings.join("; ")}.`);
        }

        if (fwd && ["Requested", "Enabled"].includes(fwd) && (fwdFrom || fwdTo)) {
          cust.push(`Call forwarding has been noted as ${fwd.toLowerCase()}${fwdFrom ? ` from ${fwdFrom}` : ""}${fwdTo ? ` to ${fwdTo}` : ""}.`);
        }

        if (nextAct) {
          cust.push(`Next step: ${nextAct}.`);
        }
        cust.push("");
        cust.push("We will keep you updated as soon as more information is available. Thank you for your patience.");

        const custText = cust.join("\n").replace(/\n{3,}/g, "\n\n").trim();
        $("customerNote").value = custText;
        $("custLen").textContent = `${custText.length} chars`;
      }

      /* =========================================================
         COPY, DOWNLOAD & CLEAR MODAL
         ========================================================= */
      function copyText(text, msg) {
        if (!text.trim()) return toast("Nothing to copy yet.");
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.left = "-9999px";
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand("copy");
          toast(msg);
        } catch (e) {
          toast("Select text and press Ctrl+C.");
        }
        document.body.removeChild(ta);
      }

      $("copyWorkBtn").addEventListener("click", () => copyText($("internalNote").value, "Work note copied."));
      $("copyCustomerBtn").addEventListener("click", () => copyText($("customerNote").value, "Customer note copied."));
      $("copySiteAddressBtn").addEventListener("click", () => {
        const addr = validateTextField(val("siteAddress"), "Site address", { maxLen: 200 }) ? "" : val("siteAddress");
        copyText(addr, "Site address copied.");
      });

      function getSuggestedFileName() {
        const isExisting = ticketMode === "existing";
        const raw = isExisting ? val("existingTicketNum") : (val("newTicketNum") || val("circuitId"));
        const clean = raw.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
        const suffix = isExisting ? "update" : "new";
        return `${clean || "PING_Note"}_${suffix}.txt`;
      }

      function showExportModal(text, fileName, reasonMsg) {
        let modal = $("exportFallbackModal");
        if (!modal) {
          modal = document.createElement("div");
          modal.id = "exportFallbackModal";
          modal.className = "modal-bg";
          modal.innerHTML = `
            <div class="modal-box" style="max-width:620px;">
              <h3 id="exportModalTitle">Save Notes Manually</h3>
              <p id="exportModalDesc" style="margin-bottom:10px;"></p>
              <textarea id="exportModalText" class="note-box" style="min-height:220px;background:var(--input-bg);color:var(--text);margin-bottom:12px;"></textarea>
              <div class="modal-actions" style="flex-wrap:wrap;">
                <button type="button" class="btn btn-secondary" id="exportCopyBtn">Copy All</button>
                <button type="button" class="btn btn-primary" id="exportDownloadBtn">Retry Download</button>
                <button type="button" class="btn btn-danger-outline" id="exportCloseBtn">Close</button>
              </div>
            </div>
          `;
          document.body.appendChild(modal);
          $("exportCloseBtn").addEventListener("click", () => modal.classList.add("hidden"));
          $("exportCopyBtn").addEventListener("click", () => copyText($("exportModalText").value, "Notes copied to clipboard."));
          $("exportDownloadBtn").addEventListener("click", async () => {
            const curText = $("exportModalText").value;
            const curName = modal.dataset.filename || "PING_Note.txt";
            if (typeof window.showSaveFilePicker === "function") {
              try {
                const handle = await window.showSaveFilePicker({
                  suggestedName: curName,
                  types: [{ description: "Text File", accept: { "text/plain": [".txt"] } }]
                });
                const writable = await handle.createWritable();
                await writable.write(curText);
                await writable.close();
                toast(`Saved ${curName}`);
                return;
              } catch (err) {
                if (err && err.name === "AbortError") return toast("Save cancelled.");
              }
            }
            triggerBlobDownload(curText, curName, true);
          });
        }
        modal.dataset.filename = fileName;
        $("exportModalTitle").textContent = `Export ${fileName}`;
        $("exportModalDesc").textContent = reasonMsg || "Edge did not complete a direct download. Copy below or save as a .txt file.";
        $("exportModalText").value = text;
        modal.classList.remove("hidden");
      }

      function saveNoteToFile() {
        const workNote = $("internalNote").value;
        const custNote = $("customerNote").value;
        if (!workNote.trim() && !custNote.trim()) return toast("Nothing to save yet.");

        const isValid = validateAllFields();
        const text = `=== INTERNAL WORKNOTE ===\n${workNote}\n\n=== CUSTOMER NOTE ===\n${custNote}`;
        const fileName = getSuggestedFileName();
        const isFileProtocol = window.location.protocol === "file:";

        if (!isFileProtocol && typeof window.showSaveFilePicker === "function") {
          window.showSaveFilePicker({
            suggestedName: fileName,
            types: [{ description: "Text File", accept: { "text/plain": [".txt"] } }]
          }).then(async (handle) => {
            const writable = await handle.createWritable();
            await writable.write(text);
            await writable.close();
            toast(`Saved ${fileName}`);
          }).catch((err) => {
            if (err && err.name === "AbortError") return toast("Save cancelled.");
            triggerBlobDownload(text, fileName, isValid);
          });
          return;
        }

        triggerBlobDownload(text, fileName, isValid);
      }

      function triggerBlobDownload(text, fileName, isValid) {
        try {
          const blob = new Blob([text], { type: "application/octet-stream" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = fileName;
          a.rel = "noopener";
          document.body.appendChild(a);
          a.click();
          setTimeout(() => {
            if (a.parentNode) a.parentNode.removeChild(a);
            URL.revokeObjectURL(url);
          }, 4000);
          toast(
            isValid
              ? `Triggered ${fileName} — check Downloads or Ctrl+J`
              : `Triggered ${fileName} (check highlighted errors)`
          );
        } catch (err) {
          // Fallback: open data URI or copy to clipboard
          try {
            const dataUrl = "data:text/plain;charset=utf-8," + encodeURIComponent(text);
            const a = document.createElement("a");
            a.href = dataUrl;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            a.remove();
            toast(`Fallback download started for ${fileName}`);
          } catch (_) {
            copyText(text, "Download blocked — notes copied to clipboard instead.");
          }
        }
      }

      $("clearBtn").addEventListener("click", () => $("confirmModal").classList.remove("hidden"));
      $("modalCancel").addEventListener("click", () => $("confirmModal").classList.add("hidden"));
      $("modalConfirm").addEventListener("click", () => {
        $("nocForm").reset();
        setTicketMode("new");
        exCallRowCounter = 0;
        $("exCallExamplesContainer").innerHTML = "";
        $("authorizedUserToggle").checked = false;
        syncAuthToggle();
        document.querySelectorAll(".field-error").forEach((el) => { el.textContent = ""; });
        document.querySelectorAll(".input-invalid").forEach((el) => {
          el.classList.remove("input-invalid");
          if (typeof el.setCustomValidity === "function") el.setCustomValidity("");
        });
        ledState = {};
        selectedEquipment = [];
        customEquipment = [];
        equipDiagnostics = {};
        document.querySelectorAll(".equip-chip.selected").forEach((b) => b.classList.remove("selected"));
        renderCustomEquipTags();
        probeValues = {};
        callRowCounter = 0;
        authBypassed = false;
        $("callExamplesContainer").innerHTML = "";
        $("searchResults").innerHTML = "";
        $("searchCount").textContent = "";
        populateSubTypes();
        renderProbes();
        renderPerEquipmentDiagnostics();
        renderLedGrid();
        updateConditionalFields();
        goToSlide(0);
        generateNote();
        $("confirmModal").classList.add("hidden");
        toast("Form cleared.");
      });

      // Global form reactivity
      function syncAuthToggle() {
        const isYes = $("authorizedUserToggle").checked;
        $("authorizedUser").value = isYes ? "Yes" : "No";
        const lbl = $("authorizedUserLabel");
        lbl.textContent = isYes ? "Yes" : "No";
        lbl.classList.toggle("yes", isYes);
        lbl.classList.toggle("no", !isYes);
      }

      /* =========================================================
         MODE TOGGLE (NEW ISSUE INTAKE vs EXISTING TICKET FOLLOW-UP)
         ========================================================= */
      function setTicketMode(mode) {
        ticketMode = mode;
        const isExisting = mode === "existing";
        $("existingTicketWrap").classList.toggle("hidden", !isExisting);
        $("stepPills").classList.toggle("hidden", isExisting);
        $("exStepPills").classList.toggle("hidden", !isExisting);
        if (isExisting) {
          goToSlide(0);
          goToExSlide(0);
        } else {
          const callerWrap = $("callerFieldsWrap");
          if (callerWrap) callerWrap.classList.remove("hidden");
          $("slide1Badge").textContent = "1";
          $("slide1Title").textContent = "Caller & Authentication";
          $("slide1Sub").textContent = "Verify caller identity and account authorization";
          goToSlide(currentSlide);
        }
        generateNote();
      }

      function addExCallExampleRow() {
        exCallRowCounter += 1;
        const row = document.createElement("div");
        row.className = "call-row";
        row.innerHTML = `
          <div class="call-row-head">
            <span>Call Example #${exCallRowCounter}</span>
            <button type="button" class="btn btn-danger-outline btn-sm remove-ex-call">Remove</button>
          </div>
          <div class="grid-2" style="margin-bottom:6px;">
            <div class="field">
              <label>Sample Quality</label>
              <select class="ex-ce-type">
                <option value="Bad Call">Bad Call</option>
                <option value="Good Call">Good Call</option>
              </select>
            </div>
            <div class="field">
              <label>Date &amp; Time</label>
              <input type="datetime-local" class="ex-ce-dt">
            </div>
          </div>
          <div class="grid-2">
            <div class="field">
              <label>From (Calling) Number</label>
              <input type="tel" class="ex-ce-from" inputmode="numeric" maxlength="15" placeholder="e.g., 5551112222">
            </div>
            <div class="field">
              <label>To (Called) Number</label>
              <input type="tel" class="ex-ce-to" inputmode="numeric" maxlength="15" placeholder="e.g., 5553334444">
            </div>
          </div>
        `;
        row.querySelector(".remove-ex-call").addEventListener("click", () => {
          row.remove();
          generateNote();
        });
        const exFrom = row.querySelector(".ex-ce-from");
        const exTo = row.querySelector(".ex-ce-to");
        const exFromErr = document.createElement("span");
        exFromErr.className = "field-error";
        exFromErr.setAttribute("role", "status");
        const exToErr = document.createElement("span");
        exToErr.className = "field-error";
        exToErr.setAttribute("role", "status");
        exFrom.parentElement.appendChild(exFromErr);
        exTo.parentElement.appendChild(exToErr);
        bindPhoneValidation(exFrom, exFromErr, "From number");
        bindPhoneValidation(exTo, exToErr, "To number");
        row.querySelectorAll("input.ex-ce-dt, select").forEach((el) => {
          el.addEventListener("input", generateNote);
          el.addEventListener("change", generateNote);
        });
        $("exCallExamplesContainer").appendChild(row);
      }

      $("addExCallBtn").addEventListener("click", () => {
        addExCallExampleRow();
        generateNote();
      });

      $("authorizedUserToggle").addEventListener("change", () => {
        syncAuthToggle();
        updateConditionalFields();
        generateNote();
      });

      /* =========================================================
         INPUT RESTRICTIONS (NAME: LETTERS ONLY, NUMBER: DIGITS ONLY, EMAIL: EMAIL TYPE)
         ========================================================= */
      if ($("callerName")) {
        $("callerName").addEventListener("input", (e) => {
          const raw = e.target.value;
          const hadMarkup = MARKUP_OR_SCRIPT_RE.test(raw) || /[<>]/.test(raw);
          const cleaned = raw.replace(/[^A-Za-z\s.'-]/g, "");
          if (raw !== cleaned) e.target.value = cleaned;
          if (hadMarkup) {
            callerNameMarkupFlag = true;
          } else if (!cleaned.trim() || /^[A-Za-z][A-Za-z\s.'-]*$/.test(cleaned.trim())) {
            callerNameMarkupFlag = false;
          }
        });
        $("callerName").addEventListener("blur", (e) => {
          if (!e.target.value.trim()) callerNameMarkupFlag = false;
        });
      }

      if ($("localContactName")) {
        $("localContactName").addEventListener("input", (e) => {
          const raw = e.target.value;
          const hadMarkup = MARKUP_OR_SCRIPT_RE.test(raw) || /[<>]/.test(raw);
          const cleaned = raw.replace(/[^A-Za-z\s.'-]/g, "");
          if (raw !== cleaned) e.target.value = cleaned;
          if (hadMarkup) {
            localContactMarkupFlag = true;
          } else if (!cleaned.trim() || /^[A-Za-z][A-Za-z\s.'-]*$/.test(cleaned.trim())) {
            localContactMarkupFlag = false;
          }
        });
        $("localContactName").addEventListener("blur", (e) => {
          if (!e.target.value.trim()) localContactMarkupFlag = false;
        });
      }

      const phoneMeta = {
        callbackNumber: { errId: "callbackNumberError", label: "Callback number" },
        localContactPhone: { errId: "localContactPhoneError", label: "Local contact number" },
        fwdFromNumber: { errId: "fwdFromNumberError", label: "Forward from number" },
        fwdToNumber: { errId: "fwdToNumberError", label: "Forward to number" }
      };

      Object.entries(phoneMeta).forEach(([id, meta]) => {
        const el = $(id);
        const errEl = $(meta.errId);
        if (!el) return;
        phoneSyncMap[id] = bindPhoneValidation(el, errEl, meta.label);
      });

      if ($("emailAddress")) {
        $("emailAddress").addEventListener("input", validateEmailField);
        $("emailAddress").addEventListener("blur", validateEmailField);
      }

      $("nocForm").addEventListener("input", () => { updateConditionalFields(); generateNote(); });
      $("nocForm").addEventListener("change", () => { updateConditionalFields(); generateNote(); });

      // Init
      syncAuthToggle();
      renderLedGrid();
      updateConditionalFields();
      generateNote();

      /* =========================================================
         TELCO PING SPLASH ANIMATION SEQUENCE
         ========================================================= */
      (function initPingSplash() {
        const splash = $("pingSplash");
        const consoleEl = $("pingConsole");
        const enterNewBtn = $("enterPingNewBtn");
        const enterExistingBtn = $("enterPingExistingBtn");
        if (!splash) return;

        const messages = [
          "PING network-guide.local... 64 bytes ttl=64 time=12ms",
          "Checking Layer 1 & probing modules... OK",
          "Link established — Choose your workflow."
        ];
        let step = 0;
        const seqTimer = setInterval(() => {
          if (step < messages.length) {
            consoleEl.textContent = messages[step];
            step += 1;
          } else {
            clearInterval(seqTimer);
          }
        }, 700);

        const enterWithMode = (mode) => {
          clearInterval(seqTimer);
          setTicketMode(mode);
          splash.classList.add("fade-out");
        };

        const homeBtn = $("homeBtn");
        if (homeBtn) {
          homeBtn.addEventListener("click", () => {
            splash.classList.remove("fade-out");
            consoleEl.textContent = "Link established — Choose your workflow.";
          });
        }

        enterNewBtn.addEventListener("click", () => enterWithMode("new"));
        enterExistingBtn.addEventListener("click", () => enterWithMode("existing"));

        // Hamburger dropdown menu logic
        const menuBtn = $("splashMenuBtn");
        const dropdown = $("splashDropdown");
        const menuWrap = $("splashMenuWrap");
        const closeMenu = () => {
          dropdown.classList.add("hidden");
          menuBtn.setAttribute("aria-expanded", "false");
        };

        menuBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const isOpen = dropdown.classList.toggle("hidden") === false;
          menuBtn.setAttribute("aria-expanded", String(isOpen));
        });

        document.addEventListener("click", (e) => {
          if (menuWrap && !menuWrap.contains(e.target)) closeMenu();
        });

        $("menuFeedbackBtn").addEventListener("click", () => {
          closeMenu();
          $("feedbackModal").classList.remove("hidden");
        });
        $("fbCancelBtn").addEventListener("click", () => $("feedbackModal").classList.add("hidden"));
        $("fbCopyBtn").addEventListener("click", () => {
          const msg = $("fbMessage").value.trim();
          if (!msg) return toast("Please enter some feedback first.");
          const text = `[P.I.N.G ${$("fbType").value}]\n${msg}`;
          copyText(text, "Feedback copied to clipboard.");
          $("fbMessage").value = "";
          $("feedbackModal").classList.add("hidden");
        });

        $("menuAboutBtn").addEventListener("click", () => {
          closeMenu();
          $("aboutModal").classList.remove("hidden");
        });
        $("aboutCloseBtn").addEventListener("click", () => $("aboutModal").classList.add("hidden"));
      })();
    })();
