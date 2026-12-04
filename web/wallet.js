// Adena wallet integration for the Guild realm.
// Adena (https://adena.app) is a browser-extension wallet for gno.land.
// The site never sees private keys: every write is a transaction the user
// approves in Adena. Nothing here is a secret.
(function () {
  const cfg = window.GUILD_CONFIG || {};
  const REALM = cfg.realmPath || "";
  const SITE_NAME = "Guild";
  const GAS_FEE = 1;          // Adena example value; confirm for the Onyx network
  const GAS_WANTED = 3000000; // matches the Adena dapp example; confirm on testnet

  const $ = (id) => document.getElementById(id);
  const statusEl = $("wallet-status");
  const addrEl = $("wallet-address");
  const connectBtn = $("wallet-connect");
  let account = null;

  function setStatus(msg, kind) {
    statusEl.textContent = msg;
    statusEl.dataset.kind = kind || "info";
  }

  function isGnoAddress(s) {
    return /^g1[a-z0-9]{38}$/.test(s);
  }

  function setAccount(addr) {
    account = addr;
    addrEl.textContent = addr ? addr.slice(0, 10) + "…" + addr.slice(-6) : "";
    connectBtn.textContent = addr ? "Connected" : "Connect Adena";
    connectBtn.disabled = !!addr;
    document.querySelectorAll("[data-needs-wallet]").forEach((el) => {
      el.disabled = !addr;
    });
  }

  // Adena's response shape is {code, message, data}. Accept both nested and flat shapes.
  function pick(res, key) {
    if (!res) return undefined;
    if (res.data && res.data[key] !== undefined) return res.data[key];
    return res[key];
  }

  function adenaAvailable() {
    return typeof window.adena !== "undefined" && window.adena !== null;
  }

  async function connect() {
    if (!adenaAvailable()) {
      setStatus("Adena wallet not found. Install it from adena.app, then reload this page.", "error");
      return;
    }
    try {
      await window.adena.AddEstablish(SITE_NAME); // register this site as a trusted domain
      const res = await window.adena.GetAccount();
      const addr = pick(res, "address");
      if (!addr) throw new Error("no account returned — create or unlock an account in Adena");
      setAccount(addr);
      setStatus("Wallet connected.", "ok");
    } catch (err) {
      setStatus("Could not connect: " + (err && err.message ? err.message : err), "error");
    }
  }

  // Build a /vm.m_call message and ask Adena to sign and broadcast it.
  async function callRealm(func, args) {
    if (!account) {
      setStatus("Connect your wallet first.", "error");
      return;
    }
    const message = {
      type: "/vm.m_call",
      value: { caller: account, func: func, send: "", pkg_path: REALM, args: args }
    };
    setStatus("Waiting for approval in Adena…", "info");
    try {
      const res = await window.adena.DoContract({
        messages: [message],
        gasFee: GAS_FEE,
        gasWanted: GAS_WANTED
      });
      const code = res && res.code;
      if (code !== undefined && code !== 0) {
        throw new Error(res.message || "transaction rejected");
      }
      const hash = pick(res, "hash");
      setStatus("Submitted" + (hash ? " (tx " + hash + ")" : "") + ". Refreshing the dashboard…", "ok");
      // Onyx blocks take a few seconds to finalize before the realm state changes.
      await new Promise((r) => setTimeout(r, 4000));
      if (window.guildReload) await window.guildReload();
      setStatus("Done. The dashboard shows the latest realm state.", "ok");
    } catch (err) {
      setStatus("Transaction failed: " + (err && err.message ? err.message : err), "error");
    }
  }

  // ---------- wire up the forms ----------
  connectBtn.addEventListener("click", connect);

  $("act-join").addEventListener("click", () => callRealm("Join", []));

  $("form-propose").addEventListener("submit", (e) => {
    e.preventDefault();
    const title = $("propose-title").value.trim();
    const desc = $("propose-desc").value.trim();
    const recipient = $("propose-recipient").value.trim();
    const amount = $("propose-amount").value.trim();
    if (!title || title.length > 120) return setStatus("Title is required (max 120 characters).", "error");
    if (desc.length > 500) return setStatus("Description is too long (max 500 characters).", "error");
    if (!isGnoAddress(recipient)) return setStatus("Recipient must be a valid g1… address.", "error");
    if (!/^[1-9][0-9]{0,11}$/.test(amount)) return setStatus("Amount must be a whole number of ugnot.", "error");
    callRealm("Propose", [title, desc, recipient, amount]);
  });

  $("form-vote").addEventListener("submit", (e) => {
    e.preventDefault();
    const id = $("vote-id").value.trim();
    const yes = $("vote-choice").value === "yes" ? "true" : "false";
    if (!/^[1-9][0-9]*$/.test(id)) return setStatus("Enter a valid proposal ID.", "error");
    callRealm("Vote", [id, yes]);
  });

  $("form-execute").addEventListener("submit", (e) => {
    e.preventDefault();
    const id = $("execute-id").value.trim();
    if (!/^[1-9][0-9]*$/.test(id)) return setStatus("Enter a valid proposal ID.", "error");
    callRealm("Execute", [id]);
  });

  $("act-refresh").addEventListener("click", () => {
    if (window.guildReload) window.guildReload();
  });

  setAccount(null);
  // Restore an existing connection without a prompt, if Adena already trusts this site.
  if (adenaAvailable()) {
    window.adena.GetAccount().then((res) => {
      const addr = pick(res, "address");
      if (addr) setAccount(addr);
    }).catch(() => {});
  }
})();
