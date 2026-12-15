# Fish2Chef

Fish2Chef permet à un restaurant de commander des produits de la mer auprès de plusieurs poissonniers en une seule fois. Chaque vendeur prépare ses propres articles. Dès que tous les articles sont prêts, la plateforme recherche un livreur disponible pour l’ensemble de la commande.

Projet de **Programmation web dynamique** réalisé par **Agourram Al Hassane** à la Faculté des sciences d’Agadir, sous l’encadrement de Pr. IDRAIS et Pr. N. RIDA.

## Fonctionnalités par rôle

| Espace | Actions principales |
| --- | --- |
| Restaurant | Rechercher et filtrer les produits, parcourir le catalogue paginé, gérer le panier et les favoris, commander, suivre la livraison, télécharger le PDF et évaluer les produits livrés. |
| Poissonnier | Ajouter, consulter, modifier et supprimer ses produits, repérer les stocks faibles, suivre les ventes simulées et marquer ses articles comme préparés. |
| Livreur | Gérer sa disponibilité, consulter les articles à récupérer par vendeur, appeler le restaurant, démarrer et confirmer la livraison, rechercher une mission dans l’historique. |
| Administrateur | Consulter les statistiques, filtrer les commandes, suivre la disponibilité des livreurs, gérer les attributions, rechercher les utilisateurs et créer des comptes de poissonniers ou de livreurs. |

Chaque utilisateur peut consulter ses notifications et les marquer comme lues individuellement ou en une seule fois. La cloche indique le nombre de notifications non lues.

## Exemple de commande

Un restaurant achète 2 kg de sardines à 25 DH/kg chez un premier vendeur et 1 kg de crevettes roses à 85 DH/kg chez un second. Le restaurant reçoit un seul récapitulatif de **135 DH**. Le paiement est simulé.

| Étape | Règle appliquée |
| --- | --- |
| Confirmée | Laravel vérifie les stocks, enregistre les lignes avec leur prix, déduit les quantités et vide le panier dans une transaction. |
| Prête | Le dernier article préparé déclenche la recherche d’un livreur. La préparation du premier vendeur seul ne suffit pas. |
| En attente d’attribution | La commande reste prête avec un champ `livreur_id` vide. Lorsqu’un livreur se libère, le système relance l’attribution. |
| En route | Le livreur affecté confirme la récupération des produits. |
| Livrée | La mission rejoint l’historique. Le livreur peut recevoir une nouvelle commande et le restaurant peut évaluer les produits. |

Un livreur ne peut avoir qu’une seule mission active. Le PDF est disponible dès la confirmation de la commande.

## Architecture

Le frontend **React** utilise **Vite** et envoie des requêtes HTTP avec `fetch`. Le backend **Laravel** expose une API sous `/api`. Les données transitent en JSON, sauf pour le téléchargement du PDF. **Laravel Sanctum** authentifie les requêtes protégées. Les modèles **Eloquent** accèdent à **MySQL**. **Dompdf** génère le récapitulatif à partir d’une vue Blade.

| Emplacement | Responsabilité |
| --- | --- |
| `frontend/src/App.jsx` | Gérer la session, la navigation par rôle et le catalogue. |
| `frontend/src/Panier.jsx` et `MesCommandes.jsx` | Gérer les achats et afficher le suivi côté restaurant. |
| `frontend/src/EspaceVendeur.jsx` et `CommandesVendeur.jsx` | Gérer les produits et la préparation des articles. |
| `frontend/src/EspaceLivreur.jsx` | Afficher les missions, la disponibilité et l’historique. |
| `frontend/src/EspaceAdmin.jsx` et `Utilisateurs.jsx` | Afficher les statistiques et les outils d’administration. |
| `frontend/src/useNotifications.js` et `Notifications.jsx` | Charger les notifications et synchroniser le compteur. |
| `backend/routes/api.php` | Associer les méthodes HTTP et les URL aux contrôleurs. |
| `backend/app/Http/Controllers/` | Valider les requêtes, contrôler les accès et produire les réponses. |
| `backend/app/Models/` | Décrire les données et les relations entre les modèles. |
| `backend/app/Services/DeliveryService.php` | Centraliser l’attribution des livraisons. |
| `backend/database/migrations/` | Définir les tables et leurs évolutions. |

### Exemple de communication entre React et Laravel

Lorsque le livreur clique sur **Démarrer la livraison**, React envoie une requête `PATCH /api/livreur/orders/{order}/statut` avec le corps JSON suivant.

```json
{ "statut": "en_route" }
```

Laravel vérifie que la commande est attribuée au livreur connecté et que le changement de statut est autorisé. Après confirmation par le serveur, React affiche **En route** et propose **Confirmer la livraison**.

## Installation locale hors Docker

Prévoir PHP avec les extensions requises par Composer et GD pour le logo du PDF, Composer, MySQL, Node.js et npm. Les commandes suivantes utilisent PowerShell depuis la racine du dépôt.

### 1. Préparer le backend

Créer une base MySQL vide dédiée au projet, puis exécuter les commandes suivantes.

```powershell
cd backend
composer install
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Renseigner les paramètres MySQL dans `backend/.env` selon la configuration locale. Ne jamais publier ce fichier sur GitHub.

```dotenv
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=fish2chef
DB_USERNAME=utilisateur_local
DB_PASSWORD=mot_de_passe_local
```

Pour une première installation, générer la clé uniquement si `APP_KEY` est vide. Conserver la clé existante sur une installation déjà configurée.

```powershell
php artisan key:generate
php artisan migrate
php artisan serve --host=127.0.0.1 --port=8000
```

Si le dépôt fournit des données de démonstration, vérifier le contenu de `backend/database/seeders/DatabaseSeeder.php` avant d’exécuter `php artisan db:seed` sur la base de démonstration. L’inscription publique crée un compte restaurant.

### 2. Démarrer le frontend

Dans un second terminal ouvert à la racine du dépôt, lancer les commandes suivantes.

```powershell
cd frontend
npm install
npm run dev
```

Ouvrir l’adresse indiquée par Vite. Vérifier que le proxy de développement transmet les requêtes `/api` au serveur Laravel local. Si la configuration cible un service Docker, adapter la cible à `http://127.0.0.1:8000` pour cette installation hors Docker.

### 3. Vérifier la compilation

Depuis le dossier `frontend`, exécuter la compilation puis prévisualiser le résultat.

```powershell
npm run build
npm run preview
```

Vérifier que Vite génère le dossier `dist`. Pour tester les fonctions connectées, garder Laravel actif et vérifier que le serveur de prévisualisation transmet également les requêtes `/api` au backend.

## Scénario de vérification

Utiliser une base de démonstration avec un restaurant, deux poissonniers, un administrateur et un seul livreur disponible au départ.

1. Rendre le livreur indisponible avant de passer la commande.
2. Commander un produit de chaque vendeur. Vérifier le total, le stock restant et les coordonnées figurant sur le PDF.
3. Préparer les articles du premier vendeur. Vérifier que la commande reste confirmée.
4. Terminer la préparation chez le second vendeur. Vérifier le filtre **En attente d’attribution** dans l’administration.
5. Rendre le livreur disponible. Vérifier l’attribution automatique et la présence des deux vendeurs sur la mission.
6. Démarrer la livraison, vérifier le statut **En route** côté restaurant, puis confirmer la remise.
7. Vérifier l’historique du livreur et le statut **Livrée** côté restaurant. Publier un avis sur un produit livré.
8. Marquer une notification comme lue, puis toutes les autres. Actualiser la page et vérifier que le compteur reste à zéro.

Pour tester l’attribution manuelle séparément, utiliser une autre commande prête sans livreur et vérifier que le livreur choisi reçoit bien la mission.

## Perspectives

Les évolutions envisagées comprennent le paiement en ligne avec gestion des annulations et remboursements, une table dédiée aux catégories, le téléversement des photos, l’attribution par proximité GPS, le suivi géographique et les alertes par e-mail ou SMS.
