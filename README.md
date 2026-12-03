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

## Project animations
- `i18n/anim/*.html`: one figure per project, with its drawing, captions and buttons. Texts go through `strings.txt` like the rest.
- `assets/anim.js`: the player and the scenes. Figures come from the repositories of the projects, not from estimates.
- `assets/anim/*.mp4`: the same animations as square videos. After a change, serve the site on port 8899 and run `node i18n/film.mjs` (Chrome and ffmpeg needed).
