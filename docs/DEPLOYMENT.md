# Deployment

## GitHub Pages

The repository includes `.github/workflows/deploy.yml`.

1. Push `main` to GitHub.
2. Open repository Settings.
3. Open Pages.
4. Set Source to GitHub Actions.
5. Run or wait for the Deploy portfolio workflow.

The site uses root-relative module imports and root-relative asset paths, so it is compatible with a repository hosted at `/portfolio/`.

## Local preview

```powershell
cd c:\Users\User\portfolio
python -m http.server 4173 --bind 127.0.0.1
```

Open `http://127.0.0.1:4173/`.

## Static hosting

Upload the repository contents except `.git` and development-only documentation as required. Preserve `index.html`, `css/`, `js/`, and `assets/` together.
