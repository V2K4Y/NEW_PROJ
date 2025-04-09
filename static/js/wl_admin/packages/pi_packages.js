"use strict";

let CURRENCY_SYMBOL = '₹';
$('body').on('website_feature_loaded', function() {
    init();
});

function init() {
    getPiPackagesData();
    let features_cookie = getCookie('website_features_status');
    if(features_cookie != null) {
        let features_cookie_data = JSON.parse(decodeURIComponent(features_cookie));
        if ('currency_symbol' in features_cookie_data) {
            CURRENCY_SYMBOL  = features_cookie_data['currency_symbol'];
        }
    }
}

function getPiPackagesData(page_id = 1) {
    let url = `wl_admin/packages/pi_packages?action=view_pi_packages&page=${page_id}`;
    let l2_search_text = $('#search_l2_name').val();
    if (l2_search_text.length === 0) {
        l2_search_text = null;
    } else if (l2_search_text.trim().length < 3) {
        return generateAlert(false, "Please enter atleast 3 characters to search!");
    }
    if (l2_search_text) {
        url += `&search_l2_name=${l2_search_text}`;
    }
    $.getJSON(url, function(resp) {
        if(resp.status) {
            let json_data = resp.result.data;
            if (json_data['paged_results'].length) {
                $('#data_area').html("");
                $.each(json_data['paged_results'], function(_, node) {
                    // Create l2_id, if non-existent
                    if ($(`#${node[2]}`).length === 0) {
                        $(`#data_area`).append(getCardElement(node[1], node[2]));
                    }
                    // Append on l2_id
                    $(`#${node[2]} tbody`).append(getTableRow($(`#${node[2]} tbody tr`).length + 1, node));
                });
                updatePaginationFooter(page_id, json_data['page_count']);
            } else {
                let html = `
                    <div class = "text-center" style="width:100%;">
                        <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                        <div class="text-muted">No Packages Available</div>
                    </div>`;
                $('#data_area').html(html);
                $('.pagination_footer').hide();
            }
            $('#search_card').fadeIn(500);
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function(err) {
        generateAlert(false, "Server side error!")
    });
    window.scrollTo(0, 0);
}

function getCardElement(l2_name, l2_id) {
    let card_html = `
        <div class="col-12 animated fadeIn">
            <div class="card">
                <div class="card-header">
                    <i class="fa fa-align-justify"></i>
                    <strong>${l2_name}</strong>
                </div>
                <div id="${l2_id}">
                    <div class="card-body" style="overflow: scroll;">
                    <table class="table table-responsive-sm table-bordered" style="margin-bottom: -0.4rem;">
                        <thead>
                            <tr style="text-align:center;">
                                <th>Package No.</th>
                                <th>Interview Count</th>
                                <th>Description</th>
                                <th>Original Price</th>
                                <th>Current Price</th>
                                <th>Active</th>
                                <th>New Original Price</th>
                                <th>New Current Price</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>
                        </tbody>
                    </table>
                    </div>
                </div>
            </div>
        </div>`;
    return card_html;
}

function getTableRow(idx, node) {
    let table_row_html = `
        <tr style="text-align:center;">
            <td>${idx}.</td>
            <td>${node[3]}</td>
            <td>${node[4]}</td>
            <td>${CURRENCY_SYMBOL} ${node[7]}</td>
            <td>${CURRENCY_SYMBOL} ${node[5]}</td>
            <td><input type="checkbox" name="active" ${node[6] ? 'value ="1" checked' : 'value="0"'}></td>
            <td style="min-width:100px;">
            <form>
                <input class="form-control" type="number" name="orig_price" min="1" value="${node[7]}" step="0.01" required>
                <input type="submit" style="display:none;">
            </form>
            </td>
            <td style="min-width:100px;">
                <form>
                    <input class="form-control" type="number" name="price" min="1" value="${node[5]}" step="0.01" required>
                    <input type="submit" style="display:none;">
                </form>
            </td>
            <td>
                <input type="text" name="pack_id" value="${node[0]}" style="display:none;">
                <button class="btn btn-sm btn-primary" type="button" onclick="updatePrice(this);">
                <i class="fa fa-dot-circle-o"></i> Submit</button>
            </td>
        </tr>`;
    return table_row_html;
}

function updatePrice(obj) {
    let tr_handle = $(obj).parent().parent();
    let pack_id = tr_handle.find("input[name=pack_id]").val();
    let form_valid = true;
    let request_ds = {'pack_id': pack_id};
    $.each(tr_handle.find('form'), function(_, form) {
        if(!form.checkValidity()) {
            $(form).find(':submit').click();
            form_valid = false;
            return false;
        }
    });
    let new_curr_price = parseFloat(tr_handle.find("input[name=price]").val());
    let new_orig_price = parseFloat(tr_handle.find("input[name=orig_price]").val());
    let old_curr_price = parseFloat(tr_handle.find("td:eq(4)").text().split(" ")[1]);
    let old_orig_price = parseFloat(tr_handle.find("td:eq(3)").text().split(" ")[1]);
    // Old active is taken by the value of checkbox which is set according to the status recieved from backend.
    // We define this value in this way to check that when user clicks submit, we can check that the data is changed from old data.
    let old_active = Number(tr_handle.find("input[name=active]").val());
    request_ds['active'] = tr_handle.find("input[name=active]").prop("checked") ? 1 : 0;
    request_ds['price'] = new_curr_price;
    request_ds['orig_price'] = new_orig_price;
    if ((old_active === request_ds['active']) && (old_curr_price == new_curr_price) && (old_orig_price == new_orig_price)) {
        form_valid = false;
        generateAlert(false, "New data same as original, please update a field to submit!");
        resetFormData(tr_handle);
    } else if (new_orig_price < new_curr_price) {
        form_valid = false;
        generateAlert(false, "Original price cannot be less than current price");
        resetFormData(tr_handle);  
    }
    // Submit form data
    if(!form_valid) return false;
    let url = `wl_admin/packages/pi_packages?action=update_pi_price`;
    $.post(url, request_ds).done(function(resp) {
        if (resp.status) {
            generateAlert(true, "Succesfully Updated");
            tr_handle.find("td:eq(4)").html(`${CURRENCY_SYMBOL} ${new_curr_price}`);
            tr_handle.find("td:eq(3)").html(`${CURRENCY_SYMBOL} ${new_orig_price}`);
            tr_handle.find("input[name=active]").val(request_ds['active']);
        }        
        else {
            generateAlert(false, resp.msg);
            resetFormData(tr_handle);
        }
    }).fail(function(error) {
        generateAlert(false, "Server side error!");
        resetFormData(tr_handle);
    });
}

//################################ UTILITY FUNCTIONS ###############################################

function updatePaginationFooter(page_id, no_of_pages) {
    if(no_of_pages == 1) {
        $('.pagination_footer').hide();             // If there is only one page data then don't show pagination
        return;
    }

    let html_footer = "";
    let pages_with_pagination = getPaginationArrayWithDots(page_id, no_of_pages);
    $.each(pages_with_pagination, function(_, page_data){
        if(isNaN(page_data)) {
            html_footer += `<li class="page-item"><a class="page-link dot-pagination">${page_data}</a></li>`;
        } else {
            html_footer += `
                <li onclick="getPiPackagesData(${page_data});" class="page-item ${page_id == page_data ? 'active' : ''}">
                    <a class="page-link">${page_data}</a>
                </li>`;
        }
    });
    html_footer = `
        <nav aria-label="..." style="float: inline-end;">
            <ul class="pagination flex-wrap">
                ${html_footer}
            </ul>
        </nav>`;
    $('.pagination_footer').html(html_footer);
    $('.pagination_footer').fadeIn(500);
}

function getPaginationArrayWithDots(current, last) {
    // Pagination system with dot
    let diff = 3, left = current - diff, right = current + diff + 1, paginationData = [], prev_i;
    for (let i = 1; i <= last; i++) {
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

function resetFormData(tr_handle) {
    tr_handle.find("input[name=price]").val(tr_handle.find("td:eq(3)").text().split(" ")[1]);
}

function generateAlert(status, msg) {
    $('.egAlertTop div').removeClass('alert-success');
    $('.egAlertTop div').removeClass('alert-danger');
    if (status) {
        $('.egAlertTop div').addClass('alert-success');
        $('.egAlertTop div strong').html(msg);
    } else {
        $('.egAlertTop div').addClass('alert-danger');
        $('.egAlertTop div strong').html(msg);
    }
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}

$('form').on('keypress', function(e) {
    let keyCode = e.keyCode || e.which;
    if (keyCode === 13) { 
        getPiPackagesData();         // Call the custom filter handler
        e.preventDefault();         // Prevent default behaviour
        return false;               // Prevent default behaviour
    }
});

//################################################################################################