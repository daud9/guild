// Guild app: routing, live realm data, and views. Built with DOM APIs and
// textContent, never innerHTML with user text.
(function () {
  "use strict";
  const cfg = window.GUILD_CONFIG || {};
  const RPC = cfg.rpcUrl || "https://rpc.onyx.testnets.gno.land:443";
  const REALM = cfg.realmPath || "";

  const $ = (s) => document.querySelector(s);

  // ---------- DOM helper ----------
  // SVG elements need the SVG namespace; plain createElement would make an
  // HTML element that does not render as SVG. For SVG elements the class is
  // set with setAttribute, because SVG className is not a plain string.
  const SVG_TAGS = new Set(["svg", "g", "rect", "circle", "ellipse", "line", "polyline", "polygon", "path", "text", "tspan", "defs", "marker"]);
  function h(tag, props, ...kids) {
    const isSvg = SVG_TAGS.has(tag);
    const el = isSvg
      ? document.createElementNS("http://www.w3.org/2000/svg", tag)
      : document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k === "class") { if (isSvg) el.setAttribute("class", v); else el.className = v; }
      else if (k === "on" && typeof v === "object") {
        for (const [ev, fn] of Object.entries(v)) el.addEventListener(ev, fn);
      } else el.setAttribute(k, v === true ? "" : String(v));
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid === null || kid === undefined || kid === false) continue;
      el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    }
    return el;
  }

  // ---------- validation (mirrors the contract's allowlist) ----------
  const ALLOWED = /^[A-Za-z0-9 .,!?'"()\-:&\/+@%$;=]$/;
  function textProblem(field, s, max, required) {
    if (required && !s) return field + " is required.";
    if (s.length > max) return field + " is too long (max " + max + ").";
    for (const ch of s) {
      const c = ch.codePointAt(0);
      if (c >= 0x80) {
        if ((c >= 0x2000 && c <= 0x206f) || c === 0xfeff) return field + " contains disallowed characters.";
        continue;
      }
      if (!ALLOWED.test(ch)) return field + " contains disallowed characters.";
    }
    return null;
  }
  const isGnoAddress = (s) => /^g1[a-z0-9]{38}$/.test(s);
  const isId = (s) => /^[1-9][0-9]*$/.test(s);

  // ---------- data ----------
  // Every figure shown comes from Render, the activity log, or the RPC status
  // endpoint. Nothing here is hardcoded from the contract or from a sample.
  const data = { members: [], applicants: [], proposals: [], bounties: [], memberCount: 0, quorum: 2, treasury: {}, activity: [], loaded: false, error: "", height: null, blockInterval: null, lastUpdated: null };

  // Explorer base derived from the configured realm page. The realm page is
  // explorerUrl itself; a user profile is /u/<address> (verified on the
  // explorer). gnoweb has no transaction page (its router only serves r/, p/,
  // and u/), so /tx/<hash> returns "Invalid Path". A transaction hash instead
  // links to the RPC transaction lookup: <rpcUrl>/tx?hash=0x<hex hash>, with
  // the base64 hash converted to hex.
  const EXPLORER = (cfg.explorerUrl || "").replace(/\/r\/.*$/, "") || "https://onyx.testnets.gno.land";
  const REALM_URL = cfg.explorerUrl || "";
  const accountUrl = (addr) => EXPLORER + "/u/" + addr;
  const base64ToHex = (b64) => {
    const bin = atob(String(b64));
    let hex = "";
    for (let i = 0; i < bin.length; i++) hex += bin.charCodeAt(i).toString(16).padStart(2, "0");
    return hex.toUpperCase();
  };
  const txUrl = (hash) => RPC + "/tx?hash=0x" + base64ToHex(hash);

  function explorerLink(href, text, cls) {
    const a = document.createElement("a");
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    if (cls) a.className = cls;
    a.textContent = text;
    return a;
  }

  // Find the execution block for a proposal from the activity log. Activity
  // lines start with a block height, e.g. "1693419 proposal 2 executed".
  function executionBlock(id) {
    for (const line of data.activity || []) {
      const m = /^(\d+)\s+proposal\s+(\d+)\s+executed\b/.exec(line);
      if (m && m[2] === String(id)) return m[1];
    }
    return null;
  }

  // The reason a proposal failed, taken from the status Render reports, e.g.
  // "failed (quorum not reached)" gives "quorum not reached".
  function failReason(p) {
    const m = /^failed\s*\(([^)]+)\)/.exec(p.status || "");
    return m ? m[1] : "";
  }

  // Current chain height and block interval from the RPC status endpoint.
  // The interval is measured from the last 100 blocks, not assumed. If the
  // measurement fails, blockInterval stays null and no time estimate is shown.
  async function fetchChainInfo() {
    try {
      const res = await fetch(RPC + "/status");
      if (!res.ok) throw new Error("RPC HTTP " + res.status);
      const json = await res.json();
      const info = json && json.result && json.result.sync_info;
      const height = info ? Number(info.latest_block_height) : NaN;
      const latestTime = info ? Date.parse(info.latest_block_time) : NaN;
      if (!height || !latestTime) throw new Error("no height in status");
      data.height = height;
      try {
        const earlierHeight = height - 100;
        const bres = await fetch(RPC + "/block?height=" + earlierHeight);
        if (!bres.ok) throw new Error("RPC HTTP " + bres.status);
        const bjson = await bres.json();
        const btime = bjson && bjson.result && bjson.result.block && bjson.result.block.header && bjson.result.block.header.time;
        const earlierTime = btime ? Date.parse(btime) : NaN;
        if (earlierTime && latestTime > earlierTime) {
          data.blockInterval = (latestTime - earlierTime) / 100000;
        }
      } catch (e) { /* interval is optional; omit the estimate if unknown */ }
    } catch (e) { /* height is optional; blocks left shows "not published" */ }
  }

  async function fetchRender() {
    const url = RPC + "/abci_query?path=vm/qrender&data=" + encodeURIComponent(btoa(REALM + ":"));
    let last = new Error("RPC fetch failed");
    for (let i = 0; i < 3; i++) {
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error("RPC HTTP " + res.status);
        const json = await res.json();
        const resp = json && json.result && json.result.response;
        const raw = (resp && resp.ResponseBase && resp.ResponseBase.Data) || (resp && resp.Data);
        if (!raw) throw new Error("no Render data in RPC response");
        return atob(raw);
      } catch (err) {
        last = err;
        await new Promise((r) => setTimeout(r, 800));
      }
    }
    throw last;
  }

  // Parses the guild3 Render() Markdown. Titles can contain ": ", so the ID
  // is split off first.
  function parseRender(md) {
    const out = { members: [], applicants: [], proposals: [], bounties: [], memberCount: 0, quorum: 2, treasury: {}, activity: [] };
    let section = "";
    let cur = null;
    for (const raw of md.split("\n")) {
      const line = raw.trim();
      if (!line) continue;
      if (line.startsWith("Active members:")) {
        const m = line.match(/Active members: (\d+)\. Quorum: (\d+)/);
        if (m) { out.memberCount = Number(m[1]); out.quorum = Number(m[2]); }
        continue;
      }
      if (line.startsWith("## ")) { section = line.slice(3); cur = null; continue; }
      if (line.startsWith("### ")) {
        const m = line.slice(4).match(/^(\d+): (.*)$/);
        if (!m) { cur = null; continue; }
        cur = { id: m[1], title: m[2] };
        (section === "Bounties" ? out.bounties : out.proposals).push(cur);
        continue;
      }
      if (section === "Treasury" && line.startsWith("- ")) {
        const idx = line.indexOf(": ");
        if (idx > 0) out.treasury[line.slice(2, idx).toLowerCase()] = line.slice(idx + 2);
        continue;
      }
      if (section === "Activity" && line.startsWith("- ")) { out.activity.push(line.slice(2)); continue; }
      if (section === "Members" && line.startsWith("- ")) { out.members.push(line.slice(2)); continue; }
      if (section === "Applicants" && line.startsWith("- ")) {
        const m = line.match(/^- (\S+) \(vouches: (\d+)\/(\d+)\)/);
        if (m) out.applicants.push({ addr: m[1], vouches: Number(m[2]), needed: Number(m[3]) });
        continue;
      }
      if (cur && line.startsWith("- ")) {
        const idx = line.indexOf(": ");
        if (idx > 0) cur[line.slice(2, idx).toLowerCase()] = line.slice(idx + 2);
      }
    }
    return out;
  }

  function applyData(d) {
    Object.assign(data, d, { loaded: true, error: "" });
  }

  // The data note shows the load state, the local time of the last successful
  // load, and a retry button. A failed reload never wipes the last good data.
  function updateDataNote() {
    const noteEl = $("#data-note");
    noteEl.replaceChildren();
    if (data.error && !data.loaded) {
      noteEl.append(document.createTextNode("Live data unavailable (" + data.error + "). Nothing is shown from sample data. "));
    } else if (data.error && data.loaded) {
      noteEl.append(document.createTextNode("Live data unavailable (" + data.error + "). Showing the last good data. "));
    } else {
      noteEl.append(document.createTextNode("Live data from the realm on Onyx testnet. "));
    }
    if (data.lastUpdated) {
      noteEl.append(document.createTextNode("Last updated " + data.lastUpdated.toLocaleTimeString() + ". "));
    }
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "btn btn-ghost btn-sm";
    retry.textContent = "Retry";
    retry.addEventListener("click", () => { reload(); });
    noteEl.append(retry);
  }

  async function reload() {
    if (!REALM || REALM.includes("<")) {
      data.error = "Realm path is not set in config.js.";
      updateDataNote();
      return render();
    }
    try {
      applyData(parseRender(await fetchRender()));
      data.lastUpdated = new Date();
      data.error = "";
      await fetchChainInfo();
    } catch (err) {
      data.error = err.message || String(err);
    }
    updateDataNote();
    render();
  }
  window.guildReload = reload;

  // ---------- helpers ----------
  const me = () => (window.guildWallet ? window.guildWallet.address : null);
  const isMember = (a) => !!a && data.members.includes(a);
  const myApplication = (a) => (a ? data.applicants.find((x) => x.addr === a) || null : null);
  // Render() does not expose the contract's foundingDone flag. Founding closes
  // when the third member joins, so fewer than 3 active members means founding
  // is (almost certainly) still open. Edge case: if members leave after
  // founding, the count can drop below 3 while founding stays closed on-chain;
  // the chain remains the authority and a Join then fails with the vouch
  // message, which the wallet surfaces as an error toast.
  const foundingOpen = () => data.memberCount < 3;
  const short = (a) => (a ? a.slice(0, 10) + "…" + a.slice(-6) : "");
  const tx = (func, args, label, send) => window.guildWallet.tx(func, args, label, send);
  const notify = (msg, kind) => window.guildWallet.toast(msg, kind);
  const tally = (p) => {
    const y = /(\d+) yes/.exec(p.votes || "");
    const n = /(\d+) no/.exec(p.votes || "");
    return { yes: y ? Number(y[1]) : 0, no: n ? Number(n[1]) : 0 };
  };
  const amountOf = (p) => {
    const m = /^(\d+) ugnot/.exec(p.amount || p.reward || "");
    return m ? Number(m[1]) : 0;
  };

  // Search and sort state for the lists. Client-side only; the underlying
  // Render data is never changed. Sort: "id" is newest first (default),
  // "status" groups by status, "title" is alphabetical.
  const listState = {
    proposals: { q: "", sort: "id" },
    members: { q: "", sort: "id" },
    bounties: { q: "", sort: "id" }
  };
  function sortList(items, sort, idOf, statusOf, titleOf) {
    const arr = items.slice();
    if (sort === "title") {
      arr.sort((a, b) => String(titleOf(a)).localeCompare(String(titleOf(b))));
    } else if (sort === "status") {
      arr.sort((a, b) => String(statusOf(a)).localeCompare(String(statusOf(b))) || Number(idOf(b)) - Number(idOf(a)));
    } else {
      arr.sort((a, b) => Number(idOf(b)) - Number(idOf(a)));
    }
    return arr;
  }
  function matchesQuery(text, q) {
    if (!q) return true;
    return String(text || "").toLowerCase().includes(q.toLowerCase());
  }

  // Progress for an open proposal. Votes cast counts yes plus no. Votes still
  // needed is quorum minus votes cast, never below zero. Blocks left is the
  // deadline minus the current height from the RPC status endpoint; when the
  // height is unknown it is "not published by the realm". The time estimate
  // uses the measured block interval and is labelled approximately.
  function proposalProgress(p) {
    const t = tally(p);
    const cast = t.yes + t.no;
    const needed = Math.max(0, data.quorum - cast);
    // The deadline as stored from Render is "block 1696157", so the number
    // is extracted; Number() on the whole string would be NaN.
    const dm = /(\d+)/.exec(p.deadline || "");
    const deadline = dm ? Number(dm[1]) : null;
    const blocksLeft = (deadline !== null && data.height !== null) ? deadline - data.height : null;
    const approxSecs = (blocksLeft !== null && blocksLeft > 0 && data.blockInterval) ? blocksLeft * data.blockInterval : null;
    return { yes: t.yes, no: t.no, cast: cast, quorum: data.quorum, needed: needed, blocksLeft: blocksLeft, approxSecs: approxSecs };
  }
  function formatApprox(secs) {
    if (secs === null || secs === undefined) return null;
    if (secs < 60) return "approximately " + Math.round(secs) + " seconds";
    if (secs < 3600) return "approximately " + Math.round(secs / 60) + " minutes";
    if (secs < 86400) return "approximately " + (secs / 3600).toFixed(1) + " hours";
    return "approximately " + (secs / 86400).toFixed(1) + " days";
  }
  const pill = (text, cls) => h("span", { class: "pill " + (cls || "") }, text);
  const btn = (label, onclick, cls, opts) => {
    const props = { class: "btn " + (cls || "btn-ghost") + " btn-sm", type: "button", on: { click: onclick } };
    if (opts && opts.disabled) props.disabled = true;
    if (opts && opts.title) props.title = opts.title;
    return h("button", props, label);
  };
  const card = (...kids) => h("article", { class: "card" }, kids);
  const empty = (msg) => h("p", { class: "empty" }, msg);
  const note = (msg) => h("p", { class: "note" }, msg);

  function statTile(label, value) {
    return h("div", { class: "stat" }, h("span", { class: "stat-value" }, String(value)), h("small", {}, label));
  }

  // Form field helper: label wraps input, so screen readers get the name.
  function field(label, input) {
    return h("label", { class: "field" }, h("span", {}, label), input);
  }
  const input = (props) => h("input", Object.assign({ autocomplete: "off" }, props));
  const textarea = (props) => h("textarea", Object.assign({ rows: 3 }, props));

  function formRow(form, submitLabel, onSubmit) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      onSubmit(new FormData(form));
    });
    return form;
  }

  // ---------- views ----------
  // Shown only when the realm reports a treasury section (guild5 and later).
  // The Render labels are "Escrowed for open bounties" and "Available for
  // payouts", and the parser stores them under those full keys.
  function treasuryCard() {
    const t = data.treasury || {};
    if (!t.balance) return null;
    const acts = (data.activity || []).slice(0, 8);
    return card(
      h("h2", { class: "card-title" }, "Treasury"),
      h("dl", { class: "facts" },
        fact("Balance", t.balance),
        fact("Escrowed for bounties", t["escrowed for open bounties"] || "—"),
        fact("Available for payouts", t["available for payouts"] || "—")),
      acts.length ? h("div", { class: "stack" },
        h("h3", { class: "section-title" }, "Recent activity"),
        h("ul", { class: "list" }, acts.map((x) => h("li", { class: "list-row mono-small" }, x)))) : null
    );
  }

  function vDashboard() {
    const open = data.proposals.filter((p) => p.status === "open").length;
    const paid = data.proposals
      .filter((p) => p.status === "executed" && (p.kind === "payout" || p.kind === "bounty"))
      .reduce((n, p) => n + amountOf(p), 0);
    const addr = me();
    let status;
    if (!addr) status = "Connect Adena to vote, post bounties, or apply for membership.";
    else if (isMember(addr)) status = "You are a member. Vote on open proposals or claim a bounty.";
    else if (myApplication(addr)) status = "Your membership application is pending — " + myApplication(addr).vouches + "/" + myApplication(addr).needed + " vouches.";
    else status = "You are not a member yet. Apply from the Members page to request vouches.";

    return h("div", { class: "stack-lg" },
      h("div", { class: "stat-grid" },
        statTile("Active members", data.memberCount),
        statTile("Quorum (votes)", data.quorum),
        statTile("Open proposals", open),
        statTile("Paid out (ugnot)", paid.toLocaleString())
      ),
      treasuryCard(),
      card(h("h2", { class: "card-title" }, "Your status"), note(status)),
      h("section", { class: "stack" },
        h("h2", { class: "section-title" }, "Recent proposals"),
        data.proposals.length ? proposalList(data.proposals.slice(-4).reverse()) : empty("No proposals yet.")
      )
    );
  }

  function proposalList(list) {
    return h("ul", { class: "list" }, list.map((p) => {
      const open = p.status === "open";
      const failed = (p.status || "").startsWith("failed");
      const reason = failed ? failReason(p) : "";
      const children = [
        h("div", { class: "list-title" }, h("a", { href: "#/proposals/" + p.id, class: "list-title" }, "#" + p.id + " " + p.title)),
        h("span", { class: "row-meta" }, pill(p.kind), " ", pill(statusLabel(p), statusClass(p)), " ", explorerLink(REALM_URL, "Explorer", "mono-small"))
      ];
      if (open) {
        const pr = proposalProgress(p);
        const bits = ["Votes " + pr.yes + " yes · " + pr.no + " no", "Quorum " + pr.quorum, pr.needed > 0 ? pr.needed + " more vote" + (pr.needed === 1 ? "" : "s") + " to reach quorum" : "Quorum reached"];
        if (pr.blocksLeft !== null) {
          bits.push(pr.blocksLeft > 0 ? pr.blocksLeft + " blocks left" : "Voting closed");
          const approx = formatApprox(pr.approxSecs);
          if (approx) bits.push(approx);
        } else {
          bits.push("Blocks left: not published by the realm");
        }
        children.push(h("div", { class: "mono-small" }, bits.join(" · ")));
      } else if (failed && reason) {
        children.push(h("div", { class: "mono-small" }, "Failed: " + reason));
      }
      return h("li", { class: "list-row" }, children);
    }));
  }

  function statusLabel(p) { return p.status || "unknown"; }
  function statusClass(p) {
    const s = (p.status || "").split(" ")[0];
    return s === "passed" ? "pill-passed" : s === "failed" ? "pill-failed" : "pill-" + s;
  }

  // Search box and sort control for a list. The input keeps its value in
  // listState and only the list container is re-rendered on input, so typing
  // never loses focus. Sort: id (newest first), status, title.
  function searchSortBar(key, placeholder, onChange) {
    const st = listState[key];
    const q = input({ type: "search", placeholder: placeholder, value: st.q, "aria-label": "Search" });
    q.addEventListener("input", () => { st.q = q.value; onChange(); });
    const sort = h("select", { "aria-label": "Sort" },
      h("option", { value: "id" }, "Newest first"),
      h("option", { value: "status" }, "Status"),
      h("option", { value: "title" }, "Title"));
    sort.value = st.sort;
    sort.addEventListener("change", () => { st.sort = sort.value; onChange(); });
    return h("div", { class: "row-actions" }, field("Search", q), field("Sort", sort));
  }

  let proposalFilter = "all";
  function vProposals(id) {
    if (id) return vProposalDetail(id);
    const filters = ["all", "open", "passed", "failed", "executed", "cancelled"];
    const bar = h("div", { class: "tabs", role: "tablist" }, filters.map((f) =>
      h("button", {
        class: "tab", role: "tab", type: "button",
        "aria-selected": f === proposalFilter ? "true" : "false",
        on: { click: () => { proposalFilter = f; render(); } }
      }, f)
    ));
    const listBox = h("div", {});
    const refresh = () => {
      const st = listState.proposals;
      let list = data.proposals.filter((p) =>
        proposalFilter === "all" || (p.status || "").startsWith(proposalFilter)
      );
      if (st.q) list = list.filter((p) => matchesQuery(p.title + " " + (p.proposer || ""), st.q));
      list = sortList(list, st.sort, (p) => p.id, (p) => p.status, (p) => p.title);
      listBox.replaceChildren(list.length ? proposalList(list) : empty("No proposals match."));
    };
    refresh();
    return h("div", { class: "stack" }, bar, searchSortBar("proposals", "Search proposals by title or proposer…", refresh), listBox);
  }

  function vProposalDetail(id) {
    const p = data.proposals.find((x) => x.id === id);
    if (!p) return empty("Proposal #" + id + " was not found.");
    const t = tally(p);
    const addr = me();
    const member = isMember(addr);
    const open = p.status === "open";
    const failed = (p.status || "").startsWith("failed");
    const reason = failed ? failReason(p) : "";
    const actions = [];
    if (open && member) {
      actions.push(btn("Vote yes", () => tx("Vote", [id, "true"], "Vote yes"), "btn-primary"));
      actions.push(btn("Vote no", () => tx("Vote", [id, "false"], "Vote no")));
    }
    if (open && addr && addr === p.proposer && t.yes + t.no === 0) {
      actions.push(btn("Cancel proposal", () => tx("Cancel", [id], "Cancel proposal")));
    }
    // Execute label follows the proposal kind: only treasury payouts say
    // "Execute payout". The button is shown for every proposal but enabled
    // only when the realm reports it passed; otherwise it is disabled with
    // the reason, so execution is never offered when the contract would
    // reject it. The chain remains the authority.
    const isPayoutKind = p.kind === "payout" || p.kind === "bounty";
    const executeLabel = isPayoutKind ? "Execute payout" : p.kind === "remove" ? "Remove member" : "Record result";
    const passed = (p.status || "").startsWith("passed");
    let executeTitle = "";
    if (!passed) {
      if (open) executeTitle = "Voting is still open. Execution opens after the deadline if the proposal passes.";
      else if ((p.status || "").startsWith("failed")) executeTitle = "This proposal did not pass, so it cannot be executed.";
      else if (p.status === "cancelled") executeTitle = "This proposal was cancelled.";
      else if (p.status === "executed") executeTitle = "This proposal has already been executed.";
      else executeTitle = "This proposal cannot be executed.";
    }
    actions.push(btn(executeLabel,
      passed ? () => tx("Execute", [id], "Execute") : () => {},
      "btn-primary",
      passed ? undefined : { disabled: true, title: executeTitle }));
    const facts = [
      fact("Votes", t.yes + " yes · " + t.no + " no"),
      fact("Quorum", data.quorum + " votes"),
      fact("Deadline", p.deadline || "—"),
      fact("Proposer", p.proposer ? short(p.proposer) : "—"),
      p.amount ? fact("Amount", p.amount) : null,
      p.removes ? fact("Removes", short(p.removes)) : null
    ];
    const extra = [];
    if (open) {
      const pr = proposalProgress(p);
      const lines = ["Votes cast: " + pr.cast + " (" + pr.yes + " yes · " + pr.no + " no)", "Quorum needed: " + pr.quorum + " votes", pr.needed > 0 ? "Votes still needed: " + pr.needed : "Quorum reached"];
      if (pr.blocksLeft !== null) {
        lines.push(pr.blocksLeft > 0 ? "Blocks left: " + pr.blocksLeft : "Voting closed");
        const approx = formatApprox(pr.approxSecs);
        if (approx) lines.push("Time left: " + approx);
      } else {
        lines.push("Blocks left: not published by the realm");
      }
      extra.push(h("div", { class: "stack" }, h("h3", { class: "section-title" }, "Progress"), h("ul", { class: "bullets" }, lines.map((x) => h("li", {}, x)))));
    } else if (failed && reason) {
      extra.push(note("This proposal failed: " + reason + "."));
    }
    return h("div", { class: "stack-lg" },
      h("div", { class: "detail-head" },
        h("span", { class: "mono-small" }, "#" + id), pill(p.kind), pill(p.status || "", statusClass(p))),
      h("h2", { class: "detail-title" }, p.title),
      card(
        h("dl", { class: "facts" }, facts),
        p.description ? note(p.description) : null,
        h("div", { class: "mono-small" }, explorerLink(REALM_URL, "View this realm on the Onyx explorer", ""), p.proposer ? " · Proposer: " : null, p.proposer ? explorerLink(accountUrl(p.proposer), short(p.proposer), "") : null)
      ),
      extra.length ? h("div", { class: "stack" }, extra) : null,
      actions.length ? h("div", { class: "row-actions" }, actions) : (open && !member ? note("Only members can vote.") : null)
    );
  }

  // ---------- minutes (Step 1) ----------
  // One entry per proposal that is executed, passed, or failed, ordered by
  // proposal ID. The execution block comes from the activity log; if an
  // executed proposal has no execution line, it is "not published by the
  // realm". Proposals that were never executed show their deadline, never a
  // closed-at block.
  function vMinutes() {
    const entries = data.proposals
      .filter((p) => {
        const s = p.status || "";
        return s === "executed" || s.startsWith("passed") || s.startsWith("failed");
      })
      .sort((a, b) => Number(a.id) - Number(b.id));
    if (!entries.length) return h("div", { class: "stack-lg" }, empty("No proposals have been decided yet."));
    return h("div", { class: "stack-lg" },
      note("The record of every decided proposal, in order. Execution blocks come from the realm activity log."),
      h("ul", { class: "list" }, entries.map((p) => {
        const t = tally(p);
        const executed = p.status === "executed";
        const passed = (p.status || "").startsWith("passed");
        const failed = (p.status || "").startsWith("failed");
        const reason = failed ? failReason(p) : "";
        let outcome;
        if (executed) outcome = "executed";
        else if (passed) outcome = "passed but not executed";
        else outcome = "failed" + (reason ? " (" + reason + ")" : "");
        const execBlock = executed ? executionBlock(p.id) : null;
        const rows = [
          h("div", { class: "list-title" }, "#" + p.id + " " + p.title),
          h("div", { class: "row-meta" }, pill(p.kind), " ", pill(outcome, executed ? "pill-executed" : passed ? "pill-passed" : "pill-failed"), " ", explorerLink(REALM_URL, "Explorer", "mono-small")),
          h("div", { class: "mono-small" }, "Votes: " + t.yes + " yes · " + t.no + " no"),
          executed
            ? h("div", { class: "mono-small" }, "Executed at block " + (execBlock || "not published by the realm"))
            : h("div", { class: "mono-small" }, "Deadline: " + (p.deadline || "not published by the realm"))
        ];
        return h("li", { class: "card" }, rows);
      }))
    );
  }

  // ---------- roll (Step 2) ----------
  // Read-only list of active members and pending applicants. The realm does
  // not publish join blocks, so none are shown.
  function vRoll() {
    const addr = me();
    const listBox = h("div", {});
    const refresh = () => {
      const st = listState.members;
      let members = data.members.slice();
      if (st.q) members = members.filter((m) => matchesQuery(m, st.q));
      members = sortList(members, st.sort, (m) => m, (m) => "", (m) => m);
      const rows = members.map((m) =>
        h("li", { class: "list-row" },
          explorerLink(accountUrl(m), m, "addr"),
          m === addr ? pill("you") : null));
      listBox.replaceChildren(
        h("section", { class: "stack" },
          h("h2", { class: "section-title" }, "Active members (" + data.members.length + ")"),
          members.length ? h("ul", { class: "list" }, rows) : empty("No members match."))
      );
    };
    refresh();
    const applicants = data.applicants.length
      ? h("ul", { class: "list" }, data.applicants.map((a) =>
          h("li", { class: "list-row" },
            explorerLink(accountUrl(a.addr), a.addr, "addr"),
            h("span", { class: "row-meta" }, a.vouches + " of " + a.needed + " vouches"))))
      : empty("No pending applications.");
    return h("div", { class: "stack-lg" },
      searchSortBar("members", "Search members by address…", refresh),
      listBox,
      h("section", { class: "stack" },
        h("h2", { class: "section-title" }, "Pending applicants"),
        applicants)
    );
  }

  // ---------- how guild works (Step 10) ----------
  function vHow() {
    const steps = [
      ["Apply", "Anyone can apply for membership. The application waits for vouches."],
      ["Vouch", "Two active members vouch for the applicant. The second vouch admits them."],
      ["Propose", "A member proposes a payout, a signal poll, a member removal, or a bounty payout."],
      ["Vote", "Members vote yes or no for 1,000 blocks. Quorum is the greater of 2 and 40% of active members."],
      ["Execute", "After the vote closes, a passed proposal executes once, by anyone."],
      ["Bounties", "Post a bounty with the reward escrowed, claim it, submit the work, request the payout, vote, and get paid."]
    ];
    return h("div", { class: "stack-lg narrow" },
      h("p", { class: "lede" }, "Guild is an on-chain group where members propose, vote, and pay each other. Every rule is code, and every decision is public."),
      h("svg", { class: "how-diagram", viewBox: "0 0 640 200", role: "img", "aria-label": "Guild lifecycle diagram: apply, vouch, propose, vote, execute, then bounties" },
        h("g", { class: "how-node" },
          h("rect", { x: "8", y: "20", width: "92", height: "48", rx: "10" }),
          h("text", { x: "54", y: "48", "text-anchor": "middle" }, "1 Apply")),
        h("g", { class: "how-node" },
          h("rect", { x: "118", y: "20", width: "92", height: "48", rx: "10" }),
          h("text", { x: "164", y: "48", "text-anchor": "middle" }, "2 Vouch")),
        h("g", { class: "how-node" },
          h("rect", { x: "228", y: "20", width: "92", height: "48", rx: "10" }),
          h("text", { x: "274", y: "48", "text-anchor": "middle" }, "3 Propose")),
        h("g", { class: "how-node" },
          h("rect", { x: "338", y: "20", width: "92", height: "48", rx: "10" }),
          h("text", { x: "384", y: "48", "text-anchor": "middle" }, "4 Vote")),
        h("g", { class: "how-node" },
          h("rect", { x: "448", y: "20", width: "92", height: "48", rx: "10" }),
          h("text", { x: "494", y: "48", "text-anchor": "middle" }, "5 Execute")),
        h("g", { class: "how-node" },
          h("rect", { x: "8", y: "120", width: "532", height: "48", rx: "10" }),
          h("text", { x: "274", y: "148", "text-anchor": "middle" }, "6 Bounties: post, claim, submit, request, vote, pay")),
        h("path", { class: "how-arrow", d: "M100 44 H118" }),
        h("path", { class: "how-arrow", d: "M210 44 H228" }),
        h("path", { class: "how-arrow", d: "M320 44 H338" }),
        h("path", { class: "how-arrow", d: "M430 44 H448" }),
        h("path", { class: "how-arrow", d: "M494 68 V120" })
      ),
      h("ol", { class: "how-steps" }, steps.map(([title, body]) =>
        h("li", {}, h("strong", {}, title + ". "), body)))
    );
  }

  function fact(k, v) {
    return h("div", { class: "fact" }, h("dt", {}, k), h("dd", {}, String(v)));
  }

  function vCreate() {
    const kind = h("select", { id: "f-kind" },
      h("option", { value: "signal" }, "Signal poll (no funds)"),
      h("option", { value: "payout" }, "Payout from treasury"),
      h("option", { value: "remove" }, "Remove a member"));
    const title = input({ id: "f-title", maxlength: 120, required: true });
    const desc = textarea({ id: "f-desc", maxlength: 500 });
    const recipient = input({ id: "f-recipient", placeholder: "g1…" });
    const amount = input({ id: "f-amount", inputmode: "numeric", placeholder: "1000" });
    const target = h("select", { id: "f-target" },
      data.members.map((m) => h("option", { value: m }, short(m) + " (" + m + ")")));
    const payoutFields = h("div", { class: "stack", hidden: true }, field("Recipient address", recipient), field("Amount (ugnot)", amount));
    const removeFields = h("div", { class: "stack", hidden: true }, field("Member to remove", target));
    const form = h("form", { class: "card stack", id: "form-propose" },
      field("Type", kind),
      field("Title (max 120)", title),
      field("Description (max 500)", desc),
      payoutFields,
      removeFields,
      h("button", { class: "btn btn-primary", type: "submit" }, "Submit proposal"));
    kind.addEventListener("change", () => {
      payoutFields.hidden = kind.value !== "payout";
      removeFields.hidden = kind.value !== "remove";
    });
    formRow(form, "Submit", () => {
      const k = kind.value;
      const problem = textProblem("Title", title.value.trim(), 120, true) || textProblem("Description", desc.value.trim(), 500, false);
      if (problem) return notify(problem, "error");
      let args;
      if (k === "payout") {
        if (!isGnoAddress(recipient.value.trim())) return notify("Recipient must be a valid g1… address.", "error");
        if (!/^[1-9][0-9]{0,11}$/.test(amount.value.trim())) return notify("Amount must be a whole number of ugnot.", "error");
        args = [k, title.value.trim(), desc.value.trim(), recipient.value.trim(), amount.value.trim()];
      } else if (k === "remove") {
        if (!target.value) return notify("Choose a member.", "error");
        args = [k, title.value.trim(), desc.value.trim(), target.value, "0"];
      } else {
        args = [k, title.value.trim(), desc.value.trim(), "", "0"];
      }
      tx("Propose", args, "Proposal");
    });
    return h("div", { class: "stack-lg narrow" }, note("Payouts pass the same vote and quorum as every other proposal."), form);
  }

  function vMembers() {
    const addr = me();
    const member = isMember(addr);
    const application = myApplication(addr);
    // Membership controls are driven by realm data, not frontend-only state.
    // Exactly one of: connect prompt, member state, pending application,
    // founding join, or apply. Founding join is never offered once founding
    // is closed, and an applicant sees their real pending status, not
    // another Apply button.
    let statusNote;
    let actions = [];
    if (!data.loaded && !data.error) {
      statusNote = "Loading membership data…";
    } else if (data.error && !data.loaded) {
      statusNote = "Membership data could not be loaded: " + data.error;
    } else if (!addr) {
      statusNote = "Connect Adena to see your membership status and apply.";
    } else if (member) {
      statusNote = "You are a member of the guild.";
      actions.push(btn("Leave guild", () => tx("Leave", [], "Leave")));
    } else if (application) {
      statusNote = "Your application is pending — " + application.vouches + "/" + application.needed + " vouches. Two member vouches admit you.";
    } else if (foundingOpen()) {
      statusNote = "Founding is open — the first three members join directly.";
      actions.push(btn("Join (founding)", () => tx("Join", [], "Join"), "btn-primary"));
    } else {
      statusNote = "Founding is closed. Apply and get vouches from two members.";
      actions.push(btn("Apply for membership", () => tx("Apply", [], "Apply"), "btn-primary"));
    }
    const membersBox = h("div", {});
    const refreshMembers = () => {
      const st = listState.members;
      let members = data.members.slice();
      if (st.q) members = members.filter((m) => matchesQuery(m, st.q));
      members = sortList(members, st.sort, (m) => m, (m) => "", (m) => m);
      membersBox.replaceChildren(members.length
        ? h("ul", { class: "list" }, members.map((m) => h("li", { class: "list-row" }, explorerLink(accountUrl(m), m, "addr"), m === addr ? pill("you") : null)))
        : empty("No members match."));
    };
    refreshMembers();
    return h("div", { class: "stack-lg" },
      card(h("h2", { class: "card-title" }, "Membership"),
        note(statusNote),
        actions.length ? h("div", { class: "row-actions" }, actions) : null),
      h("section", { class: "stack" },
        h("h2", { class: "section-title" }, "Members (" + data.members.length + ")"),
        searchSortBar("members", "Search members by address…", refreshMembers),
        membersBox),
      h("section", { class: "stack" },
        h("h2", { class: "section-title" }, "Pending applicants"),
        data.applicants.length
          ? h("ul", { class: "list" }, data.applicants.map((a) =>
              h("li", { class: "list-row" },
                explorerLink(accountUrl(a.addr), a.addr, "addr"),
                h("span", { class: "row-meta" }, a.vouches + "/" + a.needed + " vouches"),
                member && addr !== a.addr ? btn("Vouch", () => tx("Vouch", [a.addr], "Vouch")) : null)))
          : empty("No pending applications."))
    );
  }

  function vBounties() {
    const addr = me();
    const member = isMember(addr);
    const post = h("form", { class: "card stack", id: "form-bounty" },
      h("h2", { class: "card-title" }, "Post a bounty"),
      field("Title (max 120)", input({ id: "b-title", maxlength: 120, required: true })),
      field("Description (max 500)", textarea({ id: "b-desc", maxlength: 500 })),
      field("Reward (ugnot)", input({ id: "b-reward", inputmode: "numeric", placeholder: "1000" })),
      h("button", { class: "btn btn-primary", type: "submit" }, "Post bounty"));
    formRow(post, "Post", () => {
      const title = $("#b-title").value.trim();
      const desc = $("#b-desc").value.trim();
      const reward = $("#b-reward").value.trim();
      const problem = textProblem("Title", title, 120, true) || textProblem("Description", desc, 500, false);
      if (problem) return notify(problem, "error");
      if (!/^[1-9][0-9]{0,11}$/.test(reward)) return notify("Reward must be a whole number of ugnot.", "error");
      // The realm escrows exactly the reward, so the call must send it.
      tx("PostBounty", [title, desc, reward], "Post bounty", reward + "ugnot");
    });

    const listBox = h("div", {});
    const refreshBounties = () => {
      const st = listState.bounties;
      const addr = me();
      const member = isMember(addr);
      let list = data.bounties.slice();
      if (st.q) list = list.filter((b) => matchesQuery(b.title + " " + (b.poster || "") + " " + (b.claimer || ""), st.q));
      list = sortList(list, st.sort, (b) => b.id, (b) => b.state, (b) => b.title);
      listBox.replaceChildren(list.length
        ? h("ul", { class: "list" }, list.map((b) => bountyRow(b, addr, member)))
        : empty("No bounties match."));
    };
    refreshBounties();
    return h("div", { class: "stack-lg" }, post, searchSortBar("bounties", "Search bounties by title or address…", refreshBounties), h("section", { class: "stack" }, h("h2", { class: "section-title" }, "Bounties"), listBox));
  }

  // Bounty stage steps (Step 3). Render state maps to a step: open 1,
  // claimed 2, submitted 3, payout-pending 4, paid 5. Cancelled shows as
  // cancelled with no further steps.
  const BOUNTY_STAGES = ["open", "claimed", "submitted", "payout pending", "paid"];
  function bountyStageIndex(state) {
    if (state === "open") return 0;
    if (state === "claimed") return 1;
    if (state === "submitted") return 2;
    if (state === "payout-pending") return 3;
    if (state === "paid") return 4;
    return -1;
  }
  function bountySteps(b) {
    if (b.state === "cancelled") {
      return h("div", { class: "row-meta" }, pill("cancelled", "pill-cancelled"), " ", h("span", { class: "mono-small" }, "Cancelled. No further steps."));
    }
    const cur = bountyStageIndex(b.state);
    return h("ol", { class: "steps" }, BOUNTY_STAGES.map((label, i) =>
      h("li", { class: "step" + (i === cur ? " step-current" : "") + (i < cur ? " step-done" : ""), "aria-current": i === cur ? "step" : undefined }, label)));
  }

  function bountyRow(b, addr, member) {
    const actions = [];
    const isPoster = addr && addr === b.poster;
    const isClaimer = addr && addr === b.claimer;
    if (b.state === "open" && member && !isPoster) actions.push(btn("Claim", () => tx("ClaimBounty", [b.id], "Claim")));
    if (b.state === "open" && isPoster) actions.push(btn("Cancel", () => tx("CancelBounty", [b.id], "Cancel bounty")));
    if ((b.state === "claimed" || b.state === "submitted") && isPoster) actions.push(btn("Reopen", () => tx("ReopenBounty", [b.id], "Reopen")));
    if (b.state === "submitted" && member) actions.push(btn("Request payout", () => tx("RequestBountyPayout", [b.id], "Request payout"), "btn-primary"));

    const children = [
      h("div", { class: "list-title" }, "#" + b.id + " " + b.title),
      // b.reward already includes the unit ("1000 ugnot" from the Render),
      // so do not append it again.
      h("div", { class: "row-meta" }, pill(b.state || "unknown"), " ", b.reward ? b.reward : null, " ", explorerLink(REALM_URL, "Explorer", "mono-small")),
      bountySteps(b),
      b.description ? note(b.description) : null,
      b.poster ? h("div", { class: "mono-small" }, "Poster: ", explorerLink(accountUrl(b.poster), short(b.poster), "")) : null,
      b.claimer ? h("div", { class: "mono-small" }, "Claimer: ", explorerLink(accountUrl(b.claimer), short(b.claimer), "")) : null,
      b.submission ? h("div", { class: "mono-small" }, "Submission: " + b.submission) : null
    ];
    if (b.state === "claimed" && isClaimer) {
      const sub = input({ placeholder: "Link to your work (no underscores or #)", maxlength: 300, "aria-label": "Submission" });
      children.push(h("form", { class: "row-actions", on: { submit: (e) => {
        e.preventDefault();
        const v = sub.value.trim();
        const problem = textProblem("Submission", v, 300, true);
        if (problem) return notify(problem, "error");
        tx("SubmitWork", [b.id, v], "Submit work");
      } } }, sub, h("button", { class: "btn btn-primary btn-sm", type: "submit" }, "Submit work")));
    }
    if (actions.length) children.push(h("div", { class: "row-actions" }, actions));
    return h("li", { class: "card" }, children);
  }

  // ---------- governance library ----------
  function vGovernance() {
    return h("div", { class: "stack-lg narrow" },
      h("p", { class: "eyebrow" }, "Gno Infrastructure"),
      h("div", { class: "detail-head" },
        h("h2", { class: "detail-title" }, "Governance Library"),
        h("span", { class: "pill pill-passed" }, "Deployed")),
      h("p", { class: "lede" }, "A small, stateless library of deterministic governance calculations for Gno realms. It holds no state, imports no realm, and makes no assumption about the caller, the treasury, or membership."),
      card(h("h2", { class: "card-title" }, "Package path"),
        h("pre", { class: "code" }, "gno.land/p/nym-sheik001/governance/v1"),
        note("Package name: governance. Version: v1. The path is immutable once published; breaking changes go in a new versioned path, for example .../governance/v2.")),
      card(h("h2", { class: "card-title" }, "Why other realms can reuse it"),
        h("ul", { class: "bullets" },
          h("li", {}, "Pure and deterministic: the same inputs always give the same answer, in any realm, with no storage to keep in sync."),
          h("li", {}, "No state, no caller identity, no authorization assumptions. It cannot move funds, change membership, or execute a proposal."),
          h("li", {}, "It mirrors the governance rules Guild itself uses, so realms that import it share Guild's quorum, outcome, and status semantics."),
          h("li", {}, "Persistent state (members, proposals, votes, treasury) stays in the importing realm, which owns its storage and authorization."))),
      card(h("h2", { class: "card-title" }, "Exported functions"),
        h("dl", { class: "api" },
          h("dt", {}, "QuorumNeeded(memberCount, percent, minQuorum int64) int64"),
          h("dd", {}, "Votes required for quorum: max(minQuorum, ceil(memberCount * percent / 100)). Panics on a negative count, a percent outside 1..100, or a minimum below 1."),
          h("dt", {}, "Outcome(yes, no, quorum int64) (passed bool, reason string)"),
          h("dd", {}, "Whether a proposal passes. Returns (true, \"passed\") only when quorum is met and yes strictly exceeds no. Otherwise (false, \"quorum not reached\") or (false, \"rejected\"). Tied votes reject."),
          h("dt", {}, "Status(cancelled, executed bool, deadline, height, yes, no, quorum int64) string"),
          h("dd", {}, "Human-readable status from explicit inputs: cancelled, executed, open, failed (quorum not reached), failed (rejected), or passed (ready to execute)."),
          h("dt", {}, "ValidateConfig(percent, minQuorum, votingPeriod int64)"),
          h("dd", {}, "Panics if a governance configuration is invalid: percent must be 1..100, minQuorum at least 1, voting period positive (in blocks)."))),
      card(h("h2", { class: "card-title" }, "Import example"),
        h("pre", { class: "code" }, "import \"gno.land/p/nym-sheik001/governance/v1\"\n\nfunc Quorum() int64 {\n\treturn governance.QuorumNeeded(memberCount, percent, minQuorum)\n}\n\nfunc Decide(yes, no int64) (bool, string) {\n\treturn governance.Outcome(yes, no, Quorum())\n}"),
        note("A complete working example realm is in examples/governance-example/ in the repository. It is a local demonstration and is not deployed.")),
      card(h("h2", { class: "card-title" }, "Documentation and tests"),
        h("ul", { class: "bullets" },
          h("li", {}, "Library tests cover approval and rejection, quorum reached and not reached, threshold boundaries, tied votes, zero participation, invalid configuration, voting periods, and rounding."),
          h("li", {}, "An example realm shows a separate realm importing and calling the library."),
          h("li", {}, "All 31 existing Guild contract tests still pass unchanged; the realm is untouched by this milestone."),
          h("li", {}, "Full API reference, versioning, and security notes are in p/governance/v1/README.md."))),
      card(h("h2", { class: "card-title" }, "Deployment status"),
        h("p", { class: "note" }, "Deployed on Onyx testnet at block 1615163. Its quorum and outcome functions were checked against the chain."),
        h("ul", { class: "bullets" },
          h("li", {}, "Namespace verified: the deployer is authorized for nym-sheik001 on Onyx testnet, and the path was confirmed free before publication."),
          h("li", {}, "The package is immutable now. Any change goes in a new versioned path (.../governance/v2)."),
          h("li", {}, "Guild does not depend on this package. Guild5 carries its own copy of the same quorum and outcome rules, so the realm works even if this package is unavailable."))));
  }

  // ---------- charter (Step 4) ----------
  // Each rule with one sentence on why it exists.
  function vRules() {
    const rules = [
      ["Founding phase", "The first three members join directly, so the group starts with people who know each other."],
      ["Vouching", "Two members must vouch, so new members have a sponsor."],
      ["Vouch cap of 5 per member", "Limits how fast one member can bring people in."],
      ["Open proposals limit of 5 per member", "Stops one member flooding the vote."],
      ["Quorum of max(2, 40%)", "One member cannot decide alone."],
      ["Strict majority", "A tie fails."],
      ["Execute once", "A payout cannot be repeated."],
      ["Voting window of 1000 blocks", "Time to read and respond."]
    ];
    return h("div", { class: "stack-lg narrow" },
      h("p", { class: "lede" }, "The Charter is the short form of the rules. The full specification is in SPEC.md."),
      card(h("h2", { class: "card-title" }, "Charter"),
        h("ol", { class: "how-steps" }, rules.map(([title, why]) =>
          h("li", {}, h("strong", {}, title + ". "), why)))),
      card(h("h2", { class: "card-title" }, "Full specification"),
        note("The complete rules, limits, and known gaps are in SPEC.md in the repository."),
        h("div", { class: "mono-small" }, explorerLink("https://github.com/daud9/guild/blob/main/SPEC.md", "SPEC.md on GitHub", ""))),
      card(h("h2", { class: "card-title" }, "Command line"),
        note("Every action in the app can also be sent with gnokey. Check flags with gnokey maketx call --help."),
        h("pre", { class: "code" }, "gnokey maketx call -pkgpath " + REALM + " \\\n  -func Join -gas-fee 1000000ugnot -gas-wanted 2000000 \\\n  -broadcast -chainid onyx-1 -remote " + RPC + " <key>")));
  }

  // ---------- routing ----------
  const TITLES = {
    dashboard: "Dashboard", proposals: "Proposals", create: "New proposal",
    bounties: "Tavern bounties", members: "Members", rules: "Charter",
    governance: "Governance Library", minutes: "Minutes", roll: "Roll",
    how: "How Guild works"
  };
  const VIEWS = {
    dashboard: vDashboard, proposals: vProposals, create: vCreate,
    bounties: vBounties, members: vMembers, rules: vRules,
    governance: vGovernance, minutes: vMinutes, roll: vRoll, how: vHow
  };

  function route() {
    const parts = location.hash.replace(/^#\/?/, "").split("/");
    const name = VIEWS[parts[0]] ? parts[0] : "dashboard";
    return { name: name, arg: name === "proposals" ? parts[1] || "" : "" };
  }

  function render() {
    const r = route();
    document.querySelectorAll(".nav a").forEach((a) => {
      if (a.dataset.route === r.name) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    $("#top-title").textContent = TITLES[r.name];
    $("#realm-label").textContent = REALM.replace("gno.land/", "") || "not set";
    const view = $("#view");
    view.replaceChildren(VIEWS[r.name](r.arg));
    if (data.error && !data.loaded) {
      view.prepend(h("p", { class: "empty" }, "Could not load realm data: " + data.error));
    }
    $("#shell").classList.remove("nav-open");
    $("#menu-btn").setAttribute("aria-expanded", "false");
  }

  // ---------- mobile navigation ----------
  $("#menu-btn").addEventListener("click", () => {
    const open = !$("#shell").classList.contains("nav-open");
    $("#shell").classList.toggle("nav-open", open);
    $("#menu-btn").setAttribute("aria-expanded", String(open));
  });

  window.addEventListener("hashchange", () => { render(); window.scrollTo(0, 0); });
  if (window.guildWallet) window.guildWallet.onChange(() => render());
  if (!location.hash) history.replaceState(null, "", "#/dashboard");
  render();
  reload();
})();
