// Display install button if beforeinstallprompt event triggerred
let pwa_install_prompt = null
window.addEventListener("beforeinstallprompt", (e) => {
	function removeCookiePWA(cookies_to_remove) {
		function getPossibleDomains() {
			// window.location.hostname is used to get the ip only and not the port number
			let hostname_splits = window.location.hostname.split("."), domains = [];
			for (let idx = 0; idx < hostname_splits.length - 1; ++idx) {
				// We are choosing cookie versions with and without dot as well, because we don't know the site's config
				domains.push(hostname_splits.slice(idx, hostname_splits.length).join('.'));
				domains.push('.' + domains[domains.length - 1]);
			}
			if (domains.length === 0) {
				// This usually happens for staging cases
				return [""];
			} else {
				return domains;
			}
		}
	
		const cookie_paths = ["/static/react_frontend_shaman", "/"];          // Cookie path is kept considering both staging and live configuration
		for (let domain of getPossibleDomains()) {
			for (let cookie_name of cookies_to_remove) {
				for (let path of cookie_paths) {
					document.cookie = `${cookie_name}= ; path=${path}; domain=${domain}; expires=Thu, 01 Jan 1970 00:00:00 UTC;`;
				}
			};
		}
	}

	pwa_install_prompt = e;
	e.preventDefault();
	showHidePWAInstallBanner();
	showPWAInstallButtonInFooter();

	// Delete eg_fto cookie so that slider shows on each install
	removeCookiePWA(["eg_fto"])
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
		// Open install prompt on clicking install button
		if (getCookiePWA('pwa_hide_install_banner') || typeof Android !== "undefined") {
			document.querySelector('.mob_app_Div').style.display = 'none';
			document.querySelector('header').style.marginBottom = "";
		} else if (pwa_install_prompt !== null) {
			document.querySelector('.mob_app_Div').style.display = 'block';
			document.querySelector('header').style.marginBottom = "150px";
		}
	};
};


function loadPWAManifest() {
	function onPWAManifestLoadedStatus() {
		if (typeof BeforeInstallPromptEvent !== 'function' && navigator.userAgent.includes("Android")) {
			// Show UI to switch to Chrome browser
			document.getElementById('PWA_browser_modal').style.display = 'block';
		}
	}
	
	function onPWAManifestErrorStatus() {
		console.log('Error in loading manifest file!');
	}

	const manifest_url = document.getElementById('pwa_manifest_link').getAttribute('href');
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


(function setpextnCookieInPWA() {
	if (isOpenedInPWA()) {
		document.cookie = 'pextn=2';
	}
})();


// Events occurred after loading DOM contents
document.addEventListener("DOMContentLoaded", async function () {
	loadPWAManifest();
	await showPopupToOpenPWAIfInstalled();

	// Function to call after opening in PWA
	if (isOpenedInPWA()) {
		disableTextSelectionZoomingContextMenuOnPassedDocumentInPWA(document);

		/// Disable text selection and zooming for iframes
		const iframe = document.getElementById('iframe_template2_preview')
		if(iframe) {
			iframe.addEventListener('load', () => {
				const iframe = document.getElementById('iframe_template2_preview');
				if (iframe.contentWindow && iframe.contentWindow.document) {
					disableTextSelectionZoomingContextMenuOnPassedDocumentInPWA(iframe.contentWindow.document);
				}
			});
		}
	}

	// Open install prompt on clicking install button
	const pwa_install_btn = document.getElementById("install_app_btn");
	pwa_install_btn.addEventListener("click", async function () {
		if (pwa_install_prompt !== null) {
			pwa_install_prompt.prompt();
			const result = await pwa_install_prompt.userChoice;
			if (result.outcome === "accepted") {
				pwa_install_prompt = null;
				document.querySelector('.mob_app_Div').style.display = 'none';
				document.querySelector('header').style.marginBottom = "";
			}
		}
	});

	// Save cookie on clicking close button
	document.querySelector('.app_TextClose').addEventListener('click', function (event) {
		event.preventDefault();
		document.querySelector('.mob_app_Div').style.display = 'none';
		document.querySelector('header').style.marginBottom = '';
		var secs = 172800;
		var now = new Date();
		var exp = new Date(now.getTime() + secs * 1000);
		document.cookie = 'pwa_hide_install_banner=1; expires=' + exp.toUTCString();
	});

});


function disableTextSelectionZoomingContextMenuOnPassedDocumentInPWA(current_document) {
	const meta = current_document.createElement("meta");
	meta.name = "viewport";
	meta.content = "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no";
	current_document.getElementsByTagName("head")[0].appendChild(meta);
	current_document.getElementsByTagName("body")[0].addEventListener('selectstart', (e) => e.preventDefault());
	current_document.getElementsByTagName("body")[0].addEventListener('contextmenu', (e) => e.preventDefault());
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


async function showPWAInstallButtonInFooter() {
	async function checkIfANdroidAppURLPresent() {
		let client_meta_cookie_value = getCookiePWA('client_meta');
		if (client_meta_cookie_value != null) {
			let client_meta_data = JSON.parse(decodeURIComponent(client_meta_cookie_value));
			const android_app_url = client_meta_data['android_main_app_url'];
			return android_app_url != "";
		} else {
			let url = "/api/v1/generic_handler?action=get_client_meta";
			try {
				const resp = await $.get(url);
				if (resp.status) {
					const cookie_response = resp.result.data.cookies_data;
					const android_app_url = cookie_response['android_main_app_url']
					return android_app_url != "";
				} else {
					console.log(resp.msg);
				}
			} catch (error) {
				console.log("Error: ", error);
			}
		}
	};

	if (!(await checkIfANdroidAppURLPresent())) {
		document.querySelector('#android_app_download img').setAttribute('data-src', '/static/images/install_instant_apk.png');
		document.getElementById('android_app_download').style.display = 'block';
		document.querySelector('#android_app_download a').addEventListener('click', async function(event) {
			event.preventDefault();
			pwa_install_prompt.prompt();
			const result = await pwa_install_prompt.userChoice;

			if (result.outcome === "accepted") {
				pwa_install_prompt = null;
				document.querySelector('.mob_app_Div').style.display = 'none';
				document.querySelector('header').style.marginBottom = "";
			}
		});
	}
};


async function showPopupToOpenPWAIfInstalled() {
    async function isPWAInstalled() {
        const installed_related_apps = await navigator.getInstalledRelatedApps();
        return installed_related_apps.some(app => app.platform === 'webapp');
    }

    if (await isPWAInstalled() && getCookiePWA('pwa_hide_install_banner') == null && !isOpenedInPWA()) {
            const pwa_install_btn = document.getElementById("install_app_btn");
            const url = `${window.location.origin}/static/react_frontend_shaman/index.html`;

            pwa_install_btn.setAttribute("href", url);
            pwa_install_btn.setAttribute("target", "_blank");
            pwa_install_btn.textContent = "Open now";

            document.querySelector('.App_text1').textContent = "App is already installed.";
            document.querySelector('.mob_app_Div').style.display = 'block';
            document.querySelector('header').style.marginBottom = "150px";
    }
};


/*
  Whenver we open the base_url or ../login direcly, it opens in instant app showing mweb homepage
  so redirect users to the Instant App's `index.html` if the app is opened in PWA mode
*/
(function redirectToInstantAppHomepage() {
    if (isOpenedInPWA() && `${window.location.origin}/` === window.location.href)
        window.location = `${window.location.origin}/static/react_frontend_shaman/index.html`
})();