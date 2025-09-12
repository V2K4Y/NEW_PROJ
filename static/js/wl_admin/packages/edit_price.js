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
    $('.currency_box').text(CURRENCY_SYMBOL);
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
    if (text && text !== 'null') {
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
            // Enabing and Disabling toggle mode according boolean value stored in database.
            $('input[name="enable_disable_limit_field"]').prop('checked', FT_ALLOW_PACKAGE_L5_TEST_LIMIT);
            // hiding test limit field and submit button.
            $('#set_test_limit, #set_limit_form').hide();
            $.each(json_data['paged_results'], function (_, node) {
                // Create bundle id, if non-existent
                if ($(`#${node[1]}`).length == 0) {
                    $(`.data_area`).append(getCardElement(node));
                }
                // Append on bundle id
                $(`#${node[1]} tbody`).append(getTableRow($(`#${node[1]} tbody tr`).length + 1, node));
            });
            $('[data-toggle="tooltip"]').tooltip();                 // Initialize tooltips in all the card elements
            if (CURRENCY_SYMBOL !== '₹') {
                $("input[name='pack_orig_price'], input[name='pack_curr_price']").attr('min', 1);
            }
            // Adding packages options in bulk price update modal.
            let pack_type_option_html = '';
            json_data.enabled_pack_type.forEach(element => {
                if (element === 'PT_1') {
                    pack_type_option_html += `<option value="PT_1">All Type A L0 Packages</option>`;
                } else if (element === 'PT_2') {
                    pack_type_option_html += `<option value="PT_2">All Type B L0 Packages</option>`;
                } else {
                    pack_type_option_html += `<option value="PT_4">All L2 Packages</option>`;
                }
            });
            $('#bulk_update_modal select[name="pack_type"]').html(pack_type_option_html);
        }
        updatePaginationFooter(page_id, json_data['total_no_of_packages'], text);
        $('#search_card').fadeIn(500);
        window.scrollTo(0, 0);
    });
}

function updatePaginationFooter(page_id, data_count, text) {
    if(data_count == 0) {
        var html = `
            <div class="text-center" style="width:100%;">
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
        <nav aria-label="..." style="float: inline-end;">
            <ul class="pagination flex-wrap">
                ${html_footer}
            </ul>
        </nav>`;
    $('.pagination_footer').html(html_footer);
    $('.pagination_footer').fadeIn(500);
}

function getTableRow(idx, node) {
    /*
    Each input tag is wrapped inside "form" for explicitly triggering form validation
    If you happen to step on a more beautiful idea, and also start implementing it,
    you will gradually realize that the current implementaion was the most beautiful.
    */
    return `
    <tr>
        <td>${idx}.</td>
        <td>${node[3]}</td>
        <td>${CURRENCY_SYMBOL} ${node[4]}</td>
        <td>${CURRENCY_SYMBOL} ${node[5]}</td>
        <td ${FT_ALLOW_PACKAGE_L5_TEST_LIMIT ? '':'style="display: none"'}>${node[7]}</td>
        <td style="min-width: 100px;">
            <form>
                <input class="form-control" type="number" name="pack_orig_price" min="${node[6]}" value="${node[4]}" step="0.01" required>
                <input type="submit" style="display: none">
            </form>
        </td>
        <td style="min-width: 100px;">
            <form>
                <input class="form-control" type="number" name="pack_curr_price" min="${node[6]}" value="${node[5]}" step="0.01" required>
                <input type="submit" style="display: none">
            </form>
        </td>
        <td style="min-width: 100px; ${FT_ALLOW_PACKAGE_L5_TEST_LIMIT ? '':'display: none;'}">
            <form>
                <input class="form-control" type="number" name="l5_nonfree_tests_allowed" value="${node[7]}" step="1" required>
                <input type="submit" style="display: none">
            </form>
        </td>
        <td style="text-align: center;">
            <input type="text" name="pack_id" value="${node[0]}" style="display: none">
            <button class="btn btn-sm btn-primary" type="button" onclick="updatePrice(this);">
            <i class="fa fa-dot-circle-o"></i> Submit</button>
        </td>
    </tr>`;
}

function updatePrice(obj) {
    // Form validation
    var tr_handle = $(obj).parent().parent();
    var form_valid = true;
    $.each(tr_handle.find('form'), function(_, form) {
        if(!form.checkValidity()) {
            $(form).find(':submit').click();
            form_valid = false;
            return false;
        }
    });
    var old_l0_orig_price = parseFloat(tr_handle.find("td:eq(2)").text().split(" ")[1]);
    var old_l0_curr_price = parseFloat(tr_handle.find("td:eq(3)").text().split(" ")[1]);
    var old_l5_nonfree_tests_allowed = parseInt(tr_handle.find("td:eq(4)").text());
    var new_l0_orig_price = parseFloat(tr_handle.find("input[name=pack_orig_price]").val());
    var new_l0_curr_price = parseFloat(tr_handle.find("input[name=pack_curr_price]").val());
    var new_l5_nonfree_tests_allowed = parseInt(tr_handle.find("input[name=l5_nonfree_tests_allowed]").val());
    if(new_l0_orig_price < new_l0_curr_price) {
        form_valid = false;
        generateAlert(false, "Original price cannot be less than current price");
        resetFormData(tr_handle);
    } else if ((new_l0_orig_price == old_l0_orig_price) && (new_l0_curr_price == old_l0_curr_price) && (old_l5_nonfree_tests_allowed == new_l5_nonfree_tests_allowed)) {
        generateAlert(false, "New data same as original");
        form_valid = false;
    }
    if(!form_valid) return false;

    // Submit form data
    var formData = new FormData();
    formData.append('pack_id', tr_handle.find("input[name=pack_id]").val());
    formData.append('pack_orig_price', new_l0_orig_price);
    formData.append('pack_curr_price', new_l0_curr_price);
    formData.append('l5_nonfree_tests_allowed', new_l5_nonfree_tests_allowed);
    var url = "/api/v1/wl_admin/ajax_packages?action=update_price_testlimit";
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            // Generate Alert
            generateAlert(true, "Succesfully Updated");
            // Update the data in "tr" with what the user typed
            tr_handle.find("td:eq(2)").html(`${CURRENCY_SYMBOL} ${new_l0_orig_price}`);
            tr_handle.find("td:eq(3)").html(`${CURRENCY_SYMBOL} ${new_l0_curr_price}`);
            tr_handle.find("td:eq(4)").html(new_l5_nonfree_tests_allowed);
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Something went wrong");
            // Reset what the user typed with original from "tr"
            resetFormData(tr_handle);
        }
    });
}

function getCardElement(node) {
    return `
        <div class="col-12 animated fadeIn">
            <div class="card">
                <div class="card-header">
                    <i class="fa fa-align-justify"></i>
                    <div class="bundle_name_text_area" style="display: inline-block;">
                        <span class="bundle_name">${node[2]}</span>
                        <button class="bundle_name_edit_icon btn btn-square" type="button" data-toggle="tooltip" data-original-title="Click to edit package name" style="background-color: transparent;" onclick="bundleNameEdit(bundle_id=${node[1]})">
                            <i class="icon-pencil icons"></i>
                        </button>
                    </div>
                    ${getBundleIDInfo(node[1])}
                </div>
                <div id="${node[1]}">
                    <div class="card-body" style="overflow:scroll;">
                        <table class="table table-responsive-sm table-bordered" style="margin-bottom: -0.4rem; text-align: center;">
                            <thead>
                                <tr>
                                    <th>Package No.</th>
                                    <th>Validity (days)</th>
                                    <th>Original Price</th>
                                    <th>Current Price</th>
                                    <th ${FT_ALLOW_PACKAGE_L5_TEST_LIMIT ? '':'style="display: none"'}>Original Tests Limit</th>
                                    <th>New Original Price</th>
                                    <th>New Current Price</th>
                                    <th ${FT_ALLOW_PACKAGE_L5_TEST_LIMIT ? '':'style="display: none"'}>New Tests Limit</th>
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
}

function bundleNameEdit(bundle_id) {
    var card_header = $(`#${bundle_id}`).parent().find('.card-header');
    var current_bundle_name = card_header.find('.bundle_name').text();
    // Generate form input element
    var html = `
        <form class="bundle_name_edit_input">
            <input class="form-control" type="text" name="new_bundle_name" value="${current_bundle_name}" style="display: inline-block; width: auto; vertical-align: initial;" required>
            <button class="btn btn-sm btn-primary" type="button" onclick="bundleNewNameSubmit(${bundle_id});" style="display: inline-block; margin: 0 1em;"><i class="fa fa-dot-circle-o"></i> Submit</button>
            <input type="submit" style="display: none">
        </form>`;
    // Hide original name and edit icon, and upadte HTML after fadeOut transition
    card_header.find('.bundle_name').fadeOut();
    card_header.find('.bundle_name_edit_icon').fadeOut(400, function() {
        card_header.find('.bundle_name_text_area').append(html);
    });
}

function bundleNewNameSubmit(bundle_id) {
    var card_header = $(`#${bundle_id}`).parent().find('.card-header');
    var new_bundle_name = card_header.find('.bundle_name_edit_input input').val();
    if(!new_bundle_name.trim()) {
        card_header.find(':submit').click();
        return false;
    }
    // razorpay do not allow spacial character in package name thats why we will accept only alphanumeric and spaces
    if(!/^[a-zA-Z0-9 ]+$/.test(new_bundle_name.trim())) {
        alert("Only letters, numbers, and spaces are allowed in package name.");
        return false;
    }
    var url = "/api/v1/wl_admin/ajax_packages?action=update_bundle_name";
    var data = {
        'bundle_id': bundle_id,
        'new_bundle_name': new_bundle_name
    }
    $.post(url, data).done(function(resp) {
        generateAlert(true, "Succesfully Updated");
        // Update the original bundle name
        card_header.find('.bundle_name').html(new_bundle_name);
        // Delete form input element and show the DOM elements that got hidden by "bundleNameEdit()"
        card_header.find('.bundle_name_edit_input').fadeOut(function() {
            card_header.find('.bundle_name').fadeIn();             // Fade in original name
            card_header.find('.bundle_name_edit_icon').fadeIn();   // Fade in edit icon
            // Delete input field from DOM. Edit operation actually adds it. This is in favour of the fact to reduce the number of lines in HTML.
            card_header.find('.bundle_name_edit_input').remove();
        });
    }).fail(function() {
        alert("Something went wrong !");
    })
}

function bulkPriceUpdate() {
    let form_node = $('#bulk_price_update_form');
    if (!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }
    if (parseInt($('input[name=pack_original_price]').val()) < parseInt($('input[name=pack_current_price]').val())) {
        generateAlert(false, "Original price cannot be less than current price");
        return;
    }
    let url = "/api/v1/wl_admin/ajax_packages?action=bulk_update_package_price";
    $.post(url, form_node.serialize()).done(function(resp) {
        if (resp.status) {
            generateAlert(true, "Succesfully Updated");
            setTimeout(() => (location.reload())(), 1500);
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong !");
    });
}

function showHideLimitField(is_switched) {
    // Display submit button and limit input field, when toggle status is changed.
    if (FT_ALLOW_PACKAGE_L5_TEST_LIMIT) {
        $('#set_test_limit').toggle(!is_switched.checked);
    } else {
        $('#set_test_limit, #set_limit_form').toggle(is_switched.checked);
    }
}

function limitValidation() {
    let entered_limit = $("#test_limit").val();
    if (!(entered_limit) || parseInt(entered_limit) <= 0 || entered_limit.includes('.')) {
        $('#set_test_limit').prop('disabled', false);
        generateAlert(false, "Please enter a valid number for the test limit.");
        return false;
    }
    return entered_limit;
}

function submitTestLimit(obj) {
    $(obj).prop('disabled', true)
    let formData = new FormData();
    let switch_button = document.getElementsByName('enable_disable_limit_field')[0];
    let test_limit_value = switch_button.checked && limitValidation();
    if (!test_limit_value && switch_button.checked) return; 
    formData.append('test_limit', test_limit_value || '');
    formData.append('feature_status', switch_button.checked ? 1 : 0);  
    let url = "/api/v1/wl_admin/ajax_packages?action=set_test_limit";
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            // Generate Alert
            generateAlert(true, "Succesfully Updated");
            getPackagesData();
            $(obj).prop('disabled', false);
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Something went wrong");
            $(obj).prop('disabled', false);
        }
    });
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

function resetFormData(tr_handle) {
    tr_handle.find("input[name=pack_orig_price]").val(tr_handle.find("td:eq(2)").text().split(" ")[1]);
    tr_handle.find("input[name=pack_curr_price]").val(tr_handle.find("td:eq(3)").text().split(" ")[1]);
    tr_handle.find("input[name=l5_nonfree_tests_allowed]").val(tr_handle.find("td:eq(4)").text());
}

function getBundleIDInfo(bid) {
    var html = "";
    $.each(BUNDLE_ID_INFO[bid], function(_, location) {
        html += `<li class="col-lg-6 col-xl-4 small text-muted" style="padding-left: 5px;">${location.join(' > ')}</li>`;
    });
    if(html) {
        // For not false cases;
        html = `<ul class="row" style="margin-bottom: 0;">${html}</ul>`;
    }
    return html;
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

function playTeaserVideo(which_video=null) {
    if (which_video == 'update_package_name') {
        $("#teaser_modal > div > div > div.modal-header > h4").html('Tutorial on how to update test series package name tutorial');
        $('#teaser_modal iframe').attr('src', 'https://www.youtube.com/embed/jusvlRcoClk?start=40&amp;autoplay=0&amp;cc_lang_pref=en&amp;cc_load_policy=1&amp;controls=2&amp;rel=0&amp;hl=en&amp;enablejsapi=1&amp;origin=https%3A%2F%2Fsupport.google.com&amp;widgetid=1');
    } else if (which_video == 'update_pricing') {
        $("#teaser_modal > div > div > div.modal-header > h4").html('Tutorial on how to update test series package name tutorial');
        $('#teaser_modal iframe').attr('src', 'https://www.youtube.com/embed/ItEs_AmHLkE?start=40&amp;autoplay=0&amp;cc_lang_pref=en&amp;cc_load_policy=1&amp;controls=2&amp;rel=0&amp;hl=en&amp;enablejsapi=1&amp;origin=https%3A%2F%2Fsupport.google.com&amp;widgetid=1');
    } else {
        $("#teaser_modal > div > div > div.modal-header > h4").html('Tutorial on how to update test series package pricing tutorial (in Bulk)');
        $('#teaser_modal iframe').attr('src', 'https://www.youtube.com/embed/GBflrFgE1b4?start=40&amp;autoplay=0&amp;cc_lang_pref=en&amp;cc_load_policy=1&amp;controls=2&amp;rel=0&amp;hl=en&amp;enablejsapi=1&amp;origin=https%3A%2F%2Fsupport.google.com&amp;widgetid=1');
    }
    $('#teaser_modal').modal('show');
}

$("#teaser_modal").on("hidden.bs.modal", function() {
    $("#teaser_modal iframe").attr("src", $("#teaser_modal iframe").attr("src"));
});
//################################################################################################