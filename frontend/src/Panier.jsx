import { useEffect, useState } from "react";

const formatPrix = new Intl.NumberFormat("fr-MA", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

function headersPanier(token) {
    return {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
    };
}

async function lirePanier(token, signal) {
    const response = await fetch("/api/cart", {
        headers: headersPanier(token),
        signal,
    });

    if (response.status === 401) {
        throw new Error(
            "Votre session a expiré. Reconnectez-vous pour consulter votre panier."
        );
    }

    if (!response.ok) {
        throw new Error("Impossible de charger le panier.");
    }

    return response.json();
}

export default function Panier({ token, onRetour }) {
    const [panier, setPanier] = useState(null);
    const [erreur, setErreur] = useState("");
    const [retraitEnCours, setRetraitEnCours] = useState(null);
    const [modificationEnCours, setModificationEnCours] = useState(null);
    const [actualisation, setActualisation] = useState(0);

    const [commandeEnRevision, setCommandeEnRevision] = useState(false);
    const [adresseLivraison, setAdresseLivraison] = useState("");
    const [telephoneLivraison, setTelephoneLivraison] = useState("");
    const [confirmationEnCours, setConfirmationEnCours] = useState(false);
    const [erreurCommande, setErreurCommande] = useState("");
    const [commandeConfirmee, setCommandeConfirmee] = useState(null);

    const [telechargementEnCours, setTelechargementEnCours] = useState(false);
    const [erreurPdf, setErreurPdf] = useState("");

    const operationEnCours =
        retraitEnCours !== null ||
        modificationEnCours !== null ||
        confirmationEnCours;

    useEffect(() => {
        const controller = new AbortController();

        lirePanier(token, controller.signal)
            .then((data) => {
                if (!controller.signal.aborted) setPanier(data);
            })
            .catch((error) => {
                if (!controller.signal.aborted) setErreur(error.message);
            });

        return () => controller.abort();
    }, [token, actualisation]);

    async function retirerDuPanier(id) {
        if (operationEnCours) return;

        setRetraitEnCours(id);
        setErreur("");
        setErreurCommande("");

        try {
            const response = await fetch(`/api/cart/${id}`, {
                method: "DELETE",
                headers: headersPanier(token),
            });

            if (response.status === 401) {
                throw new Error(
                    "Votre session a expiré. Reconnectez-vous pour modifier votre panier."
                );
            }

            if (!response.ok) {
                throw new Error(
                    "Impossible de retirer cet article. Veuillez réessayer."
                );
            }

            setPanier(null);
            setActualisation((version) => version + 1);
        } catch (error) {
            setErreur(error.message);
        } finally {
            setRetraitEnCours(null);
        }
    }

    async function modifierQuantite(id, nouvelleQuantite) {
        if (operationEnCours) return;

        setModificationEnCours(id);
        setErreur("");
        setErreurCommande("");

        try {
            const response = await fetch(`/api/cart/${id}`, {
                method: "PATCH",
                headers: {
                    ...headersPanier(token),
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ quantite: nouvelleQuantite }),
            });

            if (response.status === 401) {
                throw new Error(
                    "Votre session a expiré. Reconnectez-vous pour modifier votre panier."
                );
            }

            if (!response.ok) {
                const data = await response.json().catch(() => null);
                throw new Error(
                    data?.message ?? "Impossible de modifier la quantité."
                );
            }

            setPanier(await response.json());
        } catch (error) {
            setErreur(error.message);
        } finally {
            setModificationEnCours(null);
        }
    }

    async function confirmerCommande(event) {
        event.preventDefault();

        if (operationEnCours || !panier?.items.length || commandeConfirmee) {
            return;
        }

        const adresse = adresseLivraison.trim();
        if (!adresse) {
            setErreurCommande("Saisissez votre adresse de livraison.");
            return;
        }

        setConfirmationEnCours(true);
        setErreurCommande("");

        try {
            const response = await fetch("/api/orders", {
                method: "POST",
                headers: {
                    ...headersPanier(token),
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    adresse_livraison: adresse,
                    telephone_livraison: telephoneLivraison.trim(),
                }),
            });

            if (response.status === 401) {
                throw new Error(
                    "Votre session a expiré. Reconnectez-vous pour confirmer votre commande."
                );
            }

            const data = await response.json().catch(() => null);

            if (!response.ok) {
                const erreurValidation = Object.values(data?.errors ?? {}).flat()[0];

                throw new Error(
                    erreurValidation ??
                    data?.message ??
                    "Impossible de confirmer la commande."
                );
            }

            if (!data?.order?.id) {
                throw new Error(
                    "Le numéro de commande est indisponible. Vérifiez vos commandes avant de réessayer."
                );
            }

            setCommandeConfirmee(data.order);
            setCommandeEnRevision(false);
            setPanier({ items: [], total: 0 });
        } catch (error) {
            setErreurCommande(
                error instanceof TypeError
                    ? "La confirmation n’a pas pu être vérifiée. Vérifiez vos commandes avant de réessayer."
                    : error.message
            );
        } finally {
            setConfirmationEnCours(false);
        }
    }

    async function telechargerPdf() {
        if (!commandeConfirmee || telechargementEnCours) return;

        const id = commandeConfirmee.id;
        setTelechargementEnCours(true);
        setErreurPdf("");

        try {
            const response = await fetch(`/api/orders/${id}/pdf`, {
                headers: headersPanier(token),
            });

            if (response.status === 401) {
                throw new Error(
                    "Votre session a expiré. Reconnectez-vous pour télécharger le PDF."
                );
            }

            if (!response.ok || !response.headers.get("Content-Type")?.includes("application/pdf")) {
                throw new Error("Impossible de télécharger le PDF de la commande.");
            }

            const url = URL.createObjectURL(await response.blob());
            const lien = document.createElement("a");
            lien.href = url;
            lien.download = `commande-${id}.pdf`;

            document.body.appendChild(lien);
            lien.click();
            lien.remove();

            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (error) {
            setErreurPdf(error.message);
        } finally {
            setTelechargementEnCours(false);
        }
    }

    return (
        <section
            id="panier"
            className="fiche-produit panier"
            aria-labelledby="panier-titre"
        >
            <button
                type="button"
                className="fiche-produit__retour"
                onClick={onRetour}
                disabled={confirmationEnCours}
            >
                ← Retour au catalogue
            </button>

            <h1 id="panier-titre">
                {commandeConfirmee ? "Commande confirmée" : "Mon panier"}
            </h1>

            {commandeConfirmee ? (
                <div className="panier__recap">
                    <p role="status">Votre commande n°{commandeConfirmee.id} a été confirmée.</p>
                    <p>Adresse de livraison : {commandeConfirmee.adresse_livraison}</p>
                    {commandeConfirmee.telephone_livraison && (
                        <p>Téléphone de livraison : {commandeConfirmee.telephone_livraison}</p>
                    )}

                    <div className="panier__total">
                        <span>Total de la commande</span>
                        <strong>{formatPrix.format(commandeConfirmee.total)} DH</strong>
                    </div>

                    <button
                        type="button"
                        className="fish-login-button panier__checkout"
                        disabled={telechargementEnCours}
                        onClick={telechargerPdf}
                    >
                        {telechargementEnCours
                            ? "Téléchargement…"
                            : "Télécharger le PDF"}
                    </button>

                    {erreurPdf && (
                        <p className="panier__erreur" role="alert">{erreurPdf}</p>
                    )}
                </div>
            ) : (
                <>
                    {erreur && <p className="panier__erreur" role="alert">{erreur}</p>}

                    {!panier && (
                        erreur ? (
                            <button
                                type="button"
                                className="fish-login-button"
                                onClick={() => {
                                    setErreur("");
                                    setActualisation((version) => version + 1);
                                }}
                            >
                                Réessayer
                            </button>
                        ) : (
                            <p role="status">Chargement du panier…</p>
                        )
                    )}

                    {panier?.items.length === 0 && (
                        <p className="panier__vide" role="status">Votre panier est vide.</p>
                    )}

                    {panier?.items.length > 0 && (
                        <div className="panier__grille">
                            <ul className="panier__liste" role="list">
                                {panier.items.map(({ id, product, quantite }) => {
                                    const nom = product?.nom ?? "Produit indisponible";
                                    const quantiteKg = Number(quantite);
                                    const stockKg = Number(product?.stock ?? 0);

                                    return (
                                        <li className="panier__article" key={id}>
                                            <div className="panier__photo">
                                                {product?.image ? (
                                                    <img src={product.image} alt="" loading="lazy" />
                                                ) : (
                                                    <span>Sans photo</span>
                                                )}
                                            </div>

                                            <div className="panier__infos">
                                                <h2>{nom}</h2>

                                                {product?.vendeur?.name && (
                                                    <p>{product.vendeur.name}</p>
                                                )}

                                                <p>
                                                    {product
                                                        ? `${formatPrix.format(Number(product.prix))} DH/kg`
                                                        : `${quantiteKg} kg`}
                                                </p>

                                                {product && (
                                                    <p className={`panier__stock${stockKg <= 5 ? " panier__stock--bas" : ""}`}>
                                                        {stockKg <= 0
                                                            ? "Rupture de stock"
                                                            : stockKg <= 5
                                                                ? `Seulement ${stockKg} kg en stock`
                                                                : `${stockKg} kg disponibles`}
                                                    </p>
                                                )}

                                                <button
                                                    type="button"
                                                    className="panier__retrait"
                                                    disabled={operationEnCours}
                                                    aria-label={`Retirer ${nom} du panier`}
                                                    onClick={() => retirerDuPanier(id)}
                                                >
                                                    {retraitEnCours === id ? "Retrait en cours…" : "Retirer"}
                                                </button>
                                            </div>

                                            {product && (
                                                <div className="panier__montant">
                                                    <strong className="panier__sous-total">
                                                        {formatPrix.format(Number(product.prix) * quantiteKg)} DH
                                                    </strong>

                                                    <div
                                                        className="panier__quantite"
                                                        role="group"
                                                        aria-label={`Quantité de ${nom}`}
                                                        aria-busy={modificationEnCours === id}
                                                    >
                                                        <button
                                                            type="button"
                                                            aria-label={`Diminuer la quantité de ${nom}`}
                                                            disabled={
                                                                operationEnCours ||
                                                                quantiteKg <= 1 ||
                                                                quantiteKg - 1 > stockKg
                                                            }
                                                            onClick={() => modifierQuantite(id, quantiteKg - 1)}
                                                        >
                                                            −
                                                        </button>

                                                        <span aria-live="polite">{quantiteKg} kg</span>

                                                        <button
                                                            type="button"
                                                            aria-label={`Augmenter la quantité de ${nom}`}
                                                            disabled={operationEnCours || quantiteKg >= stockKg}
                                                            onClick={() => modifierQuantite(id, quantiteKg + 1)}
                                                        >
                                                            +
                                                        </button>
                                                    </div>

                                                    {quantiteKg > stockKg && (
                                                        <p className="panier__erreur">
                                                            Stock disponible : {stockKg} kg.
                                                        </p>
                                                    )}
                                                </div>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>

                            <aside className="panier__recap" aria-labelledby="panier-recap-titre">
                                <h2 id="panier-recap-titre">Récapitulatif</h2>
                                <p>
                                    {panier.items.length} {panier.items.length === 1 ? "article" : "articles"}
                                </p>

                                <div className="panier__total">
                                    <span>Total estimé</span>
                                    <strong>{formatPrix.format(panier.total)} DH</strong>
                                </div>

                                {commandeEnRevision ? (
                                    <form
                                        className="panier__checkout"
                                        aria-labelledby="checkout-titre"
                                        onSubmit={confirmerCommande}
                                    >
                                        <h3 id="checkout-titre">Vérifier la commande</h3>
                                        <p>Vérifiez les articles, les quantités et le total estimé.</p>
                                        <p>Paiement simulé</p>

                                        <label htmlFor="adresse-livraison">
                                            Adresse de livraison
                                        </label>
                                        <textarea
                                            id="adresse-livraison"
                                            name="adresse_livraison"
                                            autoComplete="street-address"
                                            rows={3}
                                            maxLength={255}
                                            value={adresseLivraison}
                                            onChange={(event) => setAdresseLivraison(event.target.value)}
                                            disabled={confirmationEnCours}
                                            required
                                        />

                                        <label htmlFor="telephone-livraison">Téléphone de livraison</label>
                                        <input
                                            id="telephone-livraison"
                                            name="telephone_livraison"
                                            type="tel"
                                            autoComplete="tel"
                                            placeholder="06 12 34 56 78"
                                            maxLength={32}
                                            value={telephoneLivraison}
                                            onChange={(event) => setTelephoneLivraison(event.target.value)}
                                            disabled={confirmationEnCours}
                                            required
                                        />

                                        {erreurCommande && (
                                            <p className="panier__erreur" role="alert">
                                                {erreurCommande}
                                            </p>
                                        )}

                                        <button
                                            type="submit"
                                            className="fish-login-button"
                                            disabled={operationEnCours}
                                        >
                                            {confirmationEnCours
                                                ? "Confirmation en cours…"
                                                : "Confirmer la commande"}
                                        </button>

                                        <button
                                            type="button"
                                            className="panier__retrait"
                                            disabled={confirmationEnCours}
                                            onClick={() => {
                                                setCommandeEnRevision(false);
                                                setErreurCommande("");
                                            }}
                                        >
                                            Revenir au panier
                                        </button>
                                    </form>
                                ) : (
                                    <button
                                        type="button"
                                        className="fish-login-button panier__checkout"
                                        disabled={operationEnCours}
                                        onClick={() => setCommandeEnRevision(true)}
                                    >
                                        Passer la commande
                                    </button>
                                )}
                            </aside>
                        </div>
                    )}
                </>
            )}
        </section>
    );
}