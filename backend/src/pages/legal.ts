import { Request, Response, Router } from "express";
import {
  getLang,
  persistLang,
  persistTheme,
  renderPublicDocument,
  SITE,
  Theme,
} from "./layout.js";

const router = Router();

const UPDATED = "7 décembre 2026";

const legalStyles = `
    body { padding: 40px 20px; }
    .wrap { max-width: 780px; margin: 0 auto; background: var(--card); border: 1px solid var(--line); border-radius: var(--radius); padding: 44px 48px; box-shadow: var(--shadow-tiny); }
    header { border-bottom: 1px solid var(--line); padding-bottom: 18px; margin-bottom: 26px; }
    header h1 { margin: 0; font-size: 1.7rem; color: var(--accent-deep); font-weight: 600; font-family: 'Fraunces', Georgia, serif; }
    header p { margin: 8px 0 0; color: var(--muted); font-size: 0.9rem; }
    h2 { font-size: 1.15rem; margin: 34px 0 10px; color: var(--text); }
    h2:first-of-type { margin-top: 0; }
    p { margin: 10px 0; }
    ul, ol { margin: 10px 0; padding-left: 22px; }
    li { margin: 5px 0; }
    table { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 0.9rem; }
    th, td { border: 1px solid var(--line); padding: 9px 11px; text-align: left; vertical-align: top; }
    th { background: var(--bg-deep); font-weight: 600; }
    code { background: var(--bg-deep); padding: 1px 6px; border-radius: 5px; font-size: 0.9em; }
    a { color: var(--accent-deep); }
    .notice { margin: 0 0 22px; padding: 12px 16px; border-radius: 12px; background: var(--bg-deep); border: 1px solid var(--line); font-size: 0.86rem; color: var(--muted); }
    footer { margin-top: 34px; padding-top: 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 0.85rem; text-align: center; }
    footer a { color: var(--accent-deep); text-decoration: none; }
    @media (max-width: 560px) { .wrap { padding: 28px 22px; } body { padding: 18px 12px; } }
`;

const NOTICE_EN = `<p class="notice">Legal documents are provided in French. The French version is the authoritative one.</p>`;

const shell = (
  title: string,
  body: string,
  lang: "fr" | "en",
  theme: Theme,
): string =>
  renderPublicDocument({
    lang,
    theme,
    title: `${title} · Zatyshok`,
    description: title,
    styles: legalStyles,
    body: `<div class="wrap">
      ${lang === "en" ? NOTICE_EN : ""}
      ${body}
      <footer>Zatyshok · ${SITE.author} · <a href="mailto:${SITE.email}">${SITE.email}</a> · <a href="/legal/privacy">Confidentialité</a> · <a href="/legal/terms">CGU</a> · <a href="/">${lang === "fr" ? "Accueil" : "Home"}</a> · <a href="?lang=${lang === "fr" ? "en" : "fr"}">${lang === "fr" ? "English" : "Français"}</a></footer>
    </div>`,
  });


const privacyBody = `
<header>
  <h1>Politique de confidentialité</h1>
  <p>Dernière mise à jour : ${UPDATED}.</p>
</header>

<h2>1. Responsable du traitement</h2>
<p>Le responsable du traitement des données décrites ci-dessous est :</p>
<ul>
  <li><strong>Éditeur / responsable :</strong> DUPRE Théo — personne physique, à titre personnel</li>
  <li><strong>Contact vie privée :</strong> <a href="mailto:esiah.dev@gmail.com">esiah.dev@gmail.com</a></li>
</ul>
<p>Zatyshok est une application de planification personnelle (calendrier, humeur, budget, notes audio) disponible en application de bureau (Electron) et via une API auto-hébergée. L'application est développée, éditée et hébergée par la même personne, à titre personnel (projet indépendant de toute activité commerciale). Les données sont stockées sur le serveur que l'éditeur exploite lui-même.</p>

<h2>2. Données que nous traitons</h2>
<h2>2.1 Données de compte</h2>
<ul>
  <li>nom d'utilisateur, adresse email, photo de profil ;</li>
  <li>mot de passe haché avec bcrypt (les comptes créés via Google n'ont pas de mot de passe local) ;</li>
  <li>rôle, statut d'approbation, date de création, dernière connexion, dernière activité, version de l'application ;</li>
  <li>jetons d'authentification (JWT) stockés localement sur chaque appareil.</li>
</ul>
<h2>2.2 Contenu que vous créez</h2>
<ul>
  <li>entrées de calendrier (texte, date, moment, catégorie, récurrence) ;</li>
  <li>notes audio et fichiers associés (<code>uploads/audio</code>) ;</li>
  <li>entrées d'humeur ;</li>
  <li>catégories de budget et dépenses ;</li>
  <li>photos de profil (<code>uploads/profiles</code>).</li>
</ul>
<h2>2.3 Données d'usage techniques</h2>
<ul>
  <li>journaux serveur (erreurs, connexions) nécessaires au fonctionnement et à la sécurité ;</li>
  <li>état de synchronisation calendrier (identifiants externes, etags, jetons).</li>
</ul>
<h2>2.4 Messages envoyés via le formulaire de contact</h2>
<ul>
  <li>nom, adresse email, sujet et contenu du message ;</li>
  <li>adresse IP et date d'envoi, uniquement pour prévenir le spam et les abus.</li>
</ul>
<p>Ces messages servent uniquement à répondre à votre demande. Ils ne sont ni revendus, ni utilisés pour de la prospection, et ne créent pas de compte.</p>

<h2>3. Connexions tierces — toutes optionnelles</h2>
<p>Aucune connexion à un service tiers n'est obligatoire pour utiliser Zatyshok. Vous pouvez les activer et les désactiver à tout moment depuis les widgets du tableau de bord ou depuis les réglages du fournisseur concerné.</p>
<table>
  <thead><tr><th>Service</th><th>Données échangées</th><th>Ce que Zatyshok en fait</th><th>Stockage côté Zatyshok</th></tr></thead>
  <tbody>
    <tr><td>Google (connexion + Google Calendar)</td><td>Identité Google (<code>openid</code>, <code>email</code>, <code>profile</code>) et accès au calendrier (<code>https://www.googleapis.com/auth/calendar</code>)</td><td>Vous connecter / créer un compte ; lire et écrire des événements dans le calendrier que vous sélectionnez ; synchronisation bidirectionnelle</td><td>Identifiant Google, jetons d'accès/rafraîchissement, identifiant et nom du calendrier, jeton de synchronisation, identifiant de canal de notification</td></tr>
    <tr><td>Apple / iCloud (CalDAV)</td><td>Identifiant iCloud et mot de passe spécifique à l'application, calendrier sélectionné</td><td>Lire et écrire des événements dans le calendrier iCloud choisi ; synchronisation bidirectionnelle</td><td>Identifiant iCloud, mot de passe spécifique chiffré (AES-256-GCM), URL/nom du calendrier</td></tr>
    <tr><td>Spotify</td><td>État de lecture, titre en cours, commandes de lecture (<code>user-read-playback-state</code>, <code>user-modify-playback-state</code>, <code>user-read-currently-playing</code>, <code>streaming</code>)</td><td>Afficher et contrôler la lecture depuis un widget</td><td>Jetons d'accès/rafraîchissement Spotify</td></tr>
  </tbody>
</table>

<h2>3.1 Google — utilisation limitée</h2>
<p>L'utilisation par Zatyshok des informations reçues des API Google respecte la <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, y compris les exigences d'utilisation limitée (<em>Limited Use</em>) :</p>
<ul>
  <li>les données Google ne servent qu'à fournir les fonctionnalités visibles de connexion et de synchronisation de calendrier ;</li>
  <li>elles ne sont ni vendues, ni utilisées pour la publicité ou le profilage ;</li>
  <li>elles ne sont pas transférées à des tiers, sauf obligation légale ou pour fournir le service à votre demande ;</li>
  <li>les humains ne les consultent pas, sauf accord explicite, nécessité de sécurité ou obligation légale.</li>
</ul>

<h2>3.2 Portée de la synchronisation calendrier</h2>
<p>Seules les entrées de type événement et objectif sont synchronisées. Les notes restent privées et ne quittent jamais Zatyshok. Les événements conservent les heures de début et de fin choisies dans Zatyshok (ou le créneau par défaut de leur moment à défaut d'heure) et sont convertis selon le fuseau configuré (par défaut <code>Europe/Paris</code>). Les récurrences simples (anniversaires, etc.) sont prises en charge ; certaines récurrences complexes peuvent être ignorées.</p>

<h2>3.3 Révocation</h2>
<p>Vous pouvez révoquer un accès :</p>
<ul>
  <li>dans Zatyshok : bouton « Déconnecter » du widget concerné ;</li>
  <li>chez le fournisseur :
    <ul>
      <li>Google : <a href="https://myaccount.google.com/permissions">https://myaccount.google.com/permissions</a></li>
      <li>Apple : modification/suppression du mot de passe spécifique à l'application ;</li>
      <li>Spotify : <a href="https://www.spotify.com/account/apps/">https://www.spotify.com/account/apps/</a></li>
    </ul>
  </li>
</ul>
<p>En cas de révocation, Zatyshok cesse la synchronisation et affiche un état « accès révoqué » jusqu'à reconnexion.</p>

<h2>4. Base légale (RGPD)</h2>
<ul>
  <li><strong>Exécution du contrat :</strong> fourniture du service (compte, calendrier, budget, humeur) et connexions tierces que vous activez.</li>
  <li><strong>Consentement :</strong> activation des intégrations Google, Apple et Spotify, et autorisations OAuth associées.</li>
  <li><strong>Intérêt légitime :</strong> sécurité, prévention des abus, journaux techniques.</li>
  <li><strong>Obligation légale :</strong> conservation de certaines données si la loi l'exige.</li>
</ul>

<h2>5. Cookies et stockage local</h2>
<p>Zatyshok n'utilise pas de cookies publicitaires ni de traceurs tiers. L'application stocke localement sur votre appareil : le jeton de session (JWT), vos préférences et, le cas échéant, des éléments d'interface. La déconnexion supprime le jeton local de l'appareil concerné.</p>

<h2>6. Destinataires et sous-traitants</h2>
<p>Les données peuvent être traitées par :</p>
<ul>
  <li>l'éditeur lui-même, qui héberge et exploite le serveur à titre personnel ;</li>
  <li>le réseau de diffusion / reverse proxy : Cloudflare ;</li>
  <li>les fournisseurs tiers uniquement lorsque vous activez leur intégration (Google, Apple, Spotify).</li>
</ul>
<p>Aucune donnée n'est vendue. Aucun profilage publicitaire n'est réalisé.</p>

<h2>7. Transferts hors Union européenne</h2>
<p>Les intégrations Google, Apple et Spotify peuvent impliquer des transferts vers les États-Unis. Ces transferts reposent sur les garanties prévues par ces fournisseurs (clauses contractuelles types, cadres de conformité applicables). Si vous n'activez pas ces intégrations, aucune donnée ne leur est transmise.</p>

<h2>8. Durée de conservation</h2>
<ul>
  <li>Données de compte et contenu : conservés jusqu'à la suppression du compte ou la suppression manuelle de l'élément.</li>
  <li>Jetons d'intégration : conservés jusqu'à la déconnexion/révocation.</li>
  <li>Messages de contact : 12 mois après le dernier échange, sauf obligation légale.</li>
  <li>Journaux techniques : 30 jours, sauf obligation légale.</li>
  <li>Comptes créés via Google en attente d'approbation admin : conservés jusqu'à approbation ou suppression.</li>
</ul>

<h2>9. Sécurité</h2>
<ul>
  <li>mots de passe hachés avec bcrypt ;</li>
  <li>mots de passe spécifiques Apple chiffrés au repos en AES-256-GCM avec une clé serveur dédiée ;</li>
  <li>communications via HTTPS en production ;</li>
  <li>jetons d'accès stockés côté serveur et jamais exposés au client au-delà du nécessaire ;</li>
  <li>accès administrateur restreint et protégé (double authentification).</li>
</ul>
<p>Aucun système n'étant infaillible, une violation de données serait notifiée aux autorités et aux personnes concernées dans les délais légaux.</p>

<h2>10. Vos droits</h2>
<p>Vous disposez des droits d'accès, de rectification, d'effacement, de limitation, d'opposition et de portabilité. Pour les exercer : <a href="mailto:esiah.dev@gmail.com">esiah.dev@gmail.com</a>.</p>
<p>Vous pouvez introduire une réclamation auprès de la CNIL (<a href="https://www.cnil.fr">https://www.cnil.fr</a>) ou de l'autorité de protection des données compétente.</p>
<p>La suppression du compte peut être demandée à <a href="mailto:esiah.dev@gmail.com">esiah.dev@gmail.com</a> ou effectuée depuis les réglages de l'application.</p>

<h2>11. Mineurs</h2>
<p>Zatyshok convient à tous les âges, y compris aux mineurs. Conformément au RGPD, la création d'un compte par une personne de moins de 15 ans nécessite le consentement du titulaire de l'autorité parentale, qui peut contacter <a href="mailto:esiah.dev@gmail.com">esiah.dev@gmail.com</a> pour toute question ou pour exercer les droits de son enfant.</p>

<h2>12. Modifications</h2>
<p>Cette politique peut être mise à jour. La date de dernière mise à jour est indiquée en tête. En cas de changement substantiel, une information sera affichée dans l'application.</p>
`;

const termsBody = `
<header>
  <h1>Conditions générales d'utilisation</h1>
  <p>Dernière mise à jour : ${UPDATED}.</p>
</header>

<h2>1. Objet</h2>
<p>Les présentes CGU encadrent l'utilisation de Zatyshok, application de planification personnelle (calendrier, humeur, budget, notes) éditée par DUPRE Théo, à titre personnel. L'utilisation vaut acceptation des CGU et de la politique de confidentialité.</p>

<h2>2. Accès au service</h2>
<p>L'accès nécessite un compte. Vous êtes responsable de la confidentialité de vos identifiants et des actions réalisées depuis votre compte. Les comptes créés via Google peuvent être soumis à approbation de l'administrateur.</p>

<h2>3. Services tiers optionnels</h2>
<p>Les connexions à Google, Apple/iCloud et Spotify sont facultatives. En les activant, vous acceptez également les conditions et politiques de ces fournisseurs. Zatyshok agit comme un client de leurs API et ne contrôle ni leur disponibilité, ni leurs modifications, ni leurs éventuelles interruptions.</p>
<p>Vous garantissez disposer des droits nécessaires sur les comptes que vous connectez.</p>

<h2>4. Usage acceptable</h2>
<p>Il est interdit :</p>
<ul>
  <li>d'utiliser le service à des fins illicites ou contraires aux présentes CGU ;</li>
  <li>de tenter d'accéder sans autorisation aux comptes, serveurs ou données d'autrui ;</li>
  <li>de perturber, surcharger ou contourner les mesures de sécurité ;</li>
  <li>d'utiliser le service pour diffuser des contenus illégaux, haineux ou portant atteinte aux droits de tiers ;</li>
  <li>de revendre ou redistribuer le service sans autorisation.</li>
</ul>

<h2>5. Contenu utilisateur</h2>
<p>Vous conservez la propriété de vos contenus (entrées, notes audio, budget, photos). Vous accordez à l'éditeur une licence limitée, non exclusive et strictement nécessaire à l'hébergement, à la sauvegarde et à la synchronisation de ces contenus pour vous fournir le service.</p>
<p>Vous êtes responsable de la licéité des contenus que vous enregistrez.</p>

<h2>6. Disponibilité et maintenance</h2>
<p>Le service est fourni « en l'état ». L'éditeur s'efforce d'en assurer la disponibilité mais ne garantit pas une absence totale d'interruption (maintenance, panne, dépendance à des services tiers, coupure réseau). Les intégrations tierces peuvent être suspendues par leurs fournisseurs.</p>

<h2>7. Limitation de responsabilité</h2>
<p>Dans les limites permises par la loi, l'éditeur ne saurait être responsable des dommages indirects, pertes de données, pertes de profit ou interruptions résultant :</p>
<ul>
  <li>d'une mauvaise utilisation du service ;</li>
  <li>d'une indisponibilité ou d'un changement d'API d'un service tiers ;</li>
  <li>d'une perte de vos identifiants ou d'un accès non autorisé résultant de votre fait.</li>
</ul>
<p>Les sauvegardes régulières de vos données restent recommandées.</p>

<h2>8. Résiliation</h2>
<p>Vous pouvez cesser d'utiliser le service et demander la suppression de votre compte à tout moment. L'éditeur peut suspendre ou supprimer un compte en cas de violation des CGU, d'usage abusif ou d'obligation légale, après information lorsque cela est possible.</p>

<h2>9. Propriété intellectuelle</h2>
<p>Le logiciel, le design, la marque et les éléments de Zatyshok restent la propriété de l'éditeur ou de ses concédants. Les présentes CGU n'accordent aucun droit de propriété sur ces éléments.</p>

<h2>10. Droit applicable et litiges</h2>
<p>Les présentes CGU sont soumises au droit français. En cas de litige, une solution amiable sera recherchée avant toute action. À défaut, les tribunaux français compétents seront saisis, sous réserve des règles impératives protégeant les consommateurs.</p>

<h2>11. Contact</h2>
<ul>
  <li>Support : <a href="mailto:esiah.dev@gmail.com">esiah.dev@gmail.com</a></li>
  <li>Vie privée / RGPD : <a href="mailto:esiah.dev@gmail.com">esiah.dev@gmail.com</a></li>
</ul>

<h2>Annexe — Révoquer une intégration</h2>
<table>
  <thead><tr><th>Fournisseur</th><th>Où révoquer</th></tr></thead>
  <tbody>
    <tr><td>Zatyshok</td><td>Widget du tableau de bord → « Déconnecter »</td></tr>
    <tr><td>Google</td><td><a href="https://myaccount.google.com/permissions">https://myaccount.google.com/permissions</a></td></tr>
    <tr><td>Apple</td><td>Révoquer/supprimer le mot de passe spécifique à l'application dans les réglages Apple ID</td></tr>
    <tr><td>Spotify</td><td><a href="https://www.spotify.com/account/apps/">https://www.spotify.com/account/apps/</a></td></tr>
  </tbody>
</table>
`;

router.get("/privacy", (req: Request, res: Response) => {
  const lang = persistLang(req, res);
  const theme = persistTheme(req, res);
  res.send(shell("Politique de confidentialité", privacyBody, lang, theme));
});

router.get("/terms", (req: Request, res: Response) => {
  const lang = persistLang(req, res);
  const theme = persistTheme(req, res);
  res.send(shell("Conditions générales d'utilisation", termsBody, lang, theme));
});

router.get("/", (req: Request, res: Response) => {
  res.redirect(`/legal/privacy?lang=${getLang(req)}`);
});

export default router;
