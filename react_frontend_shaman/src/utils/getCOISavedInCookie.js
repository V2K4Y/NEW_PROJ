import { getCookie, removeCookie } from "../Constant";

export function getCOISavedInCookie() {
    // To get data from "eg_coi" cookie.
    let eg_coi_selection_data = getCookie("eg_coi");
    if (eg_coi_selection_data !== null) {
        eg_coi_selection_data = JSON.parse(atob(eg_coi_selection_data));
        // Remove the cookie if found null value inside it.
        if (eg_coi_selection_data[0] === null || eg_coi_selection_data[1] === null) {
            eg_coi_selection_data = null;
            removeCookie(['eg_coi']);
        }
    }
    return eg_coi_selection_data;
}