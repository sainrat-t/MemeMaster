/**
 * Un téléphone n'accepte qu'une poignée de contextes WebGL à la fois : au-delà, il coupe le plus ancien,
 * souvent le village. `renderer.dispose()` ne rend pas le contexte : tout rendu fini passe par ici.
 */
export function libererRendu(renderer) {
  renderer.dispose();
  const canvas = renderer.domElement;
  // Un canvas encore dans la page va resservir (StrictMode, réglage changé) : son contexte reste valable
  setTimeout(() => {
    if (!canvas.isConnected) renderer.forceContextLoss();
  }, 60);
}

/** Rendu hors écran partagé (portraits, vignettes) : gardé entre deux images, rendu après un temps sans usage. */
export function creerRenduPartage(creer, repos = 3000) {
  let atelier = null;
  let minuterie = 0;
  const fermer = () => {
    if (atelier) libererRendu(atelier.renderer);
    atelier = null;
  };
  return () => {
    if (atelier?.renderer.getContext().isContextLost()) fermer();
    atelier ??= creer();
    clearTimeout(minuterie);
    if (atelier) minuterie = setTimeout(fermer, repos);
    return atelier;
  };
}
