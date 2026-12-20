# TECH STORE CAMEROUN

Boutique web de démonstration prête à être personnalisée : catalogue, recherche, panier, formulaire de commande, administration et intégration serveur Dropme pour MTN MoMo / Orange Money.

## 1. Prérequis
- Node.js 18 ou plus récent
- Un hébergement Node.js pour la mise en ligne

## 2. Installation sur ordinateur
1. Décompressez le ZIP.
2. Ouvrez un terminal dans le dossier `tech_store_cameroun`.
3. Exécutez `npm install`.
4. Copiez `.env.example` vers `.env`.
5. Dans `.env`, définissez un mot de passe administrateur fort et un `SESSION_SECRET` aléatoire.
6. Pour tester le paiement, ajoutez une clé API Dropme de test (`dm_test_...`) dans `DROPME_API_KEY`.
7. Lancez `npm start`.
8. Ouvrez `http://localhost:3000`.

## 3. Administration
Cliquez sur « Administration » sur le site, puis utilisez le mot de passe `ADMIN_PASSWORD` configuré dans `.env`.
Vous pouvez ajouter, modifier ou masquer des produits et consulter les commandes.

## 4. Activer les paiements réels
L'intégration utilise l'API Dropme documentée pour le Cameroun :
- MTN : `MTN_MOMO_CMR`
- Orange : `ORANGE_CMR`

Étapes obligatoires avant les encaissements :
1. Créez et vérifiez un compte marchand Dropme et obtenez une clé de production `dm_live_...`.
2. Déployez le site sur un hébergement avec HTTPS.
3. Remplacez `BASE_URL` par l'URL HTTPS publique du site.
4. Ajoutez la clé de production dans `DROPME_API_KEY` côté serveur uniquement.
5. Configurez dans le tableau de bord du prestataire l'URL de callback `https://VOTRE-DOMAINE/webhooks/dropme` si le prestataire le demande.
6. Effectuez d'abord des essais avec la clé sandbox et des numéros de test.
7. Vérifiez les notifications et les paiements avec le prestataire avant l'ouverture commerciale.

Le site ne considère pas une commande comme payée à la simple demande de paiement : il attend le webhook de confirmation. La clé API n'est jamais envoyée au navigateur.

## 5. À personnaliser avant la vente
- Remplacer les produits et prix d'exemple par votre stock réel.
- Ajouter vos vraies photos.
- Définir le numéro WhatsApp professionnel et les frais/délais de livraison.
- Configurer un vrai nom de domaine, HTTPS, sauvegardes et stockage de données persistant.
- Ajouter une politique de confidentialité, conditions de vente, retours et garanties.
- Faire auditer la sécurité et remplacer le stockage JSON de démonstration par une base de données adaptée avant une activité commerciale à fort volume.

## 6. Limites de cette première version
Le projet est une base fonctionnelle auto-hébergeable, pas un site déjà publié sur Internet. Les paiements réels ne peuvent fonctionner qu'après obtention des identifiants marchands et déploiement HTTPS. Le stockage actuel utilise des fichiers JSON locaux, adapté à une maquette ou un petit test, pas à une boutique à fort trafic.

## Documentation du paiement
https://www.dropme.cm/en/developers
