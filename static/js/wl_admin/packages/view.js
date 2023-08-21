"use strict";

let XHR = null;
let CURRENCY_SYMBOL = '₹';
$('body').on('website_feature_loaded', function() {
    init();
});
var BUNDLE_ID_INFO = null;
var FT_ALLOW_PACKAGE_L5_TEST_LIMIT = false;

function init() {
    var url = "/static/json/package_bundle_info.json";
    $.getJSON(url, function(resp) {
        BUNDLE_ID_INFO = resp;
        getPackagesData();
    });
    let features_cookie = getCookie('website_features_status');
    if(features_cookie != null) {
        let features_cookie_data = JSON.parse(decodeURIComponent(features_cookie));
        if ('currency_symbol' in features_cookie_data) {
            CURRENCY_SYMBOL  = features_cookie_data['currency_symbol'];
        }
    }
}

function packageSearchOnEnter(obj, event) {
    if (event.key === 'Enter') {
        getPackagesData(1, obj.value);
    }
}

function packageSearch(){
    let text = $('#search_pack_name').val();
    getPackagesData(1, text);
}

function getPackagesData(page_id = 1, text=null) {
    var url = `/api/v1/wl_admin/ajax_packages?action=view&page=${page_id}`;
    if (text && text !== 'null'){
        url +=`&search_pack_name=${text}`;
    }
    if (XHR) {
        //kill the previous request
        XHR.abort();
    }
    XHR = $.getJSON(url, function (resp) {
        var json_data = resp.result.data;
        if (json_data['paged_results'].length) {
            $('.data_area').html("");                               // Remove previous data that already exist
            FT_ALLOW_PACKAGE_L5_TEST_LIMIT = json_data['ft_allow_package_l5_test_limit'];
            $.each(json_data['paged_results'], function (_, node) {
                // Create bundle id, if non-existent
                if ($(`#${node[1]}`).length == 0) {
                    $(`.data_area`).append(getCardElement(node));
                }
                // Append on bundle id
                $(`#${node[1]} tbody`).append(getTableRow($(`#${node[1]} tbody tr`).length + 1, node));
            });
        }
        updatePaginationFooter(page_id, json_data['total_no_of_packages'], text);
        $('#search_card').fadeIn(500);
        window.scrollTo(0, 0);
    });
}

function updatePaginationFooter(page_id, data_count, text) {
    if(data_count == 0) {
        var html = `
            <div class = "text-center" style="width:100%;">
                <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                <div class="text-muted">No Packages Available</div>
            </div>`;
        $('.data_area').html(html);
        $('.pagination_footer').hide();             // Hide pagination footer
        return;
    }

    var no_of_pages = Math.ceil(data_count / 50);
    if(no_of_pages == 1) {
        $('.pagination_footer').hide();             // If there is only one page data then don't show pagination
        return;
    }

    var html_footer = "";
    var pages_with_pagination = getPaginationArrayWithDots(page_id, no_of_pages);
    $.each(pages_with_pagination, function(_, data){
        if(isNaN(data)) {
            html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
        } else {
            html_footer += `
                <li onclick="getPackagesData(${data},'${text}');" class="page-item ${page_id == data ? 'active' : ''}">
                    <a class="page-link">${data}</a>
                </li>`;
        }
    });
    html_footer = `
        <nav aria-label="..." style="float:right;">
            <ul class="pagination flex-wrap">
                ${html_footer}
            </ul>
        </nav>`;
    $('.pagination_footer').html(html_footer);
    $('.pagination_footer').fadeIn(500);
}

function getTableRow(idx, node) {
    return `
    <tr id="${node[0]}">
        <td>${idx}.</td>
        <td>${node[3]}</td>
        <td>${CURRENCY_SYMBOL} ${node[4]}</td>
        <td>${CURRENCY_SYMBOL} ${node[5]}</td>
        <td ${FT_ALLOW_PACKAGE_L5_TEST_LIMIT ? '':'style="display: none"'}>${node[7]}</td>
        <td>
            <span class="badge badge-success">Active</span>
        </td>
    </tr>`;
}

function getCardElement(node) {
    let message = WHITELABEL_PRIVILEDGE_CLIENT ? "" : `<small class="text-muted small">(Includes EduGorilla's content)</small>`;
    return `
    <div class="col-12 animated fadeIn">
        <div class="card">
            <div class="card-header">
                <div class="row">
                    <div class="col-8">
                        <i class="fa fa-align-justify"></i>
                        <strong>${node[2]}</strong>
                        ${getBundleIDInfo(node[1])}
                    </div>
                    <div class="col-4 text-right">
                        <div class="small font-weight-bold">Total Exams :<span class="text-muted"> ${node[9] !== null ? node[9] : BUNDLE_ID_INFO[node[1]].length}</span></div>
                        <div class="small font-weight-bold">Total Tests :<span class="text-muted"> ${node[8]}</span></div>
                        ${message}
                    </div>
                </div>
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

function getPaginationArrayWithDots(current, last) {
    // Pagination system with dot
    var diff = 3, left = current - diff, right = current + diff + 1, paginationData = [], prev_i;
    for (var i = 1; i <= last; i++) {
        if (i == 1 || i == last || i >= left && i < right) {
            if (prev_i && i - prev_i != 1) {
                paginationData.push(' . . . . ');
            }
            paginationData.push(i);
            prev_i = i;
        }
    }
    return paginationData;
}

function getBundleIDInfo(bid) {
    var html = "";
    $.each(BUNDLE_ID_INFO[bid], function(_, location) {
        html += `<li class="small text-muted">${location.join(' > ')}</li>`;
    });
    if(html) {
        // For not false cases;
        html = `<ul style="margin-bottom: 0;">${html}</ul>`;
    }
    return html;
}

//################################################################################################