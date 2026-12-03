# Portfolio — Mohamed Chamseddine Douici

Site statique publié avec GitHub Pages sur https://chaams.github.io, en français, anglais (`/en/`) et arabe (`/ar/`).
La page `/studio/` montre les plans 3D produits avec Blender et ComfyUI, et leur contrôle.

## Modifier le site

Les pages servies sont générées : ne pas les éditer directement.

- `i18n/index.html` et `i18n/studio.html` : les deux pages, en français
- `i18n/strings.txt` : les traductions, une ligne par texte, `français ¦ anglais ¦ arabe`
- `site.css` et `studio/studio.css` : les styles

```
python i18n/build.py
```

Le script s'arrête et affiche la liste si un texte n'est pas traduit.
