// Display install button if beforeinstallprompt event triggerred
let pwa_install_prompt = null
window.addEventListener("beforeinstallprompt", (e) => {
	pwa_install_prompt = e;
	e.preventDefault();
	showHidePWAInstallBanner();
});

// Open install prompt on clicking install button
const pwa_install_btn = $("#install_app_btn");
pwa_install_btn.on("click", async function () {
	if (pwa_install_prompt !== null) {
		pwa_install_prompt.prompt();
		const result = await pwa_install_prompt.userChoice;
		if (result.outcome === "accepted") {
			pwa_install_prompt = null;
			$('.mob_app_Div').hide();
		}
	}
});

// Self calling function to show hide install banner
function showHidePWAInstallBanner() {
	function getCookie(key) {
		let keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
		return keyValue ? keyValue[2] : null;
	}
	let OSName = "Unknown OS";
	if (navigator.userAgent.includes("Android"))
		OSName = "Android";
	if(OSName === "Android") {
		if(getCookie('pwa_hide_install_banner') || typeof Android !== "undefined"){
			$('.mob_app_Div').hide();
			$('header').css('margin-bottom', "");
		}
		else if(pwa_install_prompt !== null){
			$('.mob_app_Div').css('display', "block");
			$('header').css('margin-bottom', "150px");
		}
	};
};

// Save cookie on clicking close button
$('.app_TextClose').click(function (event) {
	event.preventDefault();
	$('.mob_app_Div').hide();
	$('header').css('margin-bottom', "");
	var secs = 172800;
	var now = new Date();
	var exp = new Date(now.getTime() + secs*1000);
	document.cookie = 'pwa_hide_install_banner=1; expires='+exp.toUTCString();
});

// Events occurred after loading DOM contents
document.addEventListener("DOMContentLoaded", function () {
	function isOpenedInPWA() {
		return (window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: minimal-ui)').matches);
	}

	if(isOpenedInPWA()) {
		function disableTextSelectionZoomingOnPassedDocumentInPWA(current_document) {
			const meta = current_document.createElement("meta");
			meta.name = "viewport";
			meta.content = "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no";
			current_document.getElementsByTagName("head")[0].appendChild(meta);
			current_document.getElementsByTagName("body")[0].addEventListener('selectstart', (e) => e.preventDefault());
		}

		disableTextSelectionZoomingOnPassedDocumentInPWA(document);
		document.getElementById('iframe_template2_preview').addEventListener('load', () => {
				disableTextSelectionZoomingOnPassedDocumentInPWA(this.contentWindow.document);
		});
	}
});