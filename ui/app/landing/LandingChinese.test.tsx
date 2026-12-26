import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { LandingPage } from './LandingPage';

vi.mock('virtual:i18next-loader', async () => ({
	default: {
		zh: {
			translation: (await import('../../../assets/locales/zh/translation.json')).default,
			character: (await import('../../../assets/locales/zh/character.json')).default,
		},
	},
}));

it('renders Chinese landing copy and class links from the locale bundle', () => {
	render(<LandingPage />);
	expect(screen.getByTestId('expansion-title').textContent).toBe('熊猫人之谜');
	expect(screen.getByLabelText('简体中文')).toBeTruthy();
	expect(screen.getAllByTestId('sim-link').some(link => link.textContent?.includes('法师'))).toBe(true);
});

it('shows browser-reported device details on the initial page', () => {
	const cpu = vi.spyOn(navigator, 'hardwareConcurrency', 'get').mockReturnValue(12);
	try {
		render(<LandingPage />);
		expect(screen.getByText('本机配置（浏览器报告）')).toBeTruthy();
		expect(screen.getByText('逻辑处理器').nextElementSibling?.textContent).toBe('12');
		expect(screen.getByText('内存估值').nextElementSibling?.textContent).toBe('未知');
	} finally {
		cpu.mockRestore();
	}
});
