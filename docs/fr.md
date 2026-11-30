# BART

Départs en temps réel et alertes de service du BART (Bay Area Rapid Transit), le métro de la baie de San Francisco, dans Gladys Assistant.

L'intégration lit l'API publique de BART (cloud, accès à internet nécessaire). Aucun compte n'est nécessaire : la clé publique de l'API BART est utilisée par défaut.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **BART** et cliquez sur **Installer**.
3. Attendez que le conteneur démarre : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** de l'intégration :

- **Gares à suivre** : les gares BART dont vous voulez les départs (Embarcadero par défaut). Chacune devient un appareil Gladys.
- **Alerte d'approche (min)** : le déclencheur de scène « Train BART en approche » se déclenche quand un train est à ce nombre de minutes (5 par défaut).
- **Intervalle de rafraîchissement (s)** : fréquence de lecture de l'API BART, une minute minimum (60 s par défaut).
- **Clé API BART (facultative)** : laissez vide pour utiliser la clé publique. Saisissez votre propre clé, obtenue sur la [page développeurs de BART](https://www.bart.gov/schedules/developers/api), si la clé publique est limitée.

Enregistrez, puis cliquez sur **Tester la connexion à BART** : le message indique le nombre de départs annoncés à votre première gare et l'état du service.

## Appareils

Ouvrez l'onglet **Découverte** et ajoutez les appareils :

- **BART network** : les alertes de service en cours et l'état des ascenseurs.
- **BART &lt;gare&gt;** (un par gare suivie) : prochain départ (minutes, 0 = train au départ), prochaine destination, retard du prochain train (minutes) et le résumé des départs par destination (ex. `SF Airport 0, 15 min · Antioch 12, 27 min`).

## Scènes et tableaux de bord

Déclencheurs de scène :

- **Train BART en approche** : un train va bientôt partir d'une gare suivie (dans la limite de l'alerte d'approche). Filtres : gare, destination, direction. Variables : gare, destination, minutes avant le départ, quai, couleur de la ligne, retard.
- **Alerte de service BART** : BART a publié une nouvelle alerte. Filtre : type (retard, urgence, autre). Variables : texte de l'alerte, zone concernée.
- **Service BART revenu à la normale** : toutes les alertes ont été levées.
- **État des ascenseurs BART modifié** : BART a mis à jour l'état des ascenseurs (variable : le texte de l'état).

Les déclencheurs ne réagissent qu'aux changements : redémarrer l'intégration ne rejoue pas la situation en cours.

Actions de scène :

- **Obtenir le prochain train BART** : lit le prochain départ d'une gare, éventuellement vers une destination ou dans une direction. Sorties : train trouvé, gare, destination, minutes avant le départ, quai, couleur de la ligne, retard. Exemple : avant de partir, annoncer « Prochain train pour Antioch dans 7 minutes ».
- **Actualiser les données BART** : lit les départs et les alertes tout de suite. Sorties : gares lues, alertes en cours, textes des alertes.

Widget de tableau de bord **Départs BART** : le prochain train, les prochains départs par destination (en orange s'ils sont en retard), l'état du service, le texte des alertes et un bouton **Actualiser**. Choisissez la gare dans les réglages du widget (par défaut, la première gare suivie).

## Aide

Une question ou un problème ? Posez-la sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/prohand/gladys-bart/issues).
