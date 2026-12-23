// Locale service for WoWSims
// Single source of truth for language settings

const STORAGE_KEY = 'lang';

export const supportedLanguages: Record<string, string> = {
	en: 'English',
	fr: 'Français',
	zh: '简体中文',
};

const languages = Object.keys(supportedLanguages);

export const getLang = (): string => {
	const storedLang = localStorage.getItem(STORAGE_KEY);
	if (storedLang && languages.includes(storedLang)) {
		return storedLang;
	}
	return setLang('zh');
};

export const setLang = (lang: string): string => {
	if (languages.includes(lang)) {
		localStorage.setItem(STORAGE_KEY, lang);
		document.documentElement.lang = lang;
	}
	return lang;
};

// Consume a shared language link once so later menu changes survive a reload.
export const initialLanguage = (): string => {
	const url = new URL(window.location.href);
	const lang = url.searchParams.get('lang');
	if (!lang || !languages.includes(lang)) return getLang();
	url.searchParams.delete('lang');
	window.history.replaceState(window.history.state, '', url);
	return setLang(lang);
};
