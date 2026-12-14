import { useEffect, useState } from "react";

const formatNote = new Intl.NumberFormat("fr-MA", { maximumFractionDigits: 1 });

export default function AvisProduit({ produitId, session }) {
  const [donnees, setDonnees] = useState(null);
  const [eligible, setEligible] = useState(null);
  const [erreurAchat, setErreurAchat] = useState(false);
  const [edition, setEdition] = useState(false);
  const [note, setNote] = useState("");
  const [commentaire, setCommentaire] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [version, setVersion] = useState(0);
  const token = session?.user?.role === "client" ? session.token : null;
  const utilisateur = session?.user?.id;
  const url = "/api/products/" + produitId + "/reviews";
  const monAvis = donnees?.avis.find((avis) =>
    Number(avis.user_id ?? avis.user?.id) === Number(utilisateur)
  );

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;

    async function chargerAvis() {
      try {
        const response = await fetch(url, { signal, headers: { Accept: "application/json" } });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (signal.aborted) return;
        const avis = data.avis.find((ligne) =>
          Number(ligne.user_id ?? ligne.user?.id) === Number(utilisateur)
        );
        setNote(avis ? String(Number(avis.note)) : "");
        setCommentaire(avis?.commentaire ?? "");
        setDonnees(data);
      } catch {
        if (!signal.aborted) setErreur("Impossible de charger les avis.");
      }
    }

    async function verifierAchat() {
      try {
        const response = await fetch("/api/orders", {
          signal,
          headers: { Accept: "application/json", Authorization: "Bearer " + token },
        });
        if (!response.ok) throw new Error();
        const commandes = await response.json();
        const livre = commandes.some((commande) =>
          commande.statut === "livree" &&
          commande.items.some((ligne) => Number(ligne.product_id) === Number(produitId))
        );
        if (!signal.aborted) setEligible(livre);
      } catch {
        if (!signal.aborted) setErreurAchat(true);
      }
    }

    chargerAvis();
    if (token) verifierAchat();
    return () => controller.abort();
  }, [url, produitId, token, utilisateur, version]);

  function actualiser() {
    setErreur("");
    setEdition(false);
    setErreurAchat(false);
    setEligible(null);
    setDonnees(null);
    setVersion((v) => v + 1);
  }

  async function enregistrer(suppression) {
    if (enCours || !token) return;
    if (suppression && !window.confirm("Supprimer votre avis ?")) return;
    setErreur("");
    setMessage("");
    setEnCours(true);
    try {
      const response = await fetch(url, {
        method: suppression ? "DELETE" : "POST",
        headers: {
          Accept: "application/json",
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        },
        body: suppression ? undefined : JSON.stringify({
          note: Number(note.replace(",", ".")),
          commentaire: commentaire.trim() || null,
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setErreur(Object.values(data?.errors ?? {}).flat()[0] ?? data?.message ?? "Opération impossible.");
        return;
      }
      setMessage(suppression ? "Avis supprimé." : "Avis enregistré.");
      actualiser();
    } catch {
      setErreur("Connexion interrompue. Vérifiez vos avis avant de réessayer.");
    } finally {
      setEnCours(false);
    }
  }

  function changerEdition(active) {
    setErreur("");
    setMessage("");
    setNote(String(Number(monAvis.note)));
    setCommentaire(monAvis.commentaire ?? "");
    setEdition(active);
  }

  const formulaire = (
    <form onSubmit={(event) => {
      event.preventDefault();
      enregistrer(false);
    }}>
      <h3>{monAvis ? "Modifier mon avis" : "Donner mon avis"}</h3>
      <label htmlFor="note">Note sur 5</label>
      <input
        id="note" autoFocus={edition} type="text" inputMode="decimal" required
        pattern="[1-4]([.,][0-9])?|5([.,]0)?"
        title="De 1 à 5, avec une décimale maximum, par exemple 4,5"
        placeholder="4,5" value={note} disabled={enCours}
        onChange={(event) => setNote(event.target.value)}
      />
      <label htmlFor="commentaire">Commentaire (facultatif)</label>
      <textarea
        id="commentaire" rows={3} maxLength={1000} disabled={enCours}
        value={commentaire} onChange={(event) => setCommentaire(event.target.value)}
      />
      <button className="fish-login-button" disabled={enCours} type="submit">
        {enCours ? "En cours…" : monAvis ? "Enregistrer les modifications" : "Publier mon avis"}
      </button>
      {edition && (
        <button type="button" className="avis-lien" disabled={enCours}
          onClick={() => changerEdition(false)}>
          Annuler
        </button>
      )}
    </form>
  );

  return (
    <section className="avis-produit" aria-labelledby="titre-avis">
      <h2 id="titre-avis">Avis des restaurants</h2>
      {message && <p role="status">{message}</p>}
      {erreur && <p role="alert">{erreur}</p>}
      {!donnees && !erreur && <p role="status">Chargement des avis…</p>}
      {erreurAchat && <p role="alert">Impossible de vérifier vos commandes.</p>}
      {((!donnees && erreur) || erreurAchat) && (
        <button type="button" className="avis-lien" onClick={actualiser}>Réessayer</button>
      )}

      {donnees && (
        <>
          {donnees.nombre_avis > 0 ? (
            <p><strong>★ {formatNote.format(donnees.moyenne)}/5</strong> · {donnees.nombre_avis} avis</p>
          ) : (
            <p>Aucun avis pour le moment.</p>
          )}

          {token && eligible && !monAvis && formulaire}

          {token && eligible === false && !erreurAchat && !monAvis && (
            <p>Vous pourrez donner votre avis après la livraison de ce produit.</p>
          )}
          {donnees.avis.map((avis) => (
            <article key={avis.id}>
              <strong>{avis.user?.name ?? "Restaurant"}</strong> · ★ {formatNote.format(avis.note)}/5
              {avis.commentaire && <p>{avis.commentaire}</p>}
              {token && avis === monAvis && (
                edition ? formulaire : (
                  <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
                    {eligible && (
                      <button type="button" className="avis-lien" disabled={enCours}
                        onClick={() => changerEdition(true)}>
                        Modifier
                      </button>
                    )}
                    <button className="avis-lien" type="button" disabled={enCours}
                      onClick={() => enregistrer(true)}>
                      Supprimer mon avis
                    </button>
                  </div>
                )
              )}
            </article>
          ))}
        </>
      )}
    </section>
  );
}
