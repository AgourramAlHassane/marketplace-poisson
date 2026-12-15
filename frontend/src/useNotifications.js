import { useEffect, useRef, useState } from "react";

async function requete(token, signal, chemin = "") {
  const res = await fetch("/api/notifications" + chemin, {
    method: chemin ? "PATCH" : "GET", signal,
    headers: { Accept: "application/json", Authorization: "Bearer " + token },
  });
  if (res.status === 401) throw new Error("Session expirée. Reconnectez-vous.");
  if (!res.ok) throw new Error("Opération impossible. Actualisez vos notifications.");
  return res.json();
}

export default function useNotifications(token, ouverte) {
  const [etat, setEtat] = useState(null);
  const action = useRef(null);

  useEffect(() => {
    if (!token) {
      setEtat(null);
      return;
    }
    const controle = new AbortController();
    const { signal } = controle;
    let occupe = false;
    let dernier = { token, liste: [], total: null };

    async function charger(chemin = "") {
      if (occupe || signal.aborted) return;
      occupe = true;
      setEtat((avant) => ({
        ...(avant?.token === token ? avant : dernier), charge: true, erreur: "",
      }));
      try {
        if (chemin) await requete(token, signal, chemin);
        const data = await requete(token, signal);
        if (signal.aborted) return;
        if (!Array.isArray(data.notifications) || !Number.isInteger(data.non_lues)) {
          throw new Error("Réponse de notifications invalide.");
        }
        dernier = { token, liste: data.notifications, total: data.non_lues };
        setEtat(dernier);
      } catch (e) {
        if (!signal.aborted) setEtat({ ...dernier, erreur: e instanceof TypeError
          ? "Connexion interrompue. Actualisez les notifications." : e.message });
      } finally {
        occupe = false;
      }
    }
    action.current = charger;
    charger();
    function verifier() {
      if (document.visibilityState === "visible") charger();
    }
    const intervalle = window.setInterval(verifier, 30000);
    document.addEventListener("visibilitychange", verifier);
    return () => {
      action.current = null;
      controle.abort();
      window.clearInterval(intervalle);
      document.removeEventListener("visibilitychange", verifier);
    };
  }, [token, ouverte]);

  const courant = etat?.token === token ? etat : null;
  return {
    liste: courant?.liste ?? [], total: courant?.total ?? null,
    charge: !courant || Boolean(courant.charge), erreur: courant?.erreur,
    actualiser: () => action.current?.(),
    lire: (id) => action.current?.("/" + id + "/read"),
    toutLire: () => action.current?.("/read-all"),
  };
}
