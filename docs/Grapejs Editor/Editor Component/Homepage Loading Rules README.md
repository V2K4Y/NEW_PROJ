## Homepage component Loading architecture

## Overview -
To optimize homepage performance and improve the user experience, we adopt a First View First loading approach. Only elements visible in the initial viewport (First View Components) are loaded on page load. All other component data/API calls are deferred and executed only after the first view is rendered.

## Loading Strategy of homepage component

## First View Components -
1. - Only these components are fetched via API immediately on page load.
2. - First view data laod based on visibilty of component inside first view port.
3. - These APIs must resolve successfully before anything else loads.
4. - A main loader is shown until this first view content finishes loading.
   Examples: Banner, Musthead Tagline, Product card, Live Course component are the come inside the first view if not update the orders of components.

## Background Component Loading -

-- Once the first view content is loaded, remaining components load in the background (lazy-loaded) when first view data loaded.
-- These background components rely on a flag (EG_GR_HELPER.is_first_view_api_called) to know when to load.
-- They can also use scroll or observer-based triggers (EG_GR_HELPER.observeElement()).

## example -
function componentData () {
    <!-- Prevents re-fetching the component data if it's already loaded, unless the user is a WL admin. This allows WL admins to re-fetch data when re-adding the component after deletion. -->
    if (!EG_GR_HELPER.is_wl_admin_case && EG_GR_HELPER.is_testseries_data_func_called) return;
    EG_GR_HELPER.is_function_data_func_called = true;
    let form_data = new FormData();
    form_data.append('action', 'get_testseries_data_with_l1_id');
    form_data.append('l1_id', -1);
    fetch("/api/v3/android/generic_handler", {
        "method": "POST",
        "body": form_data
    })
    .then(response => { return response.json(); })
    .then(resp => {
        if (resp.status) {
            <!-- If api success fully called then update EG_GR_HELPER.is_first_view_api_called as true -->
            EG_GR_HELPER.is_first_view_api_called = true;
        } else {
            console.error(resp.msg);
        }
    })
    .catch(() => {
        console.error('Request error');
    });
}
function waitForComponentData() {
    <!-- If the component container is not in the initial view, load the product card data after the first-view elements have loaded. -->
    if (EG_GR_HELPER.is_first_view_api_called) {
        componentData();
    }
    <!-- If the product card data has not been called yet, keep checking periodically. -->
    if (!EG_GR_HELPER.is_function_data_func_called) {
        // Check again after 1 second
        setTimeout(waitForComponentData, 1000);
    }
}
waitForComponentData();
<!-- If the component container is present in the first view(View Port) in the dom then load the component data on page load. -->
const target_element = document.querySelector("#component_body");
if (target_element) {
    <!-- Observe the elements if comes inside first view component, called the 'componentData()' function. -->
    EG_GR_HELPER.observeElement(target_element, componentData);
}
