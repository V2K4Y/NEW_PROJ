"use strict";

window.onload = init();

function init() {
    getPackagesData();
}

function getPackagesData() {
    var url = "/api/v1/wl_admin/ajax_packages?view";
    $.getJSON(url, function (json_data) {
        var parsed_data = [];
        if (json_data) {
            $.each(json_data, function (_, node) {
                if ($(`#${getAsciiSum(node[1])}`).length == 0) {
                    $(`.data_area`).append(getCardElement(node));
                }
                $(`#${getAsciiSum(node[1])} tbody`).append(getTableRow($(`#${getAsciiSum(node[1])} tbody tr`).length + 1, node));
            });
        }
    });
}

function getTableRow(idx, node) {
    return `
    <tr id="${node[0]}">
        <td>${idx}.</td>
        <td>${node[2]}</td>
        <td>₹ ${node[3]}</td>
        <td>₹ ${node[4]}</td>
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
                <h5 class="mb-0">
                    <button class="btn btn-link">
                        <b>${node[1]} all tests bundle</b>
                    </button>
                </h5>
            </div>
            <div id="${getAsciiSum(node[1])}">
                <div class="card-body">
                <table class="table table-responsive-sm table-bordered" style="margin-bottom: -0.4rem;">
                    <thead>
                        <tr>
                            <th>Package No.</th>
                            <th>Validity (days)</th>
                            <th>Original Price</th>
                            <th>Current Price</th>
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

function getAsciiSum(x) {
    // This code is used to generate IDs in html tag from strings. Hence even string with invalid symbols can be used to generate safe IDS.
    var code=0;
    for(var i=0; i < x.length; ++i) {
        code += x.charCodeAt(i);
    }
    return code;
}