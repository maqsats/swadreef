/* Top of an inner page: back link to home, heading, lead, optional buttons and a large decorative Arabic word. */
import { backHome } from '../content/shell.js';
import { pageHead } from '../ui.js';

/** The back link of every page that sits directly under home. */
export const backToHome = () => ({ to: 'home', label: backHome() });

/** Arabic word drawn large and soft behind the right side of the header. */
export const headWord = (text) => `<span class="head-ar" lang="ar" dir="rtl" aria-hidden="true">${text}</span>`;

export const innerHead = ({ title, lead, actions = '', word = '' }) =>
  pageHead({ back: backToHome(), title, lead, actions, aside: word ? headWord(word) : '' });

/** Value of the data-prefill attribute for a sign-up button. */
export const prefillAttr = (p) => (p ? { 'data-prefill': JSON.stringify(p) } : {});
