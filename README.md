# yns0x.github.io

Index de mes dépôts publics : **https://yns0x.github.io**

Site statique sans framework ni étape de build (HTML, CSS, JavaScript vanilla), servi par GitHub Pages.

## Fonctionnement

- `data/projects.json` contient le profil et les projets mis en avant : titre, résumé, contexte,
  points forts, technologies, lien de démo.
- Au chargement, `assets/app.js` lit l'API publique GitHub (`/users/yns0x/repos`, mise en cache une
  heure dans le navigateur) pour récupérer les liens, étoiles, langages et dates.
- Un projet listé dans le JSON n'est affiché que si son dépôt est **public**. Chaque projet garde
  ses anciens noms dans `aliases`, ce qui le retrouve même après un renommage.
- Tout dépôt public absent du JSON apparaît automatiquement dans « Autres dépôts publics », sauf
  ceux de la liste `hidden`.
- `"demo": "pages"` pointe vers le site GitHub Pages du dépôt s'il existe.

## Ajouter un projet

Ajouter une entrée dans `data/projects.json` :

```json
{
  "repo": "nom-du-depot",
  "aliases": [],
  "title": "Titre lisible",
  "pitch": "Une ou deux phrases : ce que fait le projet.",
  "category": "perso",
  "context": "SAÉ 3.01 · équipe de 4",
  "year": 2027,
  "featured": false,
  "highlights": ["Point fort 1", "Point fort 2", "Point fort 3"],
  "tags": ["Java", "Spring Boot"],
  "demo": "https://…"
}
```

`category` vaut `perso`, `but`, `cyber` ou `autre`. `highlights` ne s'affiche que pour les projets
`featured` (section « À la une »).

## Tester en local

```bash
python -m http.server 8000      # puis http://localhost:8000
```
