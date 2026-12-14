import { useEffect, useState } from "react";

const etapes = [
  { code: "confirmee", nom: "Confirmée" },
  { code: "prete", nom: "Prête" },
  { code: "en_route", nom: "En route" },
  { code: "livree", nom: "Livrée" },
];

const parPage = 5;
const prix = new Intl.NumberFormat("fr-MA", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const dateCommande = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "long",
  timeZone: "Africa/Casablanca",
});

async function lireReponse(url, token, signal) {
  const response = await fetch(url, {
    signal,
    headers: {
      Accept: "application/json",
      Authorization: "Bearer " + token,
    },
  });

  if (response.status === 401) {
    throw new Error("Votre session a expiré. Veuillez vous reconnecter.");
  }
  if (!response.ok) {
    throw new Error("La demande a échoué. Veuillez réessayer.");
  }
  return response;
}

function CarteCommande({ commande, token }) {
  const [chargementPdf, setChargementPdf] = useState(false);
  const [erreurPdf, setErreurPdf] = useState("");
  const position = etapes.findIndex((etape) => etape.code === commande.statut);

  async function telechargerPdf() {
    if (chargementPdf) return;
    setChargementPdf(true);
    setErreurPdf("");

    try {
      const response = await lireReponse("/api/orders/" + commande.id + "/pdf", token);
      if (!response.headers.get("content-type")?.includes("application/pdf")) {
        throw new Error("Le PDF est indisponible. Veuillez réessayer.");
      }

      const url = URL.createObjectURL(await response.blob());
      const lien = document.createElement("a");
      lien.href = url;
      lien.download = "commande-" + commande.id + ".pdf";
      document.body.appendChild(lien);
      lien.click();
      lien.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setErreurPdf(error instanceof TypeError ? "Téléchargement impossible. Vérifiez votre connexion." : error.message);
    } finally {
      setChargementPdf(false);
    }
  }

  return (
    <article className="historique__carte">
      <div className="historique__ligne">
        <div>
          <h2>Commande n°{commande.id}</h2>
          <time dateTime={commande.created_at}>
            {dateCommande.format(new Date(commande.created_at))}
          </time>
        </div>
        <strong className="historique__prix">{prix.format(commande.total)} DH</strong>
      </div>

      {position >= 0 ? (
        <ol className="historique__suivi" aria-label="Suivi de livraison">
          {etapes.map((etape, index) => (
            <li
              key={etape.code}
              className={index <= position ? "atteinte" : ""}
              aria-current={index === position ? "step" : undefined}
            >
              {etape.nom}
            </li>
          ))}
        </ol>
      ) : (
        <p>Statut : {commande.statut ?? "Indisponible"}</p>
      )}

      <div className="historique__actions">
        <button
          type="button"
          className="fish-login-button"
          onClick={telechargerPdf}
          disabled={chargementPdf}
        >
          {chargementPdf ? "Téléchargement…" : "Télécharger le PDF"}
        </button>
        <details>
          <summary>Voir les détails</summary>
          <ul>
            {commande.items.map((article) => (
              <li key={article.id} className="historique__ligne">
                <div>
                  <strong>{article.nom_produit}</strong>
                  <p>{article.vendeur?.name ?? "Poissonnier"}</p>
                  <p>{article.quantite} kg × {prix.format(article.prix_unitaire)} DH/kg</p>
                </div>
                <strong>{prix.format(article.sous_total)} DH</strong>
              </li>
            ))}
          </ul>
          <p><strong>Adresse de livraison :</strong> {commande.adresse_livraison}</p>
          {commande.telephone_livraison && (
            <p><strong>Téléphone :</strong> {commande.telephone_livraison}</p>
          )}
          <p>
            <strong>Livreur :</strong>{" "}
            {commande.livreur?.name ?? (position <= 1 ? "En attente d’attribution" : "Non renseigné")}
          </p>
        </details>
      </div>
      {erreurPdf && <p role="alert">{erreurPdf}</p>}
    </article>
  );
}

export default function MesCommandes({ token, onRetour }) {
  const [commandes, setCommandes] = useState([]);
  const [filtre, setFiltre] = useState("");
  const [page, setPage] = useState(1);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function chargerCommandes() {
      try {
        const response = await lireReponse("/api/orders", token, controller.signal);
        const resultat = await response.json();
        if (!Array.isArray(resultat)) throw new Error("Historique indisponible.");
        if (!controller.signal.aborted) setCommandes(resultat);
      } catch (error) {
        if (!controller.signal.aborted) {
          setErreur(error instanceof TypeError ? "Vérifiez votre connexion." : error.message);
        }
      } finally {
        if (!controller.signal.aborted) setChargement(false);
      }
    }

    chargerCommandes();
    return () => controller.abort();
  }, [token, version]);

  const selection = filtre
    ? commandes.filter((commande) => commande.statut === filtre)
    : commandes;
  const pages = Math.max(1, Math.ceil(selection.length / parPage));
  const pageActive = Math.min(page, pages);
  const debut = (pageActive - 1) * parPage;

  function changerPage(numero) {
    setPage(numero);
    window.scrollTo(0, 0);
  }

  return (
    <section id="mes-commandes" className="fiche-produit historique" aria-labelledby="titre-commandes">
      <button type="button" className="fiche-produit__retour" onClick={onRetour}>
        ← Retour au catalogue
      </button>
      <div className="historique__ligne">
        <h1 id="titre-commandes">Mes commandes</h1>
        <div className="historique__outils">
          <select
            aria-label="Filtrer par statut"
            value={filtre}
            onChange={(event) => {
              setFiltre(event.target.value);
              setPage(1);
            }}
          >
            <option value="">Tous les statuts</option>
            {etapes.map((etape) => (
              <option key={etape.code} value={etape.code}>{etape.nom}</option>
            ))}
          </select>
          <button
            type="button"
            disabled={chargement}
            onClick={() => {
              setErreur("");
              setChargement(true);
              setVersion((valeur) => valeur + 1);
            }}
          >
            Actualiser
          </button>
        </div>
      </div>

      {chargement && <p role="status">Chargement des commandes…</p>}
      {erreur && <p role="alert">{erreur}</p>}
      {!chargement && !erreur && selection.length === 0 && (
        <p className="panier__vide" role="status">
          {filtre ? "Aucune commande avec ce statut." : "Vous n’avez pas encore passé de commande."}
        </p>
      )}

      {selection.slice(debut, debut + parPage).map((commande) => (
        <CarteCommande key={commande.id} commande={commande} token={token} />
      ))}

      {pages > 1 && (
        <nav className="catalogue-pagination" aria-label="Pagination des commandes">
          <button type="button" disabled={pageActive === 1} onClick={() => changerPage(pageActive - 1)}>
            ← Précédent
          </button>
          <span aria-live="polite">Page {pageActive} sur {pages}</span>
          <button type="button" disabled={pageActive === pages} onClick={() => changerPage(pageActive + 1)}>
            Suivant →
          </button>
        </nav>
      )}
    </section>
  );
}
