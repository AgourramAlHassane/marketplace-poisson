import { useState } from "react";
import "./Notifications.css";

const date = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Casablanca",
});
const nonLue = (n) => Number(n.lue) !== 1;

export function Cloche({ total, active, ouvrir }) {
  const titre = total ? "Notifications non lues : " + total : "Notifications";
  return (
    <a className="fn-cloche" href="#notifications" title={titre} aria-label={titre}
      aria-current={active ? "page" : undefined}
      onClick={(e) => ouvrir(e, "notifications")}>
      <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M18 9a6 6 0 0 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8ZM10 20a2.3 2.3 0 0 0 4 0M12 2v1" />
      </svg>
      {total > 0 && <span aria-hidden="true">{total > 99 ? "99+" : total}</span>}
    </a>
  );
}

export default function Notifications({ boite, onRetour }) {
  const [filtre, setFiltre] = useState(false);
  const { total, liste, charge, erreur, lire, toutLire, actualiser } = boite;
  const visibles = filtre ? liste.filter(nonLue) : liste;
  const anciennes = total != null && total > liste.filter(nonLue).length;
  function confirmer() {
    if (!anciennes || window.confirm("Marquer toutes les notifications comme lues, y compris les anciennes ?")) {
      toutLire();
    }
  }
  return (
    <section id="notifications" className="fn-page">
      <button className="fiche-produit__retour" type="button" onClick={onRetour}>← Retour au catalogue</button>
      <div className="fn-row">
        <h1>Notifications</h1>
        <button type="button" className="fn-btn" disabled={charge} onClick={actualiser}>Actualiser</button>
      </div>
      <div className="fn-row fn-filtres">
        <div>
          <button type="button" aria-pressed={!filtre} onClick={() => setFiltre(false)}>Toutes</button>
          <button type="button" aria-pressed={filtre} onClick={() => setFiltre(true)}>
            Non lues{total != null && " (" + total + ")"}
          </button>
        </div>
        <button type="button" className="fn-lien" onClick={confirmer}
          disabled={charge || !total || Boolean(erreur)}>Tout marquer comme lu</button>
      </div>
      {erreur && <p role="alert">{erreur}</p>}
      {charge && total === null && <p role="status">Chargement des notifications…</p>}
      {liste.length === 50 && <p>Les 50 notifications les plus récentes sont affichées.</p>}
      {anciennes && <p>Le compteur inclut aussi les notifications plus anciennes.</p>}
      {!charge && !erreur && !visibles.length && <p role="status">
        {filtre ? "Aucune notification non lue dans cette liste." : "Vous n’avez aucune notification."}
      </p>}
      {visibles.map((n) => (
        <article key={n.id} className={nonLue(n) ? "fn-neuve" : ""}>
          <div className="fn-row">
            <h2>{n.titre}</h2>
            {nonLue(n) && <strong>Non lue</strong>}
          </div>
          <p>{n.message}</p>
          <div className="fn-row">
            <time dateTime={n.created_at}>
              {Number.isFinite(Date.parse(n.created_at)) && date.format(new Date(n.created_at))}
            </time>
            {nonLue(n) && <button type="button" className="fn-lien"
              disabled={charge || Boolean(erreur)} onClick={() => lire(n.id)}>Marquer comme lue</button>}
          </div>
        </article>
      ))}
    </section>
  );
}
