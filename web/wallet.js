// Adena wallet integration. Adena (https://adena.app) is a browser-extension
// wallet for gno.land. The site never sees private keys: every write is a
// transaction the user approves in Adena.
(function () {
  "use strict";
  const cfg = window.GUILD_CONFIG || {};
  const REALM = cfg.realmPath || "";
  const SITE_NAME = "Guild";
  // Gas settings, verified by the v4 UI test (2026-12-04, Adena 1.23.0):
  // guild3 calls use up to ~7.7M gas (Vote), so GAS_WANTED 10M leaves
  // headroom; 3M ran out of gas on Join. GAS_FEE 1 is what Adena accepted
  // for every UI transaction that landed on-chain (Propose #3, Vote,
  // PostBounty, Apply, Vouch, Claim, SubmitWork, RequestBountyPayout).
  // Adena displays its own storage deposit / network fee in the approval
  // popup, which may differ from these site-passed values. Do not change
  // these without fresh on-chain evidence.
  const GAS_FEE = 1;
  const GAS_WANTED = 10000000;

  const btn = document.getElementById("wallet-btn");
  const addrEl = document.getElementById("wallet-addr");
  const listeners = [];
  let address = null;
  let pending = false; // one transaction at a time; blocks duplicate submissions

  function adena() {
    return typeof window.adena !== "undefined" && window.adena ? window.adena : null;
  }

  // Adena responses are {code, message, data}. Accept nested and flat shapes.
  function pick(res, key) {
    if (!res) return undefined;
    if (res.data && res.data[key] !== undefined) return res.data[key];
    return res[key];
  }

  // The toast shows a message, and when a transaction hash is given it is
  // rendered as a link to the RPC transaction lookup
  // (<rpcUrl>/tx?hash=0x<hex hash>), with the base64 hash converted to hex.
  // gnoweb has no transaction page, so /tx/<hash> returns "Invalid Path" and
  // is not used. The message itself is shown exactly as Adena returned it,
  // never rewritten.
  const RPC_BASE = cfg.rpcUrl || "https://rpc.onyx.testnets.gno.land:443";
  function base64ToHex(b64) {
    const bin = atob(String(b64));
    let hex = "";
    for (let i = 0; i < bin.length; i++) hex += bin.charCodeAt(i).toString(16).padStart(2, "0");
    return hex.toUpperCase();
  }
  function toast(msg, kind, txHash) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.replaceChildren();
    el.append(document.createTextNode(msg));
    if (txHash) {
      el.append(document.createTextNode(" · tx "));
      const a = document.createElement("a");
      a.href = RPC_BASE + "/tx?hash=0x" + base64ToHex(txHash);
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.title = "View transaction (RPC)";
      a.textContent = String(txHash).slice(0, 12) + "…";
      el.append(a);
    }
    el.dataset.kind = kind || "info";
    el.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { el.hidden = true; }, 7000);
  }

  function setAddress(addr) {
    address = addr || null;
    addrEl.textContent = address ? address.slice(0, 10) + "…" + address.slice(-6) : "";
    btn.textContent = address ? "Disconnect" : "Connect Adena";
    listeners.forEach((fn) => fn(address));
  }

  async function connect() {
    const a = adena();
    if (!a) {
      toast("Adena wallet not found. Install it from adena.app, then reload.", "error");
      return;
    }
    try {
      await a.AddEstablish(SITE_NAME);
      const res = await a.GetAccount();
      const addr = pick(res, "address");
      if (!addr) throw new Error("no account returned. Create or unlock an account in Adena.");
      setAddress(addr);
      toast("Wallet connected.", "ok");
    } catch (err) {
      toast("Could not connect: " + (err.message || err), "error");
    }
  }

  // Sends one realm call. Arguments are strings; the realm parses them by type.
  // `send` is the amount of ugnot to send with the call, e.g. "100ugnot" for
  // PostBounty (the realm escrows exactly the reward). Most calls send
  // nothing, so `send` defaults to "". Rejects a second call while one is
  // in flight, so a double-click cannot submit the same action twice. The
  // hash is shown only when Adena returns one; "submitted" means broadcast,
  // and the reload afterwards shows the on-chain result.
  async function tx(func, args, label, send) {
    const name = label || func;
    if (!address) return toast("Connect Adena first.", "error");
    if (pending) return toast("A transaction is already in progress. Please wait for it to finish.", "error");
    const a = adena();
    if (!a) return toast("Adena wallet not found.", "error");
    pending = true;
    toast(name + ": waiting for approval in Adena…", "info");
    try {
      const res = await a.DoContract({
        messages: [{
          type: "/vm.m_call",
          value: { caller: address, func: func, send: send || "", pkg_path: REALM, args: args || [] }
        }],
        gasFee: GAS_FEE,
        gasWanted: GAS_WANTED
      });
      if (res && res.code !== undefined && res.code !== 0) {
        throw new Error(res.message || "transaction rejected");
      }
      const hash = pick(res, "hash");
      toast(name + " submitted. Refreshing…", "ok", hash ? String(hash) : null);
      // The chain needs a few seconds to include the tx and for Render to
      // reflect it, so reload twice with a gap instead of once.
      await new Promise((r) => setTimeout(r, 6000));
      if (window.guildReload) await window.guildReload();
      await new Promise((r) => setTimeout(r, 4000));
      if (window.guildReload) await window.guildReload();
      toast(name + " done.", "ok", hash ? String(hash) : null);
    } catch (err) {
      // Show Adena's exact message. When the user cancels in Adena, that
      // rejection message is what appears here, not a generic failure.
      toast(name + " failed: " + (err.message || err), "error");
    } finally {
      pending = false;
    }
  }

  btn.addEventListener("click", () => (address ? setAddress(null) : connect()));

  window.guildWallet = {
    get address() { return address; },
    onChange(fn) { listeners.push(fn); },
    tx: tx,
    toast: toast
  };

  // Restore an existing connection without a prompt, if Adena already trusts the site.
  const a = adena();
  if (a) {
    a.GetAccount().then((res) => {
      const addr = pick(res, "address");
      if (addr) setAddress(addr);
    }).catch(() => {});
  }
})();
