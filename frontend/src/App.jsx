import { useState } from "react";
import "./App.css";
const etapesSuivi = [
  "Confirmée",
  "Prête à récupérer",
  "En route",
  "Livrée"
];
export default function App() {
  const [produits, setProduits] = useState([
    { id: 1, nom: "Sardines", prixParKg: 20, stockKg: 8 },
    { id: 2, nom: "Crevettes", prixParKg: 80, stockKg: 5 }
  ]);

  const [produitId, setProduitId] = useState(1);

  const produit = produits.find((article) => article.id === produitId);

  const [quantite, setQuantite] = useState("1");
  const montant = Number(quantite) * produit.prixParKg;
  const [message, setMessage] = useState("");
  const [commande, setCommande] = useState(null);

  function commander() {
    const quantiteKg = Number(quantite);

    if (!Number.isInteger(quantiteKg) || quantiteKg < 1) {
      setMessage("Saisissez un nombre entier de kilos, supérieur à zéro.");
      return;
    }

    if (quantiteKg > produit.stockKg) {
      setMessage(`Stock insuffisant. Il reste ${produit.stockKg} kg.`);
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
    setMessage(`Commande confirmée : ${quantiteKg} kg de ${produit.nom.toLowerCase()}.`);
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
  
  return (
    <main>
      <h1>Catalogue des produits de la mer</h1>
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
      <h2>{produit.nom}</h2>
      <p>{produit.prixParKg} DH/kg</p>
      <p>{produit.stockKg} kg en stock</p>
      <label htmlFor="quantite">Quantité souhaitée (kg)</label>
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