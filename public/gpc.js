// Global Privacy Control: Cal. Civ. Code §1798.135/.136, 11 CCR §7025.
// This site loads no third-party analytics or ads; when the signal is present we say so (§7025(c)(6)).
(function () {
	if (typeof navigator === 'undefined' || navigator.globalPrivacyControl !== true) return;
	var show = function () {
		document.querySelectorAll('[data-gpc-note]').forEach(function (el) {
			el.hidden = false;
		});
	};
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show);
	else show();
})();
