import { SECURITY_QUESTIONS } from "../services/adminSecurity.js";

export const renderLoginHtml = (fr: boolean): string => {
  const t = fr
    ? {
        title: "Zatyshok · Admin",
        heading: "Administration",
        username: "Utilisateur ou email",
        password: "Mot de passe",
        submit: "Se connecter",
        errorInvalid: "Identifiants invalides.",
        errorRate: "Trop de tentatives. Réessaie dans 15 minutes.",
        errorMissing: "Remplis tous les champs.",
        errorServer: "Erreur serveur. Réessaie.",
        hint: "Utilise les mêmes identifiants que l'application.",
        setupTitle: "Configure tes questions de sécurité",
        setupHint: "Réponds aux 10 questions. Deux seront tirées au sort à chaque connexion.",
        setupSubmit: "Enregistrer",
        verifyTitle: "Questions de sécurité",
        verifySubmit: "Vérifier",
        back: "Retour",
        errorInvalidAnswer: "Réponses incorrectes.",
        errorExpired: "Session expirée. Recommence.",
      }
    : {
        title: "Zatyshok · Admin",
        heading: "Administration",
        username: "Username or email",
        password: "Password",
        submit: "Sign in",
        errorInvalid: "Invalid credentials.",
        errorRate: "Too many attempts. Try again in 15 minutes.",
        errorMissing: "Please fill in all fields.",
        errorServer: "Server error. Please retry.",
        hint: "Use the same credentials as the application.",
        setupTitle: "Set up your security questions",
        setupHint: "Answer the 10 questions. Two will be picked at random on each login.",
        setupSubmit: "Save",
        verifyTitle: "Security questions",
        verifySubmit: "Verify",
        back: "Back",
        errorInvalidAnswer: "Incorrect answers.",
        errorExpired: "Session expired. Please start over.",
      };

  const questions = SECURITY_QUESTIONS.map((q) => ({
    key: q.key,
    text: fr ? q.fr : q.en,
  }));

  return `<!DOCTYPE html>
<html lang="${fr ? "fr" : "en"}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${t.title}</title>
  <link rel="icon" type="image/png" href="/uploads/icon.png">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Quicksand:wght@400;500;600;700&display=swap">
  <style>
    :root { --bg: #0a0a0f; --card: #14141f; --text: #e0e0e0; --muted: #7a7a8e; --accent: #f5c518; --shadow-dark: #000000; --shadow-light: #1e1e2e; }
    * { box-sizing: border-box; }
    body { font-family: 'Quicksand', sans-serif; background-color: var(--bg); display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; color: var(--text); padding: 20px; }
    .card { background: var(--card); padding: 40px; border-radius: 24px; box-shadow: 0 0 30px rgba(245,197,24,0.08), 8px 8px 16px var(--shadow-dark); text-align: center; max-width: 460px; width: 100%; border: 1px solid #1e1e2e; }
    img.logo { width: 64px; height: 64px; border-radius: 16px; margin-bottom: 20px; box-shadow: 0 0 20px rgba(245,197,24,0.15); }
    h1 { color: var(--accent); margin: 0 0 8px; font-size: 1.6rem; font-weight: 700; }
    p.hint { opacity: 0.6; font-size: 0.85rem; margin: 0 0 20px; }
    label { display: block; text-align: left; font-weight: 600; font-size: 0.85rem; margin: 14px 0 6px; color: var(--muted); }
    input { width: 100%; padding: 12px 16px; border: 1px solid #2a2a3e; border-radius: 12px; background: #0d0d14; color: var(--text); font-family: inherit; font-size: 1rem; outline: none; transition: border-color 0.2s; }
    input:focus { border-color: var(--accent); }
    button { margin-top: 24px; width: 100%; padding: 13px; border: none; border-radius: 12px; background: var(--accent); color: #0a0a0f; font-family: inherit; font-weight: 700; font-size: 1rem; cursor: pointer; transition: transform 0.2s, filter 0.2s; }
    button:hover { transform: translateY(-2px); filter: brightness(1.1); }
    button.linklike { background: transparent; color: var(--muted); font-size: 0.8rem; margin-top: 10px; padding: 6px; }
    button.linklike:hover { color: var(--accent); transform: none; filter: none; }
    #error { color: #e74c3c; font-size: 0.9rem; min-height: 1.2em; margin-top: 14px; font-weight: 600; }
    #security { text-align: left; }
    #security h2 { color: var(--accent); font-size: 1.15rem; margin: 0 0 4px; }
    #security .qhint { opacity: 0.6; font-size: 0.82rem; margin: 0 0 14px; }
    @media (max-width: 480px) {
      body { padding: 12px; }
      .card { padding: 28px 20px; border-radius: 18px; }
      h1 { font-size: 1.4rem; }
    }
  </style>
</head>
<body>
  <div class="card">
    <img src="/uploads/icon.png" alt="Zatyshok" class="logo">
    <h1>${t.heading}</h1>
    <p class="hint">${t.hint}</p>
    <form id="form">
      <label for="username">${t.username}</label>
      <input id="username" name="username" autocomplete="username" required>
      <label for="password">${t.password}</label>
      <input id="password" name="password" type="password" autocomplete="current-password" required>
      <button type="submit">${t.submit}</button>
    </form>
    <div id="security" style="display:none"></div>
    <div id="error"></div>
  </div>
  <script>
    var ALL_QUESTIONS = ${JSON.stringify(questions)};
    var MESSAGES = {
      invalid: ${JSON.stringify(t.errorInvalid)},
      rate_limited: ${JSON.stringify(t.errorRate)},
      missing: ${JSON.stringify(t.errorMissing)},
      server: ${JSON.stringify(t.errorServer)}
    };
    var SEC_MESSAGES = {
      invalid: ${JSON.stringify(t.errorInvalidAnswer)},
      expired: ${JSON.stringify(t.errorExpired)},
      rate_limited: ${JSON.stringify(t.errorRate)},
      missing: ${JSON.stringify(t.errorMissing)},
      server: ${JSON.stringify(t.errorServer)}
    };
    var BACK = ${JSON.stringify(t.back)};
    var SETUP_TITLE = ${JSON.stringify(t.setupTitle)};
    var SETUP_HINT = ${JSON.stringify(t.setupHint)};
    var SETUP_SUBMIT = ${JSON.stringify(t.setupSubmit)};
    var VERIFY_TITLE = ${JSON.stringify(t.verifyTitle)};
    var VERIFY_SUBMIT = ${JSON.stringify(t.verifySubmit)};

    var errorEl = document.getElementById('error');
    var form = document.getElementById('form');
    var sec = document.getElementById('security');

    var buildFields = function (qs) {
      var html = '';
      for (var i = 0; i < qs.length; i++) {
        html += '<label for="sq_' + qs[i].key + '">' + qs[i].text + '</label>' +
          '<input id="sq_' + qs[i].key + '" data-key="' + qs[i].key + '" autocomplete="off">';
      }
      return html;
    };

    var showSecurity = function (mode, qs) {
      form.style.display = 'none';
      sec.style.display = 'block';
      errorEl.textContent = '';
      var title = mode === 'setup' ? SETUP_TITLE : VERIFY_TITLE;
      var hint = mode === 'setup' ? SETUP_HINT : '';
      var submit = mode === 'setup' ? SETUP_SUBMIT : VERIFY_SUBMIT;
      sec.innerHTML = '<h2>' + title + '</h2>' +
        (hint ? '<p class="qhint">' + hint + '</p>' : '') +
        buildFields(qs) +
        '<button type="button" id="secSubmit">' + submit + '</button>' +
        '<button type="button" id="secBack" class="linklike">' + BACK + '</button>';

      document.getElementById('secSubmit').addEventListener('click', function () {
        var answers = [];
        var missing = false;
        for (var i = 0; i < qs.length; i++) {
          var el = document.getElementById('sq_' + qs[i].key);
          var val = (el.value || '').trim();
          if (!val) missing = true;
          answers.push({ key: qs[i].key, answer: val });
        }
        if (missing) { errorEl.textContent = SEC_MESSAGES.missing; return; }
        var url = mode === 'setup' ? '/admin/security/setup' : '/admin/security/verify';
        fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ answers: answers })
        }).then(function (r) { return r.json(); }).then(function (data) {
          if (r_ok(data)) { window.location.href = '/admin'; }
          else { errorEl.textContent = SEC_MESSAGES[data.error] || SEC_MESSAGES.server; }
        }).catch(function () { errorEl.textContent = SEC_MESSAGES.server; });
      });

      document.getElementById('secBack').addEventListener('click', function () {
        sec.style.display = 'none';
        form.style.display = 'block';
        errorEl.textContent = '';
      });
    };

    var r_ok = function (data) { return data && data.ok === true; };

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      errorEl.textContent = '';
      var body = {
        username: document.getElementById('username').value.trim(),
        password: document.getElementById('password').value
      };
      fetch('/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      }).then(function (r) { return r.json(); }).then(function (data) {
        if (data.requiresSetup) { showSecurity('setup', ALL_QUESTIONS); }
        else if (data.requiresQuestions && data.questions) {
          showSecurity('verify', data.questions.map(function (q) { return { key: q.key, text: ${JSON.stringify(fr)} ? q.fr : q.en }; }));
        }
        else { errorEl.textContent = MESSAGES[data.error] || MESSAGES.server; }
      }).catch(function () { errorEl.textContent = MESSAGES.server; });
    });
  </script>
</body>
</html>`;
};

export const renderDashboardHtml = (fr: boolean): string => {
  const t = fr
    ? {
        title: "Zatyshok · Administration",
        menu: "Menu",
        logout: "Déconnexion",
        refresh: "Actualiser",
        checkRelease: "Vérifier la release",
        users: "Utilisateurs",
        approved: "Approuvés",
        pending: "En attente",
        admins: "Admins",
        active7: "Actifs (7 j)",
        active30: "Actifs (30 j)",
        updates7: "Mises à jour (7 j)",
        logins7: "Connexions (7 j)",
        release: "Dernière release",
        notified: "Notifiée",
        adoption: "Adoption",
        system: "Système",
        uptime: "Uptime",
        dbSize: "Taille base",
        versions: "Versions",
        tabUsers: "Comptes",
        tabUpdates: "Mises à jour",
        tabLogins: "Connexions",
        tabContacts: "Contacts",
        tabAudit: "Audit",
        tabSystem: "Système",
        contactTotal: "Messages reçus",
        contactUnread: "Non lus",
        contactRead: "Lus",
        contactNew: "nouveau",
        contactReadBadge: "lu",
        contactEmptySubject: "(sans sujet)",
        contactOpen: "Lire",
        contactMarkRead: "Marquer lu",
        contactDelete: "Supprimer",
        contactReadAll: "Tout marquer lu",
        contactModalTitle: "Message de contact",
        contactClose: "Fermer",
        contactPreviewHint: "Clique sur un message pour l'afficher et le marquer comme lu.",
        cName: "Nom",
        cSubject: "Sujet",
        cStatus: "Statut",
        confirmDeleteContact: "Supprimer définitivement ce message ?",
        prev: "Onglet précédent",
        next: "Onglet suivant",
        cUser: "Utilisateur",
        cEmail: "Email",
        cTheme: "Thème",
        cVersion: "Version",
        cLastLogin: "Dernière connexion",
        cLastSeen: "Dernière activité",
        cCreated: "Inscrit le",
        cActions: "Actions",
        cFrom: "De",
        cTo: "Vers",
        cDate: "Date",
        cIp: "IP",
        cActor: "Acteur",
        cAction: "Action",
        cTarget: "Cible",
        approve: "Approuver",
        revoke: "Révoquer",
        demote: "Rétrograder",
        confirmApprove: "Approuver ce compte ?",
        confirmRevoke: "Révoquer l'accès de ce compte ?",
        confirmDemote: "Retirer les droits admin de ce compte ?",
        confirmCheck: "Interroger GitHub pour la dernière release ?",
        none: "Aucune donnée",
        badgeAdmin: "admin",
        badgePending: "en attente",
        badgeApproved: "actif",
        badgeNone: "jamais vu",
        loading: "Chargement…",
        errorLoad: "Erreur de chargement des données.",
        justNow: "à l'instant",
        chartEmpty: "Pas de données à afficher",
      }
    : {
        title: "Zatyshok · Administration",
        menu: "Menu",
        logout: "Sign out",
        refresh: "Refresh",
        checkRelease: "Check release",
        users: "Users",
        approved: "Approved",
        pending: "Pending",
        admins: "Admins",
        active7: "Active (7d)",
        active30: "Active (30d)",
        updates7: "Updates (7d)",
        logins7: "Logins (7d)",
        release: "Latest release",
        notified: "Notified",
        adoption: "Adoption",
        system: "System",
        uptime: "Uptime",
        dbSize: "DB size",
        versions: "Versions",
        tabUsers: "Accounts",
        tabUpdates: "Updates",
        tabLogins: "Logins",
        tabContacts: "Contacts",
        tabAudit: "Audit",
        tabSystem: "System",
        contactTotal: "Messages received",
        contactUnread: "Unread",
        contactRead: "Read",
        contactNew: "new",
        contactReadBadge: "read",
        contactEmptySubject: "(no subject)",
        contactOpen: "Read",
        contactMarkRead: "Mark read",
        contactDelete: "Delete",
        contactReadAll: "Mark all read",
        contactModalTitle: "Contact message",
        contactClose: "Close",
        contactPreviewHint: "Click a message to open it and mark it as read.",
        cName: "Name",
        cSubject: "Subject",
        cStatus: "Status",
        confirmDeleteContact: "Permanently delete this message?",
        prev: "Previous tab",
        next: "Next tab",
        cUser: "User",
        cEmail: "Email",
        cTheme: "Theme",
        cVersion: "Version",
        cLastLogin: "Last login",
        cLastSeen: "Last seen",
        cCreated: "Signed up",
        cActions: "Actions",
        cFrom: "From",
        cTo: "To",
        cDate: "Date",
        cIp: "IP",
        cActor: "Actor",
        cAction: "Action",
        cTarget: "Target",
        approve: "Approve",
        revoke: "Revoke",
        demote: "Demote",
        confirmApprove: "Approve this account?",
        confirmRevoke: "Revoke this account's access?",
        confirmDemote: "Remove admin rights from this account?",
        confirmCheck: "Query GitHub for the latest release?",
        none: "No data",
        badgeAdmin: "admin",
        badgePending: "pending",
        badgeApproved: "active",
        badgeNone: "never seen",
        loading: "Loading…",
        errorLoad: "Failed to load data.",
        justNow: "just now",
        chartEmpty: "No data to display",
      };

  return `<!DOCTYPE html>
<html lang="${fr ? "fr" : "en"}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${t.title}</title>
  <link rel="icon" type="image/png" href="/uploads/icon.png">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Quicksand:wght@400;500;600;700&display=swap">
  <style>
    :root {
      --bg: #0a0a0f; --card: #14141f; --text: #e0e0e0; --muted: #7a7a8e;
      --accent: #f5c518; --shadow-dark: #000000; --shadow-light: #1e1e2e;
      --ok: #2ecc71; --warn: #f5c518; --bad: #e74c3c; --line: #1e1e2e;
    }
    * { box-sizing: border-box; }
    html, body { height: 100%; }
    body { font-family: 'Quicksand', sans-serif; background: var(--bg); color: var(--text); margin: 0; display: flex; flex-direction: column; height: 100vh; overflow: hidden; }
    header { display: flex; align-items: center; gap: 12px; padding: 10px 18px; border-bottom: 1px solid var(--line); flex: 0 0 auto; }
    header img { width: 36px; height: 36px; border-radius: 10px; box-shadow: 0 0 12px rgba(245,197,24,0.15); }
    header h1 { font-size: 1.05rem; color: var(--accent); margin: 0; white-space: nowrap; }
    .btn { border: none; border-radius: 10px; padding: 9px 14px; font-family: inherit; font-weight: 700; font-size: 0.82rem; cursor: pointer; background: var(--accent); color: #0a0a0f; transition: transform 0.2s, filter 0.2s; white-space: nowrap; }
    .btn:hover { transform: translateY(-1px); filter: brightness(1.1); }
    .btn.ghost { background: var(--card); color: var(--text); border: 1px solid #2a2a3e; }
    .btn.small { padding: 5px 10px; font-size: 0.74rem; border-radius: 8px; }
    .btn.danger { background: var(--bad); color: #fff; }
    #status { font-size: 0.78rem; color: var(--muted); font-weight: 600; margin-left: auto; white-space: nowrap; }
    .toolbar-menu { display: flex; align-items: center; gap: 12px; flex: 1 1 auto; min-width: 0; }
    .header-actions { display: flex; gap: 8px; flex: 0 0 auto; }
    .menu-btn { display: none; flex: 0 0 auto; flex-direction: column; gap: 4px; width: 38px; height: 38px; align-items: center; justify-content: center; background: var(--card); border: 1px solid #2a2a3e; border-radius: 9px; cursor: pointer; }
    .menu-btn span { display: block; width: 18px; height: 2px; background: var(--text); border-radius: 2px; }
    .menu-btn:hover { background: #1c1c2b; }

    .tabs { display: flex; align-items: center; gap: 6px; margin: 0 12px; flex: 0 0 auto; }
    .tarrow { border: 1px solid #2a2a3e; background: var(--card); color: var(--text); width: 30px; height: 30px; border-radius: 9px; cursor: pointer; font-size: 1rem; line-height: 1; transition: background 0.2s; }
    .tarrow:hover { background: #1c1c2b; color: var(--accent); }
    .tablist { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; }
    .tablist::-webkit-scrollbar { display: none; }
    .tab { border: 1px solid #2a2a3e; background: var(--card); color: var(--muted); padding: 7px 14px; border-radius: 999px; cursor: pointer; font-family: inherit; font-weight: 600; font-size: 0.8rem; white-space: nowrap; transition: all 0.2s; }
    .tab:hover { color: var(--text); }
    .tab.active { background: var(--accent); color: #0a0a0f; border-color: var(--accent); }

    .stats { display: flex; gap: 10px; padding: 12px 18px 4px; overflow-x: auto; flex: 0 0 auto; scrollbar-width: thin; }
    .stat { background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: 10px 14px; min-width: 130px; flex: 0 0 auto; }
    .stat .label { font-size: 0.68rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); }
    .stat .value { font-size: 1.35rem; font-weight: 700; color: var(--accent); margin-top: 2px; }
    .stat .sub { font-size: 0.72rem; color: var(--muted); }

    main.tabbody { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; gap: 12px; padding: 12px 18px 18px; }
    .chart { flex: 0 0 auto; background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: 14px 16px; max-height: 46%; overflow-y: auto; }
    .chart h2 { margin: 0 0 10px; font-size: 0.9rem; color: var(--accent); }
    .bars { display: flex; flex-direction: column; gap: 7px; }
    .bar-row { display: grid; grid-template-columns: 180px 1fr 52px; gap: 10px; align-items: center; font-size: 0.78rem; }
    .bar-label { color: var(--text); text-align: right; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .bar-track { height: 14px; background: #0d0d14; border-radius: 8px; overflow: hidden; }
    .bar-fill { height: 100%; background: linear-gradient(90deg, #b8910f, var(--accent)); border-radius: 8px; min-width: 2px; transition: width 0.3s; }
    .bar-val { color: var(--muted); font-weight: 600; text-align: left; }
    .empty { color: var(--muted); font-style: italic; padding: 8px 0; }

    .tablewrap { flex: 1 1 auto; min-height: 0; background: var(--card); border: 1px solid var(--line); border-radius: 14px; overflow: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 0.84rem; }
    th { position: sticky; top: 0; background: #191925; text-align: left; color: var(--muted); font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.05em; padding: 8px 10px; border-bottom: 2px solid #2a2a3e; z-index: 1; }
    td { padding: 8px 10px; border-bottom: 1px solid var(--line); vertical-align: middle; }
    tr:last-child td { border-bottom: none; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 0.68rem; font-weight: 700; margin-right: 4px; }
    .badge.ok { background: rgba(46,204,113,0.12); color: var(--ok); }
    .badge.warn { background: rgba(245,197,24,0.12); color: var(--warn); }
    .badge.bad { background: rgba(231,76,60,0.12); color: var(--bad); }
    .badge.neutral { background: #1a1a2e; color: var(--muted); }
    .actions { display: flex; gap: 5px; flex-wrap: nowrap; white-space: nowrap; }
    .muted { color: var(--muted); }
    code { background: #1a1a2e; padding: 1px 6px; border-radius: 5px; font-size: 0.8em; }
    #usersTable th:nth-child(1) { width: 20%; }
    #usersTable th:nth-child(2) { width: 17%; }
    #usersTable th:nth-child(3) { width: 7%; }
    #usersTable th:nth-child(4) { width: 8%; }
    #usersTable th:nth-child(5) { width: 12%; }
    #usersTable th:nth-child(6) { width: 12%; }
    #usersTable th:nth-child(7) { width: 10%; }
    #usersTable th:nth-child(8) { width: 14%; }
    #usersTable td { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    #usersTable td:nth-child(8) { overflow: visible; text-overflow: clip; }
    #contactsTable td:nth-child(3) { max-width: 320px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .linkbtn { background: transparent; border: none; color: var(--accent); font-family: inherit; font-weight: 700; font-size: 0.82rem; cursor: pointer; padding: 0; text-align: left; }
    .linkbtn:hover { text-decoration: underline; }
    .chart-head { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
    .chart-head h2 { margin: 0; }
    .chart-head .spacer { margin-left: auto; }
    .chart-head .hint { font-size: 0.72rem; color: var(--muted); }
    .overlay { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.65); display: flex; align-items: center; justify-content: center; padding: 22px; z-index: 50; }
    .overlay[hidden] { display: none; }
    .modal { background: var(--card); border: 1px solid #2a2a3e; border-radius: 16px; width: min(640px, 100%); max-height: 82vh; display: flex; flex-direction: column; box-shadow: 0 24px 60px rgba(0, 0, 0, 0.5); }
    .modal-head { display: flex; align-items: center; gap: 12px; padding: 14px 18px; border-bottom: 1px solid var(--line); }
    .modal-head h2 { margin: 0; font-size: 1rem; color: var(--accent); }
    .modal-head .btn { margin-left: auto; }
    .modal-meta { padding: 12px 18px; font-size: 0.78rem; color: var(--muted); border-bottom: 1px solid var(--line); line-height: 1.6; }
    .modal-meta strong { color: var(--text); }
    .modal-body { padding: 16px 18px; overflow-y: auto; white-space: pre-wrap; overflow-wrap: anywhere; font-size: 0.9rem; line-height: 1.65; }
    @media (max-width: 760px) {
      header { flex-wrap: wrap; row-gap: 8px; padding: 10px 12px; }
      header img { order: 0; }
      header h1 { order: 0; font-size: 0.95rem; margin-right: auto; }
      .menu-btn { display: flex; order: 1; }
      .toolbar-menu { order: 2; flex-basis: 100%; display: none; flex-direction: column; align-items: stretch; gap: 10px; padding-top: 10px; border-top: 1px solid var(--line); }
      header.menu-open .toolbar-menu { display: flex; }
      .toolbar-menu .tabs { order: 0; margin: 0; }
      #status { order: 1; margin-left: 0; font-size: 0.72rem; }
      .header-actions { order: 2; flex-wrap: wrap; gap: 6px; }
      .header-actions .btn { flex: 1 1 auto; padding: 8px 10px; font-size: 0.76rem; }
      .stats { padding: 10px 12px 4px; }
      .stat { min-width: 112px; padding: 8px 11px; }
      .stat .value { font-size: 1.1rem; }
      main.tabbody { padding: 10px 12px 14px; gap: 10px; }
      .chart { padding: 12px 14px; }
      .bar-row { grid-template-columns: 108px 1fr 40px; gap: 8px; font-size: 0.74rem; }
      .modal-head, .modal-meta, .modal-body { padding-left: 14px; padding-right: 14px; }
      .modal { max-height: 90vh; }
    }
  </style>
</head>
<body>
  <header>
    <img src="/uploads/icon.png" alt="Zatyshok">
    <h1>${t.title}</h1>
    <button id="menuBtn" class="menu-btn" type="button" aria-label="${t.menu}" aria-expanded="false" aria-controls="toolbarMenu">
      <span></span><span></span><span></span>
    </button>
    <div id="toolbarMenu" class="toolbar-menu">
      <nav class="tabs">
        <button class="tarrow" id="tabPrev" title="${t.prev}">‹</button>
        <div class="tablist" id="tablist"></div>
        <button class="tarrow" id="tabNext" title="${t.next}">›</button>
      </nav>
      <span id="status"></span>
      <div class="header-actions">
        <button class="btn ghost" id="refreshBtn">${t.refresh}</button>
        <button class="btn ghost" id="checkReleaseBtn">${t.checkRelease}</button>
        <button class="btn" id="logoutBtn">${t.logout}</button>
      </div>
    </div>
  </header>

  <div class="stats" id="stats"></div>

  <main class="tabbody">
    <div class="chart" id="chart"></div>
    <div class="tablewrap" id="tablewrap"></div>
  </main>

  <div class="overlay" id="contactModal" hidden>
    <div class="modal" role="dialog" aria-modal="true" aria-labelledby="contactModalTitle">
      <div class="modal-head">
        <h2 id="contactModalTitle">${t.contactModalTitle}</h2>
        <button class="btn ghost small" id="contactModalClose">${t.contactClose}</button>
      </div>
      <div class="modal-meta" id="contactModalMeta"></div>
      <div class="modal-body" id="contactModalBody"></div>
    </div>
  </div>

  <script>
    var T = ${JSON.stringify(t)};
    var LANG = ${JSON.stringify(fr ? "fr-FR" : "en-GB")};
    var ME = null;
    var state = { ov: null, users: [], activity: null, contacts: { messages: [], counts: { total: 0, unread: 0 } }, tab: 0 };
    var TABS = [
      { id: "users", label: T.tabUsers },
      { id: "updates", label: T.tabUpdates },
      { id: "logins", label: T.tabLogins },
      { id: "contacts", label: T.tabContacts },
      { id: "audit", label: T.tabAudit },
      { id: "system", label: T.tabSystem }
    ];

    var esc = function (value) {
      return String(value === null || value === undefined || value === "" ? "—" : value)
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    };
    var fmtDate = function (value) {
      if (!value) return "—";
      var d = new Date(String(value).replace(" ", "T"));
      if (isNaN(d.getTime())) return esc(value);
      return d.toLocaleString(LANG, { dateStyle: "short", timeStyle: "short" });
    };
    var fmtDuration = function (seconds) {
      var d = Math.floor(seconds / 86400), h = Math.floor((seconds % 86400) / 3600), m = Math.floor((seconds % 3600) / 60);
      if (d > 0) return d + "d " + h + "h";
      if (h > 0) return h + "h " + m + "m";
      return m + "m";
    };
    var fmtBytes = function (bytes) {
      if (bytes > 1048576) return (bytes / 1048576).toFixed(1) + " MB";
      if (bytes > 1024) return (bytes / 1024).toFixed(1) + " KB";
      return bytes + " B";
    };
    var j = async function (url, options) {
      var res = await fetch(url, options);
      if (res.status === 401) { window.location.href = "/admin/login"; throw new Error("unauthorized"); }
      if (!res.ok) throw new Error("request failed");
      return res.json();
    };
    var emptyRow = function (cols) { return '<tr><td colspan="' + cols + '" class="empty">' + T.none + '</td></tr>'; };

    var bars = function (items) {
      if (!items || !items.length) return '<div class="empty">' + T.chartEmpty + '</div>';
      var max = 0;
      items.forEach(function (it) { if (Number(it.value) > max) max = Number(it.value); });
      if (max <= 0) max = 1;
      return '<div class="bars">' + items.map(function (it) {
        var pct = (Number(it.value) / max * 100).toFixed(1);
        return '<div class="bar-row"><div class="bar-label" title="' + esc(it.label) + '">' + esc(it.label) + '</div>' +
          '<div class="bar-track"><div class="bar-fill" style="width:' + pct + '%"></div></div>' +
          '<div class="bar-val">' + Number(it.value) + '</div></div>';
      }).join('') + '</div>';
    };

    var renderTabs = function () {
      document.getElementById("tablist").innerHTML = TABS.map(function (tb, i) {
        return '<button class="tab' + (i === state.tab ? " active" : "") + '" data-i="' + i + '">' + tb.label + '</button>';
      }).join('');
      var active = document.querySelector(".tab.active");
      if (active && active.scrollIntoView) {
        active.scrollIntoView({ block: "nearest", inline: "center" });
      }
    };
    var setTab = function (i) {
      state.tab = ((i % TABS.length) + TABS.length) % TABS.length;
      renderTabs();
      renderBody();
    };

    var renderStats = function (ov) {
      var release = ov.release ? ov.release.version : "—";
      var stat = function (label, value, sub) {
        return '<div class="stat"><div class="label">' + esc(label) + '</div><div class="value">' + esc(value) + '</div>' +
          (sub ? '<div class="sub">' + esc(sub) + '</div>' : '') + '</div>';
      };
      document.getElementById("stats").innerHTML =
        stat(T.users, ov.users.total) +
        stat(T.approved, ov.users.approved) +
        stat(T.pending, ov.users.pending) +
        stat(T.active7, ov.users.active7d) +
        stat(T.active30, ov.users.active30d) +
        stat(T.logins7, ov.logins7d) +
        stat(T.updates7, ov.updates.last7d) +
        stat(T.contactUnread, ov.contacts.unread, T.contactTotal + " : " + ov.contacts.total) +
        stat(T.release, release, ov.adoption.base ? T.adoption + " : " + ov.adoption.pct + "%" : "");
    };

    var renderBody = function () {
      var ov = state.ov;
      var chartEl = document.getElementById("chart");
      var tableEl = document.getElementById("tablewrap");
      if (!ov) { chartEl.innerHTML = '<div class="empty">' + T.loading + '</div>'; tableEl.innerHTML = ''; return; }

      var id = TABS[state.tab].id;

      if (id === "users") {
        var statusItems = [
          { label: T.approved, value: ov.users.approved },
          { label: T.pending, value: ov.users.pending },
          { label: T.admins, value: ov.users.admins }
        ];
        chartEl.innerHTML = '<h2>' + T.tabUsers + '</h2>' + bars(statusItems);
        renderUsers(state.users);
      } else if (id === "updates") {
        chartEl.innerHTML = '<h2>' + T.tabUpdates + '</h2>' + bars(ov.charts.updateSeries);
        renderUpdates(state.activity ? state.activity.updates : []);
      } else if (id === "logins") {
        chartEl.innerHTML = '<h2>' + T.tabLogins + '</h2>' + bars(ov.charts.loginSeries);
        renderLogins(state.activity ? state.activity.logins : []);
      } else if (id === "contacts") {
        var contactItems = [
          { label: T.contactUnread, value: state.contacts.counts.unread },
          { label: T.contactRead, value: Math.max(0, state.contacts.counts.total - state.contacts.counts.unread) }
        ];
        chartEl.innerHTML = '<div class="chart-head"><h2>' + T.tabContacts + '</h2>' +
          '<span class="hint">' + esc(T.contactPreviewHint) + '</span>' +
          '<button class="btn ghost small spacer" data-contact-read-all="1">' + T.contactReadAll + '</button></div>' +
          bars(contactItems);
        renderContacts(state.contacts.messages);
      } else if (id === "audit") {
        chartEl.innerHTML = '<h2>' + T.tabAudit + '</h2>' + bars(ov.charts.auditActions);
        renderAudit(state.activity ? state.activity.audit : []);
      } else if (id === "system") {
        var sys = ov.system;
        var sysItems = sys.tables.map(function (row) { return { label: row.name, value: row.count }; });
        var versionChips = (ov.versions || []).map(function (r) {
          return '<span class="badge neutral">' + esc(r.version) + ' · ' + r.count + '</span>';
        }).join(' ');
        chartEl.innerHTML = '<h2>' + T.system + '</h2>' + bars(sysItems) +
          '<div style="margin-top:10px"><span class="muted" style="font-size:0.72rem">' + T.versions + '</span> ' + (versionChips || '<span class="muted">—</span>') + '</div>' +
          '<div class="muted" style="font-size:0.74rem;margin-top:8px">' + T.uptime + ' ' + fmtDuration(sys.uptimeSeconds) + ' · ' + T.dbSize + ' ' + fmtBytes(sys.dbBytes) + '</div>';
        renderSystem(sys);
      }
    };

    var renderUsers = function (rows) {
      var html = '<table id="usersTable"><thead><tr>' +
        '<th>' + T.cUser + '</th><th>' + T.cEmail + '</th><th>' + T.cTheme + '</th>' +
        '<th>' + T.cVersion + '</th><th>' + T.cLastLogin + '</th><th>' + T.cLastSeen + '</th>' +
        '<th>' + T.cCreated + '</th><th>' + T.cActions + '</th></tr></thead><tbody>';
      if (!rows.length) { html += emptyRow(8); }
      else {
        html += rows.map(function (u) {
          var badges = (u.is_admin == 1 ? '<span class="badge ok">' + T.badgeAdmin + '</span>' : '') +
            (u.isApproved == 1 ? '<span class="badge neutral">' + T.badgeApproved + '</span>' : '<span class="badge warn">' + T.badgePending + '</span>');
          var actions = [];
          if (u.isApproved != 1) actions.push(btn(u.id, "approve", T.approve, ""));
          else actions.push(btn(u.id, "revoke", T.revoke, "danger"));
          if (u.is_admin == 1 && u.id !== ME.id) actions.push(btn(u.id, "demote", T.demote, "ghost"));
          return '<tr>' +
            '<td title="' + esc(u.username) + '"><strong>' + esc(u.username) + '</strong><br>' + badges + '</td>' +
            '<td title="' + esc(u.email) + '">' + esc(u.email) + '</td>' +
            '<td>' + esc(u.role) + '</td>' +
            '<td>' + (u.app_version ? esc(u.app_version) : '<span class="muted">' + T.badgeNone + '</span>') + '</td>' +
            '<td>' + fmtDate(u.last_login_at) + '</td>' +
            '<td>' + fmtDate(u.last_seen_at) + '</td>' +
            '<td>' + fmtDate(u.created_at) + '</td>' +
            '<td><div class="actions">' + actions.join('') + '</div></td></tr>';
        }).join('');
      }
      html += '</tbody></table>';
      document.getElementById("tablewrap").innerHTML = html;
    };

    var btn = function (id, action, label, variant) {
      return '<button class="btn small ' + variant + '" data-id="' + id + '" data-action="' + action + '">' + esc(label) + '</button>';
    };
    var CONFIRMS = { approve: T.confirmApprove, revoke: T.confirmRevoke, demote: T.confirmDemote };

    var renderUpdates = function (rows) {
      var html = '<table><thead><tr><th>' + T.cUser + '</th><th>' + T.cFrom + '</th><th>' + T.cTo + '</th><th>' + T.cDate + '</th></tr></thead><tbody>';
      if (!rows.length) html += emptyRow(4);
      else html += rows.map(function (r) {
        return '<tr><td><strong>' + esc(r.username) + '</strong></td><td>' + esc(r.from_version || "—") + '</td><td>' + esc(r.to_version) + '</td><td>' + fmtDate(r.created_at) + '</td></tr>';
      }).join('');
      html += '</tbody></table>';
      document.getElementById("tablewrap").innerHTML = html;
    };
    var renderLogins = function (rows) {
      var html = '<table><thead><tr><th>' + T.cUser + '</th><th>' + T.cIp + '</th><th>' + T.cVersion + '</th><th>' + T.cDate + '</th></tr></thead><tbody>';
      if (!rows.length) html += emptyRow(4);
      else html += rows.map(function (r) {
        return '<tr><td><strong>' + esc(r.username) + '</strong></td><td>' + esc(r.ip || "—") + '</td><td>' + esc(r.app_version || "—") + '</td><td>' + fmtDate(r.created_at) + '</td></tr>';
      }).join('');
      html += '</tbody></table>';
      document.getElementById("tablewrap").innerHTML = html;
    };
    var renderAudit = function (rows) {
      var html = '<table><thead><tr><th>' + T.cActor + '</th><th>' + T.cAction + '</th><th>' + T.cTarget + '</th><th>' + T.cDate + '</th></tr></thead><tbody>';
      if (!rows.length) html += emptyRow(4);
      else html += rows.map(function (r) {
        return '<tr><td>' + esc(r.actor || "—") + '</td><td><code>' + esc(r.action) + '</code></td><td>' + esc(r.target || "—") + '</td><td>' + fmtDate(r.created_at) + '</td></tr>';
      }).join('');
      html += '</tbody></table>';
      document.getElementById("tablewrap").innerHTML = html;
    };
    var renderSystem = function (sys) {
      var html = '<table><thead><tr><th>Table</th><th>' + T.users + '</th></tr></thead><tbody>';
      if (!sys.tables.length) html += emptyRow(2);
      else html += sys.tables.map(function (row) {
        return '<tr><td><code>' + esc(row.name) + '</code></td><td>' + esc(row.count) + '</td></tr>';
      }).join('');
      html += '</tbody></table>';
      document.getElementById("tablewrap").innerHTML = html;
    };

    var renderContacts = function (rows) {
      var html = '<table id="contactsTable"><thead><tr><th>' + T.cName + '</th><th>' + T.cEmail + '</th>' +
        '<th>' + T.cSubject + '</th><th>' + T.cStatus + '</th><th>' + T.cDate + '</th><th>' + T.cActions + '</th></tr></thead><tbody>';
      if (!rows.length) html += emptyRow(6);
      else html += rows.map(function (m) {
        var status = m.status === "new"
          ? '<span class="badge warn">' + T.contactNew + '</span>'
          : '<span class="badge ok">' + T.contactReadBadge + '</span>';
        var subject = m.subject || T.contactEmptySubject;
        var actions = '<button class="btn small ghost" data-contact-open="' + m.id + '">' + T.contactOpen + '</button>';
        if (m.status === "new") actions += '<button class="btn small" data-contact-read="' + m.id + '">' + T.contactMarkRead + '</button>';
        actions += '<button class="btn small danger" data-contact-delete="' + m.id + '">' + T.contactDelete + '</button>';
        return '<tr>' +
          '<td><strong>' + esc(m.name) + '</strong></td>' +
          '<td>' + esc(m.email) + '</td>' +
          '<td><button class="linkbtn" data-contact-open="' + m.id + '">' + esc(subject) + '</button></td>' +
          '<td>' + status + '</td>' +
          '<td>' + fmtDate(m.created_at) + '</td>' +
          '<td><div class="actions">' + actions + '</div></td></tr>';
      }).join('');
      html += '</tbody></table>';
      document.getElementById("tablewrap").innerHTML = html;
    };

    var openContact = function (id) {
      var msg = null;
      for (var i = 0; i < state.contacts.messages.length; i++) {
        if (String(state.contacts.messages[i].id) === String(id)) { msg = state.contacts.messages[i]; break; }
      }
      if (!msg) return;
      document.getElementById("contactModalMeta").innerHTML =
        '<strong>' + esc(msg.name) + '</strong> · ' + esc(msg.email) +
        '<br>' + fmtDate(msg.created_at) + (msg.ip ? ' · ' + esc(msg.ip) : '');
      document.getElementById("contactModalBody").textContent = msg.message;
      document.getElementById("contactModal").hidden = false;
      if (msg.status === "new") {
        j("/admin/api/contacts/" + msg.id + "/read", { method: "POST" }).then(load).catch(function () {});
      }
    };

    var closeContact = function () {
      document.getElementById("contactModal").hidden = true;
    };

    var load = async function () {
      try {
        var res = await Promise.all([
          j("/admin/api/overview"),
          j("/admin/api/users"),
          j("/admin/api/activity"),
          j("/admin/api/contacts")
        ]);
        state.ov = res[0];
        state.users = res[1];
        state.activity = res[2];
        state.contacts = res[3];
        ME = state.ov.me;
        renderStats(state.ov);
        renderBody();
        document.getElementById("status").textContent = new Date().toLocaleTimeString(LANG);
      } catch (err) {
        if (err.message !== "unauthorized") document.getElementById("status").textContent = T.errorLoad;
      }
    };

    document.getElementById("tabPrev").addEventListener("click", function () { setTab(state.tab - 1); });
    document.getElementById("tabNext").addEventListener("click", function () { setTab(state.tab + 1); });
    document.getElementById("tablist").addEventListener("click", function (e) {
      var b = e.target.closest(".tab");
      if (b) setTab(Number(b.getAttribute("data-i")));
    });
    document.getElementById("tablewrap").addEventListener("click", function (e) {
      var contactBtn = e.target.closest("[data-contact-open],[data-contact-read],[data-contact-delete]");
      if (contactBtn) {
        if (contactBtn.dataset.contactOpen) { openContact(contactBtn.dataset.contactOpen); return; }
        if (contactBtn.dataset.contactRead) {
          j("/admin/api/contacts/" + contactBtn.dataset.contactRead + "/read", { method: "POST" })
            .then(load).catch(function () { window.alert(T.errorLoad); });
          return;
        }
        if (contactBtn.dataset.contactDelete) {
          if (!window.confirm(T.confirmDeleteContact)) return;
          j("/admin/api/contacts/" + contactBtn.dataset.contactDelete + "/delete", { method: "POST" })
            .then(function () { closeContact(); return load(); })
            .catch(function () { window.alert(T.errorLoad); });
        }
        return;
      }
      var target = e.target.closest("button[data-action]");
      if (!target) return;
      if (!window.confirm(CONFIRMS[target.dataset.action])) return;
      j("/admin/api/users/" + target.dataset.id + "/" + target.dataset.action, { method: "POST" })
        .then(load).catch(function () { window.alert(T.errorLoad); });
    });
    document.getElementById("chart").addEventListener("click", function (e) {
      if (!e.target.closest("[data-contact-read-all]")) return;
      j("/admin/api/contacts/read-all", { method: "POST" })
        .then(load).catch(function () { window.alert(T.errorLoad); });
    });
    document.getElementById("contactModalClose").addEventListener("click", closeContact);
    document.getElementById("contactModal").addEventListener("click", function (e) {
      if (e.target === this) closeContact();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeContact();
    });
    document.getElementById("refreshBtn").addEventListener("click", load);
    document.getElementById("logoutBtn").addEventListener("click", function () {
      j("/admin/logout", { method: "POST" }).catch(function () {}).then(function () { window.location.href = "/admin/login"; });
    });
    document.getElementById("checkReleaseBtn").addEventListener("click", function () {
      if (!window.confirm(T.confirmCheck)) return;
      j("/admin/api/check-release", { method: "POST" }).then(load).catch(function () { window.alert(T.errorLoad); });
    });

    // Menu mobile : le bouton hamburger ouvre/ferme la barre d'outils.
    var toolbar = document.querySelector("header");
    document.getElementById("menuBtn").addEventListener("click", function (event) {
      event.stopPropagation();
      var open = toolbar.classList.toggle("menu-open");
      this.setAttribute("aria-expanded", open ? "true" : "false");
    });
    // Une action dans le menu (onglet ou bouton) le referme.
    toolbar.querySelector(".toolbar-menu").addEventListener("click", function (event) {
      if (event.target.closest(".tab, .btn, .tarrow")) {
        toolbar.classList.remove("menu-open");
        document.getElementById("menuBtn").setAttribute("aria-expanded", "false");
      }
    });

    renderTabs();
    load();
    setInterval(load, 60000);
  </script>
</body>
</html>`;
};
