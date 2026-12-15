import { useEffect, useRef, useState } from "react";
import "./App.css";
import Notifications, { Cloche } from "./Notifications";
import useNotifications from "./useNotifications";
import EspaceAdmin from "./EspaceAdmin";
import EspaceLivreur from "./EspaceLivreur";
import EspaceVendeur from "./EspaceVendeur";
import AvisProduit from "./AvisProduit";
import { articleCatalogue, Coeur, GrilleProduits, useFavoris } from "./Favoris";
import Panier from "./Panier";
import MesCommandes from "./MesCommandes";
import CommandesVendeur from "./CommandesVendeur";

const etapesSuivi = [
  "Confirmée",
  "Prête à récupérer",
  "En route",
  "Livrée",
];

export default function App() {
  const [produits, setProduits] = useState([]);
  const [produit, setProduit] = useState(null);
  const [quantite, setQuantite] = useState("1");
  const [message, setMessage] = useState("");
  const [ajoutReussi, setAjoutReussi] = useState(false);
  const [commande, setCommande] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [page, setPage] = useState(1);
  const [dernierePage, setDernierePage] = useState(1);
  const [recherche, setRecherche] = useState("");
  const [rechercheAppliquee, setRechercheAppliquee] = useState("");
  const [categorie, setCategorie] = useState("");
  const [ajoutEnCours, setAjoutEnCours] = useState(false);
  const [versionCatalogue, setVersionCatalogue] = useState(0);
  const [vueActive, setVueActive] = useState(null);

  const loginDialogRef = useRef(null);
  const [connexionEnCours, setConnexionEnCours] = useState(false);
  const [erreurConnexion, setErreurConnexion] = useState("");
  const [motDePasseVisible, setMotDePasseVisible] = useState(false);
  const [deconnexionEnCours, setDeconnexionEnCours] = useState(false);
  const [erreurDeconnexion, setErreurDeconnexion] = useState("");
  const [modeInscription, setModeInscription] = useState(false);

  const [session, setSession] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem("fish2chef-session") ?? "null");
    } catch {
      return null;
    }
  });

  const boite = useNotifications(session?.token, vueActive === "notifications");
  const estClient = session?.user?.role === "client";
  const favoris = useFavoris(estClient ? session.token : null);

  useEffect(() => {
    if (session) {
      sessionStorage.setItem("fish2chef-session", JSON.stringify(session));
    } else {
      sessionStorage.removeItem("fish2chef-session");
    }
  }, [session]);

  async function inscrire(event) {
    event.preventDefault();
    if (connexionEnCours) return;

    const formulaire = event.currentTarget;
    const champs = new FormData(formulaire);
    const password = champs.get("password");
    const confirmation = champs.get("password_confirmation");

    if (password !== confirmation) {
      setErreurConnexion("Les deux mots de passe doivent correspondre.");
      return;
    }

    setErreurConnexion("");
    setConnexionEnCours(true);

    try {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: champs.get("name").trim(),
          email: champs.get("email").trim(),
          password,
          password_confirmation: confirmation,
          role: champs.get("role"),
        }),
      });

      if (response.status === 429) {
        setErreurConnexion("Trop de tentatives. Réessayez dans une minute.");
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        const premiereErreur = Object.values(data.errors ?? {}).flat()[0];
        setErreurConnexion(premiereErreur ?? "Impossible de créer le compte.");
        return;
      }

      if (!data.user || !data.token) {
        throw new Error("Réponse d’inscription incomplète.");
      }

      setSession({ user: data.user, token: data.token });
      formulaire.reset();
      loginDialogRef.current?.close();
    } catch {
      setErreurConnexion("Inscription impossible. Veuillez réessayer.");
    } finally {
      setConnexionEnCours(false);
    }
  }

  async function deconnecter() {
    if (!session?.token || deconnexionEnCours) return;

    setDeconnexionEnCours(true);
    setErreurDeconnexion("");

    try {
      const response = await fetch("/api/logout", {
        method: "POST",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${session.token}`,
        },
      });

      if (response.ok || response.status === 401) {
        setVueActive(null);
        setSession(null);
        return;
      }

      setErreurDeconnexion("Impossible de vous déconnecter. Réessayez.");
    } catch {
      setErreurDeconnexion("Connexion au serveur impossible. Réessayez.");
    } finally {
      setDeconnexionEnCours(false);
    }
  }

  async function connecter(event) {
    event.preventDefault();
    if (connexionEnCours) return;

    const formulaire = event.currentTarget;
    const champs = new FormData(formulaire);

    setErreurConnexion("");
    setConnexionEnCours(true);

    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: champs.get("email").trim(),
          password: champs.get("password"),
        }),
      });

      if (response.status === 401) {
        setErreurConnexion("Adresse e-mail ou mot de passe incorrect.");
        return;
      }

      if (response.status === 429) {
        setErreurConnexion("Trop de tentatives. Réessayez dans une minute.");
        return;
      }

      if (!response.ok) {
        setErreurConnexion("Connexion impossible. Veuillez réessayer.");
        return;
      }

      const { user, token } = await response.json();

      if (!user || !token) {
        throw new Error("Réponse de connexion incomplète.");
      }

      setSession({ user, token });
      formulaire.reset();
      loginDialogRef.current?.close();
    } catch {
      setErreurConnexion("Connexion impossible. Veuillez réessayer.");
    } finally {
      setConnexionEnCours(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();

    const params = new URLSearchParams({
      page: String(page),
      per_page: "12",
    });

    if (rechercheAppliquee) params.set("search", rechercheAppliquee);
    if (categorie) params.set("categorie", categorie);

    fetch(`/api/products?${params.toString()}`, {
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error("Erreur de chargement");
        }

        return response.json();
      })
      .then((data) => {
        if (controller.signal.aborted) return;

        setProduits(data.data.map(articleCatalogue));
        setDernierePage(data.last_page);
        setChargement(false);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;

        setErreur("Impossible de charger les produits.");
        setChargement(false);
        console.error(error);
      });

    return () => controller.abort();
  }, [page, rechercheAppliquee, categorie, versionCatalogue]);

  function voirProduit(article) {
    setProduit(article);
    setQuantite("1");
    setMessage("");
    window.scrollTo(0, 0);
  }

  const montant = produit ? Number(quantite) * produit.prixParKg : 0;

  function preparerChargement() {
    setChargement(true);
    setErreur("");
  }

  function commander() {
    if (!produit) return;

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
            stockKg: article.stockKg - quantiteKg,
          };
        }

        return article;
      })
    );

    setCommande({
      produit: produit.nom,
      quantiteKg,
      total: montant,
      statut: "Confirmée",
    });

    setMessage(
      `Commande confirmée : ${quantiteKg} kg de ${produit.nom.toLowerCase()}.`
    );
  }

  function avancerSuivi() {
    if (!commande || commande.statut === "Livrée") return;

    const indexActuel = etapesSuivi.indexOf(commande.statut);

    setCommande({
      ...commande,
      statut: etapesSuivi[indexActuel + 1],
    });
  }

  async function ajouterAuPanier(event) {
    event.preventDefault();
    setAjoutReussi(false);

    if (!produit || !session?.token || session.user?.role !== "client" || ajoutEnCours) {
      return;
    }

    const quantiteKg = Number(quantite);

    if (!Number.isInteger(quantiteKg) || quantiteKg < 1 || quantiteKg > produit.stockKg) {
      setMessage("Choisissez une quantité entière dans la limite du stock.");
      return;
    }

    setAjoutEnCours(true);
    setMessage("");

    try {
      const response = await fetch("/api/cart", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({
          product_id: produit.id,
          quantite: quantiteKg,
        }),
      });

      if (response.status === 401) {
        setSession(null);
        setMessage("Votre session a expiré. Reconnectez-vous pour continuer.");
        return;
      }

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setMessage(data?.message ?? "Impossible d’ajouter le produit au panier.");
        return;
      }
      setAjoutReussi(true);
      setMessage(`${quantiteKg} kg de ${produit.nom} dans votre panier.`);
    } catch {
      setMessage("Connexion au serveur impossible. Veuillez réessayer.");
    } finally {
      setAjoutEnCours(false);
    }
  }

  function ouvrirVue(event, vue) {
    event.preventDefault();
    setVueActive(vue);
    setProduit(null);
    setMessage("");
    window.scrollTo(0, 0);
  }

  function retourAuCatalogue(event) {
    if (!produit && !vueActive) return;

    event.preventDefault();
    setVueActive(null);
    setProduit(null);
    setMessage("");
    window.scrollTo(0, 0);
  }

  return (
    <>
      <main>
        <header className="fish-header">
          <a href="#catalogue" onClick={retourAuCatalogue} className="fish-brand">
            <img src="/fish2chef-logo.png" alt="Fish2Chef" />
          </a>

          <nav className="fish-nav" aria-label="Navigation principale">
            <a
              href="#catalogue"
              onClick={retourAuCatalogue}
            >
              Catalogue
            </a>

            {session ? (
              <>
                {session.user.role === "client" && (
                  <>
                    <a
                      href="#panier"
                      aria-current={vueActive === "panier" ? "page" : undefined}
                      onClick={(event) => ouvrirVue(event, "panier")}
                    >
                      Panier
                    </a>
                    <a
                      href="#mes-commandes"
                      aria-current={vueActive === "commandes" ? "page" : undefined}
                      onClick={(event) => ouvrirVue(event, "commandes")}
                    >
                      Mes commandes
                    </a>
                    <a
                      href="#mes-favoris"
                      aria-current={vueActive === "favoris" ? "page" : undefined}
                      onClick={(event) => ouvrirVue(event, "favoris")}
                    >
                      Mes favoris
                    </a>
                  </>
                )}
                {session.user.role === "vendeur" && (
                  <>
                    {[
                      ["tableau-vendeur", "Tableau de bord"],
                      ["mes-produits", "Mes produits"],
                      ["vendeur", "Commandes reçues"],
                    ].map(([vue, titre]) => (
                      <a key={vue} href={vue === "vendeur" ? "#commandes-vendeur" : "#" + vue}
                        aria-current={vueActive === vue ? "page" : undefined}
                        onClick={(event) => ouvrirVue(event, vue)}>
                        {titre}
                      </a>
                    ))}
                  </>
                )}
                {session.user.role === "livreur" && (
                  <>
                    <a href="#tableau-livreur"
                      aria-current={vueActive === "tableau-livreur" ? "page" : undefined}
                      onClick={(event) => ouvrirVue(event, "tableau-livreur")}>
                      Tableau de bord
                    </a>
                    <a href="#mes-livraisons"
                      aria-current={vueActive === "mes-livraisons" ? "page" : undefined}
                      onClick={(event) => ouvrirVue(event, "mes-livraisons")}>
                      Mes livraisons
                    </a>
                  </>
                )}
                {session.user.role === "admin" && (
                  <a href="#administration"
                    aria-current={vueActive === "admin" ? "page" : undefined}
                    onClick={(event) => ouvrirVue(event, "admin")}>
                    Administration
                  </a>
                )}
                <Cloche total={boite.total} active={vueActive === "notifications"} ouvrir={ouvrirVue} />
                <span>Bonjour, {session.user.name}</span>
                <button
                  type="button"
                  className="fish-login-button"
                  onClick={deconnecter}
                  disabled={deconnexionEnCours}
                >
                  {deconnexionEnCours ? "Déconnexion…" : "Se déconnecter"}
                </button>
                {erreurDeconnexion && <span role="alert">{erreurDeconnexion}</span>}
              </>
            ) : (
              <button
                className="fish-login-button"
                type="button"
                onClick={() => {
                  setErreurConnexion("");
                  setModeInscription(false);
                  loginDialogRef.current?.showModal();
                }}
              >
                Se connecter
              </button>
            )}
          </nav>
        </header>

        <dialog
          ref={loginDialogRef}
          className="fish-login-dialog"
          aria-labelledby="login-title"
          onCancel={(event) => {
            if (connexionEnCours) event.preventDefault();
          }}
        >
          <h2 id="login-title">
            {modeInscription ? "Créer un compte" : "Connexion"}
          </h2>

          <form
            key={modeInscription ? "inscription" : "connexion"}
            onSubmit={modeInscription ? inscrire : connecter}
          >
            {modeInscription && (
              <>
                <label htmlFor="register-role">Type de compte</label>
                <select
                  id="register-role"
                  name="role"
                  defaultValue="client"
                  required
                >
                  <option value="client">Restaurant</option>
                  <option value="vendeur">Poissonnier</option>
                </select>

                <label htmlFor="restaurant-name">Nom de l’établissement</label>
                <input
                  id="restaurant-name"
                  name="name"
                  autoComplete="organization"
                  required
                />
              </>
            )}

            <label htmlFor="login-email">Adresse e-mail</label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="username"
              required
            />

            <label htmlFor="login-password">Mot de passe</label>

            <div className="fish-password-field">
              <input
                id="login-password"
                name="password"
                type={motDePasseVisible ? "text" : "password"}
                autoComplete={modeInscription ? "new-password" : "current-password"}
                minLength={modeInscription ? 8 : undefined}
                required
              />

              <button
                className="fish-password-eye"
                type="button"
                aria-controls="login-password"
                aria-label={
                  motDePasseVisible ? "Masquer le mot de passe" : "Afficher le mot de passe"
                }
                onClick={() => setMotDePasseVisible((visible) => !visible)}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7S2 12 2 12Z" />
                  <circle cx="12" cy="12" r="3" />
                  {motDePasseVisible && <path d="M3 3l18 18" />}
                </svg>
              </button>
            </div>

            {modeInscription && (
              <>
                <label htmlFor="register-confirmation">Confirmer le mot de passe</label>
                <input
                  id="register-confirmation"
                  name="password_confirmation"
                  type="password"
                  autoComplete="new-password"
                  required
                />
              </>
            )}

            {erreurConnexion && <p role="alert">{erreurConnexion}</p>}

            <button
              className="fish-login-close"
              type="button"
              disabled={connexionEnCours}
              onClick={() => loginDialogRef.current?.close()}
            >
              Fermer
            </button>

            <button
              type="submit"
              className="fish-login-button"
              disabled={connexionEnCours}
            >
              {connexionEnCours
                ? "Veuillez patienter…"
                : modeInscription
                  ? "S’inscrire"
                  : "Se connecter"}
            </button>

            <p>
              <button
                className="fish-login-close fish-login-switch"
                type="button"
                disabled={connexionEnCours}
                onClick={() => {
                  setErreurConnexion("");
                  setModeInscription((actuel) => !actuel);
                }}
              >
                {modeInscription ? "J’ai déjà un compte" : "Créer un compte"}
              </button>
            </p>
          </form>
        </dialog>

        {estClient && favoris.erreur && (
          <p role="alert" className="erreur-favoris">
            {favoris.erreur}{" "}
            <button className="avis-lien" type="button" onClick={favoris.actualiser}>
              Actualiser
            </button>
          </p>
        )}

        {session && vueActive === "notifications" ? (
          <Notifications key={session.user.id} boite={boite} onRetour={retourAuCatalogue} />
        ) : session?.user?.role === "admin" && vueActive === "admin" ? (
          <EspaceAdmin key={session.user.id} token={session.token} onRetour={retourAuCatalogue} />
        ) : session?.user?.role === "livreur" && ["tableau-livreur", "mes-livraisons"].includes(vueActive) ? (
          <EspaceLivreur
            key={session.user.id}
            token={session.token}
            vue={vueActive}
            ouvrir={ouvrirVue}
            onRetour={retourAuCatalogue}
          />
        ) : ["mes-produits", "tableau-vendeur"].includes(vueActive) && session?.user?.role === "vendeur" ? (
          <EspaceVendeur
            key={session.user.id + "-" + vueActive}
            vue={vueActive}
            token={session.token}
            ouvrir={ouvrirVue}
            onRetour={retourAuCatalogue}
            onChangeCatalogue={() => {
              setPage(1);
              setErreur("");
              setVersionCatalogue((v) => v + 1);
            }}
          />
        ) : vueActive === "vendeur" && session?.user?.role === "vendeur" ? (
          <CommandesVendeur
            key={session.user.id}
            token={session.token}
            onRetour={retourAuCatalogue}
          />
        ) : vueActive === "commandes" && session?.user?.role === "client" ? (
          <MesCommandes
            key={session.user.id}
            token={session.token}
            onRetour={retourAuCatalogue}
          />
        ) : vueActive === "panier" && session?.user?.role === "client" ? (
          <Panier
            key={session.user.id}
            token={session.token}
            onRetour={retourAuCatalogue}
          />
        ) : produit ? (
          <section
            className="fiche-produit"
            id="fiche-produit"
            aria-labelledby="fiche-produit-titre"
          >
            <button
              className="fiche-produit__retour"
              type="button"
              onClick={vueActive === "favoris"
                ? (event) => ouvrirVue(event, "favoris")
                : retourAuCatalogue}
            >
              {vueActive === "favoris" ? "← Retour aux favoris" : "← Retour au catalogue"}
            </button>

            <div className="fiche-produit__grille">
              <div className="produit-card__photo">
                {estClient && <Coeur article={produit} favoris={favoris} />}
                {produit.image ? (
                  <img src={produit.image} alt={produit.nom} />
                ) : (
                  <span>Photo indisponible</span>
                )}
              </div>

              <div className="fiche-produit__infos">
                <p>{produit.vendeur}</p>
                <h1 id="fiche-produit-titre">{produit.nom}</h1>
                <p className="produit-card__prix">
                  {Number(produit.prixParKg).toFixed(2)} DH/kg
                </p>
                <p>
                  {produit.stockKg > 0
                    ? `${produit.stockKg} kg disponibles`
                    : "Rupture de stock"}
                </p>

                {session?.user?.role === "client" && produit.stockKg > 0 && (
                  <form onSubmit={ajouterAuPanier}>
                    <label htmlFor="quantite">Quantité souhaitée (kg)</label>
                    <input
                      id="quantite"
                      type="number"
                      min="1"
                      max={produit.stockKg}
                      step="1"
                      value={quantite}
                      onChange={(event) => setQuantite(event.target.value)}
                      required
                    />
                    <p>Total estimé : {montant.toFixed(2)} DH</p>
                    <button
                      className="fish-login-button"
                      type="submit"
                      disabled={ajoutEnCours}
                    >
                      {ajoutEnCours ? "Ajout en cours…" : "Ajouter au panier"}
                    </button>
                  </form>
                )}

                {!session && produit.stockKg > 0 && (
                  <button
                    className="fish-login-button"
                    type="button"
                    onClick={() => {
                      setErreurConnexion("");
                      setModeInscription(false);
                      loginDialogRef.current?.showModal();
                    }}
                  >
                    Se connecter pour commander
                  </button>
                )}

                <p
                  role="status"
                  className={`fiche-produit__message${ajoutReussi ? " fiche-produit__message--succes" : ""}`}
                >
                  {message}
                </p>
              </div>
            </div>
            <AvisProduit
              key={produit.id + "-" + (session?.user?.id ?? "public")}
              produitId={produit.id}
              session={session}
            />
          </section>
        ) : vueActive === "favoris" && estClient ? (
          <section className="fiche-produit mes-favoris" id="mes-favoris">
            <button type="button" className="fiche-produit__retour" onClick={retourAuCatalogue}>
              ← Retour au catalogue
            </button>
            <h1>Mes favoris</h1>
            {!favoris.liste && !favoris.erreur && <p role="status">Chargement des favoris…</p>}
            {favoris.liste?.length === 0 && (
              <p className="panier__vide">Sélectionnez le cœur sur un produit pour le retrouver ici.</p>
            )}
            {favoris.liste?.length > 0 && (
              <GrilleProduits articles={favoris.liste} favoris={favoris} onVoir={voirProduit} />
            )}
          </section>
        ) : (
          <>
            <section
              id="catalogue"
              className="fish-intro"
              aria-labelledby="fish-slogan"
            >
              <h1 id="fish-slogan">De la pêche jusqu'aux mains de votre chef</h1>
            </section>

            <form
              className="catalogue-filtres"
              onSubmit={(event) => {
                event.preventDefault();

                const nouvelleRecherche = recherche.trim();
                if (page === 1 && nouvelleRecherche === rechercheAppliquee) return;

                preparerChargement();
                setPage(1);
                setRechercheAppliquee(nouvelleRecherche);
              }}
            >
              <input
                type="search"
                aria-label="Rechercher un produit"
                placeholder="Rechercher un produit…"
                value={recherche}
                onChange={(event) => setRecherche(event.target.value)}
              />

              <button type="submit">Rechercher</button>
              <select
                aria-label="Catégorie"
                value={categorie}
                onChange={(event) => {
                  preparerChargement();
                  setPage(1);
                  setCategorie(event.target.value);
                }}
              >
                <option value="">Toutes les catégories</option>
                <option value="Poisson">Poissons</option>
                <option value="Crustacés">Crustacés</option>
              </select>
            </form>

            {chargement && <p role="status">Chargement des produits...</p>}
            {erreur && <p role="alert">{erreur}</p>}

            {!chargement && !erreur && produits.length === 0 && (
              <p role="status">
                {rechercheAppliquee || categorie
                  ? "Aucun produit ne correspond à votre recherche."
                  : "Aucun produit disponible."}
              </p>
            )}

            {!chargement && !erreur && produits.length > 0 && (
              <>
                <GrilleProduits
                  articles={produits}
                  favoris={estClient ? favoris : null}
                  onVoir={voirProduit}
                />

                {dernierePage > 1 && (
                  <nav className="catalogue-pagination" aria-label="Pagination du catalogue">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((current) => current - 1)}
                    >
                      ← Précédent
                    </button>

                    <span aria-live="polite">Page {page} sur {dernierePage}</span>

                    <button
                      type="button"
                      disabled={page >= dernierePage}
                      onClick={() => setPage((current) => current + 1)}
                    >
                      Suivant →
                    </button>
                  </nav>
                )}
              </>
            )}
          </>
        )}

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

      <footer className="fish-footer">
        <div className="fish-footer__inner">
          <div>
            <a className="fish-footer__brand" href="#catalogue" onClick={retourAuCatalogue}>
              <img src="/fish2chef-logo.png" alt="Fish2Chef" />
            </a>
            <p>De la pêche jusqu'aux mains de votre chef.</p>
          </div>

          <div>
            <h2>Informations</h2>
            <p>Une marketplace pour les poissonniers et les restaurants.</p>
            <a href="#catalogue" onClick={retourAuCatalogue}>Retour au catalogue</a>
          </div>

          <div>
            <h2>Contact</h2>
            <p>Coordonnées à venir</p>
          </div>
        </div>
      </footer>
    </>
  );
}