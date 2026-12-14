import { useEffect, useState } from "react";
import "./Vendeur.css";

const prix = new Intl.NumberFormat("fr-MA", {
  minimumFractionDigits: 2, maximumFractionDigits: 2,
});

async function api(token, chemin, method = "GET", champs, signal) {
  const res = await fetch("/api/" + chemin, {
    method, signal,
    headers: {
      Accept: "application/json",
      Authorization: "Bearer " + token,
      ...(champs && { "Content-Type": "application/json" }),
    },
    body: JSON.stringify(champs),
  });
  const data = await res.json().catch(() => null);
  if (res.status === 401) throw new Error("Session expirée. Reconnectez-vous.");
  if (res.status === 403) throw new Error("Accès refusé.");
  if (res.status === 404) throw new Error("Produit introuvable. Actualisez la liste.");
  if (!res.ok || !data) {
    const erreurs = Object.values(data?.errors ?? {}).flat().join(" ");
    throw new Error(erreurs || (res.status < 500 && data?.message) || "Opération impossible. Réessayez.");
  }
  return data;
}

function Tableau({ stats, ouvrir }) {
  const indicateurs = [
    ["Articles à préparer", stats.articles_a_preparer],
    ["Commandes reçues", stats.commandes],
    ["Ventes simulées", prix.format(stats.ventes_simulees) + " DH"],
    ["Produits", stats.produits],
    ["Stock total", stats.stock_total + " kg"],
    ["Stock faible ou épuisé (≤ 5 kg)", stats.produits_stock_faible],
  ];
  return (
    <>
      <dl className="fv-stats">
        {indicateurs.map(([label, valeur]) => (
          <div key={label}><dt>{label}</dt><dd>{valeur}</dd></div>
        ))}
      </dl>
      <div className="fv-actions">
        <button className="fish-login-button" onClick={(e) => ouvrir(e, "vendeur")}>
          Voir les commandes
        </button>
        <button className="fv-secondary" onClick={(e) => ouvrir(e, "mes-produits")}>
          Gérer mes produits
        </button>
      </div>
    </>
  );
}

function valeurs(p) {
  return {
    nom: p.nom.trim(), categorie: p.categorie.trim(),
    description: p.description?.trim() || null,
    image: p.image?.trim() || null,
    prix: Number(p.prix).toFixed(2), stock: Number(p.stock),
  };
}

function Formulaire({ produit, sauver, fermer, attente, erreur }) {
  function envoyer(e) {
    e.preventDefault();
    const champs = valeurs(Object.fromEntries(new FormData(e.currentTarget)));
    if (produit.id) {
      const avant = valeurs(produit);
      // Ne pas réécrire un stock inchangé après une commande concurrente.
      for (const cle of Object.keys(champs)) {
        if (champs[cle] === avant[cle]) delete champs[cle];
      }
      if (!Object.keys(champs).length) return fermer();
    }
    sauver(produit, champs);
  }

  return (
    <form className="fv-form" onSubmit={envoyer}>
      <h2>{produit.id ? "Modifier le produit" : "Ajouter un produit"}</h2>
      <fieldset disabled={attente}>
        <label>Nom du produit
          <input name="nom" required maxLength={255} pattern=".*\S.*" defaultValue={produit.nom} />
        </label>
        <label>Catégorie
          <input name="categorie" list="fv-categories" required maxLength={100}
            pattern=".*\S.*" defaultValue={produit.categorie} />
          <datalist id="fv-categories">
            <option value="Poisson" /><option value="Crustacés" />
          </datalist>
        </label>
        <label>Prix (DH/kg)
          <input name="prix" type="number" required min="0.01" max="999999.99"
            step="0.01" defaultValue={produit.prix} />
        </label>
        <label>Stock (kg)
          <input name="stock" type="number" required min="0" max="1000000"
            step="1" defaultValue={produit.stock ?? 0} />
        </label>
        <label className="fv-wide">Adresse de l’image (facultatif)
          <input type="url" name="image" pattern="https?://.+" maxLength={255}
            placeholder="https://…" defaultValue={produit.image ?? ""} />
        </label>
        <label className="fv-wide">Description (facultatif)
          <textarea name="description" rows={3} maxLength={2000} defaultValue={produit.description ?? ""} />
        </label>
      </fieldset>
      {erreur && <p role="alert">{erreur}</p>}
      <div className="fv-actions">
        <button disabled={attente} className="fish-login-button">
          {attente ? "Enregistrement…" : produit.id ? "Enregistrer" : "Ajouter le produit"}
        </button>
        <button disabled={attente} type="button" className="fv-secondary" onClick={fermer}>Annuler</button>
      </div>
    </form>
  );
}

export default function EspaceVendeur({ vue, token, ouvrir, onRetour, onChangeCatalogue }) {
  const tableau = vue === "tableau-vendeur";
  const [data, setData] = useState(null);
  const [version, setVersion] = useState(0);
  const [edition, setEdition] = useState(null);
  const [attente, setAttente] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [faible, setFaible] = useState(false);
  const [recherche, setRecherche] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    api(token, tableau ? "dashboard" : "vendeur/products", "GET", undefined, signal)
      .then((resultat) => {
        if (tableau ? resultat.ventes_simulees == null : !Array.isArray(resultat)) {
          throw new Error("Réponse du serveur inattendue.");
        }
        if (!signal.aborted) setData(resultat);
      })
      .catch((e) => { if (!signal.aborted) setErreur(e.message); });
    return () => controller.abort();
  }, [token, tableau, version]);

  function actualiser() {
    setData(null);
    setErreur("");
    setVersion((v) => v + 1);
  }

  function editer(p) {
    setErreur("");
    setMessage("");
    setEdition(p);
    window.scrollTo(0, 0);
  }

  async function modifier(p, champs) {
    if (attente) return;
    const suppression = champs === undefined;
    if (suppression && !window.confirm("Supprimer « " + p.nom + " » du catalogue ?")) return;
    setAttente(true);
    setErreur("");
    setMessage("");
    try {
      const chemin = p.id ? "products/" + p.id : "products";
      const methode = suppression ? "DELETE" : p.id ? "PUT" : "POST";
      const resultat = await api(token, chemin, methode, champs);
      setEdition(null);
      setMessage(resultat.message);
      if (!p.id) {
        setRecherche("");
        setFaible(false);
      }
      actualiser();
      onChangeCatalogue();
    } catch (e) {
      setErreur(e.message);
    } finally {
      setAttente(false);
    }
  }

  const liste = !tableau && data ? data.filter((p) =>
    (!faible || Number(p.stock) <= 5) &&
    p.nom.toLowerCase().includes(recherche.trim().toLowerCase())
  ) : [];

  return (
    <section className="fv" id={vue}>
      <button className="fiche-produit__retour" onClick={onRetour}>← Retour au catalogue</button>
      <div className="fv-actions">
        <h1>{tableau ? "Tableau de bord" : "Mes produits"}</h1>
        {!edition && <>
          <button className="fv-secondary" disabled={attente || (!data && !erreur)}
            onClick={() => { setMessage(""); actualiser(); }}>Actualiser</button>
          {!tableau && data && <button disabled={attente} className="fish-login-button"
            onClick={() => editer({})}>+ Ajouter un produit</button>}
        </>}
      </div>
      {message && <p role="status">{message}</p>}
      {erreur && !edition && <p role="alert">{erreur}</p>}
      {!data && !erreur && <p role="status">Chargement…</p>}
      {tableau && data && <Tableau stats={data} ouvrir={ouvrir} />}
      {edition && <Formulaire produit={edition} sauver={modifier} fermer={() => editer(null)}
        attente={attente} erreur={erreur} />}
      {!tableau && data && !edition && <>
        <div className="fv-actions">
          <input type="search" placeholder="Rechercher un produit…" aria-label="Rechercher un produit"
            value={recherche} onChange={(e) => setRecherche(e.target.value)} />
          <label><input type="checkbox" checked={faible} onChange={(e) => setFaible(e.target.checked)} />
            {" "}Stock faible ou épuisé (≤ 5 kg)</label>
        </div>
        {!liste.length && <p>{data.length ? "Aucun produit ne correspond aux filtres." : "Vous n’avez encore ajouté aucun produit."}</p>}
        {liste.map((p) => (
          <article className="fv-row" key={p.id}>
            {p.image && <img src={p.image} alt="" loading="lazy" referrerPolicy="no-referrer"
              key={p.image} onError={(e) => { e.currentTarget.hidden = true; }} />}
            <div className="fv-name"><h2>{p.nom}</h2><span>{p.categorie}</span></div>
            <div><strong>{prix.format(p.prix)} DH/kg</strong>
              <div className={p.stock <= 5 ? "fv-low" : ""}>
                {Number(p.stock) === 0 ? "Rupture de stock" : p.stock + " kg en stock"}
              </div>
            </div>
            <div className="fv-actions">
              <button className="fv-secondary" disabled={attente} onClick={() => editer(p)}>Modifier</button>
              <button className="fv-delete" disabled={attente} onClick={() => modifier(p)}>Supprimer</button>
            </div>
          </article>
        ))}
      </>}
    </section>
  );
}
