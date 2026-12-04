(function () {
  // ---------- mobile menu ----------
  const toggle = document.querySelector(".menu-toggle");
  const menu = document.getElementById("menu");
  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!open));
    toggle.setAttribute("aria-label", open ? "Open menu" : "Close menu");
    menu.classList.toggle("is-open", !open);
  });
  menu.querySelectorAll("a").forEach((a) =>
    a.addEventListener("click", () => {
      toggle.setAttribute("aria-expanded", "false");
      menu.classList.remove("is-open");
    })
  );

  // ---------- dashboard data ----------
  const config = window.GUILD_CONFIG || {};
  const RPC_URL = config.rpcUrl || "https://rpc.onyx.testnets.gno.land:443";
  const REALM = config.realmPath || "";
  const isPlaceholder = !REALM || REALM.includes("<your-namespace>");

  // Sample data is clearly labeled and never presented as on-chain state.
  // It only renders when useSampleData is explicitly true in config.js.
  const sampleProposals = [
    { id: "1", title: "Fund the docs sprint", amount: 5000, yes: 2, no: 1, status: "open" },
    { id: "2", title: "Bounty for the tutorial video", amount: 2000, yes: 3, no: 0, status: "executed" },
    { id: "3", title: "Hosting for the testnet faucet", amount: 1500, yes: 1, no: 2, status: "closed" }
  ];
  const sampleMembers = ["g1sample0000000000000000000000000000000000"];

  const note = document.getElementById("data-note");
  const list = document.getElementById("proposals");
  const membersEl = document.getElementById("members");
  const realmLink = document.getElementById("realm-link");
  if (realmLink && config.explorerUrl) {
    realmLink.href = config.explorerUrl;
    realmLink.hidden = false;
  }

  let proposals = [];
  let memberAddrs = [];
  let filter = "all";

  function render() {
    const items = proposals.filter((p) => filter === "all" || p.status === filter);
    if (items.length === 0) {
      list.innerHTML = '<p class="empty">No proposals match this filter.</p>';
      return;
    }
    list.innerHTML = items
      .map((p) => {
        const total = p.yes + p.no;
        const pct = total ? Math.round((p.yes / total) * 100) : 0;
        return `
          <article class="proposal">
            <div class="proposal-top">
              <span class="proposal-id">#${escapeHtml(p.id)}</span>
              <span class="pill pill-${escapeHtml(p.status)}">${escapeHtml(p.status)}</span>
            </div>
            <h3>${escapeHtml(p.title)}</h3>
            <div class="bar"><span style="width:${pct}%"></span></div>
            <div class="bar-meta"><span>Yes ${p.yes}</span><span>No ${p.no}</span><span>${p.amount.toLocaleString()} ugnot</span></div>
          </article>`;
      })
      .join("");
  }

  function renderMembers() {
    if (!membersEl) return;
    if (memberAddrs.length === 0) {
      membersEl.innerHTML = '<li class="empty">No members loaded.</li>';
      return;
    }
    membersEl.innerHTML = memberAddrs.map((a) => `<li>${escapeHtml(a)}</li>`).join("");
  }

  function setStats() {
    const paid = proposals.filter((p) => p.status === "executed").reduce((n, p) => n + p.amount, 0);
    document.getElementById("stat-members").textContent = memberAddrs.length ? memberAddrs.length : "–";
    document.getElementById("stat-proposals").textContent = proposals.length;
    document.getElementById("stat-paid").textContent = paid ? paid.toLocaleString() : "0";
  }

  function refresh() {
    render();
    renderMembers();
    setStats();
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  // Parse the realm's Render() Markdown:
  //   ## Members / - g1... (one per line)
  //   ## Proposals / ### <id>: <title> / - Status: / - Amount: N ugnot to g1... / - Votes: Y yes, N no
  function parseRender(md) {
    const members = [];
    const props = [];
    const lines = String(md).split("\n");
    let section = "";
    let cur = null;
    for (const line of lines) {
      if (line.indexOf("## Members") === 0) { section = "members"; continue; }
      if (line.indexOf("## Proposals") === 0) { section = "proposals"; continue; }
      if (section === "members") {
        const m = line.match(/^-\s+(g1[0-9a-z]+)\s*$/);
        if (m) members.push(m[1]);
      } else if (section === "proposals") {
        const h = line.match(/^###\s+(\d+):\s+(.*)$/);
        if (h) {
          cur = { id: h[1], title: h[2].trim(), status: "open", amount: 0, yes: 0, no: 0, recipient: "" };
          props.push(cur);
          continue;
        }
        if (!cur) continue;
        const s = line.match(/^-\s+Status:\s+(\w+)/);
        if (s) cur.status = s[1];
        const a = line.match(/^-\s+Amount:\s+(\d+)\s+ugnot to\s+(g1[0-9a-z]+)/);
        if (a) { cur.amount = parseInt(a[1], 10); cur.recipient = a[2]; }
        const v = line.match(/^-\s+Votes:\s+(\d+)\s+yes,\s+(\d+)\s+no/);
        if (v) { cur.yes = parseInt(v[1], 10); cur.no = parseInt(v[2], 10); }
      }
    }
    return { members, proposals: props };
  }

  // Live load: vm/qrender on the public Onyx RPC. The RPC sends
  // Access-Control-Allow-Origin: *, so a browser can call it directly.
  // data = base64(realmPath + ":") — the trailing colon is the empty Render subpath.
  // The Onyx RPC intermittently drops connections (RemoteDisconnected), so
  // retry a few times before giving up and showing the honest fallback.
  async function loadLive() {
    const url = RPC_URL + "/abci_query?path=vm/qrender&data=" + encodeURIComponent(btoa(REALM + ":"));
    let lastErr = new Error("RPC fetch failed");
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error("RPC HTTP " + res.status);
        const json = await res.json();
        const resp = json && json.result && json.result.response;
        // This node nests the ABCI payload under ResponseBase; older nodes
        // flatten it, so accept either shape.
        const data = (resp && resp.ResponseBase && resp.ResponseBase.Data) || (resp && resp.Data);
        if (!data) throw new Error("no Render data in RPC response");
        return parseRender(atob(data));
      } catch (err) {
        lastErr = err;
        await new Promise((r) => setTimeout(r, 800));
      }
    }
    throw lastErr;
  }

  function showLiveError(err) {
    note.textContent =
      "Live data unavailable — could not reach the Onyx testnet RPC (" + err.message + "). " +
      "No proposals are shown rather than sample numbers.";
    proposals = [];
    memberAddrs = [];
    refresh();
  }

  document.querySelectorAll(".tabs button").forEach((btn) =>
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tabs button").forEach((b) => b.setAttribute("aria-selected", "false"));
      btn.setAttribute("aria-selected", "true");
      filter = btn.dataset.filter;
      render();
    })
  );

  if (config.useSampleData) {
    proposals = sampleProposals;
    memberAddrs = sampleMembers;
    note.textContent = "Showing sample data. Set useSampleData to false in config.js to load live state.";
    refresh();
  } else if (isPlaceholder) {
    note.textContent = "Set your realm path in config.js to load live state.";
    refresh();
  } else {
    note.textContent = "Loading live data from the realm…";
    refresh();
    loadLive()
      .then((live) => {
        memberAddrs = live.members;
        proposals = live.proposals;
        note.textContent = "Live data from the realm on Onyx testnet.";
        refresh();
      })
      .catch(showLiveError);
  }

  // Exposed for wallet.js: reload live realm state after a transaction.
  window.guildReload = function () {
    if (config.useSampleData || isPlaceholder) return Promise.resolve();
    note.textContent = "Refreshing live data from the realm…";
    return loadLive()
      .then((live) => {
        memberAddrs = live.members;
        proposals = live.proposals;
        note.textContent = "Live data from the realm on Onyx testnet.";
        refresh();
      })
      .catch(showLiveError);
  };
})();
