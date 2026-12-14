import { useEffect, useRef, useState } from "react";
import "./Livreur.css";

const montant = new Intl.NumberFormat("fr-MA", {
  minimumFractionDigits: 2, maximumFractionDigits: 2,
});
const date = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Casablanca",
});

async function requete(token, route, signal, corps) {
  const reponse = await fetch("/api/" + route, {
    method: corps ? "PATCH" : "GET",
    signal,
    headers: {
      Accept: "application/json",
      Authorization: "Bearer " + token,
      ...(corps && { "Content-Type": "application/json" }),
    },
    body: JSON.stringify(corps),
  });
  const data = await reponse.json().catch(() => null);
  if (reponse.status === 401) throw new Error("Session expirée. Reconnectez-vous.");
  if (reponse.status === 403) throw new Error("Accès refusé à cette livraison.");
  if (reponse.status === 409 || reponse.status === 422) {
    throw new Error(data?.message || "La situation a changé. Actualisez la page.");
  }
  if (!reponse.ok || !data) throw new Error("Réponse inattendue. Actualisez la page.");
  return data;
}

function Articles({ commande }) {
  const groupes = new Map();
  for (const article of commande.items ?? []) {
    const id = article.vendeur_id ?? article.vendeur?.id ?? article.vendeur?.name;
    if (!groupes.has(id)) groupes.set(id, []);
    groupes.get(id).push(article);
  }
  return [...groupes].map(([id, articles]) => (
    <div className="fl-lot" key={id ?? "autre"}>
      <strong>{articles[0].vendeur?.name || "Poissonnier"}</strong>
      <ul>
        {articles.map((a) => (
          <li key={a.id}><span>{a.nom_produit}</span><b>{a.quantite} kg</b></li>
        ))}
      </ul>
    </div>
  ));
}

function Mission({ commande, bloque, changer }) {
  const enRoute = commande.statut === "en_route";
  const tel = commande.telephone_livraison?.trim();
  const numero = tel?.replace(/[ -]/g, "");
  return (
    <article className="fl-carte">
      <div className="fl-ligne">
        <h3>Commande n°{commande.id}</h3>
        <span className="fl-etat">{enRoute ? "En route" : "Prête à récupérer"}</span>
      </div>
      <div className="fl-colonnes">
        <div>
          <h4>Articles à récupérer</h4>
          <Articles commande={commande} />
          <p>Montant de la commande · <strong>{montant.format(commande.total)} DH</strong></p>
        </div>
        <div className="fl-contact">
          <h4>Destination</h4>
          <strong>{commande.client?.name || "Restaurant"}</strong>
          <p>{commande.adresse_livraison || "Adresse non renseignée"}</p>
          {numero && /^\+?\d{7,15}$/.test(numero)
            ? <a href={"tel:" + numero}>Appeler le restaurant · {tel}</a>
            : <p>Téléphone non renseigné</p>}
          <button type="button" className="fish-login-button" disabled={bloque}
            onClick={() => changer(commande)}>
            {enRoute ? "Confirmer la livraison" : "Démarrer la livraison"}
          </button>
        </div>
      </div>
    </article>
  );
}

export default function EspaceLivreur({ token, vue, ouvrir, onRetour }) {
  const [donnees, setDonnees] = useState(null);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [attente, setAttente] = useState(true);
  const [recherche, setRecherche] = useState("");
  const [limite, setLimite] = useState(5);
  const action = useRef(null);
  const tableau = vue === "tableau-livreur";

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let occupe = false;

    async function actualiser(route, corps, confirmation) {
      if (occupe || signal.aborted) return;
      occupe = true;
      setAttente(true);
      setErreur("");
      setMessage("");
      let succes = false;
      try {
        if (route) {
          await requete(token, route, signal, corps);
          succes = true;
        }
        // Après une remise, Laravel peut déjà avoir attribué une nouvelle commande.
        const [stats, commandes] = await Promise.all([
          requete(token, "dashboard", signal),
          requete(token, "livreur/livraisons", signal),
        ]);
        if (signal.aborted) return;
        if (!Array.isArray(commandes) || typeof stats.disponible !== "boolean") {
          throw new Error("Données de livraison invalides.");
        }
        const actives = commandes.filter((c) => ["prete", "en_route"].includes(c.statut));
        const livrees = commandes.filter((c) => c.statut === "livree");
        setDonnees({ stats, actives, livrees });
        if (succes) {
          const nouvelle = actives.length && (corps.statut === "livree" || corps.disponible);
          setMessage(confirmation + (nouvelle ? " Nouvelle mission attribuée, commande n°" + actives[0].id + "." : ""));
          setRecherche("");
          setLimite(5);
        }
      } catch (e) {
        if (signal.aborted) return;
        const raison = e instanceof TypeError ? "Connexion interrompue." : e.message;
        setErreur((succes ? "Modification enregistrée. " : "") + raison);
      } finally {
        occupe = false;
        if (!signal.aborted) setAttente(false);
      }
    }

    action.current = actualiser;
    actualiser();
    return () => {
      action.current = null;
      controller.abort();
    };
  }, [token]);

  const { stats, actives = [], livrees = [] } = donnees ?? {};
  const bloque = attente || Boolean(erreur);
  const mission = actives.length > 0 || Number(stats?.livraisons_actives) > 0;
  const filtre = recherche.trim().toLowerCase().replace(/^#/, "");
  const historique = livrees.filter((c) =>
    String(c.id).includes(filtre) || c.client?.name?.toLowerCase().includes(filtre)
  );

  function changer(c) {
    if (bloque || !["prete", "en_route"].includes(c.statut)) return;
    const depart = c.statut === "prete";
    const question = depart
      ? "Avez-vous récupéré tous les articles de la commande n°" + c.id + " ?"
      : "Confirmer la remise de la commande n°" + c.id + " au restaurant ?";
    if (!window.confirm(question)) return;
    action.current("livreur/orders/" + c.id + "/statut",
      { statut: depart ? "en_route" : "livree" },
      "Commande n°" + c.id + (depart ? " en route." : " livrée."));
  }

  return (
    <section className="fl" id={vue}>
      <button type="button" className="fiche-produit__retour" onClick={onRetour}>← Retour au catalogue</button>
      <div className="fl-ligne">
        <h1>{tableau ? "Tableau de bord" : "Mes livraisons"}</h1>
        <button type="button" className="fl-btn" disabled={attente}
          onClick={() => action.current()}>Actualiser</button>
      </div>
      {erreur && <p role="alert">{erreur} Vérifiez les données avec « Actualiser » avant de continuer.</p>}
      {attente && <p role="status">Mise à jour…</p>}
      {message && <p role="status">{message}</p>}
      {stats && (tableau ? (
        <>
          <div className="fl-stats">
            {[
              ["Livraisons actives", stats.livraisons_actives],
              ["Livraisons terminées", stats.livraisons_terminees],
              ["Total des livraisons", stats.livraisons_total],
            ].map(([label, valeur]) => <div key={label}>{label}<strong>{valeur}</strong></div>)}
          </div>
          <div className="fl-carte fl-ligne">
            <div>
              <h2>{mission ? "En mission" : stats.disponible ? "Disponible" : "Indisponible"}</h2>
              <p>{mission ? "Terminez votre livraison avant de changer de disponibilité."
                : stats.disponible ? "Actualisez la page pour vérifier les nouvelles missions."
                : "Passez en service pour recevoir une livraison."}</p>
            </div>
            {!mission && <button type="button" className="fl-btn" disabled={bloque}
              onClick={() => action.current("livreur/disponibilite",
                { disponible: !stats.disponible }, "Disponibilité mise à jour.")}>
              {stats.disponible ? "Me rendre indisponible" : "Me rendre disponible"}
            </button>}
          </div>
          <button className="fish-login-button" type="button" onClick={(e) => ouvrir(e, "mes-livraisons")}>
            {mission ? "Voir la livraison en cours" : "Voir mes livraisons"}
          </button>
        </>
      ) : (
        <>
          <h2>Livraison en cours</h2>
          {!actives.length && <p className="fl-carte">Aucune livraison active.{" "}
            <a href="#tableau-livreur" onClick={(e) => ouvrir(e, "tableau-livreur")}>Voir ma disponibilité</a></p>}
          {actives.map((c) => <Mission key={c.id} commande={c} bloque={bloque} changer={changer} />)}
          <div className="fl-ligne">
            <h2>Historique ({livrees.length})</h2>
            <input type="search" placeholder="N° ou restaurant" aria-label="Rechercher une livraison"
              value={recherche} onChange={(e) => { setRecherche(e.target.value); setLimite(5); }} />
          </div>
          {!historique.length && <p>{filtre ? "Aucun résultat." : "Aucune livraison terminée."}</p>}
          {historique.slice(0, limite).map((c) => (
            <details key={c.id} className="fl-carte">
              <summary>Commande n°{c.id} · {c.client?.name || "Restaurant"} · Livrée</summary>
              {c.created_at && <p>Commande passée le {date.format(new Date(c.created_at))}</p>}
              <Articles commande={c} />
              <strong>Total de la commande · {montant.format(c.total)} DH</strong>
            </details>
          ))}
          {historique.length > limite && <button type="button" className="fl-btn"
            onClick={() => setLimite(limite + 5)}>Afficher plus</button>}
        </>
      ))}
    </section>
  );
}
