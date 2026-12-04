// Guild app: routing, live realm data, and views. Built with DOM APIs and
// textContent, never innerHTML with user text.
(function () {
  "use strict";
  const cfg = window.GUILD_CONFIG || {};
  const RPC = cfg.rpcUrl || "https://rpc.onyx.testnets.gno.land:443";
  // The active realm comes from realms.js (header selector, ?realm= query
  // parameter, or stored choice). config.js's realmPath is the production
  // default and is used only when realms.js is absent.
  const REALM = (window.GUILD_REALM && window.GUILD_REALM.path) || cfg.realmPath || "";
  const IS_PREVIEW = !!(window.GUILD_REALM && window.GUILD_REALM.preview);
  const $ = (s) => document.querySelector(s);

  // ---------- DOM helper ----------
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k === "class") el.className = v;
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
  const data = { members: [], applicants: [], proposals: [], bounties: [], memberCount: 0, quorum: 2, loaded: false, error: "" };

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
    const out = { members: [], applicants: [], proposals: [], bounties: [], memberCount: 0, quorum: 2 };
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

  async function reload() {
    if (!REALM || REALM.includes("<")) {
      data.error = "Realm path is not set in config.js.";
      return render();
    }
    try {
      applyData(parseRender(await fetchRender()));
      $("#data-note").textContent = "Live data from the realm on Onyx testnet.";
    } catch (err) {
      data.error = err.message || String(err);
      // guild4 is a preview of a realm that may not be deployed yet. Say so
      // plainly instead of leaving a bare RPC error: an empty state here is
      // expected, not a broken app.
      $("#data-note").textContent = IS_PREVIEW
        ? "guild4 preview: live data unavailable (" + data.error + "). The guild4 realm may not be deployed yet — switch back to guild3 (production) to see live data."
        : "Live data unavailable (" + data.error + "). Nothing is shown from sample data.";
    }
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
  const tx = (func, args, label) => window.guildWallet.tx(func, args, label);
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
      card(h("h2", { class: "card-title" }, "Your status"), note(status)),
      h("section", { class: "stack" },
        h("h2", { class: "section-title" }, "Recent proposals"),
        data.proposals.length ? proposalList(data.proposals.slice(-4).reverse()) : empty("No proposals yet.")
      )
    );
  }

  function proposalList(list) {
    return h("ul", { class: "list" }, list.map((p) =>
      h("li", { class: "list-row" },
        h("a", { href: "#/proposals/" + p.id, class: "list-title" }, "#" + p.id + " " + p.title),
        h("span", { class: "row-meta" }, pill(p.kind), " ", pill(statusLabel(p), statusClass(p)))
      )
    ));
  }

  function statusLabel(p) { return p.status || "unknown"; }
  function statusClass(p) {
    const s = (p.status || "").split(" ")[0];
    return s === "passed" ? "pill-passed" : s === "failed" ? "pill-failed" : "pill-" + s;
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
    const list = data.proposals.filter((p) =>
      proposalFilter === "all" || (p.status || "").startsWith(proposalFilter)
    );
    return h("div", { class: "stack" }, bar,
      list.length ? proposalList(list.slice().reverse()) : empty("No proposals match this filter."));
  }

  function vProposalDetail(id) {
    const p = data.proposals.find((x) => x.id === id);
    if (!p) return empty("Proposal #" + id + " was not found.");
    const t = tally(p);
    const addr = me();
    const member = isMember(addr);
    const open = p.status === "open";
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
    const executeLabel = isPayoutKind ? "Execute payout" : "Execute proposal";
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
    return h("div", { class: "stack-lg" },
      h("div", { class: "detail-head" },
        h("span", { class: "mono-small" }, "#" + id), pill(p.kind), pill(p.status || "", statusClass(p))),
      h("h2", { class: "detail-title" }, p.title),
      card(
        h("dl", { class: "facts" },
          fact("Votes", t.yes + " yes · " + t.no + " no"),
          fact("Quorum", data.quorum + " votes"),
          fact("Deadline", p.deadline || "—"),
          fact("Proposer", p.proposer ? short(p.proposer) : "—"),
          p.amount ? fact("Amount", p.amount) : null,
          p.removes ? fact("Removes", short(p.removes)) : null
        ),
        p.description ? note(p.description) : null
      ),
      actions.length ? h("div", { class: "row-actions" }, actions) : (open && !member ? note("Only members can vote.") : null)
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
    return h("div", { class: "stack-lg" },
      card(h("h2", { class: "card-title" }, "Membership"),
        note(statusNote),
        actions.length ? h("div", { class: "row-actions" }, actions) : null),
      h("section", { class: "stack" },
        h("h2", { class: "section-title" }, "Members (" + data.members.length + ")"),
        data.members.length
          ? h("ul", { class: "list" }, data.members.map((m) => h("li", { class: "list-row" }, h("code", { class: "addr" }, m), m === addr ? pill("you") : null)))
          : empty("No members yet.")),
      h("section", { class: "stack" },
        h("h2", { class: "section-title" }, "Pending applicants"),
        data.applicants.length
          ? h("ul", { class: "list" }, data.applicants.map((a) =>
              h("li", { class: "list-row" },
                h("code", { class: "addr" }, a.addr),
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
      tx("PostBounty", [title, desc, reward], "Post bounty");
    });

    const list = data.bounties.length
      ? h("ul", { class: "list" }, data.bounties.slice().reverse().map((b) => bountyRow(b, addr, member)))
      : empty("No bounties yet.");
    return h("div", { class: "stack-lg" }, post, h("section", { class: "stack" }, h("h2", { class: "section-title" }, "Bounties"), list));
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
      h("div", { class: "row-meta" }, pill(b.state || "unknown"), " ", b.reward ? b.reward + " ugnot" : null),
      b.description ? note(b.description) : null,
      b.claimer ? h("div", { class: "mono-small" }, "Claimer: " + short(b.claimer)) : null,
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
          h("li", {}, "16 library tests, 0 failures: approval and rejection, quorum reached and not reached, threshold boundaries, tied votes, zero participation, invalid configuration, expired and active voting periods, and rounding edge cases."),
          h("li", {}, "5 example-realm tests, 0 failures, proving a separate realm can import and call the library."),
          h("li", {}, "All 31 existing Guild contract tests still pass unchanged; the realm is untouched by this milestone."),
          h("li", {}, "Full API reference, versioning, and security notes are in p/governance/v1/README.md. Guild integration mapping is in p/governance/v1/INTEGRATION.md."))),
      card(h("h2", { class: "card-title" }, "Deployment status"),
        h("p", { class: "note" }, "Deployed on Onyx testnet, 2026-12-04. Transaction qkswRK+IJ8FtQPV0N858JOkzuK2CTcFSbtxVfyahcFo=, block 1615163, gas used 20,857,813. The package resolves on-chain and its functions return correct results when queried."),
        h("ul", { class: "bullets" },
          h("li", {}, "Namespace verified: the deployer is authorized for nym-sheik001 on Onyx testnet, and the path was confirmed free before publication."),
          h("li", {}, "The package is immutable now. Any change goes in a new versioned path (.../governance/v2)."),
          h("li", {}, "Guild does not import it yet. After a new realm version is deployed, Guild can replace its quorumNeeded() and statusOf() with library calls; the mapping and procedure are documented in INTEGRATION.md."))));
  }

  function vRules() {
    return h("div", { class: "stack-lg narrow" },
      card(h("h2", { class: "card-title" }, "Rules"),
        h("ul", { class: "bullets" },
          h("li", {}, "Voting runs 1,000 blocks from creation."),
          h("li", {}, "Quorum is 40% of active members, with a minimum of 2 votes."),
          h("li", {}, "A proposal passes with strictly more yes than no, and quorum met."),
          h("li", {}, "Passed payouts execute once, by anyone, after the vote closes."),
          h("li", {}, "Founders join directly; afterwards, applicants need two vouches."),
          h("li", {}, "Each member may have 5 open proposals at a time and vouch 5 times in total."))),
      card(h("h2", { class: "card-title" }, "Full specification"),
        note("The complete rules, limits, and known gaps are in SPEC.md in the repository.")),
      card(h("h2", { class: "card-title" }, "Command line"),
        note("Every action in the app can also be sent with gnokey. Check flags with gnokey maketx call --help."),
        h("pre", { class: "code" }, "gnokey maketx call -pkgpath " + REALM + " \\\n  -func Join -gas-fee 1000000ugnot -gas-wanted 2000000 \\\n  -broadcast -chainid onyx-1 -remote " + RPC + " <key>")));
  }

  // ---------- routing ----------
  const TITLES = {
    dashboard: "Dashboard", proposals: "Proposals", create: "New proposal",
    bounties: "Tavern bounties", members: "Members", rules: "Rules & docs",
    governance: "Governance Library"
  };
  const VIEWS = {
    dashboard: vDashboard, proposals: vProposals, create: vCreate,
    bounties: vBounties, members: vMembers, rules: vRules,
    governance: vGovernance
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
    const realmNote = $("#realm-note");
    if (realmNote) {
      if (IS_PREVIEW) {
        realmNote.hidden = false;
        realmNote.textContent = "Preview — you are viewing guild4, not production. guild4 is the next realm version; it is not the live guild. Membership, proposals, and bounties shown here (if any) are guild4's, not guild3's.";
      } else {
        realmNote.hidden = true;
        realmNote.textContent = "";
      }
    }
    const view = $("#view");
    view.replaceChildren(VIEWS[r.name](r.arg));
    if (data.error && !data.loaded) {
      view.prepend(h("p", { class: "empty" }, IS_PREVIEW
        ? "Could not load guild4 data: " + data.error + " The guild4 realm may not be deployed yet."
        : "Could not load realm data: " + data.error));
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
