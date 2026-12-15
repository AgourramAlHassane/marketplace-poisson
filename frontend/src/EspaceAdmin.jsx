import Utilisateurs from "./Utilisateurs";
import { useEffect, useRef, useState } from "react";
import "./Admin.css";

const statuts = {
  confirmee: "Confirmée", prete: "Prête", en_route: "En route",
  livree: "Livrée", annulee: "Annulée",
};
const prix = new Intl.NumberFormat("fr-MA", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const attente = (c) => c.statut === "prete" && c.livreur_id == null && !c.livreur;
const disponible = (l) => Number(l.disponible) === 1;

async function api(token, route, signal, methode = "GET", champs) {
  const res = await fetch("/api/" + route, {
    method: methode, signal,
    headers: {
      Accept: "application/json", Authorization: "Bearer " + token,
      ...(champs && { "Content-Type": "application/json" }),
    },
    body: JSON.stringify(champs),
  });
  const json = await res.json().catch(() => null);
  if (res.status === 401) throw new Error("Session expirée. Reconnectez-vous.");
  if (res.status === 403) throw new Error("Accès réservé à l’administration.");
  if (res.status === 409) throw new Error("Attribution impossible. Vérifiez le livreur et la commande.");
  if (res.status === 422) throw new Error(Object.values(json?.errors ?? {}).flat().join(" ") || "Données invalides.");
  if (!res.ok || !json) throw new Error("Réponse inattendue du serveur.");
  return json;
}

function Indicateurs({ stats }) {
  return <dl className="fa-stats">
    {[
      ["En attente d’attribution", stats.commandes_en_attente],
      ["Commandes", stats.commandes],
      ["Commandes livrées", stats.commandes_livrees],
      ["Ventes simulées", prix.format(stats.chiffre_affaires_simule) + " DH"],
      ["Restaurants", stats.clients], ["Poissonniers", stats.vendeurs],
      ["Livreurs", stats.livreurs], ["Produits", stats.produits],
    ].map(([titre, valeur]) => <div key={titre}><dt>{titre}</dt><dd>{valeur}</dd></div>)}
  </dl>;
}

function Commande({ c, libres, bloque, executer }) {
  function attribuer(event) {
    event.preventDefault();
    const id = Number(new FormData(event.currentTarget).get("livreur"));
    const choix = libres.find((l) => Number(l.id) === id);
    if (!choix || bloque) return;
    if (window.confirm("Attribuer la commande n°" + c.id + " à " + choix.name + " ?")) {
      executer("admin/orders/" + c.id + "/assigner", "PATCH", { livreur_id: id });
    }
  }
  return <article className="fa-box">
    <div className="fa-row">
      <h3>Commande n°{c.id} · {c.client?.name || "Restaurant"}</h3>
      <strong>{prix.format(c.total)} DH</strong>
    </div>
    <p className={attente(c) ? "fa-wait" : ""}>
      {statuts[c.statut] ?? c.statut}
      {attente(c) ? " · En attente d’attribution" : c.livreur ? " · " + c.livreur.name : ""}
    </p>
    <details>
      <summary>Voir les détails</summary>
      <p>{c.adresse_livraison}</p>
      {(c.items ?? []).map((a) => <p key={a.id}>
        {a.vendeur?.name || "Poissonnier"} · {a.nom_produit} · {a.quantite} kg · {prix.format(a.sous_total)} DH
      </p>)}
    </details>
    {attente(c) && (libres.length ? (
      <form className="fa-row" onSubmit={attribuer}>
        <select name="livreur" required defaultValue="" disabled={bloque}
          aria-label={"Livreur pour la commande " + c.id}>
          <option value="" disabled>Choisir un livreur</option>
          {libres.map((l) => <option key={l.id} value={l.id}>{l.name} (n°{l.id})</option>)}
        </select>
        <button className="fish-login-button" disabled={bloque}>Attribuer</button>
      </form>
    ) : <p>Aucun livreur disponible pour le moment.</p>)}
  </article>;
}

export default function EspaceAdmin({ token, onRetour }) {
  const [data, setData] = useState(null);
  const [version, setVersion] = useState(0);
  const [vue, setVue] = useState("Commandes");
  const [filtre, setFiltre] = useState("");
  const [mot, setMot] = useState("");
  const [limite, setLimite] = useState(8);
  const [charge, setCharge] = useState(true);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const action = useRef(null);

  useEffect(() => {
    const controle = new AbortController();
    const { signal } = controle;
    let enCours = false;
    async function executer(route, methode, champs) {
      if (enCours || signal.aborted) return;
      enCours = true;
      setCharge(true);
      setMessage("");
      setErreur("");
      let confirme = false;
      try {
        if (route) {
          const resultat = await api(token, route, signal, methode, champs);
          if (signal.aborted) return;
          confirme = true;
          setMessage(resultat.commandes_attribuees != null
            ? "Commandes attribuées automatiquement : " + resultat.commandes_attribuees
            : resultat.message || "Attribution enregistrée.");
        }
        const [stats, commandes, livreurs] = await Promise.all(
          ["dashboard", "admin/orders", "admin/livreurs"].map((url) => api(token, url, signal))
        );
        if (!Array.isArray(commandes) || !Array.isArray(livreurs) || stats.commandes == null) {
          throw new Error("Format de réponse incorrect.");
        }
        if (!signal.aborted) setData({ stats, commandes, livreurs });
      } catch (e) {
        if (!signal.aborted) {
          const texte = e instanceof TypeError ? "Connexion interrompue." : e.message;
          setErreur((confirme ? "Actualisation impossible. " : "") + texte + " Actualisez avant de continuer.");
        }
      } finally {
        enCours = false;
        if (!signal.aborted) setCharge(false);
      }
    }
    action.current = executer;
    executer();
    return () => { controle.abort(); action.current = null; };
  }, [token]);

  const { stats, commandes = [], livreurs = [] } = data ?? {};
  const occupes = new Set(commandes.filter((c) => ["prete", "en_route"].includes(c.statut))
    .map((c) => Number(c.livreur_id ?? c.livreur?.id)));
  const libres = livreurs.filter((l) => disponible(l) && !occupes.has(Number(l.id)));
  const recherche = mot.trim().toLowerCase().replace(/^#/, "");
  const liste = commandes.filter((c) =>
    (filtre === "attente" ? attente(c) : !filtre || c.statut === filtre) &&
    (String(c.id).includes(recherche) || c.client?.name?.toLowerCase().includes(recherche))
  );
  const bloque = charge || Boolean(erreur);
  return (
    <section id="administration" className="fish-admin">
      <button className="fiche-produit__retour" type="button" onClick={onRetour}>← Retour au catalogue</button>
      <div className="fa-row">
        <h1>Administration</h1>
        <button type="button" className="fa-btn" disabled={charge} onClick={() => { setVersion((v) => v + 1); action.current(); }}>Actualiser</button>
      </div>
      {charge && <p role="status">Mise à jour…</p>}
      {message && <p role="status">{message}</p>}
      {erreur && <p role="alert">{erreur}</p>}
      {stats && <>
        <Indicateurs stats={stats} />
        <div className="fa-row">
          <div className="fa-tabs">
            {["Commandes", "Livreurs", "Utilisateurs"].map((nom) => (
              <button key={nom} type="button" className="fa-btn" aria-pressed={vue === nom}
                onClick={() => setVue(nom)}>{nom}</button>
            ))}
          </div>
          {vue !== "Utilisateurs" && <button type="button" className="fish-login-button"
            disabled={bloque || !commandes.some(attente) || !libres.length}
            onClick={() => {
              if (window.confirm("Relancer l’attribution automatique pour toutes les commandes en attente ?")) {
                action.current("admin/attribution-automatique", "POST");
              }
            }}>Relancer l’attribution automatique</button>}
        </div>
        {vue === "Utilisateurs" ? (
          <Utilisateurs token={token} version={version} apresCreation={() => action.current?.()} />
        ) : vue === "Commandes" ? <>
          <div className="fa-row fa-tools">
            <input type="search" placeholder="N° ou restaurant" aria-label="Rechercher une commande"
              value={mot} onChange={(e) => { setMot(e.target.value); setLimite(8); }} />
            <select value={filtre} aria-label="Filtrer les commandes"
              onChange={(e) => { setFiltre(e.target.value); setLimite(8); }}>
              <option value="">Tous les statuts</option>
              <option value="attente">En attente d’attribution</option>
              {Object.entries(statuts).map(([id, nom]) => <option key={id} value={id}>{nom}</option>)}
            </select>
          </div>
          {!liste.length && <p>Aucune commande pour cette sélection.</p>}
          {liste.slice(0, limite).map((c) => <Commande key={c.id} c={c} libres={libres}
            bloque={bloque} executer={(...args) => action.current(...args)} />)}
          {liste.length > limite && <button type="button" className="fa-btn"
            onClick={() => setLimite(limite + 8)}>Afficher plus</button>}
        </> : <>
          <p>Livreurs disponibles · {libres.length} sur {livreurs.length}</p>
          {livreurs.map((l) => <div className="fa-box fa-row" key={l.id}>
            <strong>{l.name} (n°{l.id})</strong>
            <span>{occupes.has(Number(l.id)) ? "En mission" : disponible(l) ? "Disponible" : "Indisponible"}</span>
          </div>)}
        </>}
      </>}
    </section>
  );
}
