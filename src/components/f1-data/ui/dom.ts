/** Four tiny helpers for finding and changing things on the page. */
export const $ = <T extends Element = HTMLElement>(selector: string, inside: ParentNode = document) => inside.querySelector<T>(selector)!;
export const $$ = <T extends Element = HTMLElement>(selector: string, inside: ParentNode = document) => [...inside.querySelectorAll<T>(selector)];
/** Only touch the page when the text really changes. */
export const say = (element: Element | null, text: string) => { if (element && element.textContent !== text) element.textContent = text; };
/** Show which one of several buttons is chosen. */
export const press = (buttons: HTMLElement[], chosen: HTMLElement | null) => buttons.forEach(button => button.setAttribute('aria-pressed', String(button === chosen)));
