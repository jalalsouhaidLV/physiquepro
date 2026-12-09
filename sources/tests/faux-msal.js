/* PhysiquePro · faux MSAL (OneDrive) pour les tests : aucune connexion Microsoft n'est tentée.
   Par défaut OneDrive est indisponible. Un test qui pose window.__PP_OD = true avant le chargement reçoit un jeton
   factice : il doit alors répondre lui-même aux appels vers graph.microsoft.com (voir test-grandes-listes.js). */
(function () {
  "use strict";
  class PublicClientApplication {
    constructor(cfg) { this.cfg = cfg; }
    async initialize() {}
    async handleRedirectPromise() { return null; }
    getAllAccounts() { return window.__PP_OD ? [{ username: "prof.test@lycee-verdun.edu.lb" }] : []; }
    getActiveAccount() { return null; }
    setActiveAccount() {}
    async acquireTokenSilent() { if (window.__PP_OD) return { accessToken: "jeton-onedrive-factice" }; throw new Error("OneDrive n'est pas disponible pendant les tests"); }
    async acquireTokenPopup() { throw new Error("OneDrive n'est pas disponible pendant les tests"); }
    async loginPopup() { throw new Error("OneDrive n'est pas disponible pendant les tests"); }
    async acquireTokenRedirect() {} async loginRedirect() {} async logoutRedirect() {} async logoutPopup() {}
  }
  class InteractionRequiredAuthError extends Error {}
  window.msal = { PublicClientApplication, InteractionRequiredAuthError, BrowserAuthError: Error };
})();
