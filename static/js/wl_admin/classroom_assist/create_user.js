"use strict"

var STATE_CITY_DATA = {};
var STATE_ID_NAME_MAP = {};

var PURCHASABLE_COUPON_GROUP_DETAILS = {};                  // Details include 'various exams covered', 'validity', 'level_applicable'
var PURCHASABLE_COUPON_GROUP_AVAILABILITY_DATA = {};        // This varibale is used to update to hold the coupon group data, obtained by API call at page load
let intl_tel_input;
let is_international = false;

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
    
    if (document.getElementById("user_branch")) {
        document.getElementById("user_branch").selectedIndex = -1;
    }
    if (document.getElementById("user_course")) {
        document.getElementById("user_course").selectedIndex = -1;
    }
    addInstituteField();
    let client_features_value = getCookie("website_features_status");
    if (client_features_value !== null && JSON.parse(client_features_value).hasOwnProperty('currency_symbol')) {
        is_international = true;
    }
    if (is_international === false) {
        intl_tel_input = window.intlTelInput($('#user_phone')[0], {
        onlyCountries: ["IN"],
        allowDropdown: false,
        autoPlaceholder: "off",
        utilsScript: "https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.19/js/utils.js"
        });
        $('.iti__flag-container').remove();
    } else {
        $('#import_user_modal_href a').attr('href', '/static/demo-files/import-global-user-demo-file.csv');
        intl_tel_input = window.intlTelInput($('#user_phone')[0], {
        initialCountry: "auto",
        autoPlaceholder: "off",
        geoIpLookup: function (callback) {
            $.get('https://ipinfo.io', function () { }, "jsonp").always(function (resp) {
                let country_code = (resp && resp.country) ? resp.country : "IN";
                callback(country_code);
            });
        },
        utilsScript: "https://cdnjs.cloudflare.com/ajax/libs/intl-tel-input/17.0.19/js/utils.js"
        });
    }
}

function addInstituteField() {
    let institute_list = [];
    let institute_html =  '';
    if (location.host === 'exam.campuscredentials.com') {
        institute_list = ['A. P. Shah Institute of Technology', 'Terna Engineering College', 'Terna college of engineering - Nerul', 'Terna college of engineering - Osmanabad', 'VIVA College', 'Pimpri Chinchwad college of Engineering (PCCOE), Pune.', 'Datta Meghe College Of Engineering', 'TCET - Thakur College Of Engineering and Technology', 'Nutan Maharashtra Institute of Engineering and Technology', 'Ramrao Adik Institute of Technology', 'Thakur Institute of Management Studies, Career Development and Research', 'Fr C Rodrigues Institute of Technology', "Padmabhushan VasantDada Patil Pratishthan's College of Engineering", 'Vidyavardhini College of Engineering and Technology', 'Shree L R Tiwari College of Engineering', 'St. Francis Institute of Technology', 'M. H. Saboo Siddik College of Engineering', 'K. J. Somaiya Institute of Engineering and Information Technology', 'Vidyalankar Institute of Technology', 'Lokmanya Tilak College of Engineering', 'Saraswati College of Engineering,', 'St. John College Of Engineering And Management', 'SIES Graduate School of Technology', 'Pillai College of Engineering, New Panvel', 'Theem College of Engineering', 'Indira Gandhi College Of Engineering', "Vishwaniketan's Institute of Management Entrepreneurship and Engineering Technology", 'Vidyalankar School of Information Technology(VSIT)', 'Rizvi College of Engineering', 'Rajiv Gandhi Institute of Technology, Mumbai', 'D Y Patil College of Engineering Akurdi Pune', 'D Y Patil College of Engineering MBA Pune', 'Dr. D.Y. Patil Institute of Engineering, Management and Research Pune', 'Pimpri Chinchwad College Of Engineering and Research Ravet', 'Konkan Gyanpeeth College Of Engineering', 'K.C. College of Engineering 2020', 'Vidyalankar School of Information Technology', 'Bharati Vidyapeeth College of Engineering, Navi Mumbai', 'PCCOE - Pimpri Chinchwad College Of Engineering', 'Dwarkadas Jivanlal Sanghvi College of Engineering', 'MIT College of Engineering', 'Pillai HOC College Of Engineering & Technology - Rasayani', 'NMIMS - Mukesh Patel School of Technology Management & Engineering, Shirpur', 'NMIMS-Mukesh Patel School Of Technology Management & Engineering Mumbai', 'Finolex Academy of Management and Technology', 'Jayawantrao Sawant College of Engineering - Pune', "SCTR'S Pune Institute of Computer Technology", 'R. C. Patel Institute of Technology', 'P.E.S. Modern College of Engineering', 'Deogiri Institute of Engineering and Management Studies, Aurangabad', 'Zeal College of Engineering and Research', 'NMIMS - Mukesh Patel School of Technology Management & Engineering, Shirpur - Batch 2023', 'NMIMS-Mukesh Patel School Of Technology Management & Engineering Mumbai - Batch 2023', 'R. C. Patel Institute of Technology - Batch 2023', 'SVKM College Of Engineering And Pharmacy - Batch 2022', 'SVKM College Of Engineering And Pharmacy - Batch  2023', 'Campus Corners - Batch 2022', 'Campus Corners - Batch 2023', 'Vishwakarma Institute Of Information Technology', "Marathwada Mitra Mandal's Institute of Technology", 'Sanjivani College of Engineering, Kopargaon', 'Mahatma Gandhi Mission’s College of Engineering and Technology', 'Shri. G. P. M. Degree College of Science and Commerce', 'CDAC', "SSBT's COLLEGE of ENGINEERING & TECHNOLOGY", 'SVKM College Of Engineering And Pharmacy - Batch 2024', 'Other'];
    }
    if (institute_list.length == 0) {
        return;
    }
    institute_list.forEach(function (item, index) {
        institute_html += `<option value="${item}">${item}</option>`;
    });
    let html = `
        <div class="form-group row justify-content-center">
            <label class="col-md-3 col-form-label  text-left" for="text-input">Institute<sup class="optional">optional</sup></label>
            <div class="col-md-6">
                <select class="form-control" id="user_school_college" name="user_school_college" onchange="hideUnhideCustomCollege()">
                    <option value="" disabled selected></option>
                    ${institute_html}
                </select>
            </div>
        </div>
        <div class="form-group row justify-content-center" id="custom_college">
            <label class="col-md-3 col-form-label  text-left" for="text-input">Institute Name<sup class="optional">optional</sup></label>
            <div class="col-md-6">
                <input class="form-control" id="custom_college_name" type="text" name="custom_college_name">
            </div>
        </div>`;
    $('#hidden_extra_user_fields').append(html);
    $('#custom_college').hide();
}

function hideUnhideCustomCollege() {
    let is_other_college = $('#user_school_college').val().toLowerCase() === 'other';
    $('#custom_college').toggle(is_other_college);
    if (!is_other_college) {
        $('#custom_college_name').val('');
    }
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
            $('#user_batch, #st_group').html(html);
            $("#user_batch, #st_group").prop("selectedIndex", -1);
        } else {
            html = `<option disabled>-- NO USER BATCH EXISTS --</option>`;
            $('#user_batch, #st_group').html(html);
            $("#user_batch, #st_group").prop("selectedIndex", 0);
        }
    });
}

function initializePurchasableCouponGroupsDetails() {
    // Get a general detail of by the coupongrpoups: 'coverage', 'validity', 'level_applicable'
    // Currently its not obtained with the API call: fillCouponAllotDropdown()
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
            if(cg['exam_names']) {
                PURCHASABLE_COUPON_GROUP_DETAILS[cg['id']]['coverage_with_pack_ids'].push([cg['package_id'], cg['exam_names']]);
            } else if(cg['section_names']) {
                PURCHASABLE_COUPON_GROUP_DETAILS[cg['id']]['coverage_with_pack_ids'].push([cg['package_id'], cg['section_names']]);
            }
        });
    });
}

function fillCouponAllotDropdown() {
    var url = "/wl_admin/coupons/status?action=get_coupon_status_data";
    $.getJSON(url, function(resp) {
        var html = "";
        var data = resp.result.data;
        let video_tutorial_html = `
            <div id="help_video_div" style="float: ${getCookie('lang') === '15' ? 'left' : 'right'}; margin-inline-end: 10%;">
                <div id="help_video_button" class="" style="cursor:pointer; position: absolute; top: ${'ft_allow_bulk_signup' in data && data.ft_allow_bulk_signup === true ? '10px' : '7px'}; margin-inline-start:  ${'ft_allow_bulk_signup' in data && data.ft_allow_bulk_signup === true ? '1%' : '0'}" title="Create New User Video Tutorial" class="border-0 text-decoration-none" data-toggle="modal" data-target="#teaser_modal">
                    <img src="/static/images/video_help.png" alt="teaser_gif" style="height: 35px; margin-inline-start: 24%;"/>
                </div>
            </div>`;
        if ('ft_allow_bulk_signup' in data && data.ft_allow_bulk_signup === true) {
            $('#bulk_import_user').show();
            $('#card_title').after(video_tutorial_html);
        } else {
            $('#bulk_import_user').before(video_tutorial_html)
            $('#bulk_import_user').remove();
        }
        if(data.length) {
            $.each(data, function(_, dt) {
                if(!dt[4] || dt[3] == 0) {
                    // List only the coupon groups that are activation code and not yet exhausted.
                    // Non-activation code coupon group can be those like % discount coupons.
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
        var tooltip_data = tooltipDataFromCoverageWithPackageIdDS(PURCHASABLE_COUPON_GROUP_DETAILS[coupongroup_id]['coverage_with_pack_ids']);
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
            // "pack[1].length" is greater than 1 when multiple exams at same level are covered by the current "pack".
            // Hence we show "All" instead of showing a very big name
            html += `<option value=${pack[0]}>${pack[1].length > 1 ? "All" : pack[1]}</option>`;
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
        updatePackagesInCouponGroupDropdown();
    } else {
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

function selectUserBranch(curr_obj) {
    let user_branch = $(curr_obj).val();
    if (user_branch == 'Other') {
        $('#user_branch_custom').parent().parent().show();
        $('#user_branch_custom').prop('required', true);

    }
    else {
        $('#user_branch_custom').parent().parent().hide();
        $('#user_branch_custom').prop('required', false);
    }
}

function createUser() {
    $('#createUserBtn').prop('disabled', true);
    // Check form validity
    if (!$('form')[0].checkValidity()) {
        $('form').find(':submit').click();
        $('#createUserBtn').prop('disabled', false);
        return;
    }
    // Aggregate data
    var data = {};
    $.each($('form').serializeArray(), function(_, field) {
        data[field.name] = field.value;
    });
    if (data['user_branch_custom']) {
        data['user_branch'] = data['user_branch_custom'];
    }
    delete data['user_branch_custom'];
    // Phone length validation
    if(!intl_tel_input.isValidNumber()) {
        generateAlert(false, "Phone number is invalid");
        $('#createUserBtn').prop('disabled', false);
        return;
    }
    // Phone all digit validation
    if(!/^\d+$/.test(data.user_phone)) {
        generateAlert(false, "Phone number should only contain digits !");
        $('#createUserBtn').prop('disabled', false);
        return;
    }

    let country_data = intl_tel_input.getSelectedCountryData();
    let country_code = country_data.dialCode;
    if (country_code !== '91') {
        data['country_code'] = country_code;
    }
   
    // Post Data
    var url = '/api/v1/wl_admin/classroom_assist/create_user?action=insert_single_user';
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
            $('#createUserBtn').prop('disabled', false);
        } else {
            generateAlert(false, resp.msg);
            $('#createUserBtn').prop('disabled', false);
        }
    }).fail(function() {
        alert("Something went wrong");
        $('#createUserBtn').prop('disabled', false);
    });
}

function showImportUsersModal() {
    $("#users_data_file").val(null);
    $('#users_data_file').prop('disabled', false);
    $('#failed_to_insert_table').html('').fadeOut();
    $('#importUsersRetryBtn').hide();
    $("#importUsersBtn").prop('disabled', false);
    $('#importUsersBtn').button('reset');
    $('#importUsersBtn').show();

    fillBulkImportCouponAvailibiltyData();                      // Fill coupon availability data
    $('#importUsersModal').modal('show');
}

function closeImportUsersModal() {
    $('#importUsersModal').modal('hide');
    $('#failed_to_insert_table').html('').fadeOut();
}

function importUsers() {
    if (!$("#users_data_file").val()) {
        return generateAlert(false, "Please choose a file!");
    }
    if (!confirm("Want to submit?")) return;
    $('#users_data_file').prop('disabled', true);
    $('#failed_to_insert_table').html('').fadeOut();
    $("#importUsersBtn").prop('disabled', true);
    $("#importUsersBtn").button('loading');
    $("#users_data_file").parse({
        config: {
            encoding: "ISO-8859-1",
            complete: function(results) {
                let refreshed_data = [];
                let pre_inserting_error = [];
                let data = results.data;
                if (data.length == 0) {
                    generateAlert(false, 'Empty file');
                    $("#importUsersBtn").hide();
                    $('#importUsersRetryBtn').show();
                    return;
                }
                else if (data.length > 1001) {
                    generateAlert(false, "Can not insert more than 1000 users!");
                    $("#importUsersBtn").hide();
                    $('#importUsersRetryBtn').show();
                }
                // Remove header of the file
                data.shift();
                let index = 0;
                data.forEach(element => {
                    if (element.length < 8) {
                        return;
                    }
                    index = 0;
                    let name = element[index];
                    let email = (element[index + 1].trim()).toLowerCase();
                    let country_code = '';
                    if (is_international === true) {
                        index += 1
                        if (element[index + 1] !== '91') {
                            country_code = element[index + 1];
                        }
                    }
                    let phone = element[index + 2].trim(),
                        password = element[index + 3],
                        branch = element[index + 4],
                        school_college = element[index + 5],
                        course = element[index + 6],
                        qualification = element[index + 7],
                        coupon_group_code = element[index + 8] !== undefined ? element[index + 8] : "",
                        packages_id = element[index + 9] !== undefined ? element[index + 9] : "";
                    // [Name, Email, Phone, Password, Branch, School / College, Course, Qualification]
                    if (!verifyUserData('email', email)) {
                        let msg = "Invalid email!"
                        pre_inserting_error.push([...element, msg]);
                        return;
                    }
                    if (country_code == '91' && !verifyUserData('phone', phone)) {
                        let msg = "Invalid phone!"
                        pre_inserting_error.push([...element, msg]);
                        return;
                    }
                    if (isAlreadyPresent(refreshed_data, email, phone)) {
                        let msg = "Duplicate User Exists In Sheet!";
                        pre_inserting_error.push([...element, msg]);
                        return;
                    }
                    refreshed_data.push(
                        country_code ? [name, email, country_code, phone, password, branch, school_college, course, qualification, coupon_group_code, packages_id] : 
                                       [name, email, phone, password, branch, school_college, course, qualification, coupon_group_code, packages_id]
                    );
                });
                if (pre_inserting_error.length > 0) {
                    generateAlert(false, "Invalid data");
                    generateInvalidDataTable(pre_inserting_error);
                    $("#importUsersBtn").hide();
                    $('#importUsersRetryBtn').show();
                    return;
                }

                let url='/api/v1/wl_admin/classroom_assist/create_user?action=import_bulk_users';
                let payload = {users_data: JSON.stringify(refreshed_data)};
                if($('#st_group').val()) {
                    payload['grp_id'] = $('#st_group').val();
                }
                $.post(url, payload)
                .done(function(response) {
                    if (response.status) {
                        $('#importUsersModal').modal('hide');
                        generateAlert(true, 'Users added successfully');
                    }
                    else {
                        let error_data = JSON.parse(response.msg);
                        generateAlert(false, error_data.msg);
                        let failed_to_insert_data = error_data.data;
                        if (failed_to_insert_data.length > 0) {
                            generateInvalidDataTable(failed_to_insert_data);
                        }
                    }
                }).fail(function() {
                    generateAlert(false, "Failed!");
                }).always(function() {
                    $("#importUsersBtn").hide();
                    $('#importUsersRetryBtn').show();
                });
            }
        }
    });
}

function generateInvalidDataTable(error_data) {
    let error_data_length = error_data[0].length;
    let html = ``;
    let index = 0;
    error_data.forEach(element => {
        index = error_data_length === 12 ? 1 : 0;
        html += `
            <tr>
                <td>${element[0]}</td>
                <td>${element[1]}</td>
                ${error_data_length === 12 ? `<td>${element[index + 1]}</td>` : ''}
                <td>${element[index + 2]}</td>
                <td>${element[index + 3]}</td>
                <td>${element[index + 4]}</td>
                <td>${element[index + 5]}</td>
                <td>${element[index + 6]}</td>
                <td>${element[index + 7]}</td>
                <td>${element[index + 8]}</td>
                <td>${element[index + 9]}</td>
                <td>${element[index + 10]}</td>
            </tr>
        `;
    });
    html = `
        <h3 class="text-center">Errors in Users Data</h3>
        <table class="table table-bordered text-center">
            <tr>
                <td>Name</td>
                <td>Email</td>
                ${error_data_length === 12 ? `<td>Country Code</td>` : ''}
                <td>Phone</td>
                <td>Password</td>
                <td>Branch</td>
                <td>School/College</td>
                <td>Course</td>
                <td>Qualification</td>
                <td>Coupon group code</td>
                <td>Package ID</td>
                <td>Error</td>
            </tr>
            ${html}
        </table>
    `;
    $('#failed_to_insert_table').html(html).fadeIn();
}

function fillBulkImportCouponAvailibiltyData() {
    let url = "/api/v1/wl_admin/classroom_assist/create_user?action=get_bulk_import_coupon_availability_data";
    $.get(url, function(api_response) {
        if(api_response.status) {
            let html = '';
            if(api_response.result.data.length) {
                let table_html = '';
                $.each(api_response.result.data, function(idx, node) {
                    table_html += `
                        <tr>
                            <td>${node[0]}</td>
                            <td>${node[1]}</td>
                            <td>${node[2]}</td>
                            ${node[3] > 1 ? `<td><button class="btn btn-sm btn-primary px-1 py-0" onclick="getPackagesDetail(this, ${node[1]}, '${node[0]}')"><small>Packages (${node[3]})</small></button></td>` : `<td><button class="btn btn-square btn-link" type="button" data-toggle="tooltip" data-html="true" data-original-title="<div>You don't need to specify the Package ID if there's only one; it will be selected automatically.</div>" style="vertical-align: baseline;"><i class="fa fa-info-circle fa-lg"></i></button></td>`}
                        </tr>`;
                });
                html = `
                    <p>Note : The <code><u>Coupon Group Code</u></code> is optional.</p>
                    <p>Below is the data of available coupons.</p>
                    <ul>
                        <li>Use the <code><u>Coupon Group Code</u></code> from the table directly in the CSV file for bulk import to activate the coupon for a student.</li>
                        <li>Include the <code><u>Package ID</u></code> with the <code><u>Coupon Group Code</u></code> in the CSV to activate specific package coupons for the student.</li>
                        <li>To get the <code><u>Package ID</u></code>, click the "Packages" button of a Coupon Group.</li>
                        <li>Do not exceed the active count of the <code><u>Coupon Group Code</u></code> in the CSV.</li>
                        <li>The <code><u>Package ID</u></code> is required if the group has multiple packages.</li>
                    </ul>
                    <div class="table-responsive">
                        <table class="table table-bordered text-center">
                            <thead class="thead-light">
                                <tr>
                                    <th>Coupon Group Name</th>
                                    <th>Coupon Group Code</th>
                                    <th>Available Coupons</th>
                                    <th>Package Details</th>
                                </tr>
                            </thead>
                            <tbody>${table_html}</tbody>
                        </table>
                    </div>`;
            } else {
                html = "You don't have active coupons that can be allotted via bulk import."
            }
            $('#bulk_import_coupon_availibility_data').html(html);
            $('[data-toggle="tooltip"]').tooltip();
        } else {
            generateAlert(false, api_response.msg);
        }
    }).fail(function() {
        generateAlert(false, "Server side error");
    })
}

function getPackagesDetail(btn, coupon_group_code, coupon_group_name) {
    let url = `/api/v1/wl_admin/classroom_assist/create_user?action=get_coupon_group_packages_data&coupon_group_code=${coupon_group_code}`;
    $.get(url, function(api_response) {
        if(api_response.status) {
            let html = '';
            if(api_response.result.data.length) {
                let table_html = '';
                $.each(api_response.result.data, function(idx, node) {
                    table_html += `
                        <tr>
                            <td>${node[0]}</td>
                            <td>${node[1]}</td>
                        </tr>`;
                });
                html = `
                    <div class="table-responsive">
                        <table class="table table-bordered text-center">
                            <thead class="thead-light">
                                <tr>
                                    <th>Package Name</th>
                                    <th>Package ID</th>
                                </tr>
                            </thead>
                            <tbody>${table_html}</tbody>
                        </table>
                    </div>`;
            } else {
                html = `You don't have any packages for selected Coupon Group (${coupon_group_name}).`
            }
            $('#packages_detail_modal .modal-body').html(html);
            $('#importUsersModal').modal('hide');
            $("#packages_detail_modal").modal('show');
        } else {
            generateAlert(false, api_response.msg);
        }
    }).fail(function() {
        generateAlert(false, "Server side error");
    })
}

// ###################################### UTILITY ###########################################

function isAlreadyPresent(data, user_email, user_phone) {
    let is_already_present = false;
    $.each(data, function(idx, data) {
        if (data.includes(user_email) || data.includes(user_phone)) {
            is_already_present = true;
            return false;
        }
    });
    return is_already_present;
}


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

function updateCities() {
    // Update city dropdown on state select
    var city_dropdown_html = "";
    var city_array = STATE_CITY_DATA[document.getElementById("user_state").value];
    for (var i=0; i < city_array.length; ++i) {
        city_dropdown_html += `<option value="${city_array[i]}"> ${city_array[i]}</option>`;
    }
    $("#user_city").html(city_dropdown_html);
    $("#user_city")[0].selectedIndex = -1;
}

function generateRandomPassword() {
    // Generate random password of at-least 8 digit size
    // Source: https://stackoverflow.com/a/9719815
    var randomstring = Math.random().toString(36).slice(-8);
    $('#user_password').val(randomstring);
}

function toggleMoreUserData(curr_obj) {
    // Show extra details that can be added to the current user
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
    $('#custom_college').hide();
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

function verifyUserData(field, value) {
    if (field == 'email') {
        return /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/.test(value.trim());
    }
    else if (field == 'phone') {
        return /^\d{10}$/.test(value.trim());
    }
}

$("#teaser_modal").on("hidden.bs.modal", function() {
    $("#teaser_modal iframe").attr("src", $("#teaser_modal iframe").attr("src"));
});

$("#packages_detail_modal").on("hidden.bs.modal", function(){
    $('#importUsersModal').modal('show');
});