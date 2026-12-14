import { useEffect, useState } from "react";

const statuts = {
  confirmee: "Confirmée",
  prete: "Prête",
  en_route: "En route",
  livree: "Livrée",
};

const prix = new Intl.NumberFormat("fr-MA", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const dateCommande = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Casablanca",
});

function aPreparer(article) {
  return article.statut === "en_attente" && article.order?.statut === "confirmee";
}

function regrouper(articles) {
  const groupes = new Map();
  for (const article of articles) {
    if (!groupes.has(article.order_id)) {
      groupes.set(article.order_id, {
        id: article.order_id,
        commande: article.order,
        lignes: [],
      });
    }
    groupes.get(article.order_id).lignes.push(article);
  }
  return Array.from(groupes.values());
}

async function requete(url, token, options) {
  const reponse = await fetch(url, {
    ...options,
    headers: { Accept: "application/json", Authorization: "Bearer " + token },
  });
  if (reponse.status === 401) throw new Error("Session expirée. Reconnectez-vous.");
  if (reponse.status === 403) throw new Error("Accès réservé au vendeur concerné.");
  if (reponse.status === 409) throw new Error("Cette commande ne peut plus être modifiée.");
  if (!reponse.ok) throw new Error("Erreur du serveur. Actualisez les commandes.");
  return reponse.json();
}

export default function CommandesVendeur({ token, onRetour }) {
  const [articles, setArticles] = useState([]);
  const [filtre, setFiltre] = useState("toutes");
  const [version, setVersion] = useState(0);
  const [chargement, setChargement] = useState(true);
  const [preparation, setPreparation] = useState(null);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;

    async function charger() {
      try {
        const resultat = await requete("/api/vendeur/orders", token, { signal });
        if (!Array.isArray(resultat)) throw new Error("Réponse du serveur invalide.");
        if (!signal.aborted) setArticles(resultat);
      } catch (error) {
        if (!signal.aborted) {
          setErreur(error instanceof TypeError ? "Impossible de charger les commandes." : error.message);
        }
      } finally {
        if (!signal.aborted) setChargement(false);
      }
    }

    charger();
    return () => controller.abort();
  }, [token, version]);

  function actualiser() {
    setErreur("");
    setMessage("");
    setChargement(true);
    setVersion((v) => v + 1);
  }

  const occupe = chargement || preparation !== null;

  async function preparer(article) {
    if (occupe || erreur || !aPreparer(article)) return;
    setPreparation(article.id);
    setMessage("");
    try {
      const resultat = await requete(
        "/api/vendeur/order-items/" + article.id + "/prepare",
        token,
        { method: "PATCH" }
      );
      setMessage(article.nom_produit + " · " + resultat.message);
      setChargement(true);
      setVersion((v) => v + 1);
    } catch (error) {
      setErreur(error instanceof TypeError
        ? "Résultat incertain. Actualisez les commandes avant de réessayer."
        : error.message);
    } finally {
      setPreparation(null);
    }
  }

  const groupes = regrouper(articles);
  const visibles = groupes.filter(({ lignes }) => {
    if (filtre === "attente") return lignes.some(aPreparer);
    if (filtre === "prepares") return lignes.every((ligne) => ligne.statut === "pret");
    return true;
  });

  return (
    <section id="commandes-vendeur" className="fiche-produit historique">
      <button className="fiche-produit__retour" type="button" onClick={onRetour}>
        ← Retour au catalogue
      </button>
      <div className="historique__ligne">
        <h1>Commandes reçues</h1>
        <div className="historique__outils">
          <select aria-label="Filtrer les commandes" value={filtre}
            onChange={(event) => setFiltre(event.target.value)}>
            <option value="toutes">Toutes les commandes</option>
            <option value="attente">À préparer</option>
            <option value="prepares">Mes articles prêts</option>
          </select>
          <button type="button" onClick={actualiser} disabled={occupe}>Actualiser</button>
        </div>
      </div>

      {erreur && <p role="alert">{erreur}</p>}
      {message && <p role="status">{message}</p>}
      {chargement && <p role="status">Chargement des commandes…</p>}
      {!erreur && !chargement && visibles.length === 0 && (
        <p className="panier__vide">
          {groupes.length ? "Aucune commande pour ce filtre." : "Aucune commande reçue."}
        </p>
      )}

      {visibles.map(({ id, commande, lignes }) => {
        const centimes = lignes.reduce((somme, ligne) =>
          somme + Math.round(Number(ligne.sous_total) * 100), 0);
        return (
          <article key={id} className="historique__carte">
            <div className="historique__ligne">
              <div>
                <h2>Commande n°{id}</h2>
                <p>{commande?.client?.name ?? "Restaurant"}</p>
                {commande?.created_at && (
                  <time dateTime={commande.created_at}>{dateCommande.format(new Date(commande.created_at))}</time>
                )}
              </div>
              <strong>{statuts[commande?.statut] ?? "Statut indisponible"}</strong>
            </div>
            {lignes.map((ligne) => (
              <div key={ligne.id} className="historique__ligne panier__total">
                <div>
                  <strong>{ligne.nom_produit}</strong>
                  <p>{ligne.quantite} kg × {prix.format(ligne.prix_unitaire)} DH/kg</p>
                  <strong>{prix.format(ligne.sous_total)} DH</strong>
                </div>
                {aPreparer(ligne) ? (
                  <button className="fish-login-button" type="button"
                    aria-label={"Marquer comme prêt : " + ligne.nom_produit + ", commande " + id}
                    disabled={occupe || Boolean(erreur)} onClick={() => preparer(ligne)}>
                    {preparation === ligne.id ? "Enregistrement…" : "Marquer comme prêt"}
                  </button>
                ) : (
                  <span>{ligne.statut === "pret" ? "✓ Prêt" : "Indisponible"}</span>
                )}
              </div>
            ))}
            <div className="panier__total">
              <span>Total de mes articles</span>
              <strong>{prix.format(centimes / 100)} DH</strong>
            </div>
            {commande?.statut === "confirmee" && lignes.every((ligne) => ligne.statut === "pret") && (
              <p>Vos articles sont prêts. Les autres poissonniers terminent la préparation.</p>
            )}
          </article>
        );
      })}
    </section>
  );
}
