import { afterEach, expect, it } from 'vitest';

import { getLang, initialLanguage, setLang } from './locale_service';

afterEach(() => {
	localStorage.removeItem('lang');
	history.replaceState(null, '', '/');
	document.documentElement.removeAttribute('lang');
});

it('defaults to Simplified Chinese and remembers an explicit language selection', () => {
	localStorage.removeItem('lang');
	expect(initialLanguage()).toBe('zh');
	expect(document.documentElement.lang).toBe('zh');
	setLang('fr');
	expect(initialLanguage()).toBe('fr');
});

it('applies a language link once without removing the sim configuration', () => {
	setLang('en');
	history.replaceState(null, '', '/mop/?lang=zh&view=1#gear');
	expect(initialLanguage()).toBe('zh');
	expect(location.search + location.hash).toBe('?view=1#gear');
	expect(getLang()).toBe('zh');
	setLang('en');
	expect(initialLanguage()).toBe('en');
});
