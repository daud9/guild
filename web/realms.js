// Realm selection: guild3 is production and stays the default. guild4 is an
// opt-in preview of the next realm version, available before it is deployed.
// config.js remains the source of the production realm path; this file only
// resolves which realm the app uses right now and wires the header selector.
// Nothing here changes guild3, deploys anything, or moves funds.
(function () {
  "use strict";
  var cfg = window.GUILD_CONFIG || {};
  var PRODUCTION_ID = "guild3";
  var REALMS = {
    guild3: {
      id: "guild3",
      label: "guild3 (production)",
      path: cfg.realmPath || "gno.land/r/nym-sheik001/guild3",
      explorerUrl: cfg.explorerUrl || "https://onyx.testnets.gno.land/r/nym-sheik001/guild3",
      preview: false
    },
    guild4: {
      id: "guild4",
      label: "guild4 (preview)",
      path: "gno.land/r/nym-sheik001/guild4",
      explorerUrl: "https://onyx.testnets.gno.land/r/nym-sheik001/guild4",
      preview: true
    }
  };

  function paramRealm() {
    try {
      var q = new URLSearchParams(window.location.search).get("realm");
      return q && REALMS[q] ? q : null;
    } catch (e) { return null; }
  }
  function storedRealm() {
    try {
      var v = window.localStorage.getItem("guild.realm");
      return v && REALMS[v] ? v : null;
    } catch (e) { return null; }
  }

  // Precedence: ?realm= query parameter (deep link) > stored choice > production default.
  // An unknown value in either place is ignored, so a bad link or stale
  // storage can never point the app at a realm that does not exist here.
  var activeId = paramRealm() || storedRealm() || PRODUCTION_ID;
  var active = REALMS[activeId];
  window.GUILD_REALM = {
    id: active.id,
    path: active.path,
    explorerUrl: active.explorerUrl,
    preview: active.preview,
    productionId: PRODUCTION_ID
  };

  // Persist the choice and reload: wallet.js and app.js both read the realm
  // once at load time, so a reload is what makes the switch apply to every
  // call (Render, Propose, Vote, Execute, bounties, membership). The wallet
  // connection restores itself after reload.
  function setRealm(id) {
    if (!REALMS[id]) return;
    try { window.localStorage.setItem("guild.realm", id); } catch (e) { /* storage unavailable: selection still applies for this visit */ }
    var url = new URL(window.location.href);
    if (id === PRODUCTION_ID) url.searchParams.delete("realm");
    else url.searchParams.set("realm", id);
    window.history.replaceState(null, "", url.toString());
    window.location.reload();
  }
  window.guildSetRealm = setRealm;

  // Wire the header selector (static HTML in app.html). This script runs at
  // the end of <body>, so the element already exists.
  var select = document.getElementById("realm-select");
  if (select) {
    select.value = activeId;
    select.addEventListener("change", function () { setRealm(select.value); });
  }
})();
