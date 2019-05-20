"use strict"

var STATE_CITY_DATA = {};
var STATE_ID_NAME_MAP = {};

var PURCHASABLE_COUPON_GROUP_DETAILS = {};                  // Details include 'various exams covered', 'validity', 'level_applicable'
var PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA = {};        // This varibale is used to update to hold the coupon group data, obtained by API call at page load

window.onload = init();

function init() {
    // Load City State JSON
    loadCityStateJson();
    // Remove default selection on user qualification
    document.getElementById("user_qualification").selectedIndex = -1;
    // Initialize the auto-generate password tooltip for hover effect
    $('[data-toggle="tooltip"]').tooltip();
    // Load the user groups / batch data
    loadAllUserGroups();
    // Load the purchasable coupon group general details
    initializePurchasableCouponGroupsDetails();
    // Fill the coupon allotment dropdown based on the availablity data
    fillCouponAllotDropdown();
}

function loadAllUserGroups() {
    var url = "/api/v1/wl_admin/classroom_assist/groups?action=grp_get"
    $.getJSON(url, function(resp){
        var html = "";
        if(resp.result.data.length) {
            // Update the card if at-least 1 group exists
            var html = "";
            $.each(resp.result.data, function(idx, dt){
                html += `<option value="${dt[0]}">${dt[1]}</option>`;
            });
            $('#user_batch').html(html);
            $("#user_batch").prop("selectedIndex", -1);
        } else {
            html = `<option disabled>-- NO USER BATCH EXISTS --</option>`;
            $('#user_batch').html(html);
            $("#user_batch").prop("selectedIndex", 0);
        }
    });
}

function initializePurchasableCouponGroupsDetails() {
    // Get a general detail of by the coupongrpoups: 'coverage', 'validity', 'level_applicable'
    // Currently its not obtained with the API call: fillCouponAllotDropdown()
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

function fillCouponAllotDropdown() {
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
            $('#coupongroup_type select').prop("selectedIndex", -1);
        } else {
            html = `<option disabled>-- NO COUPONS EXISTS --</option>`;
            $('#coupongroup_type select').html(html);
            $('#coupongroup_type select').prop("selectedIndex", 0);
        }
    });
}

function couponGroupSelect(coupongroup_id) {
    // Update and show packages in that coupon group. Its written in a separate function, because query string is present in URL,
    // for auto selection, then we need to wait until the global variable is initialized. As for maximum generalization, data was obtaibed from different API calls.
    // In such we might need to execute same instruction from 2 places
    function updatePackagesInCouponGroupDropdown() {
        // STEP 0: Remove the mb-0 class to ensure that padding is there between the added element
        $('#coupongroup_type').removeClass('mb-0');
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
        $('#select_package select')[0].selectedIndex = -1;
        $('#select_package').fadeIn();
        // Add required on package select dropdown, if the user explicitly choose coupon allotment
        $('#select_package select').prop('required', true);
        // Show the coupon group reset button
        $('#resetCouponAllotBtn').fadeIn();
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

function loadCityStateJson(states) {
    // Load state JSON
    var url = '/static/json/states.json';
    $.getJSON(url, function(states) {
        var state_dropdown_html = "";
        for (var i=0; i < states.length; ++i) {
            STATE_ID_NAME_MAP[states[i].id] = states[i].name;
            STATE_CITY_DATA[states[i].name] = [];
            state_dropdown_html += `<option value="${states[i].name}"> ${states[i].name}</option>`;
        }
        $("#user_state").html(state_dropdown_html);
        $("#user_state")[0].selectedIndex = -1;
        // Load city JSON
        url = '/static/json/cities.json';
        $.getJSON(url, function(cities) {
            for (var i=0; i < cities.length; ++i) {
                var state_id = cities[i].state_id;
                if (state_id in STATE_ID_NAME_MAP) {
                    var state_name = STATE_ID_NAME_MAP[state_id];
                    if (state_name in STATE_CITY_DATA) {
                        STATE_CITY_DATA[state_name].push(cities[i].name);
                    }
                }
            }
        });
    });
}

function create_user() {
    // Check form validity
    if (!$('form')[0].checkValidity()) {
        $('form').find(':submit').click();
        return;
    }
    // Aggregate data
    var data = {};
    $.each($('form').serializeArray(), function(_, field) {
        data[field.name] = field.value;
    });
    // Phone length validation
    if(data.user_phone.length != 10) {
        generateAlert(false, "Phone number should have 10 digits only !");
        return;
    }
    // Phone all digit validation
    if(!/^\d+$/.test(data.user_phone)) {
        generateAlert(false, "Phone number should only contain digits !");
        return;
    }
    // Post Data
    var url = '/api/v1/wl_admin/classroom_assist/create_user';
    $.post(url, data).done(function(resp) {
        if(resp.status) {
            generateAlert(true, 'User added successfully');
            // In case coupon was allotted to a student, reload the global variable "PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA"
            // This helps in both the cases of reducing the overall count of coupon group & removing coupon group in case it got exhausted
            if($('#select_package select option:selected').length) {
                fillCouponAllotDropdown();
            }
            // Reset the fields in general
            resetFields();
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        alert("Something went wrong");
    });
}

function updateCities() {
    var city_dropdown_html = "";
    var city_array = STATE_CITY_DATA[document.getElementById("user_state").value];
    for (var i=0; i < city_array.length; ++i) {
        city_dropdown_html += `<option value="${city_array[i]}"> ${city_array[i]}</option>`;
    }
    $("#user_city").html(city_dropdown_html);
    $("#user_city")[0].selectedIndex = -1;
}

function generateRandomPassword() {
    // Source: https://stackoverflow.com/a/9719815
    var randomstring = Math.random().toString(36).slice(-8);
    $('#user_password').val(randomstring);
}

function toggleMoreUserData(curr_obj) {
    $('#hidden_extra_user_fields').toggle(600);
    var i_handle = $(curr_obj).find('i');
    if(i_handle.hasClass('icon-arrow-down-circle')) {
        // Expansion phase
        i_handle.removeClass('icon-arrow-down-circle');
        i_handle.addClass('icon-arrow-up-circle');
    } else {
        // Collapse phase
        i_handle.removeClass('icon-arrow-up-circle');
        i_handle.addClass('icon-arrow-down-circle');
    }
}

function resetFields() {
    // After a successfull submit, reset all the input fields
    $.each($('form').serializeArray(), function(_, field) {
        // Currently there are only 2 fields: "select", "input"
        if($(`#${field.name}`).is('select')) {
            if(field.name == 'coupongroup_id') {
                // To perfectly reset this, there are a chain of steps. Hence outsourced to a function.
                resetCouponSelection();
            } else {
                $(`#${field.name}`)[0].selectedIndex = -1;
            }
            resetBatchSelection();                          // Will remove the button as well. Otherwise only dropdown selection will be removed.
        } else {
            $(`#${field.name}`).val('');
        }
    });
}

function resetCouponSelection() {
    $('#select_package').fadeOut();                         // Hide package select dropdown
    $('#coupongroup_status').fadeOut();                     // Hide coupon group status
    $('#select_package select')[0].selectedIndex = -1;      // Reset package selection
    $('#coupongroup_id')[0].selectedIndex = -1;             // Reset coupon group selection
    $('#resetCouponAllotBtn').fadeOut();                    // Hide the coupon selection reset button
    $('#select_package select').removeAttr('required');     // Remove the required attribure that was explicitly added on coupon selection
    $('#coupongroup_type').addClass('mb-0');                // Add the mb-0 class to remove the extra padding at bottom
}

function resetBatchSelection() {
    $('#user_batch')[0].selectedIndex = -1;                 // Reset batch selection
    $('#resetBatchBtn').fadeOut();                          // Hide the batch selection reset button
}

function userBatchSelection() {
    $('#resetBatchBtn').fadeIn();                           // Show the batch selection reset button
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