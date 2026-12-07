import { useEffect } from 'react'

const APP_NAME = 'ATFolio'

/** Names the browser tab "<title> · ATFolio" while the component is shown, or just "ATFolio" without a title. */
export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : APP_NAME
    return () => {
      document.title = APP_NAME
    }
  }, [title])
}
