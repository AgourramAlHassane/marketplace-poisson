
import { useState, useEffect } from "react";
import "./App.css";

const etapesSuivi = [
  "Confirmée",
  "Prête à récupérer",
  "En route",
  "Livrée"
];

export default function App() {
  const [produits, setProduits] = useState([]);
  const [produitId, setProduitId] = useState(null);
  const [quantite, setQuantite] = useState("1");
  const [message, setMessage] = useState("");
  const [commande, setCommande] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [page, setPage] = useState(1);
  const [dernierePage, setDernierePage] = useState(1);

  // Récupération des produits depuis Laravel
  useEffect(() => {
    const controller = new AbortController();

    fetch(`/api/products?page=${page}&per_page=12`, {
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error("Erreur de chargement");
        }

        return response.json();
      })
      .then((data) => {
        const articles = data.data.map((article) => ({
          id: article.id,
          nom: article.nom,
          prixParKg: article.prix,
          stockKg: article.stock
        }));

        setProduits(articles);
        setDernierePage(data.last_page);
        if (articles.length > 0) {
          setProduitId(articles[0].id);
        }

        setChargement(false);
      })
      .catch((error) => {
        if (error.name !== "AbortError") {
          setErreur("Impossible de charger les produits.");
          setChargement(false);
          console.error(error);
        }
      });

    return () => controller.abort();
  }, [page]);

  const produit = produits.find(
    (article) => article.id === produitId
  );

  const montant = produit
    ? Number(quantite) * produit.prixParKg
    : 0;

  function commander() {
    if (!produit) return;

    const quantiteKg = Number(quantite);

    if (!Number.isInteger(quantiteKg) || quantiteKg < 1) {
      setMessage(
        "Saisissez un nombre entier de kilos, supérieur à zéro."
      );
      return;
    }

    if (quantiteKg > produit.stockKg) {
      setMessage(
        `Stock insuffisant. Il reste ${produit.stockKg} kg.`
      );
      return;
    }

    setProduits((produitsActuels) =>
      produitsActuels.map((article) => {
        if (article.id === produit.id) {
          return {
            ...article,
            stockKg: article.stockKg - quantiteKg
          };
        }

        return article;
      })
    );

    setCommande({
      produit: produit.nom,
      quantiteKg,
      total: montant,
      statut: "Confirmée"
    });

    setMessage(
      `Commande confirmée : ${quantiteKg} kg de ${produit.nom.toLowerCase()}.`
    );
  }

  function avancerSuivi() {
    if (!commande || commande.statut === "Livrée") {
      return;
    }

    const indexActuel = etapesSuivi.indexOf(commande.statut);
    const prochainStatut = etapesSuivi[indexActuel + 1];

    setCommande({
      ...commande,
      statut: prochainStatut
    });
  }

  if (chargement) {
    return <p>Chargement des produits...</p>;
  }

  if (erreur) {
    return <p role="alert">{erreur}</p>;
  }

  if (!produit) {
    return <p>Aucun produit disponible.</p>;
  }

  return (
    <main>
      <h1>Marché de la mer</h1>

      <div>
        {produits.map((article) => (
          <button
            key={article.id}
            type="button"
            aria-pressed={article.id === produitId}
            onClick={() => {
              setProduitId(article.id);
              setQuantite("1");
              setMessage("");
            }}
          >
            {article.nom}
          </button>
        ))}
      </div>

      <nav aria-label="Pagination du catalogue">
  <button
    type="button"
    disabled={page <= 1}
    onClick={() => setPage((current) => current - 1)}
  >
    Précédent
  </button>

  <span> Page {page} sur {dernierePage} </span>

  <button
    type="button"
    disabled={page >= dernierePage}
    onClick={() => setPage((current) => current + 1)}
  >
    Suivant
  </button>
</nav>

      <h2>{produit.nom}</h2>
      <p>{produit.prixParKg} DH/kg</p>
      <p>{produit.stockKg} kg en stock</p>

      <label htmlFor="quantite">
        Quantité souhaitée (kg)
      </label>

      <input
        id="quantite"
        type="number"
        min="1"
        value={quantite}
        onChange={(event) => setQuantite(event.target.value)}
      />

      <p>Total estimé : {montant} DH</p>

      <button type="button" onClick={commander}>
        Commander
      </button>

      <p role="status">{message}</p>

      {commande && (
        <section className="commande-card">
          <h2>Dernière commande</h2>
          <p>{commande.produit} — {commande.quantiteKg} kg</p>
          <p>Total de la commande : {commande.total} DH</p>
          <p>Statut : {commande.statut}</p>

          <button
            type="button"
            onClick={avancerSuivi}
            disabled={commande.statut === "Livrée"}
          >
            Simuler l’étape suivante
          </button>
        </section>
      )}
    </main>
  );
}
