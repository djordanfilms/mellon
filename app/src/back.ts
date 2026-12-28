export const BACK_KEY = 461

export interface BackActions {
  /** Offers Escape to the page. Returns whether something used it or was open. */
  closeOpenLayer(): boolean
  canGoBack(): boolean
  goBack(): void
  leaveApp(): void
}

/** One press of Back: close what is open, else go back one page, else leave the app. */
export function pressBack(actions: BackActions): void {
  if (actions.closeOpenLayer()) return
  if (actions.canGoBack()) actions.goBack()
  else actions.leaveApp()
}
