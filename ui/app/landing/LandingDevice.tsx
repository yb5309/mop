import i18n from '@i18n/config';

function operatingSystem() {
	const { userAgent } = navigator;
	if (/iPhone|iPad|iPod/.test(userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'iOS / iPadOS';
	if (/Android/.test(userAgent)) return 'Android';
	if (/CrOS/.test(userAgent)) return 'ChromeOS';
	if (/Windows/.test(userAgent)) return 'Windows';
	if (/Macintosh/.test(userAgent)) return 'macOS';
	if (/Linux/.test(userAgent)) return 'Linux';
	return undefined;
}

export function LandingDevice() {
	const { deviceMemory, hardwareConcurrency } = navigator as Navigator & { deviceMemory?: number };
	const { width, height } = window.screen;
	const fields = {
		os: operatingSystem(),
		cpu: hardwareConcurrency,
		memory: deviceMemory && `${deviceMemory} GiB`,
		screen: width && height && `${width} × ${height}`,
	};

	return (
		<section className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 rounded border border-solid border-surface-border bg-black/50 px-4 py-3 text-sm">
			<h2 className="m-0 text-sm font-bold text-brand">{i18n.t('landing.home.device.title')}</h2>
			<dl className="m-0 flex flex-wrap gap-x-6 gap-y-2">
				{Object.entries(fields).map(([key, value]) => (
					<div key={key} className="flex gap-2">
						<dt className="font-normal text-white/75">{i18n.t(`landing.home.device.${key}`)}</dt>
						<dd className="m-0 text-white">{value || i18n.t('landing.home.device.unknown')}</dd>
					</div>
				))}
			</dl>
		</section>
	);
}
