"use strict";

let PURCHASABLE_COUPON_GROUP_DETAILS = {};                  // Details include 'various exams covered', 'validity', 'level_applicable'
let PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA = {};        // This varibale is used to update to hold the coupon group data, obtained by API call at page load
let XHR = null;
var PURCHASABLE_COUPON_GROUP_PRICE = {};                    // This will hold the price per coupon for the end user - {'coupon_group_id': 'price_per_coupon'}

// #########################################
// Constants used by function 'getTimeDifferenceFromCurrentTime()' for time beautification 
const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;
let CURRENCY_SYMBOL = '₹';

window.onload = init();

function init() {
    initializePurchasableCouponGroupsDetails();
    fillCouponDropdownAndShowCard();
    loadPurchasableCouponGroups();
    if (WHITELABEL_PRIVILEDGE_CLIENT) {
        $('#search_text').attr('placeholder', "Type Email or Phone No");
    }
    // Generate alert if timestamp is in the argument and time gap is less than 5 seconds. That can only happen after a successfull payment.
    let tst = getUrlArgument("tst");
    if(tst && (Date.now() - parseInt(tst)) <= 5000 ) {
        generateAlert(true, "Coupons purchased successfully !");
    }
    let features_cookie = getCookie('website_features_status');
    if(features_cookie != null) {
        let features_cookie_data = JSON.parse(decodeURIComponent(features_cookie));
        if ('currency_symbol' in features_cookie_data) {
            CURRENCY_SYMBOL = features_cookie_data['currency_symbol'];
        }
    }
}

function initializePurchasableCouponGroupsDetails() {
    // Get a general detail of by the coupongrpoups: 'coverage', 'validity', 'level_applicable'
    // Currently its not obtained with the API call: fillCouponDropdownAndShowCard()
    // for maximum generalization and also the fact this API calls result needs to group the data obtained by coupon-groups
    var url = "/wl_admin/coupons/status?action=get_purchasable_coupon_groups_details"
    $.getJSON(url, function(resp) {
        // Update global variable for later re-use
        $.each(resp.result.data, function(_, cg) {
            // If id is not present create an array
            if(!(cg['id'] in PURCHASABLE_COUPON_GROUP_DETAILS)) {
                PURCHASABLE_COUPON_GROUP_DETAILS[cg['id']] = {
                    'coverage': [],
                    'coverage_with_pack_ids': [],
                    'validity': cg['validity'],
                    'level_applicable': cg['level_applicable']
                }
            }
            // Either "exam_name" or "section_name" can be present, not both
            if(cg['exam_names'][0]) {
                PURCHASABLE_COUPON_GROUP_DETAILS[cg['id']]['coverage_with_pack_ids'].push([cg['package_id'], cg['exam_names']]);
                PURCHASABLE_COUPON_GROUP_DETAILS[cg['id']]['coverage'].push(cg['exam_names']);
            } else if(cg['section_names'][0]) {
                PURCHASABLE_COUPON_GROUP_DETAILS[cg['id']]['coverage_with_pack_ids'].push([cg['package_id'], cg['section_names']]);
                PURCHASABLE_COUPON_GROUP_DETAILS[cg['id']]['coverage'].push(cg['section_names']);
            }
        });
    });
}

function fillCouponDropdownAndShowCard(combined_pack = false) {
    let url = "/wl_admin/coupons/status?action=get_coupon_status_data";
    $.getJSON(url, function(resp) {
        let html = "";
        let is_test_series_coupon_available = getTestSeriesCouponStatus(resp.result.data.testseries_coupon)
        let is_course_coupon_available = getCousesCouponStatus(resp.result.data)
        if (!(is_test_series_coupon_available && is_course_coupon_available)) {
            $('#course_activation_card').css('margin', '0')
        }
        if (!(is_test_series_coupon_available || is_course_coupon_available)) {
            html = `
                <div class="text-center">
                    <div>
                        <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                    </div>
                    <div class="text-muted">No coupons purchased</div>
                </div>`;
            $('#activation_keys_data').html(html)
        }

        let data = resp.result.data;
        if (data.testseries_coupon.length) {
            $.each(data.testseries_coupon, function(_, dt) {
                if((!dt[4] || dt[3] == 0) && !combined_pack ) {
                    // List only the coupon groups that are activation code and not yet exhausted.
                    // Non-activation code coupon group can be those like % discount coupons.
                    return;
                }
                // Update global variable to give live status update to user on coupon change
                PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA[dt[0]] = dt[3];
                if ([7, 8, 9, 10, 11].includes(dt[7])) {
                    return;
                }
                html += `<option value="${dt[0]}">${dt[1]} | ${dt[6]} days</option>`;
            });
        }
        if((Object.keys(PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA).length !== 0 || data.live_class_course_coupons_count || data.video_course_coupons_count || data.ebook_course_coupons_count || data.single_activation_coupons_count) && !combined_pack) {
            if (data.video_course_coupons_count) {
                let features_cookie_value = getCookie('website_features_status');
                if (features_cookie_value != null) {
                    let website_features_status = JSON.parse(features_cookie_value);
                    if (website_features_status.ft_allow_video_course){
                        html += `<option value="video_course">Video Course</option>`;
                    }
                }
                PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA['video_course_coupon_count'] = data.video_course_coupons_count;
            }
            if (data.live_class_course_coupons_count) {
                let features_cookie_value = getCookie('website_features_status');
                if (features_cookie_value != null) {
                    let website_features_status = JSON.parse(features_cookie_value);
                    if (website_features_status.ft_allow_live_classes){
                        html += `<option value="live_class_course">Live Class Course</option>`;
                    }
                }
                PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA['live_class_coupon_count'] = data.live_class_course_coupons_count;
            }
            if (data.ebook_course_coupons_count) {
                let features_cookie_value = getCookie('website_features_status');
                if (features_cookie_value != null) {
                    let website_features_status = JSON.parse(features_cookie_value);
                    if (website_features_status.ft_allow_e_library){
                        html += `<option value="ebook_course">E-Library Course</option>`;
                    }
                }
                PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA['ebook_course_coupon_count'] = data.ebook_course_coupons_count;
            }
            if (data.single_activation_coupons_count) {
                html += `<option value="combined_pack">Products Bundle Key</option>`;
                PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA['single_activation_coupons_count'] = data.single_activation_coupons_count;
            }
            if (data.all_content_of_all_products_coupons_count) {
                html += `<option value="all_content_of_all_products">All Products Keys | 365 days</option>`;
                PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA['all_content_of_all_products_coupons_count'] = data.all_content_of_all_products_coupons_count;
                $('#all_live_class_courses').val(data.all_courses_id_data['all_live_class_courses_id']);
                $('#all_video_courses').val(data.all_courses_id_data['all_video_courses_id']);
                $('#all_e_book_courses').val(data.all_courses_id_data['all_ebook_courses_id']);
            }
            $('#coupongroup_type select').html(html);
            // Check if a previous activation group exists in URL. In which case select it by default.
            // This will be useful when admin is alloting same group to many students. Otherwise select -1 index for onchange property to work properly.
            var prev_cpgrp = null;
            if(prev_cpgrp = getUrlArgument('prev_cpgrp')) {
                $('#coupongroup_type select').val(prev_cpgrp);
                if($('#coupongroup_type select')[0].selectedIndex != -1) {
                    // trigger onchange explicitly if a value got selected by query string history (it can happen that a coupon got exhausted)
                    // without this on-change the next steps designed to happen on a natural user select will break
                    $('#coupongroup_type select').trigger('onchange');
                }
            } else {
                $('#coupongroup_type select').prop("selectedIndex", -1);
            }
        } else {
            if (combined_pack) {
                $('#select_category select').html(html);
                $('#select_category select').prop("selectedIndex", -1);
            } else {
                html = `
                    <div class="text-center">
                        <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                        <div class="text-muted">No coupons available</div>
                    </div>`;
                $('#coupongroup_type').html(html);
            }
        }
    });
}

function couponGroupSelect(coupongroup_id_or_type, combined_pack = false) {
    // Update and show packages in that coupon group. Its written in a separate function, because query string is present in URL,
    // for auto selection, then we need to wait until the global variable is initialized. As for maximum generalization, data was obtaibed from different API calls.
    // In such we might need to execute same instruction from 2 places
    function showActivationKeyDetail(html="") {
        let table_html = `
            <div class="form-group row justify-content-center" id="coupongroup_status">
                <div class="col-md-3"></div>
                <div class="col-md-6" id="testseries_coupon_status">
                    <table class="table table-sm table-bordered text-center mb-0">
                        <thead>
                            <tr>
                                <th>Validity (days)</th>
                                <th>Level Applicable</th>
                                <th>Exams Covered</th>
                                ${!combined_pack ? `<th>Currently Available</th>` : ""}
                            </tr>
                        </thead>
                        <tbody>${html}</tbody>
                    </table>
                </div>
                <div class="col-md-6" id="live_class_course_coupon_status" style="display:none;"></div>
                <div class="col-md-6" id="video_course_coupon_status" style="display:none;"></div>
                <div class="col-md-6" id="ebook_course_coupon_status" style="display:none;"></div>
                <div class="col-md-6" id="combined_coupon_status" style="display:none;"></div>
            </div>`;
        return table_html
    }
    function updatePackagesInCouponGroupDropdown() {
        // STEP 1: Update general stat about coupon group
        if ((coupongroup_id_or_type in PURCHASABLE_COUPON_GROUP_DETAILS) || (combined_pack && (coupongroup_id_or_type in PURCHASABLE_COUPON_GROUP_DETAILS))) {
            if ($('#package_error_message').length) {
                $('#package_error_message').remove();
            }
            let tooltip_data = tooltipDataFromCoverageWithPackageIdDS(PURCHASABLE_COUPON_GROUP_DETAILS[coupongroup_id_or_type]['coverage_with_pack_ids']);
            let html = `
                <tr>
                    <td>${PURCHASABLE_COUPON_GROUP_DETAILS[coupongroup_id_or_type]['validity']}</td>
                    <td>${PURCHASABLE_COUPON_GROUP_DETAILS[coupongroup_id_or_type]['level_applicable']}</td>
                    <td>
                        <button class="btn btn-square btn-block btn-link" type="button" data-toggle="tooltip" data-placement="top" data-original-title="${tooltip_data}">
                            <i class="fa fa-info-circle fa-lg"></i>
                        </button>
                    </td>
                    ${!combined_pack ? `<td>${PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA[coupongroup_id_or_type]} </td>` : ''}
                </tr>`;
            let table_html = showActivationKeyDetail(html);
            $("#coupongroup_status").remove();
            if (combined_pack) {
                $('#select_category').after(table_html);
            } else {
                $("#coupongroup_type").after(table_html);
            }
            $('[data-toggle="tooltip"]').tooltip();                 // Initialize the added tooltip
    
            // STEP 2: Update dropdown data for packages
            html = "";
            // School level pack ids
            let school_level_packages_ids = [961, 962, 1000, 1506];
            $.each(PURCHASABLE_COUPON_GROUP_DETAILS[coupongroup_id_or_type]['coverage_with_pack_ids'], function(_, pack) {
                // "pack[1].length" is greater than 1 when multiple exams at same level are covered by the current "pack".
                // Hence we show "All" instead of showing a very big name
                // There is an exception for school level packages.
                // Previouly school level was a single L0 then it was splitted into two L0s but they both come under one package.
                // Hence the previous condition to show 'All' when "pack[1].length" is greater than 1 is not matching with this scenario.
                // So we are adding one more condition to bypass the previous condition for school level package
                html += `<option value=${pack[0]}>${pack[1].length > 1 ? (school_level_packages_ids.includes(pack[0]) ? pack[1] : "All") : pack[1]}</option>`;
            });
            $('#select_package select').html(html);
            if (combined_pack) {
                $('#select_package select').select2();
            }
           
            // STEP 3: Check if a previous package exists in URL. In which case select it by default.
            // This will be useful when admin is alloting same package to many students. Otherwise select -1 index for onchange property to work properly.
            var prev_pack = null;
            if (prev_pack = getUrlArgument('prev_pack')) {
                $('#select_package select').val(prev_pack);
                if($('#select_package select')[0].selectedIndex != -1) {
                    // trigger onchange explicitly if a value got selected by query string history
                    // without this on-change the next steps designed to happen on a natural user select will break
                    $('#select_package select').trigger('onchange');
                }
            } else {
                $('#select_package select').val(null).trigger('change');
            }
            $('#select_package').fadeIn();
            $('#student_search').fadeIn();
        } else {
            $('#coupongroup_status, #select_package, #student_search, #student_suggestions, #allot_button').hide();
            let html = "<div id='package_error_message' class='text-danger small font-weight-bold mt-2'> **Package associated with the provided coupon is currently unavailable. Please import the necessary packages. </div>";
            if (combined_pack) {
                $('#select_category div').append(html);
            } else {
                $(html).insertAfter("select[name='coupongroup_type']");
            }
        }
    }
    function showAllCourses(coupongroup_id_or_type, allot_combined_pack = false) {
        // This function is for showing available courses according to the "coupongroup_id_or_type".
        // Currently this function is only support two values of "coupongroup_id_or_type" i.e. 'live_class_course' and 'video_course'
        let url = `/api/v1/wl_admin/ajax_allot_activation_key?action=get_available_${coupongroup_id_or_type}s`;
        $.get(url, function(response) {
            if (response.status) {
                let course_data = response.result.data;
                let html = "";
                if (allot_combined_pack) {
                    html = '<option value="" selected disabled>--- Select Course ---</option>';
                }
                $.each(course_data, function(_, data) {
                    html += `<option value="${data[0]}">${data[1]}</option>`;
                });
                if (coupongroup_id_or_type === 'live_class_course') {
                    $('#select_live_class_course_id select').html(html);
                    $('#select_live_class_course_id').fadeIn();
                    $('#student_search').fadeIn();
                    if(allot_combined_pack) {
                        $('#select_live_class_course_id label').text('Select Live Class Course');
                        $('#select_live_class_course_id select').select2({width: '100%'});
                    } else {
                        $('#video_course_coupon_status, #select_video_course_id, #ebook_course_coupon_status, #select_ebook_course_id, #select_category').fadeOut();
                    }
                }
                if (coupongroup_id_or_type === 'video_course') {
                    $('#select_video_course_id select').html(html);
                    $('#select_video_course_id').fadeIn();
                    $('#student_search').fadeIn();
                    if(allot_combined_pack) {
                        $('#select_video_course_id select').select2({width: '100%'});
                        $('#select_video_course_id label').text('Select Video Course');
                    } else {
                        $('#live_class_course_coupon_status, #select_live_class_course_id, #ebook_course_coupon_status, #select_ebook_course_id, #select_category').fadeOut();
                    }
                }
                if (coupongroup_id_or_type === 'ebook_course') {
                    $('#select_ebook_course_id select').html(html);
                    $('#select_ebook_course_id').fadeIn();
                    $('#student_search').fadeIn();
                    if(allot_combined_pack) {
                        $('#select_ebook_course_id select').select2({width: '100%'});
                        $('#select_ebook_course_id label').text('Select Ebook Course');
                    } else {
                        $('#live_class_course_coupon_status, #select_live_class_course_id, #video_course_coupon_status, #select_video_course_id, #select_category').fadeOut();
                    }
                }
            } else {
                generateAlert(false, response.msg);
            }
        });
    }
    function fillAllProductKeysDropdown() {
        let url = `/api/v1/wl_admin/ajax_allot_activation_key?action=get_product_bundle_key_coupon_group_names`;
        $.get(url, function(resp) {
            if (resp.result.data.length) {
                let html = "";
                $.each(resp.result.data, function(_, dt) {
                    html += `<option value="${dt[0]}">${dt[1]} | ${dt[2]} days</option>`;
                });
                $('#select_category select').html(html)
                $('#select_category select').prop("selectedIndex", -1);
            }
        });
    }
    $('select[name=coupongroup_type]').siblings().remove();
    if ($('#coupongroup_status').length ==0) {
        $('#coupongroup_type').after(showActivationKeyDetail());
    }
    $('input[type="radio"][name="student_id"]').prop('checked',false);
    $('#allot_button').fadeOut();
    $('#search_text').val('');
    $('#student_suggestions').fadeOut();
    if (coupongroup_id_or_type === 'combined_pack' || combined_pack) {
        $('#coupon_allotment_form select[name="package"]').each(function(_, element) {
            $(element).removeAttr('multiple');
            $(element).attr('onchange', 'packageSelect()');
            $(element).next('.select2').find('.select2-selection__rendered').css({'height': '', 'overflow-y': ''});
        });
        
    } else {
        $('#coupon_allotment_form select[name="package"]').each(function(_, element) {
            $(element).attr('multiple', 'multiple');
            $(element).removeAttr('onchange', 'packageSelect()');
            $(element).select2({
                width: '100%',
                placeholder: 'Select Package',
                closeOnSelect: false,
            })
            $(element).next('.select2').find('.select2-selection__rendered').css({
                'height': '100px',
                'overflow-y': 'scroll',
            });
        });
    }
    // Directly call the update function, if global variable is initialized, otherwise wait for 1 sec, and try again.
    if (coupongroup_id_or_type === 'live_class_course') {
        let coupon_count_html = `<strong>Available Activation Keys:</strong> ${PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA['live_class_coupon_count']}`;
        showAllCourses(coupongroup_id_or_type);
        $('#coupongroup_status #live_class_course_coupon_status').html(coupon_count_html);
        $('#coupongroup_status, #testseries_coupon_status, #select_package, #coupongroup_status, #video_course_coupon_status, #select_video_course_id, #ebook_course_coupon_status, #select_ebook_course_id, #combined_coupon_status, #all_product_checkboxes_container').fadeOut();
        $('#coupongroup_status, #live_class_course_coupon_status').fadeIn();
        $('#select_live_class_course_id select').prop('required', true);
        $('#select_package select, #select_video_course_id select, #select_ebook_course_id select').prop('required', false).val("");
        $('#all_test_series, #all_live_class_courses, #all_video_courses, #all_e_book_courses').prop('checked', false);
    } else if (coupongroup_id_or_type === 'video_course') {
        let coupon_count_html = `<strong>Available Activation Keys:</strong> ${PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA['video_course_coupon_count']}`;
        showAllCourses(coupongroup_id_or_type);
        $('#coupongroup_status #video_course_coupon_status').html(coupon_count_html);
        $('#coupongroup_status, #testseries_coupon_status, #select_package, #coupongroup_status, #live_class_course_coupon_status, #select_live_class_course_id, #ebook_course_coupon_status, #select_ebook_course_id, #combined_coupon_status, #all_product_checkboxes_container').fadeOut();
        $('#coupongroup_status, #video_course_coupon_status').fadeIn();
        $('#select_video_course_id select').prop('required', true);
        $('#select_package select, #select_live_class_course_id select, #select_ebook_course_id select').prop('required', false).val("");
        $('#all_test_series, #all_live_class_courses, #all_video_courses, #all_e_book_courses').prop('checked', false);
    } else if (coupongroup_id_or_type === 'ebook_course') {
        let coupon_count_html = `<strong>Available Activation Keys:</strong> ${PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA['ebook_course_coupon_count']}`;
        showAllCourses(coupongroup_id_or_type);
        $('#coupongroup_status #ebook_course_coupon_status').html(coupon_count_html);
        $('#coupongroup_status, #testseries_coupon_status, #select_package, #coupongroup_status, #live_class_course_coupon_status, #select_live_class_course_id,  #video_course_coupon_status, #select_video_course_id, #combined_coupon_status, #all_product_checkboxes_container').fadeOut();
        $('#coupongroup_status, #ebook_course_coupon_status').fadeIn();
        $('#select_ebook_course_id select').prop('required', true);
        $('#select_package select, #select_live_class_course_id select, #select_video_course_id select').prop('required', false).val("");
        $('#all_test_series, #all_live_class_courses, #all_video_courses, #all_e_book_courses').prop('checked', false);
    } else if (coupongroup_id_or_type === 'combined_pack') {
        let coupon_count_html = `<strong>Available Activation Keys:</strong> ${PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA['single_activation_coupons_count']}`;
        $('#coupongroup_status #combined_coupon_status').html(coupon_count_html);
        $('#coupongroup_status, #testseries_coupon_status, #select_package, #coupongroup_status, #live_class_course_coupon_status, #select_live_class_course_id,  #video_course_coupon_status, #select_video_course_id, #ebook_course_coupon_status, #all_product_checkboxes_container').fadeOut()
        $('#coupongroup_status, #combined_coupon_status').fadeIn();
        fillAllProductKeysDropdown();
        $('#select_category').show();
        $('#select_category select, #select_package select, #select_live_class_course_id select, #select_video_course_id select, #select_ebook_course_id select').prop('required', false).val("");
        $('#all_test_series, #all_live_class_courses, #all_video_courses, #all_e_book_courses').prop('checked', false);
        let coupon_groups_name = ['live_class_course', 'ebook_course', 'video_course']
        coupon_groups_name.forEach((element) => {
            showAllCourses(element, true);
        })
    } else if (coupongroup_id_or_type === 'all_content_of_all_products') {
        $('#coupongroup_status, #testseries_coupon_status, #select_package, #coupongroup_status, #live_class_course_coupon_status, #select_live_class_course_id,  #video_course_coupon_status, #select_video_course_id, #ebook_course_coupon_status, #select_ebook_course_id, #all_product_checkboxes_container, #student_search',).hide();
        $('#select_category').hide();
        let coupon_count_html = `<strong>Available Activation Keys:</strong> ${PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA['all_content_of_all_products_coupons_count']}`;
        $('#coupongroup_status #combined_coupon_status').html(coupon_count_html);
        $('#coupongroup_status, #combined_coupon_status').fadeIn();
        if (PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA['all_content_of_all_products_coupons_count'] > 0) {
            let all_products_cokkie_name_mapping = {
                'ft_allow_test_series'  : 'test_series',
                'ft_allow_live_classes' : 'live_class_courses',
                'ft_allow_video_course' : 'video_courses',
                'ft_allow_e_library' : 'e_book_courses'
            };
            let features_cookie = getCookie('website_features_status');
            if(features_cookie != null) {
                let features_cookie_data = JSON.parse(decodeURIComponent(features_cookie));
                for (let key in all_products_cokkie_name_mapping) {
                    if (features_cookie_data[key]) {
                        $(`#all_${all_products_cokkie_name_mapping[key]}_checkbox_container`).show();
                    }
                }
            }
            $('#all_product_checkboxes_container').fadeIn();
        }
        $('#select_package select, #select_live_class_course_id select, #select_video_course_id select, #select_ebook_course_id select').prop('required', false).val("");
    } else {        
        $('#select_package select').prop('required', true);
        $('#select_live_class_course_id select, #select_video_course_id select, #select_ebook_course_id select').prop('required', false).val("");
        $('#all_test_series, #all_live_class_courses, #all_video_courses, #all_e_book_courses').prop('checked', false);
        $('#live_class_course_coupon_status, #video_course_coupon_status, #ebook_course_coupon_status, #all_product_checkboxes_container').fadeOut();
        if (!combined_pack) {
            $('#combined_coupon_status, #select_category, #select_live_class_course_id, #select_video_course_id, #select_ebook_course_id').fadeOut();
        }
        if(Object.keys(PURCHASABLE_COUPON_GROUP_DETAILS).length) {
            updatePackagesInCouponGroupDropdown();
        } else {
            // If the global data wasn't initialized at this point try again after 1 second
            setTimeout(updatePackagesInCouponGroupDropdown, 1000);
        }
    }
}

function packageSelect() {
    $('#student_search').fadeIn();
}

function studentSearch() {
    let text = $('#search_text').val();
    function highlighter(str) {
        if(str != null){
            return str.split(text).join(`<span style="background-color: #fbe54e;">${text}</span>`)
        }
    }
    if(XHR){
        XHR.abort();
    }
    if(text.length >= 3) {
        var url = `/api/v1/wl_admin/ajax_allot_activation_key?action=student_ajax_search&search_text=${text}`;
        XHR = $.getJSON(url, function(resp) {
            var html = "";
            if(resp.result.data.length) {
                $.each(resp.result.data, function(idx, student) {
                    html += `
                        <tr style="cursor: pointer;">
                            <td class="align-middle"><input type="radio" value="${student[0]}" name="student_id" onchange="studentSelect()" required></td>
                            <td class="align-middle" onclick="studentTDClick(this)">${highlighter(student[1])}</td>
                            <td class="align-middle" onclick="studentTDClick(this)">${highlighter(student[2])}</td>
                            <td class="align-middle" onclick="studentTDClick(this)">${highlighter(student[3])}</td>
                        </tr>`;
                });
            }
            $('#student_suggestions tbody').html(html);
            $('#student_suggestions').fadeIn();
        });
    }
}

function studentTDClick(obj) {
    $(obj).parent().find('input').click();
}

function studentSelect() {
    $('#allot_button').fadeIn();
}

function checkAvailibility(total_selected_option, total_available_keys) {
    if(total_selected_option.length > total_available_keys) {
        return false;
    } else {
        return true;
    }
}

function allotCoupon() {
    // Disable Allot Button until the request is Completed
    if (!$('#coupon_allotment_form')[0].checkValidity()) {
        $('#coupon_allotment_form').find(':submit').click();
        generateAlert(false, "Please select atleast one package or course to allot.");
        return;
    }
    $(`#allot_button button`).prop('disabled', true);
    let url = `/api/v1/wl_admin/ajax_allot_activation_key?action=allot_coupon`;
    let data = {
        user_id: $("input[name='student_id']:checked").val()
    };

    let coupongroup_type = $('select[name="coupongroup_type"]').val();
    let combined_pack = null;
    if ($('#coupongroup_type select').val() === 'combined_pack') {
        combined_pack = 10;
    } else if ($('#coupongroup_type select').val() === 'all_content_of_all_products') {
        combined_pack = 11;
    }
    if (combined_pack) {
        data['combined_pack'] = combined_pack
    }
    let combined_success_message_array = [];
    // Preparing live class course payload
    let selected_live_class_course_id = null;
    if ($('#select_live_class_course_id select').val() && typeof($('#select_live_class_course_id select').val()) === 'object' && $('#select_live_class_course_id select').val().length > 0) {
        selected_live_class_course_id = $('#select_live_class_course_id select').val();
    } else if ($('#select_live_class_course_id select').val() && typeof($('#select_live_class_course_id select').val()) !== 'object') {
        selected_live_class_course_id = $('#select_live_class_course_id select').val();
    } else if ($('#all_live_class_courses:checked').val()) {
        selected_live_class_course_id = parseInt($('#all_live_class_courses').val());
    }
    if (((coupongroup_type === 'live_class_course' || coupongroup_type === 'all_content_of_all_products' || combined_pack) && selected_live_class_course_id)) {
        if (typeof(selected_live_class_course_id) === 'object' && coupongroup_type !== 'all_content_of_all_products') {
            if(!checkAvailibility(selected_live_class_course_id, PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA['live_class_coupon_count'])) {
                generateAlert(false, "Selected courses or packages is greater than available activation keys.");
                return;
            }
            if (selected_live_class_course_id.length > 10) {
                generateAlert(false, "Maximum 10 courses can be allot at a time");
                return;
            }
            data['live_class_course_id'] = JSON.stringify(selected_live_class_course_id);
        } else {
            data['live_class_course_id'] = selected_live_class_course_id;
        }
        if (combined_pack == 10) {
            combined_success_message_array.push("Live Class Course");
        } else if (combined_pack == 11) {
            combined_success_message_array.push("All Live Class Courses");
        }
    }

    // Preparing video course payload 
    let selected_video_course_id = null;
    if ($('#select_video_course_id select').val() && typeof($('#select_video_course_id select').val()) === 'object' && $('#select_video_course_id select').val().length > 0) {
        selected_video_course_id = $('#select_video_course_id select').val();
    } else if ($('#select_video_course_id select').val() && typeof($('#select_video_course_id select').val()) !== 'object') {
        selected_video_course_id = $('#select_video_course_id select').val();
    } else if ($('#all_video_courses:checked').val()) {
        selected_video_course_id = parseInt($('#all_video_courses').val());
    }
    if ((coupongroup_type === 'video_course' || coupongroup_type === 'all_content_of_all_products' || combined_pack) && selected_video_course_id) {
        if (typeof(selected_video_course_id) === 'object' && coupongroup_type !== 'all_content_of_all_products'){
            if(!checkAvailibility(selected_video_course_id, PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA['video_course_coupon_count'])) {
                generateAlert(false, "Selected courses or packages is greater than available activation keys.");
                return;
            }
            if (selected_video_course_id.length > 10) {
                generateAlert(false, "Maximum 10 courses can be allot at a time");
                return;
            }
            data['video_course_id'] = JSON.stringify(selected_video_course_id);
        } else {
            data['video_course_id'] = selected_video_course_id;
        }
        if (combined_pack === 10) {
            combined_success_message_array.push("Video Course");
        } else if (combined_pack === 11) {
            combined_success_message_array.push("All Video Courses");
        }
    }

    // Preparing e-book course payload
    let selected_ebook_course_id = null;
    if ($('#select_ebook_course_id select').val() && typeof($('#select_ebook_course_id select').val()) === 'object' && $('#select_ebook_course_id select').val().length > 0) {
        selected_ebook_course_id = $('#select_ebook_course_id select').val();
    } else if ($('#select_ebook_course_id select').val() && typeof($('#select_ebook_course_id select').val()) !== 'object') {
        selected_ebook_course_id = $('#select_ebook_course_id select').val();
    } else if ($('#all_e_book_courses:checked').val()) {
        selected_ebook_course_id = parseInt($('#all_e_book_courses').val());
    }
    if ((coupongroup_type === 'ebook_course' || coupongroup_type !== 'all_content_of_all_products' || combined_pack) && selected_ebook_course_id) {
        if (typeof(selected_ebook_course_id) === 'object' && coupongroup_type !== 'all_content_of_all_products'){
            if(!checkAvailibility(selected_ebook_course_id, PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA['ebook_course_coupon_count'])) {
                generateAlert(false, "Selected courses or packages is greater than available activation keys.");
                return;
            }
            if (selected_ebook_course_id.length > 10) {
                generateAlert(false, "Maximum 10 courses can be allot at a time");
                return;
            }
            data['ebook_course_id'] = JSON.stringify(selected_ebook_course_id);
        } else {
            data['ebook_course_id'] = selected_ebook_course_id;
        }
        if (combined_pack) {
            combined_success_message_array.push("E-Book Course");
        }
    }
    
    let selected_package = $('#select_package select').val();
    if (($('#coupongroup_type select').val() && selected_package) || $('#all_test_series').val()) {
        if (combined_pack) {
            if (selected_package && combined_pack === 10) {
                combined_success_message_array.push("Test Series");
            } else if (combined_pack === 11) {
                combined_success_message_array.push("All Test Series");
            }
        } else {
            data['coupongroup_id']= $('#coupongroup_type select').val();
        }
        if (selected_package && typeof(selected_package) === 'object' && selected_package.length > 0) {
            if(!checkAvailibility(selected_package, PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA[$('#coupongroup_type select').val()])) {
                generateAlert(false, "Selected courses or packages is greater than available activation keys.");
                return;
            }
            if (selected_package.length > 10) {
                generateAlert(false, "Maximum 10 packages can be allot at a time");
                return;
            }
            data['pack_id'] =  JSON.stringify($('#select_package select').val());
        } else {
            if (typeof(selected_package) !== 'object') {
                data['pack_id'] = selected_package;
            } else if ($('#all_test_series:checked').val()) {
                data['pack_id'] = parseInt($('#all_test_series').val());
            }
        }
    }
    $.post(url, data).done(function(resp) {
        if (resp.status) {
            if (coupongroup_type === 'live_class_course' || coupongroup_type === 'video_course' || coupongroup_type === 'ebook_course') {
                generateAlert(true, `Successfully alloted ${coupongroup_type.replaceAll('_', ' ')}s ${resp.result.data.join(', ')} to user.`);
                setTimeout(function(){
                    window.location.reload(1);
                }, 2000);
            } else if(combined_pack) {
                generateAlert(true, `Successfully alloted ${combined_success_message_array.join(", ")} to user.`);
                setTimeout(function(){
                    window.location.reload(1);
                }, 2000);
            } else {
                generateAlert(true, `Successfully alloted packages ${resp.result.data.join(', ')} to user.`);
                setTimeout(function(){
                    // Url is formed in this way instead of using "location.href", to prevent corner cases like query string already being present in the url
                    var url = `${location.protocol}//${location.hostname}${location.pathname}?prev_cpgrp=${data.coupongroup_id}`;
                    window.location = url;
                }, 2000);
            }
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        alert('Server side error');
    }).always(function() {
        $(`#allot_button button`).prop('disabled', false)
    });
}

// Make filter form enter button to prevent default submit and choose get
$('form').on('keypress', function(e) {
    var keyCode = e.keyCode || e.which;
    if (keyCode === 13) { 
        studentSearch();            // Call the custom filter handler
        e.preventDefault();         // Prevent default behaviour
        return false;               // Prevent default behaviour
    }
});
// ###################################### UTILITY ###########################################

function tooltipDataFromCoverageWithPackageIdDS(coverage_with_pack_ids) {
    // User to generate tooltip data from the coverage_ds created in function "initializePurchasableCouponGroupsDetails()"
    // If multiple packages are covered, then we create description with "either" otherwise "all"
    var description = "";
    if(coverage_with_pack_ids.length > 1) {
        // These are coupon groups which cover multiple packages, but only 1  can be activated at a time
        // Also its assumed here that each suck package unlocks only 1 exam at same level, which is why we are writing "arr[0]"
        // E.g. Type B
        description += "Any 1 of ";
        coverage_with_pack_ids = coverage_with_pack_ids.map(function(arr) { return arr[1][0]; });
    } else if (coverage_with_pack_ids.length == 1) {
        coverage_with_pack_ids = coverage_with_pack_ids[0][1];         // Reduce array dimension, as its nested inside array of size 1.
        if(coverage_with_pack_ids.length > 1) {
            // These are coupon groups having single package but unlock multiple exams at same level.
            // E.g. Mega Package
            description += "All ";
        }
    }
    description += coverage_with_pack_ids.join(', ');
    return description;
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

function getUrlArgument(arg) {
    var vars = {};
    var parts = window.location.href.replace(/[?&]+([^=&]+)=([^&]*)/gi, function(m,key,value) {
        vars[key] = value;
    });
    if (arg in vars) {
        return decodeURIComponent(vars[arg]);
    }
    return "";
}

function searchStudentWithActivationKey() {
    $('#search_user_with_alloted_coupon button').prop('disabled', true);
    let coupon_group_id = $('#coupon_group_id_hidden').val();
    let search_query = $('#search_user_with_alloted_coupon input').val()
    let coupon_type = null;
    if ($('#coupon_type_hidden').val()) {
        coupon_type = $('#coupon_type_hidden').val();
    }
    getAllotedCouponDetails(coupon_group_id, '1', coupon_type, search_query);
    $('#search_user_with_alloted_coupon button').prop('disabled', false);
}

function removeCoupon(user_id, coupon_id) {
    if (confirm("Are you sure you want to deactivate?")) {
        let url = "/api/v1/wl_admin/ajax_allot_activation_key?action=deactivate_coupon_code";
        $(`#coupon_alloted_${user_id} .btn`).prop('disabled', true);
        let ds = {
            'user_id': user_id,
            'coupon_id': coupon_id
        }
        $.post(url, ds, function(response) {
            if (response.status){
                generateAlert(true, response.msg);
                $(`#coupon_alloted_${user_id}`).remove();
            } else {
                generateAlert(false, response.msg);
            }
            $(`#coupon_alloted_${user_id} .btn`).prop('disabled', false);
        })
    }
}

function tooltipDataFromCoverageDS(coverage) {
    // User to generate tooltip data from the coverage_ds created in function "initializePurchasableCouponGroupsDetails()"
    // If multiple packages are covered, then we create description with "either" otherwise "all"
    let description = "";
    if(coverage.length > 1) {
        // These are coupon groups which cover multiple packages, but only 1  can be activated at a time
        // Also its assumed here that each suck package unlocks only 1 exam at same level, which is why we are writing "arr[0]"
        // E.g. Type B
        description += "Any 1 of ";
        coverage = coverage.map(function(arr) { return arr[0]; });
    } else if (coverage.length == 1) {
        coverage = coverage[0];         // Reduce array dimension, as its nested inside array of size 1.
        if(coverage.length > 1) {
            // These are coupon groups having single package but unlock multiple exams at same level.
            // E.g. Mega Package
            description += "All ";
        }
    }
    description += coverage.join(', ');
    return description;
}

function getTestSeriesCouponStatus(data) {
    // Update card showing coupon allotment existing status
    let testseries_coupons_available = false;
    for(let i=0; i < data.length; i++) {
        if ([3, 4].includes(data[i][7])) {
            testseries_coupons_available = true;
            break;
        }
    }
    let html = "";
    if(testseries_coupons_available) {
        $.each(data, function(_, row) {
            if (row[4] && [3, 4].includes(row[7])) {
                html += `
                    <tr id="cgid_${row[0]}">
                        <td class="download_and_activation_btn">
                            <div style="display:inline-table">${row[1]}</div>
                            <div style="display: inline-flex;" data-toggle="tooltip" data-original-title="${ row[2] == row[3] ? 'No coupon alloted': 'Show/Remove Alloted Activation Key' }">
                                <button class="btn btn-square btn-link popup-btn" type="button" data-target=".modal" onclick="getAllotedCouponDetails(${row[0]})" ${row[2] == row[3]? 'disabled': ''}>
                                    <i class="fa fa-clone fa-flip-horizontal"></i>
                                </button>
                            </div>
                            <div style="display: inline-flex;" data-toggle="tooltip" data-original-title="Download Alloted Activation Key">
                                <button class="btn btn-square btn-link popup-btn" onclick="downloadManualAllottedCoupon(this, ${row[0]}, '${row[6]}', '${row[1]}')">
                                    <i class="fa fa-download"></i>
                                </button>
                            </div>
                        </td>
                        <td>${(row[6] != null) ? row[6]: 'Not Applicable'}</td>
                        <td>${(row[5] != null) ? row[5]: 'Not Applicable'}</td>
                        <td>
                            <button class="btn btn-square btn-block btn-link" type="button" data-toggle="tooltip" data-placement="top" data-original-title="Special coupon group. Contact administrator for details">
                                <i class="fa fa-info-circle fa-lg"></i>
                            </button>
                        </td>
                        <td>${row[2]}</td>
                        <td>${row[3]}</td>
                    </tr>`;
            }
        });
        html = `
            <table class="table table-responsive-sm table-bordered animated fadeIn" style="text-align: center; margin-bottom: 0;">
                <thead class="thead-light">
                    <tr>
                        <th>Activation Group Name</th>
                        <th>Validity (days)</th>
                        <th>Level Applicable</th>
                        <th>Exams Covered</th>
                        <th>Total Issued</th>
                        <th>Currently Available</th>
                    </tr>
                </thead>
                <tbody">
                    ${html}
                </tbody>
            </table>`;
        $('#testseries_activation_card').css('display', 'flex');
    }
    $('#coupon_allotment_status .card-body').html(html);
    // Update tooltip hover data only if global variabl 'PURCHASABLE_COUPON_GROUP_DETAILS' is initialized.
    // This is written in this way because the update depends on the success of 2 API calls happening in "current function" & "initializePurchasableCouponGroupsDetails()".
    function updateToolTip() {
        let tooltip_data = "";
        $.each(PURCHASABLE_COUPON_GROUP_DETAILS, function(cgid, cg_detail) {
            tooltip_data = tooltipDataFromCoverageDS(cg_detail['coverage']);
            $(`#cgid_${cgid} button[data-toggle="tooltip"]`).attr('data-original-title', tooltip_data);
        });
        $('[data-toggle="tooltip"]').tooltip();                 // Initialize the added tooltips
    }
    if(Object.keys(PURCHASABLE_COUPON_GROUP_DETAILS).length) {
        updateToolTip();
    } else {
        // If the global data wasn't initialized at this point try again after 1 second
        setTimeout(updateToolTip, 1000);
    }
    return testseries_coupons_available;
}

function getCousesCouponStatus(data) {
    // Update card showing coupon allotment existing status
    let course_coupons_available = false;
    for(let i=0; i < data.testseries_coupon.length; i++) {
        if ([7, 8, 9, 10, 11].includes(data.testseries_coupon[i][7])) {
            course_coupons_available = true;
            break;
        }
    }
    let courses_html = "";
    let all_products_html = "";
    let all_content_of_all_products_html = "";
    let courses_heading = [];
    if(course_coupons_available) {
        $.each(data.testseries_coupon, function(_, row) {
            let course_name = '';
            if (row[7] === 7 && data.ft_allow_live_classes) {
                course_name = 'Live Classes';
                courses_heading.push('Live Classes');
            }
            else if (row[7] === 8 && data.ft_allow_video_course) {
                course_name = 'Video Courses';
                courses_heading.push('Video');
            }
            else if (row[7] === 9 && data.ft_allow_e_library) {
                course_name = 'E-Library';
                courses_heading.push('E-Library');
            }
            if (row[4] && ((row[7] === 7 && data.ft_allow_live_classes) || (row[7] === 8 && data.ft_allow_video_course) || (row[7] === 9 && data.ft_allow_e_library))) {
                courses_html += `
                    <tr id="cgid_${row[0]}">
                        <td class="download_and_activation_btn">
                            <div style="display:inline-table">${course_name}</div>
                            <div style="display: inline-block;" data-toggle="tooltip" data-original-title="${ row[2] == row[3] ? 'No coupon alloted': 'Show/Remove Alloted Activation Key' }">
                                <button class="btn btn-square btn-link popup-btn" type="button" data-target=".modal" onclick="getAllotedCouponDetails(${row[0]}, 1, ${row[7]})" ${row[2] == row[3]? 'disabled': ''}>
                                    <i class="fa fa-clone fa-flip-horizontal"></i>
                                </button>
                            </div>
                            <div style="display: inline-block;" data-toggle="tooltip" data-original-title="Download Alloted Activation Key">
                                <button class="btn btn-square btn-link popup-btn" onclick="downloadManualAllottedCoupon(this, ${row[0]}, '${row[6]}', '${row[1]}', '${row[7]}')">
                                    <i class="fa fa-download"></i>
                                </button>
                            </div>
                        </td>
                        <td>${row[2]}</td>
                        <td>${row[3]}</td>
                    </tr>`;
            } else if (row[7] === 10) {
                all_products_html = `
                    <table class="table table-responsive-sm table-bordered animated fadeIn" style="text-align: center; margin-bottom: 0;">
                        <thead class="thead-light">
                            <tr>
                                <th>Activation Key Name</th>
                                <th>Total Issued</th>
                                <th>Currently Available</th>
                            </tr>
                        </thead>
                        <tbody">
                            <tr id="cgid_${row[0]}">
                            <td class="download_and_activation_btn">
                                <div style="display:inline-table">Products Bundle Keys</div>
                                <div style="display: inline-block;" data-toggle="tooltip" data-original-title="${ row[2] == row[3] ? 'No coupon alloted': 'Show/Remove Alloted Activation Key' }">
                                    <button class="btn btn-square btn-link popup-btn" type="button" data-target=".modal" onclick="getAllotedCouponDetails(${row[0]}, 1, ${row[7]})" ${row[2] == row[3]? 'disabled': ''}>
                                        <i class="fa fa-clone fa-flip-horizontal"></i>
                                    </button>
                                </div>
                                <div style="display: inline-block;" data-toggle="tooltip" data-original-title="Download Alloted Activation Key">
                                    <button class="btn btn-square btn-link popup-btn" onclick="downloadManualAllottedCoupon(this, ${row[0]}, '${row[6]}', '${row[1]}', '${row[7]}')">
                                        <i class="fa fa-download"></i>
                                    </button>
                                </div>
                            </td>
                            <td>${row[2]}</td>
                            <td>${row[3]}</td>
                            </tr>
                        </tbody>
                    </table>`;
                $('#all_products_key_card').css('display', 'flex');
                $('#all_products_activation_key .card-body').html(all_products_html);
            }  else if (row[7] === 11) {
                all_content_of_all_products_html = `
                    <table class="table table-responsive-sm table-bordered animated fadeIn" style="text-align: center; margin-bottom: 0;">
                        <thead class="thead-light">
                            <tr>
                                <th>Activation Key Name</th>
                                <th>Total Issued</th>
                                <th>Currently Available</th>
                            </tr>
                        </thead>
                        <tbody">
                            <tr id="cgid_${row[0]}">
                            <td class="download_and_activation_btn">
                                <div style="display:inline-table">All Products Keys</div>
                                <div style="display: inline-block;" data-toggle="tooltip" data-original-title="${ row[2] == row[3] ? 'No coupon alloted': 'Show/Remove Alloted Activation Key' }">
                                    <button class="btn btn-square btn-link popup-btn" type="button" data-target=".modal" onclick="getAllotedCouponDetails(${row[0]}, 1, ${row[7]})" ${row[2] == row[3]? 'disabled': ''}>
                                        <i class="fa fa-clone fa-flip-horizontal"></i>
                                    </button>
                                </div>
                                <div style="display: inline-block;" data-toggle="tooltip" data-original-title="Download Alloted Activation Key">
                                    <button class="btn btn-square btn-link popup-btn" onclick="downloadManualAllottedCoupon(this, ${row[0]}, '${row[6]}', '${row[1]}', '${row[7]}')">
                                        <i class="fa fa-download"></i>
                                    </button>
                                </div>
                            </td>
                            <td>${row[2]}</td>
                            <td>${row[3]}</td>
                            </tr>
                        </tbody>
                    </table>`;
                $('#all_content_of_all_products_activation_key_card').css('display', 'flex');
                $('#all_content_of_all_products_activation_key .card-body').html(all_content_of_all_products_html);
            }
        });
        if (courses_html) {
            courses_html = `
            <table class="table table-responsive-sm table-bordered animated fadeIn" style="text-align: center; margin-bottom: 0;">
                <thead class="thead-light">
                    <tr>
                        <th id="table_main_heading"></th>
                        <th>Total Issued</th>
                        <th>Currently Available</th>
                    </tr>
                </thead>
                <tbody">
                    ${courses_html}
                </tbody>
            </table>`;
        $('#course_activation_card').css('display', 'flex');
        }
    }
    let courses_main_heading = 'Live Class, Video & E-library Courses Activation Keys';
    if (courses_heading.length === 1) {
        courses_main_heading = `${courses_heading[0]} Courses Activation Keys`;
    } else if (courses_heading.length === 2) {
        courses_main_heading = `${courses_heading[0]} & ${courses_heading[1]} Courses Activation Keys`;
    } else if (courses_heading.length === 3) {
        courses_main_heading = `${courses_heading[0]}, ${courses_heading[1]} & ${courses_heading[2]} Courses Activation Keys`;
    }
    $('#courses_activation_key .card-body').html(courses_html);
    $('#course_main_heading, #table_main_heading').html(courses_main_heading);
    // Update tooltip hover data only if global variabl 'PURCHASABLE_COUPON_GROUP_DETAILS' is initialized.
    // This is written in this way because the update depends on the success of 2 API calls happening in "current function" & "initializePurchasableCouponGroupsDetails()".
    function updateToolTip() {
        let tooltip_data = "";
        $.each(PURCHASABLE_COUPON_GROUP_DETAILS, function(cgid, cg_detail) {
            tooltip_data = tooltipDataFromCoverageDS(cg_detail['coverage']);
            $(`#cgid_${cgid} button[data-toggle="tooltip"]`).attr('data-original-title', tooltip_data);
        });
        $('[data-toggle="tooltip"]').tooltip();                 // Initialize the added tooltips
    }
    if(Object.keys(PURCHASABLE_COUPON_GROUP_DETAILS).length) {
        updateToolTip();
    } else {
        // If the global data wasn't initialized at this point try again after 1 second
        setTimeout(updateToolTip, 1000);
    }
    return course_coupons_available;
}

function loadPurchasableCouponGroups() {
    // Update the purchase card
    // Its not obtained from API call: initializePurchasableCouponGroupsDetails()
    // for maximum generalization and also the fact that its resposne needs no grouping.
    let url = "/wl_admin/coupons/status?action=get_purchasable_coupon_groups_price"
    $.getJSON(url, function(resp) {
        let html = "";
        $.each(resp.result.data, function(idx, dt) {
            html += `<option value="${dt[0]}">${dt[1]} | ${dt[2]} days</option>`;
            PURCHASABLE_COUPON_GROUP_PRICE[dt[0]] = dt[3];
        });
        $('#coupon_group select').html(html);
        $('#coupon_group select').prop("selectedIndex", -1);
        $('#coupon_purchase').fadeTo(500, 1);
    });
}


function couponQuantityOrGroupChange() {
    // Update the tabke that shows amount to be paid based on coupon group per price value
    let cg_id = $('#coupon_group select').val();
    let price_per_coupon = PURCHASABLE_COUPON_GROUP_PRICE[cg_id];
    let quantity = parseFloat($('#coupon_quantity input').val());
    let tooltip_data = tooltipDataFromCoverageDS(PURCHASABLE_COUPON_GROUP_DETAILS[cg_id]['coverage']);
    if(isNaN(quantity)) {
        $('#coupon_quantity input').val("1");
        quantity = 1;
    }
    let total_amount = price_per_coupon*quantity;
    let html = `
        <tr>
            <td>${PURCHASABLE_COUPON_GROUP_DETAILS[cg_id]['validity']}</td>
            <td>${PURCHASABLE_COUPON_GROUP_DETAILS[cg_id]['level_applicable']}</td>
            <td>
                <button class="btn btn-square btn-block btn-link" type="button" data-toggle="tooltip" data-placement="top" data-original-title="${tooltip_data}">
                    <i class="fa fa-info-circle fa-lg"></i>
                </button>
            </td>
            <td>${CURRENCY_SYMBOL} ${price_per_coupon}</td>
            <td>${quantity}</td>
            <td>${CURRENCY_SYMBOL} ${total_amount}</td>
        </tr>`;
    $('#final_price tbody').html(html);
    $('#final_price').fadeIn();
    $('[data-toggle="tooltip"]').tooltip();                 // Initialize the added tooltips
}

function paymentHandler() {
    // Update back-end server to initiate pre-payment phase and obtain the 
    if (!$('#purchase_coupons')[0].checkValidity()) {
        $('#purchase_coupons').find(':submit').click();
        return;
    }

    // Check if it qualifies for zero payment or razorpay
    let quantity = $('#coupon_quantity input').val();
    if(isNaN(quantity)) {
        $('#coupon_quantity input').val("1");
        quantity = 1;
    }

    let url = '/wl_admin/coupons/status?action=payment_handler';
    let coupongroup_id = $('#coupon_group select').val();

    let formData = {
        'quantity': quantity,
        'coupongroup_id': coupongroup_id,
        'gateway_type': 'razor'                 // As documented in api.py as well, even for zero payment gateway should be razor
    }

    let price_per_coupon = PURCHASABLE_COUPON_GROUP_PRICE[coupongroup_id];
    let total_amount = price_per_coupon*quantity;
    if(total_amount == 0) {
        zeroPayHandler(url, formData);
    } else if(total_amount > 0) {
        razorPayHandler(url, formData);
    } else {
        alert("Wrong amount calculation");
    }
}

function zeroPayHandler(url, formData) {
    $.post(url, formData).done(function(resp) {
        if (resp.status) {
            let url = '/wl_admin/coupons/status?action=payment_success&type=zeropay';
            let formData = {
                'gateway_txnid': resp.result.data.txnid
            };
            $.post(url, formData).done(function(resp) {
                if(resp.status) {
                    successfullPaymentRedirect();
                } else {
                    alert(resp.msg);
                }
            }).fail(function() {
                alert("Error in zeropay post-payment request");
            });
        } else {
            alert(resp.msg);
        }
    }).fail(function() {
        alert("Error in zeropay pre-payment request");
    });
}

function razorPayHandler(url, formData) {
    $("#signupLoadingPayment").show();
    $.post(url, formData).done(function(resp) {
        if(resp.status) {
            $("#signupLoadingPayment").hide();
            let data = resp.result.data;
            let options = {
                'key': data.key,
                'amount': data.amount,
                'name': data.name,
                'description': data.description,
                'order_id': data.order_id,
                'prefill': {
                    'name': data.prefil.name,
                    'email': data.prefil.email,
                    'contact': data.prefil.phone
                },
                'handler': razorpay_response
            }
            let rzp1 = new Razorpay(options);
            rzp1.open();
        } else {
            alert("Error in razorpay pre-payment response");
        }
    }).fail(function() {
        alert("Error in razorpay pre-payment request");
    })
}

function razorpay_response(result) {
    // Update backend with details received, to get it verified with razorpay server, and complete the transaction
    let url = '/wl_admin/coupons/status?action=payment_success';
    let formData = {
        'order_id': result.razorpay_order_id,
        'payment_id': result.razorpay_payment_id,
        'signature': result.razorpay_signature
    }
    $("#signupLoadingPayment").show();
    $.post(url, formData).done(function(resp) {
        if(resp.status) {
            $("#signupLoadingPayment").hide();
            successfullPaymentRedirect();
        } else {
            alert(resp.msg);
        }
    }).fail(function() {
        alert("Error in razorpay post-payment request");
    });
}

function successfullPaymentRedirect() {
    /*
    This function appends a timestamp before redirecting to the same page.
    Hence the init function will use that timestamp to show a success message if the time gap is less than a threshold.
    */
    // Extract current url without any query string and forward slash
    let target_url = window.location.href.split('?')[0].replace(/\/$/, "");
    // Append current timestamp
    target_url += `?tst=${Date.now()}`;
    // Redirect to this page. And at page load, if the timestamp value is less than 5 seconds then it will show a success message.
    window.location.href = target_url;
}

function getAllotedCouponDetails(coupon_group_id, page_id=1, coupon_type=null, search_query=null) {
    let url = `/wl_admin/coupons/status?action=get_alloted_coupon_data&coupon_group_id=${coupon_group_id}&page=${page_id}${(coupon_type) ? '&coupon_type='+coupon_type: ''}${(search_query) ? '&search_query='+search_query: ''}`;
    $.get(url, function(resp) {
        if(resp.status) {
            let json_data = resp.result.data;
            let html_table = "", html_footer = "";
            if(json_data['paged_results'].length) {
                $.each(json_data['paged_results'], function(idx, node) {
                    // if premiun package is purchased in case of coupon type 11 then add package name
                    if (coupon_type === 11) {
                        node[6] = ['Premium Package', ...node[6]];
                    }
                    html_table += `
                        <tr id="coupon_alloted_${node[5]}">
                            <td>${idx + 1 + (page_id - 1) * 10}</td>
                            <td>${node[0]}</td>
                            <td>${node[2]}</td>
                            <td>${node[3]}</td>
                            <td>${node[6].join(", ")}</td>
                            <td style="min-width: 8em;">
                                <div>${localDatetimeString(node[1])}</div>
                                <div class="small text-muted">${getTimeDifferenceFromCurrentTime(node[1])}</div>
                            </td>
                            <td>${node[7]}</td>
                            <td>
                                <div data-toggle="tooltip" data-placement="top" data-original-title="Remove Alloted Activation Key">
                                    <button class="btn btn-sm btn-primary" type="button" onclick="removeCoupon(${node[5]}, ${node[4]})">
                                        <i class="fa fa-dot-circle-o"></i> <span> Remove </span>
                                    </button>
                                </div>
                                
                            </td>
                        </tr>`;
                });
                html_table = `
                    <table class="table table-responsive-sm table-bordered table-sm text-center">
                        <thead class="thead-light">
                            <tr>
                                <th>#</th>
                                <th>Activation Key</th>
                                <th>User</th>
                                <th>Phone</th>
                                <th>Package Name</th>
                                <th>Activation Date</th>
                                <th>Validity</th>
                                <th>Remove Alloted Key</th>
                            </tr>
                        </thead>
                        <tbody">
                            ${html_table}
                        </tbody>
                    </table>`;

                // Update pagination numbers with correct URLs
                $('.modal-body').removeClass('TScoupon_table');                                     // Remove fixed height from modal-body
                let no_of_pages = Math.ceil(json_data['count'] / 10);
                if(no_of_pages > 1) {                                                               // Show pagination only if number of pages is greater than 1
                    let pages_with_pagination = getPaginationArrayWithDots(page_id, no_of_pages);
                    $.each(pages_with_pagination, function(_, data){
                        if(isNaN(data)) {
                            html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                        } else {
                            html_footer += `
                                <li onclick="getAllotedCouponDetails(${coupon_group_id}, ${data}, ${coupon_type}, ${search_query});" class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}">
                                    <a class="page-link">${data}</a>
                                </li>`;
                        }
                    });
                    html_footer = `
                        <nav aria-label="..." style="float: inline-end;">
                            <ul class="pagination">
                                ${html_footer}
                            </ul>
                        </nav>`;
                    $('.modal-body').addClass('TScoupon_table');                                    // Make Pagination at same position across all pages
                }
            } else {
                html_table = `
                    <div class="text-center">
                        <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                        <div class="text-muted">No Coupons</div>
                    </div>`;
            }
            let coupon_type_html_str = '';
            if (coupon_type) {
                coupon_type_html_str = `<input type="hidden" id="coupon_type_hidden" value=${coupon_type}>`;
            }
            html_table = `
                <form>
                    <div class="from-group row justify-content-center mb-3">
                        <label class="col-md-3 col-form-label" for="search_text">Search User</label>
                        <div class="col-md-6">
                            <div class="input-group" id="search_user_with_alloted_coupon">
                                <input type="search" class="form-control" placeholder="Type Email or Mobile">
                                <input type="hidden" id="coupon_group_id_hidden" value=${coupon_group_id}>
                                ${coupon_type_html_str}
                                <div class="input-group-append">
                                    <button class="btn btn-primary" type="button" style="margin-left:-1px;" onclick="searchStudentWithActivationKey();"><i class="fa fa-search"></i></button>
                                </div>
                            </div>
                            <small class="text-muted">Please enter email or mobile no. of the user.</small>
                        </div>
                    </div>
                </form>
                ${html_table}`;
            $(".modal-body").html(html_table);
            $(".modal-footer").html(html_footer);
            $(".modal").modal('show');
            $('[data-toggle="tooltip"]').tooltip();                 // Initialize the added tooltip
        }
    });
}

function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    let options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function getTimeDifferenceFromCurrentTime(date) {
    // This time difference function is different from other in a way that it shows 2 units of delay at the same time
    let difference_ms = (new Date()).getTime() - (new Date(date)).getTime();
    let combination_pairs = {
        'second': [CONST_SEC, null, null],
        'minute': [CONST_MIN, CONST_SEC, 'second'],
        'hour': [CONST_HOUR, CONST_MIN, 'minute'],
        'day': [CONST_DAY, CONST_HOUR, 'hour'],
        'month': [CONST_MONTH, CONST_DAY, 'day']
    }
    function genMessage(unit) {
        let handle = combination_pairs[unit]; let unit_val = Math.floor(difference_ms / handle[0]);
        if(handle[1]) {
            let remainder = Math.round((difference_ms-unit_val*handle[0]) / handle[1]);
            if(remainder > 0) {
                return `${unit_val} ${unit}${unit_val > 1 ? 's':''} ${remainder} ${handle[2]}${remainder > 1 ? 's':''}`;
            }
        }
        return `${unit_val} ${unit}${unit_val > 1 ? 's':''}`;
    }
    if(difference_ms < CONST_MIN) {
        return genMessage('second');
    } else if(difference_ms < CONST_HOUR) {
        return genMessage('minute');
    } else if(difference_ms < CONST_DAY) {
        return genMessage('hour');
    } else if(difference_ms < CONST_MONTH) {
        return genMessage('day');
    } else {
        return genMessage('month');
    }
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

function downloadManualAllottedCoupon(btn_node, coupon_group_id, validity, coupon_group_name, coupon_type=null) {
    // Disable the download button to prevent repeated clicks. This is important because for large coupons, files will be generated in batches.
    $(btn_node).prop('disabled', true);
    let group_type_arg = coupon_type ? `&coupon_type=${coupon_type}` : '';
    let url = `/wl_admin/coupons/status?action=download_coupons_code&coupon_group_id=${coupon_group_id}${group_type_arg}`;
    $.get(url, async function(resp) {
        if(resp.status) {
            let json_data = resp.result.data;
            // Taken the batch size of 10000 to avoid any corruption in file.
            let per_page_max_rows = 10000, splitted_batch_number = 1;
            for(let st_idx = 0; st_idx < json_data.length; st_idx += per_page_max_rows) {
                let end_idx = Math.min(json_data.length, st_idx + per_page_max_rows);
                let curr_batch_data = json_data.slice(st_idx, end_idx);
                let csv_data = "S. No.,Coupon Code,Validity(Days)\n";
                $.each(curr_batch_data, function(idx, row) {
                    csv_data += `${(splitted_batch_number-1)*per_page_max_rows + (idx+1)},${row[0]},${row[1]}\n`;
                });
                // When there is a possibility of multiple batch, then keep batch name in file name, otheriwse no need to complicate the name.
                let file_name;
                if(json_data.length/per_page_max_rows < 1) {
                    file_name = `${coupon_group_name.replace(/ /g, '_')}`+`_${validity}_days`+`.csv`;
                } else {
                    file_name = `${coupon_group_name.replace(/ /g, '_')}`+`_${validity}_days - Batch ${splitted_batch_number}`+`.csv`;
                }
                // Check if the element is already in DOM
                if (!document.getElementById("csvHiddenLink")) {
                    $('body').append('<a id="csvHiddenLink" hidden>hidden</a>');                    // Need to append a hidden link in present DOM
                }
                let hiddenElement = document.getElementById("csvHiddenLink");
                hiddenElement.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv_data);           // Add the string formated coupon data into the href in encoded URI format
                hiddenElement.target = '_blank';
                hiddenElement.download = file_name;                                                  // File name
                hiddenElement.click();                                                              // Auto click the hidden link to generate the CSV file
                splitted_batch_number += 1;
            }
            $(btn_node).prop('disabled', false);
        } else {
            generateAlert(false, "Something went wrong");
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    });
}

function showUserSearchBox () {
    let all_produts = ['all_test_series', 'all_live_class_courses', 'all_video_courses', 'all_e_book_courses'];
    let checkboxes_selected = false;
    all_produts.forEach(function(product) {
        if ($(`#${product}`).is(':checked')) {
            checkboxes_selected = true;
        }
    });
    if (!checkboxes_selected) {
        $('#student_search, #student_suggestions, #allot_button').hide();
        $('#search_text').val("");
    } else {
        $('#student_search').show();
    }
}