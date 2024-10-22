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


function getCookiePWA(key) {
	let keyValue = document.cookie.match('(^|;) ?' + key + '=([^;]*)(;|$)');
	return keyValue ? keyValue[2] : null;
}


function isOpenedInPWA() {
	return (window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: minimal-ui)').matches);
}


// Self calling function to show hide install banner
function showHidePWAInstallBanner() {
	let OSName = "Unknown OS";
	if (navigator.userAgent.includes("Android"))
		OSName = "Android";
	if (OSName === "Android") {
		if (getCookiePWA('pwa_hide_install_banner') || typeof Android !== "undefined"){
			$('.mob_app_Div').hide();
			$('header').css('margin-bottom', "");
		}
		else if (pwa_install_prompt !== null){
			$('.mob_app_Div').css('display', "block");
			$('header').css('margin-bottom', "150px");
		}
	};
};

function loadPWAManifest() {
	function onPWAManifestLoadedStatus() {
		if (typeof BeforeInstallPromptEvent !== 'function' && navigator.userAgent.includes("Android")) {
			// Show UI to switch to Chrome browser
			$('#PWA_browser_modal').modal('show');
		}
	}
	
	function onPWAManifestErrorStatus() {
		console.log('Error in loading manifest file!');
	}

	const manifest_url = $('#pwa_manifest_link').attr('href');
	fetch(manifest_url)
		.then(response => {
			if (response.status === 200) {
				onPWAManifestLoadedStatus();
			} else {
				onPWAManifestErrorStatus();
			}
		})
		.catch(error => {
			onPWAManifestErrorStatus();
		});
}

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
	loadPWAManifest();

	// Function to call after opening in PWA
	if (isOpenedInPWA()) {
		hideHeaderFooterInPWA();
		disableTextSelectionZoomingOnPassedDocumentInPWA(document);

		/// Disable text selection and zooming for iframes
		document.getElementById('iframe_template2_preview').addEventListener('load', () => {
			const iframe = document.getElementById('iframe_template2_preview');
			if (iframe && iframe.contentWindow && iframe.contentWindow.document) {
				disableTextSelectionZoomingOnPassedDocumentInPWA(iframe.contentWindow.document);
			}
		});
	}
});


function disableTextSelectionZoomingOnPassedDocumentInPWA(current_document) {
	const meta = current_document.createElement("meta");
	meta.name = "viewport";
	meta.content = "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no";
	current_document.getElementsByTagName("head")[0].appendChild(meta);
	current_document.getElementsByTagName("body")[0].addEventListener('selectstart', (e) => e.preventDefault());
}


function hideHeaderFooterInPWA() {
	const footer = document.querySelector('footer');
	if (footer) {
		footer.style.display = 'none';
	}

	// Hide header on login and signup page only
	if (window.location.pathname.includes('/login')  || window.location.pathname.includes('/signup')) {
		const header = document.querySelector('header');
		if (header) {
			header.style.display = 'none';
		}
	}
}


// Immediately Invoked Function Expression (IIFE) to open the last accessed L2 page URL, if applicable in PWA
(function openL2PageURLIfApplicablePWA() {
	if (isOpenedInPWA() && (window.location.pathname + window.location.search === '/?app_homepage=1&first_open=1')) {
		let eg_coi_selection_data = getCookiePWA("eg_coi");
		if (eg_coi_selection_data !== null) {
			eg_coi_selection_data = JSON.parse(atob(eg_coi_selection_data));
			// Remove the cookie if found null value inside it.
			if (eg_coi_selection_data[0] !== null || eg_coi_selection_data[1] !== null) {
				window.location = `/tests/${eg_coi_selection_data[0]}/exp_test_name`;	// Using exp_test_name as a safe URL
			}
		}
	}
})();