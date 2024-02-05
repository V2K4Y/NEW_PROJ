"use strict";

let PURCHASABLE_COUPON_GROUP_DETAILS = {};                  // Details include 'various exams covered', 'validity', 'level_applicable'
let PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA = {};        // This varibale is used to update to hold the coupon group data, obtained by API call at page load
let XHR = null;

window.onload = init();

function init() {
    initializePurchasableCouponGroupsDetails();
    fillCouponDropdownAndShowCard();
    if (WHITELABEL_PRIVILEDGE_CLIENT) {
        $('#search_text').attr('placeholder', "Type Email or Phone No");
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
                    'coverage_with_pack_ids': [],
                    'validity': cg['validity'],
                    'level_applicable': cg['level_applicable']
                }
            }
            // Either "exam_name" or "section_name" can be present, not both
            if(cg['exam_names'][0]) {
                PURCHASABLE_COUPON_GROUP_DETAILS[cg['id']]['coverage_with_pack_ids'].push([cg['package_id'], cg['exam_names']]);
            } else if(cg['section_names'][0]) {
                PURCHASABLE_COUPON_GROUP_DETAILS[cg['id']]['coverage_with_pack_ids'].push([cg['package_id'], cg['section_names']]);
            }
        });
    });
}

function fillCouponDropdownAndShowCard() {
    var url = "/wl_admin/coupons/status?action=get_coupon_status_data";
    $.getJSON(url, function(resp) {
        var html = "";
        var data = resp.result.data;
        if(data.testseries_coupon.length || data.live_class_course_coupons_count) {
            if (data.testseries_coupon.length) {
                $.each(data.testseries_coupon, function(_, dt) {
                    if(!dt[4] || dt[3] == 0) {
                        // List only the coupon groups that are activation code and not yet exhausted.
                        // Non-activation code coupon group can be those like % discount coupons.
                        return;
                    }
                    html += `<option value="${dt[0]}">${dt[1]} | ${dt[6]} days</option>`;
                    // Update global variable to give live status update to user on coupon change
                    PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA[dt[0]] = dt[3];
                });
            }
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
            html = `
                <div class="text-center">
                    <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                    <div class="text-muted">No coupons purchased</div>
                </div>`;
            $('#coupongroup_type').html(html);
        }
    });
}

function couponGroupSelect(coupongroup_id_or_type) {
    // Update and show packages in that coupon group. Its written in a separate function, because query string is present in URL,
    // for auto selection, then we need to wait until the global variable is initialized. As for maximum generalization, data was obtaibed from different API calls.
    // In such we might need to execute same instruction from 2 places
    function updatePackagesInCouponGroupDropdown() {
        // STEP 1: Update general stat about coupon group
        if (coupongroup_id_or_type in PURCHASABLE_COUPON_GROUP_DETAILS) {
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
                    <td>${PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA[coupongroup_id_or_type]}</td>
                </tr>`;
            $('#coupongroup_status tbody').html(html);
            $('#coupongroup_status, #testseries_coupon_status').fadeIn();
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
            $('#select_package select').select2();
           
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
                $('#select_package select')[0].selectedIndex = -1;
            }
            $('#select_package').fadeIn();
        } else {
            $('#coupongroup_type').siblings().hide();
            let html = "<div id='package_error_message' class='text-danger small font-weight-bold mt-2'> **Package associated with the provided coupon is currently unavailable. Please import the necessary packages. </div>";
            $(html).insertAfter("select[name='coupongroup_type']");
        }
    }
    function showAllCourses(coupongroup_id_or_type) {
        // This function is for showing available courses according to the "coupongroup_id_or_type".
        // Currently this function is only support two values of "coupongroup_id_or_type" i.e. 'live_class_course' and 'video_course'
        let url = `/api/v1/wl_admin/ajax_allot_activation_key?action=get_available_${coupongroup_id_or_type}s`;
        $.get(url, function(response) {
            if (response.status) {
                let course_data = response.result.data;
                let html = '<option value="" selected disabled>--- Select Course ---</option>';
                $.each(course_data, function(_, data) {
                    html += `<option value="${data[0]}">${data[1]}</option>`;
                });
                if (coupongroup_id_or_type === 'live_class_course') {
                    $('#select_live_class_course_id select').html(html);
                    $('#select_live_class_course_id').fadeIn();
                    $('#video_course_coupon_status, #select_video_course_id, #ebook_course_coupon_status, #select_ebook_course_id').fadeOut();
                } else if (coupongroup_id_or_type === 'video_course') {
                    $('#select_video_course_id select').html(html);
                    $('#select_video_course_id').fadeIn();
                    $('#live_class_course_coupon_status, #select_live_class_course_id, #ebook_course_coupon_status, #select_ebook_course_id').fadeOut();
                } else if (coupongroup_id_or_type === 'ebook_course') {
                    $('#select_ebook_course_id select').html(html);
                    $('#select_ebook_course_id').fadeIn();
                    $('#live_class_course_coupon_status, #select_live_class_course_id, #video_course_coupon_status, #select_video_course_id').fadeOut();
                }
            } else {
                generateAlert(false, response.msg);
            }
        })
    }
    $('select[name=coupongroup_type]').siblings().remove();
    // Directly call the update function, if global variable is initialized, otherwise wait for 1 sec, and try again.
    if (coupongroup_id_or_type === 'live_class_course') {
        let coupon_count_html = `<strong>Available Coupons:</strong> ${PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA['live_class_coupon_count']}`;
        showAllCourses(coupongroup_id_or_type);
        $('#coupongroup_status #live_class_course_coupon_status').html(coupon_count_html);
        $('#coupongroup_status, #testseries_coupon_status, #select_package, #coupongroup_status, #video_course_coupon_status, #select_video_course_id, #ebook_course_coupon_status, #select_ebook_course_id').fadeOut();
        $('#coupongroup_status, #live_class_course_coupon_status').fadeIn();
        $('#select_live_class_course_id select').prop('required', true);
        $('#select_package select, #select_video_course_id select, #select_ebook_course_id select').prop('required', false);
    } else if (coupongroup_id_or_type === 'video_course') {
        let coupon_count_html = `<strong>Available Coupons:</strong> ${PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA['video_course_coupon_count']}`;
        showAllCourses(coupongroup_id_or_type);
        $('#coupongroup_status #video_course_coupon_status').html(coupon_count_html);
        $('#coupongroup_status, #testseries_coupon_status, #select_package, #coupongroup_status, #live_class_course_coupon_status, #select_live_class_course_id, #ebook_course_coupon_status, #select_ebook_course_id').fadeOut();
        $('#coupongroup_status, #video_course_coupon_status').fadeIn();
        $('#select_video_course_id select').prop('required', true);
        $('#select_package select, #select_live_class_course_id select, #select_ebook_course_id select').prop('required', false);
    } else if (coupongroup_id_or_type === 'ebook_course') {
        let coupon_count_html = `<strong>Available Coupons:</strong> ${PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA['ebook_course_coupon_count']}`;
        showAllCourses(coupongroup_id_or_type);
        $('#coupongroup_status #ebook_course_coupon_status').html(coupon_count_html);
        $('#coupongroup_status, #testseries_coupon_status, #select_package, #coupongroup_status, #live_class_course_coupon_status, #select_live_class_course_id,  #video_course_coupon_status, #select_video_course_id').fadeOut();
        $('#coupongroup_status, #ebook_course_coupon_status').fadeIn();
        $('#select_ebook_course_id select').prop('required', true);
        $('#select_package select, #select_live_class_course_id select, #select_video_course_id select').prop('required', false);
    } else {
        $('#select_package select').prop('required', true);
        $('#select_live_class_course_id select, #select_video_course_id select, #select_ebook_course_id select').prop('required', false);
        $('#live_class_course_coupon_status, #select_live_class_course_id, #video_course_coupon_status, #select_video_course_id, #ebook_course_coupon_status, #select_ebook_course_id').fadeOut();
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

function allotCoupon() {
    // Disable Allot Button until the request is Completed
    $(`#allot_button`).prop('disabled', true);
    if (!$('form')[0].checkValidity()) {
        $('form').find(':submit').click();
        return;
    }

    let url = `/api/v1/wl_admin/ajax_allot_activation_key?action=allot_coupon`;
    let data = {
        user_id: $("input[name='student_id']:checked").val()
    };
    let coupongroup_type = $('select[name="coupongroup_type"]').val();
    if (coupongroup_type === 'live_class_course') {
        data['coupon_for_live_class'] = true;
        data['live_class_course_id'] = $('#select_live_class_course_id select').val();
    } else if (coupongroup_type === 'video_course') {
        data['coupon_for_video_courses'] = true;
        data['video_course_id'] = $('#select_video_course_id select').val();
    } else if (coupongroup_type === 'ebook_course') {
        data['coupon_for_ebook_courses'] = true;
        data['ebook_course_id'] = $('#select_ebook_course_id select').val();
    } else {
        data['coupongroup_id']= $('#coupongroup_type select').val();
        data['pack_id']= $('#select_package select').val();
    }

    $.post(url, data).done(function(resp) {
        if (resp.status) {
            if (coupongroup_type === 'live_class_course' || coupongroup_type === 'video_course' || coupongroup_type === 'ebook_course') {
                generateAlert(true, `Successfully alloted ${coupongroup_type.replaceAll('_', ' ')} to user.`);
                setTimeout(function(){
                    window.location.reload(1);
                }, 2000);
            } else {
                // Url is formed in this way instead of using "location.href", to prevent corner cases like query string already being present in the url
                var url = `${location.protocol}//${location.hostname}${location.pathname}?prev_cpgrp=${data.coupongroup_id}&prev_pack=${data.pack_id}`;
                window.location = url;
            }
        } else {
            alert(resp.msg);
        }
    }).fail(function() {
        alert('Server side error');
    }).always(function() {
        $(`#allot_button`).prop('disabled', false)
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
        // E.g. Non-Prestigious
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
    let url = "/api/v1/wl_admin/ajax_allot_activation_key?action=search_student_alloted_package";
    let data = {
        'user_credential' : $('#search_user_with_alloted_coupon input').val()
    }
    $('#search_user_with_alloted_coupon button').prop('disabled', true);
    $.get(url, data, function(response) {
        if (response.status) {
            let response_data = response.result.data;
            let html = '';
            if (response_data.testseries_data){
                for (let data of response_data.testseries_data){
                    html += `
                        <tr style="cursor: pointer;">
                            <td><input type="radio" value="[${data[0]}, ${data[8]}]" name="user_info" onchange="selectStudentToDeactivateCoupon()" required></td>
                            <td onclick="studentTDClick(this)">${data[1]}</td>
                            <td onclick="studentTDClick(this)">${data[2]}</td>
                            <td onclick="studentTDClick(this)">${data[3]}</td>
                            <td onclick="studentTDClick(this)">${data[4]}</td>
                            <td onclick="studentTDClick(this)">${data[5]}</td>
                            <td onclick="studentTDClick(this)">${data[6]}</td>
                            <td onclick="studentTDClick(this)">${data[7]}</td>
                        </tr>`;
                }
            }
            if (response_data.product_data){
                let coupon_type_course_mapping = {
                    "7" : "Live Class Course",
                    "8" : "Video Course",
                    "9" : "E-Library Course"
                }
                for (let data of response_data.product_data){
                    html += `
                        <tr style="cursor: pointer;">
                            <td><input type="radio" value="[${data[0]}, ${data[6]}]" name="user_info" onchange="selectStudentToDeactivateCoupon()" required></td>
                            <td onclick="studentTDClick(this)">${data[1]}</td>
                            <td onclick="studentTDClick(this)">${data[2]}</td>
                            <td onclick="studentTDClick(this)">${coupon_type_course_mapping[data[7]]}</td>
                            <td onclick="studentTDClick(this)">${data[3]}</td>
                            <td onclick="studentTDClick(this)">---</td>
                            <td onclick="studentTDClick(this)">${data[4]}</td>
                            <td onclick="studentTDClick(this)">${data[5]}</td>
                        </tr>`;
                }
            }
            $('#student_packages_detail tbody').html(html);
        } else {
            $('#student_packages_detail').html(`<div style="text-align:center;">${response.msg}.</div>`);
        }
        $('#student_packages_detail').show();
        $('#search_user_with_alloted_coupon button').prop('disabled', false);
    })
}

function selectStudentToDeactivateCoupon() {
    $('#button_remove_coupon').fadeIn();
}

function removeCoupon() {
    if (confirm("Are you sure you want to deactivate?")){
        let url = "/api/v1/wl_admin/ajax_allot_activation_key?action=deactivate_coupon_code";
        let data = JSON.parse($("input[name='user_info']:checked").val());
        $('#button_remove_coupon .btn').prop('disabled', true);
        let ds = {
            'user_id': data[0],
            'coupon_id': data[1]
        }
        $.post(url, ds, function(response) {
            if (response.status){
                generateAlert(true, response.msg);
                $("input[name='user_info']:checked").parent().parent().remove();
                if (!$("input[name='user_info']").length) {
                    $('#student_packages_detail').html('<div style="text-align:center;">No activation code is alloted to the user.</div>');
                    $('#button_remove_coupon').fadeOut();
                }
            } else {
                generateAlert(false, response.msg);
            }
            $('#button_remove_coupon .btn').prop('disabled', false);
        })
    }
}