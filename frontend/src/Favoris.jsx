import { useEffect, useRef, useState } from "react";

export function articleCatalogue(produit) {
  return {
    id: produit.id,
    nom: produit.nom,
    prixParKg: produit.prix,
    stockKg: produit.stock,
    vendeur: produit.vendeur?.name ?? "Poissonnier",
    image: produit.image,
  };
}

export function useFavoris(token) {
  const [liste, setListe] = useState(null);
  const [enCours, setEnCours] = useState(null);
  const [erreur, setErreur] = useState("");
  const [version, setVersion] = useState(0);

  const requete = useRef(null);

  useEffect(() => {
    setListe(null);
    setEnCours(null);
    setErreur("");
    if (!token) return;
    const controller = new AbortController();

    async function charger() {
      try {
        const response = await fetch("/api/favorites", {
          headers: { Accept: "application/json", Authorization: "Bearer " + token },
          signal: controller.signal,
        });
        if (!response.ok) throw new Error();
        const favoris = await response.json();
        const articles = favoris.filter((ligne) => ligne.product)
          .map((ligne) => articleCatalogue(ligne.product));
        if (!controller.signal.aborted) setListe(articles);
      } catch {
        if (!controller.signal.aborted) setErreur("Impossible de charger vos favoris.");
      }
    }

    charger();
    return () => {
      controller.abort();
      requete.current?.abort();
    };
  }, [token, version]);

  function actualiser() {
    setErreur("");
    setListe(null);
    setVersion((v) => v + 1);
  }

  async function basculer(article) {
    if (!token || !liste || enCours !== null) return;
    const retirer = liste.some((ligne) => ligne.id === article.id);
    const controller = new AbortController();
    requete.current = controller;
    setEnCours(article.id);
    setErreur("");
    try {
      const response = await fetch("/api/favorites/" + article.id, {
        signal: controller.signal,
        method: retirer ? "DELETE" : "POST",
        headers: { Accept: "application/json", Authorization: "Bearer " + token },
      });
      if (!response.ok) throw new Error();
      if (controller.signal.aborted) return;
      setListe(retirer ? liste.filter((ligne) => ligne.id !== article.id) : [article, ...liste]);
    } catch {
      if (!controller.signal.aborted) setErreur("Impossible de modifier vos favoris. Actualisez la liste.");
    } finally {
      if (!controller.signal.aborted) setEnCours(null);
    }
  }

  return { liste, enCours, erreur, actualiser, basculer };
}

export function Coeur({ article, favoris }) {
  const actif = favoris.liste?.some((ligne) => ligne.id === article.id) ?? false;
  const action = actif ? "Retirer des favoris" : "Ajouter aux favoris";
  return (
    <button
      className="coeur-favori"
      type="button"
      aria-pressed={actif}
      aria-label={action + " : " + article.nom}
      title={action}
      disabled={!favoris.liste || favoris.enCours !== null}
      onClick={() => favoris.basculer(article)}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"
        stroke="currentColor" strokeWidth="1.8" fill={actif ? "currentColor" : "none"}>
        <path d="M12 21 3.7 12.6C-2 6.5 6.1-.8 12 5.4 17.9-.8 26 6.5 20.3 12.6Z" />
      </svg>
    </button>
  );
}

export function GrilleProduits({ articles, favoris, onVoir }) {
  return (
    <div className="catalogue-grid">
      {articles.map((article) => (
        <article className="produit-card" key={article.id}>
          <div className="produit-card__photo">
            {article.image ? (
              <img src={article.image} alt={article.nom} loading="lazy" />
            ) : (
              <span>Photo indisponible</span>
            )}
            {favoris && <Coeur article={article} favoris={favoris} />}
          </div>
          <div className="produit-card__content">
            <h3>{article.nom}</h3>
            <p>{article.vendeur}</p>
            <p>{article.stockKg > 0 ? article.stockKg + " kg disponibles" : "Rupture de stock"}</p>
            <p className="produit-card__prix">
              {Number(article.prixParKg).toLocaleString("fr-MA", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })} DH/kg
            </p>
            <button type="button" onClick={() => onVoir(article)}>Voir le produit</button>
          </div>
        </article>
      ))}
    </div>
  );
}
