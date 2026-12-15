import { useEffect, useRef, useState } from "react";

const roles = {
  client: "Restaurant", vendeur: "Poissonnier", livreur: "Livreur", admin: "Administrateur",
};

async function comptes(token, signal, champs) {
  const res = await fetch("/api/admin/users", {
    method: champs ? "POST" : "GET",
    signal,
    headers: {
      Accept: "application/json", Authorization: "Bearer " + token,
      ...(champs && { "Content-Type": "application/json" }),
    },
    body: JSON.stringify(champs),
  });
  const data = await res.json().catch(() => null);
  if (res.status === 401) throw new Error("Session expirée. Reconnectez-vous.");
  if (res.status === 403) throw new Error("Accès réservé à l’administration.");
  if (res.status === 422) {
    throw new Error(Object.values(data?.errors || {}).flat().join(" ") || "Vérifiez les champs saisis.");
  }
  if (!res.ok || (champs ? !data?.user?.id : !Array.isArray(data))) {
    throw new Error(champs ? "Création non confirmée. Actualisez la liste avant de réessayer." : "Liste inaccessible.");
  }
  return data;
}

export default function Utilisateurs({ token, version, apresCreation }) {
  const [liste, setListe] = useState(null);
  const [filtre, setFiltre] = useState("");
  const [recherche, setRecherche] = useState("");
  const [ouvert, setOuvert] = useState(false);
  const [limite, setLimite] = useState(10);
  const [charge, setCharge] = useState(true);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const creation = useRef(null);

  useEffect(() => {
    const controle = new AbortController();
    const { signal } = controle;
    setCharge(true);
    setErreur("");
    comptes(token, signal)
      .then((users) => { if (!signal.aborted) setListe(users); })
      .catch(() => {
        if (!signal.aborted) setErreur("Liste inaccessible. Utilisez Actualiser pour réessayer.");
      })
      .finally(() => { if (!signal.aborted) setCharge(false); });
    return () => controle.abort();
  }, [token, version]);

  useEffect(() => () => creation.current?.abort(), [token]);

  async function creer(e) {
    e.preventDefault();
    if (creation.current || charge) return;
    const champs = Object.fromEntries(new FormData(e.currentTarget));
    champs.name = champs.name.trim();
    champs.email = champs.email.trim();
    setMessage("");
    if (!champs.name) return setErreur("Saisissez un nom.");
    if (champs.password !== champs.password_confirmation) {
      return setErreur("Les mots de passe ne correspondent pas.");
    }
    if (!["livreur", "vendeur"].includes(champs.role)) return setErreur("Sélectionnez le rôle.");
    const controle = new AbortController();
    creation.current = controle;
    setEnvoi(true);
    setErreur("");
    try {
      const { user, message } = await comptes(token, controle.signal, champs);
      if (controle.signal.aborted) return;
      setListe((avant) => [user, ...(avant ?? []).filter((u) => u.id !== user.id)]);
      setOuvert(false);
      setRecherche("");
      setFiltre("");
      setLimite(10);
      setMessage(message || "Compte créé.");
      apresCreation();
    } catch (e) {
      if (!controle.signal.aborted) setErreur(e instanceof TypeError
        ? "Connexion interrompue. Vérifiez la liste avant de réessayer." : e.message);
    } finally {
      creation.current = null;
      if (!controle.signal.aborted) setEnvoi(false);
    }
  }

  const terme = recherche.trim().toLowerCase();
  const visibles = (liste ?? []).filter((u) => (!filtre || u.role === filtre)
    && (u.name + " " + u.email).toLowerCase().includes(terme));

  return (
    <div className="fa-users">
      <div className="fa-row">
        <h2>Utilisateurs</h2>
        {!ouvert && <button type="button" className="fish-login-button" disabled={charge}
          onClick={() => { setOuvert(true); setMessage(""); setErreur(""); }}>
          + Créer un compte
        </button>}
      </div>
      {message && <p role="status">{message}</p>}
      {erreur && <p role="alert">{erreur}</p>}
      {ouvert && (
        <form className="fa-box" onSubmit={creer}>
          <h3>Nouveau compte professionnel</h3>
          <fieldset disabled={envoi || charge}>
            <label>Nom ou raison sociale<input name="name" required maxLength={255} /></label>
            <label>Rôle<select name="role" required defaultValue="">
              <option value="" disabled>Choisir un rôle</option>
              <option value="vendeur">Poissonnier</option>
              <option value="livreur">Livreur</option>
            </select></label>
            <label className="fa-wide">Adresse e-mail
              <input type="email" name="email" autoComplete="off" required maxLength={255} />
            </label>
            <label>Mot de passe (8 caractères minimum)
              <input type="password" name="password" autoComplete="new-password" required minLength={8} />
            </label>
            <label>Confirmer le mot de passe
              <input type="password" name="password_confirmation" autoComplete="new-password" required minLength={8} />
            </label>
          </fieldset>
          <div className="fa-tabs">
            <button className="fish-login-button" disabled={envoi || charge}>
              {envoi ? "Création…" : "Créer le compte"}
            </button>
            <button type="button" className="fa-btn" disabled={envoi}
              onClick={() => { setOuvert(false); setErreur(""); }}>Annuler</button>
          </div>
        </form>
      )}
      {charge && <p role="status">Chargement des comptes…</p>}
      {liste && <>
        <div className="fa-row fa-tools">
          <input type="search" placeholder="Nom ou e-mail" aria-label="Rechercher un utilisateur"
            value={recherche} onChange={(e) => { setRecherche(e.target.value); setLimite(10); }} />
          <select aria-label="Filtrer par rôle" value={filtre}
            onChange={(e) => { setFiltre(e.target.value); setLimite(10); }}>
            <option value="">Tous les rôles</option>
            {Object.entries(roles).map(([id, nom]) => <option key={id} value={id}>{nom}</option>)}
          </select>
        </div>
        {!visibles.length && <p>Aucun compte pour cette sélection.</p>}
        {visibles.slice(0, limite).map((u) => (
          <article className="fa-box fa-row" key={u.id}>
            <div><strong>{u.name}</strong><p>{u.email}</p></div>
            <span>{roles[u.role] || u.role}</span>
          </article>
        ))}
        {visibles.length > limite && <button type="button" className="fa-btn"
          onClick={() => setLimite(limite + 10)}>Afficher plus</button>}
      </>}
    </div>
  );
}
