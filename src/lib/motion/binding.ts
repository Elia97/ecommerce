import { onReducedMotionChange } from './media-queries'

/** Con `<ClientRouter />`, `astro:page-load` scatta anche al caricamento iniziale, quindi su
 *  un caricamento a freddo `setup` gira due volte e deve essere idempotente. */
export function createMotionBinding(setup: () => void, cleanup: () => void): () => void {
  let bound = false
  return (): void => {
    setup()
    if (bound) return
    bound = true
    document.addEventListener('astro:page-load', setup)
    document.addEventListener('astro:before-swap', cleanup)
  }
}

/** [HARD] Solo per ciò che anima: un menu o un form agganciato da qui smette di rispondere
 *  quando l'utente accende «riduci movimento» a pagina aperta. */
export function createAnimationBinding(setup: () => void, cleanup: () => void, onReduce = cleanup): () => void {
  const bind = createMotionBinding(setup, cleanup)
  let listening = false
  return (): void => {
    bind()
    if (listening) return
    listening = true
    onReducedMotionChange((reduced) => {
      if (reduced) onReduce()
      else setup()
    })
  }
}
