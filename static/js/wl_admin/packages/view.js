"use strict";

window.onload = init();
var BUNDLE_ID_INFO = null;
var FT_ALLOW_PACKAGE_L5_TEST_LIMIT = false;

function init() {
    var url = "/static/json/package_bundle_info.json"
    $.getJSON(url, function(resp) {
        BUNDLE_ID_INFO = resp;
        getPackagesData();
    })
}

function getPackagesData() {
    var url = "/api/v1/wl_admin/ajax_packages?view";
    $.getJSON(url, function (resp) {
        var json_data = resp.result.data;
        FT_ALLOW_PACKAGE_L5_TEST_LIMIT = json_data['ft_allow_package_l5_test_limit'];
        if (json_data) {
            $.each(json_data['data'], function (_, node) {
                // Create bundle id, if non-existent
                if ($(`#${node[1]}`).length == 0) {
                    $(`.data_area`).append(getCardElement(node));
                }
                // Append on bundle id
                $(`#${node[1]} tbody`).append(getTableRow($(`#${node[1]} tbody tr`).length + 1, node));
            });
        }
    });
}

function getTableRow(idx, node) {
    return `
    <tr id="${node[0]}">
        <td>${idx}.</td>
        <td>${node[3]}</td>
        <td>&#8377; ${node[4]}</td>
        <td>&#8377; ${node[5]}</td>
        <td ${FT_ALLOW_PACKAGE_L5_TEST_LIMIT ? '':'style="display: none"'}>${node[7]}</td>
        <td>
            <span class="badge badge-success">Active</span>
        </td>
    </tr>`;
}

function getCardElement(node) {
    return `
    <div class="col-12 animated fadeIn">
        <div class="card">
            <div class="card-header">
                <i class="fa fa-align-justify"></i>
                <strong>${node[2]}</strong>
                ${getBundleIDInfo(node[1])}
            </div>
            <div id="${node[1]}">
                <div class="card-body">
                <table class="table table-responsive-sm table-bordered" style="margin-bottom: -0.4rem;">
                    <thead>
                        <tr>
                            <th>Package No.</th>
                            <th>Validity (days)</th>
                            <th>Original Price</th>
                            <th>Current Price</th>
                            <th ${FT_ALLOW_PACKAGE_L5_TEST_LIMIT ? '':'style="display: none"'}>Tests Limit</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
                </div>
            </div>
        </div>
    </div>
    `;
}

//################################ UTILITY FUNCTIONS ###############################################

function getBundleIDInfo(bid) {
    var html = "";
    $.each(BUNDLE_ID_INFO[bid], function(_, location) {
        if(BUNDLE_ID_INFO[bid].length == 1 && location.length == 1) {
            // These are L0 packages mapped unlocking only 1 L0. So package name will exactly be same as description.
            // Hence no need for extra information location, is un-necessary.
            return false;
        }
        html += `<li class="small text-muted">${location.join(' > ')}</li>`;
    });
    if(html) {
        // For not false cases;
        html = `<ul style="margin-bottom: 0;">${html}</ul>`;
    }
    return html;
}

//################################################################################################