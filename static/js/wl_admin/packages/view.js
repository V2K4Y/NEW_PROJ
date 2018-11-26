"use strict";

window.onload = init();

function init() {
    getPackagesData();
}

function getPackagesData() {
    var url = "/api/v1/wl_admin/ajax_package_view";
    $.getJSON(url, function (json_data) {
        var parsed_data = [];
        if (json_data) {
            $.each(json_data, function (_, node) {
                if ($(`#${node[1]}`).length == 0) {
                    $(`.data_area`).append(getCardElement(node));
                }
                console.log(`#${node[1]}`, $(`#${node[1]}`));
                $(`#${node[1]} tbody`).append(getTableRow($(`#${node[1]} tbody tr`).length + 1, node));
            });
        }
    });
}

function getTableRow(idx, node) {
    return `
    <tr id="${node[0]}">
        <td>${idx}</td>
        <td>₹ ${node[3]}</td>
        <td>₹ ${node[4]}</td>
        <td>${node[5]}</td>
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
                        <b>${node[2]}</b>
                    </button>
                </h5>
            </div>

            <div id="${node[1]}">
                <div class="card-body">
                <table class="table table-responsive-sm table-bordered" style="margin-bottom: -0.4rem;">
                    <thead>
                        <tr>
                            <th>No.</th>
                            <th>Original Price</th>
                            <th>Current Price</th>
                            <th>Validity (days)</th>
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