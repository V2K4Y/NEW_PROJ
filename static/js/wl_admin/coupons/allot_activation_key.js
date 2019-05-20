"use strict";

var PURCHASABLE_COUPON_GROUP_DETAILS = {};                  // Details include 'various exams covered', 'validity', 'level_applicable'
var PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA = {};        // This varibale is used to update to hold the coupon group data, obtained by API call at page load

window.onload = init();

function init() {
    initializePurchasableCouponGroupsDetails();
    fillCouponDropdownAndShowCard();
}

function initializePurchasableCouponGroupsDetails() {
    // Get a general detail of by the coupongrpoups: 'coverage', 'validity', 'level_applicable'
    // Currently its not obtained with the API call: fillCouponDropdownAndShowCard()
    // for maximum generalization and also the fact this API calls result needs to group the data obtained by coupon-groups
    var url = "/api/v1/coupon/status?action=get_purchasable_coupon_groups_details"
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
            if(cg['exam_name']) {
                PURCHASABLE_COUPON_GROUP_DETAILS[cg['id']]['coverage_with_pack_ids'].push([cg['package_id'], cg['exam_name']]);
            } else {
                PURCHASABLE_COUPON_GROUP_DETAILS[cg['id']]['coverage_with_pack_ids'].push([cg['package_id'], cg['section_name']]);
            }
        });
    });
}

function fillCouponDropdownAndShowCard() {
    var url = "/api/v1/coupon/status?action=get_coupon_status_data";
    $.getJSON(url, function(resp) {
        var html = "";
        var data = resp.result.data;
        if(data.length) {
            $.each(data, function(_, dt) {
                if(!dt[4]) { 
                    // List only the coupon groups that are activation code. Reject the ones that belong to other category like % discount coupons.
                    return;
                }
                html += `<option value="${dt[0]}">${dt[1]} | ${dt[6]} days</option>`;
                // Update global variable to give live status update to user on coupon change
                PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA[dt[0]] = dt[3];
            });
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

function couponGroupSelect(coupongroup_id) {
    // Update and show packages in that coupon group. Its written in a separate function, because query string is present in URL,
    // for auto selection, then we need to wait until the global variable is initialized. As for maximum generalization, data was obtaibed from different API calls.
    // In such we might need to execute same instruction from 2 places
    function updatePackagesInCouponGroupDropdown() {
        // STEP 1: Update general stat about coupon group
        var tooltip_data = PURCHASABLE_COUPON_GROUP_DETAILS[coupongroup_id]['coverage_with_pack_ids'].map(x => x[1]).join(', ');
        var html = `
            <tr>
                <td>${PURCHASABLE_COUPON_GROUP_DETAILS[coupongroup_id]['validity']}</td>
                <td>${PURCHASABLE_COUPON_GROUP_DETAILS[coupongroup_id]['level_applicable']}</td>
                <td>
                    <button class="btn btn-square btn-block btn-link" type="button" data-toggle="tooltip" data-placement="top" data-original-title="${tooltip_data}">
                        <i class="fa fa-info-circle fa-lg"></i>
                    </button>
                </td>
                <td>${PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA[coupongroup_id]}</td>
            </tr>`;
        $('#coupongroup_status tbody').html(html);
        $('#coupongroup_status').fadeIn();
        $('[data-toggle="tooltip"]').tooltip();                 // Initialize the added tooltip

        // STEP 2: Update dropdown data for packages
        html = "";
        $.each(PURCHASABLE_COUPON_GROUP_DETAILS[coupongroup_id]['coverage_with_pack_ids'], function(_, pack) {
            html += `<option value=${pack[0]}>${pack[1]}</option>`;
        });
        $('#select_package select').html(html);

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
    }

    // Directly call the update function, if global variable is initialized, otherwise wait for 1 sec, and try again.
    if(Object.keys(PURCHASABLE_COUPON_GROUP_DETAILS).length) {
        console.log('>> Global variable is initialized.');
        updatePackagesInCouponGroupDropdown();
    } else {
        console.log('>> Global variable isn`t initialized. Trying again after 1 sec.');
        // If the global data wasn't initialized at this point try again after 1 second
        setTimeout(updatePackagesInCouponGroupDropdown, 1000);
    }
}

function packageSelect() {
    $('#student_search').fadeIn();
}

function studentSearch(text) {
    function highlighter(str) {
        return str.split(text).join(`<span style="background-color: #fbe54e;">${text}</span>`)
    }
    if(text.length >= 3) {
        var url = `/api/v1/wl_admin/ajax_allot_activation_key?action=student_ajax_search&search_text=${text}`;
        $.getJSON(url, function(resp) {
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
    if (!$('form')[0].checkValidity()) {
        $('form').find(':submit').click();
        return;
    }

    var url = `/api/v1/wl_admin/ajax_allot_activation_key`;
    var data = {
        coupongroup_id: $('#coupongroup_type select').val(),
        user_id: $("input[name='student_id']:checked").val(),
        pack_id: $('#select_package select').val()
    }

    $.post(url, data).done(function(resp) {
        if (resp.status) {
            // Url is formed in this way instead of using "location.href", to prevent corner cases like query string already being present in the url
            var url = `${location.protocol}//${location.hostname}${location.pathname}?prev_cpgrp=${data.coupongroup_id}&prev_pack=${data.pack_id}`;
            window.location = url;
        } else {
            alert(resp.msg);
        }
    }).fail(function() {
        alert('Server side error');
    });
}

// ###################################### UTILITY ###########################################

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