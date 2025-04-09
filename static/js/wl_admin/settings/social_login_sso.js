"use strict";
window.onload = init()

function init() {
    resetSocialLoginInfo();
    resetSSOConfig();
}

function resetSocialLoginInfo() {
    var url = "/wl_admin/settings/social_login_sso?action=social_login_info";
    $.getJSON(url, function (resp) {
        if(resp.status) {
            $.each(resp.result.data, function(key, value) {
                $(`#${key}`).val(value);
            });
        } else {
            generateAlert(false, resp.msg);
        }
    });
    $('#card_1').fadeIn();
}

function resetSSOConfig() {
    if(!$('#card_2')) {
        // This can happen when SSO is disabled
        return;
    }
    // Get the JSON data
    var url = "/wl_admin/settings/social_login_sso?action=sso_config_info";
    $.getJSON(url, function (resp) {
        if(resp.status) {
            var json_data = resp.result.data;
            var callback = function() {
                if (json_data.website_framework_choice == '0') {
                    // In case of Custom framework, fill the form fields data
                        $.each(json_data, function(key, value) {
                            console.log(`${key} --> ${value}`);
                            $(`#${key}`).val(value);
                        });
                    }
            };
            $('#website_framework').val(json_data.website_framework_choice);
            websiteFrameworkChange(callback);
            $('#card_2').fadeIn();
        } else {
            generateAlert(false, resp.msg);
        }
    });
    // Update domain name information
    var phd = getPrimaryHostnameData();
    var primary_hostname = phd[0], abs_url_primary_hostname = phd[1];
    var html = `Integration with site: <a target="_self_2_" href="${abs_url_primary_hostname}">${primary_hostname}</a>`;
    $('#card_2_heading b').html(html);
    // Remove default selection
    $('#website_framework')[0].selectedIndex = -1;
}

function submitSocialLoginInfo (btn_node) {
    if(!validateSocialLoginForm()) {
        return;
    }
    $(btn_node).prop('disabled', true);
    var formData = new FormData($('#card_1 form')[0]);
    var url = "/wl_admin/settings/social_login_sso?action=social_login_info";
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            generateAlert(true, "Succesfully Updated");
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Somethinhg went wrong");
        },
        complete: function() {
            $(btn_node).prop('disabled', false);
        }
    });
}

function submitAndroidSocialLoginInfo(btn_node) {
    if(!validateSocialLoginForm(true)) {
        return;
    }
    $(btn_node).prop('disabled', true);
    let formData = new FormData($('#card_3 form')[0]);
    let url = "/wl_admin/settings/social_login_sso?action=update_android_login_credentials";
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function (resp) {
            if (resp.status) {
                generateAlert(true, "Succesfully Updated");
            } else {
                generateAlert(false, resp.msg);
            }
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Something went wrong");
        },
        complete: function() {
            $(btn_node).prop('disabled', false);
        }
    });
}

function submitSSOConfig() {
    if(!$('#card_2 form')[0].checkValidity()) {
        $("#card_2 form input[type='submit']").click();
        return false;
    }
    let is_wordpress = $('#website_framework').find(":selected")[0].value === "1";
    if (!is_wordpress) {
        let input_feilds_ids = ['client_sso_login_endpoint', 'forgot_password_url', 'client_cookie_authentication_endpoint', 'signup_url']
        for (let elem_id of input_feilds_ids) {
            if (!changeInputBorderColorByValidatingDomain(elem_id)) {
                generateAlert(false, 'Enter a valid url')
                return false;
            }
        }
    }
    var formData = new FormData($('#card_2 form')[0]);
    var url = "/wl_admin/settings/social_login_sso?action=sso_config_info";
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            generateAlert(true, "Succesfully Updated");
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Somethinhg went wrong");
        }
    });
}

// ##############################################################################################

function websiteFrameworkChange(callback=null) {
    // This function updates the card with the necessary fields based on the web framework choice made by user
    // Its automatically on-change
    var choice = $('#website_framework').find(":selected")[0];
    var primary_hostname = getPrimaryHostnameData()[0]
    var abs_url_primary_hostname = getPrimaryHostnameData()[1]
    var caution_html = `
        <hr />
        <div class="mt-2">
            For everything to work properly make sure that for your main site <a target="_self_2_" href="${abs_url_primary_hostname}">${primary_hostname}</a>:<span>&#x200E;</span>
            <ul class="mb-0">
                <li>
                    <span>Cookie domain is set to : </span>
                    <span>
                        <button class="btn btn-square btn-link" type="button" data-toggle="tooltip" data-placement="right" data-original-title=".${primary_hostname}" style="padding: 0;">
                            .${primary_hostname}
                        </button>
                    </span>
                </li>
                <li>
                    <span>Cookie path is set to : </span>
                    <span><button class="btn btn-square btn-link" type="button" data-toggle="tooltip" data-placement="right" data-original-title="/">/</button></span>
                </li>
            </ul>
        </div>
        <script>$('[data-toggle="tooltip"]').tooltip();</script>`;
    $('#custom_web_framework_fields').fadeOut(200, function() {
        if (choice.value == "0") {
            // Custom choice
            addCustomWebFramewrokFieldsHTML(caution_html);
            if(callback) {
                // Callback is used when the fields need to be populated with data
                callback();
            }
            $('#custom_web_framework_fields').fadeIn(400);
        } else if (choice.value == "1") {
            $('#custom_web_framework_fields').fadeOut(200, function() {
                var html = `
                    <div class="text-center">
                        <div><i class="fa fa-wordpress fa-2x mb-2"></i></div>
                        <div>No need to create new API endpoints for SSO.</div>
                        <div>We have already created a WordPress plugin for you.</div>
                        <div>Please download and install from this <a target="_self_10_" href="https://drive.google.com/file/d/14QyPTRXIPWRWCHdt4dHW7h5ckJl1df-E/view?usp=sharing">link</a> to activate SSO.</div>
                    </diV>${caution_html}`;
                $('#custom_web_framework_fields').html(html);
                $('#custom_web_framework_fields').fadeIn(200);
            });
        }
    });
}

function addCustomWebFramewrokFieldsHTML(caution_html) {
    // This function is to generate the HTML when the user chooses custom web framework
    var abs_url_primary_hostname = getPrimaryHostnameData()[1];
    var html = `
        <div class="form-group row" >
            <label class="col-md-3 col-form-label">Login Endpoint*</label>
            <div class="col-md-9" style="margin: auto;">
                <input class="form-control" type="text" id="client_sso_login_endpoint" name="client_sso_login_endpoint" onkeyup="changeInputBorderColorByValidatingDomain(this.id)" required>
                <div class="small text-muted">
                    <div>Absolute URL for login endpoint that will be used by SSO pop-up window</div>
                    <div>E.g.: ${abs_url_primary_hostname}/api/v1/login</div>
                </div>
            </div>
        </div>
        <div class="form-group row">
            <label class="col-md-3 col-form-label" for="text-input">Login Cookie Name*</label>
            <div class="col-md-9" style="margin: auto;">
                <input class="form-control" type="text" id="client_login_cookie_name" name="client_login_cookie_name" required>
                <div class="small text-muted">Name of login cookie used at site: ${getPrimaryHostnameData()[0]}</div>
            </div>
        </div>
        <div class="form-group row mb-0">
            <label class="col-md-3 col-form-label" for="text-input">Cookie Auth. Endpoint*</label>
            <div class="col-md-9" style="margin: auto;">
                <input class="form-control" type="text" id="client_cookie_authentication_endpoint" name="client_cookie_authentication_endpoint" onkeyup="changeInputBorderColorByValidatingDomain(this.id)" required>
                <div class="small text-muted">
                    <div>Absolute URL for authentication endpoint of auto-login via the cookie</div>
                    <div>E.g.: ${abs_url_primary_hostname}/api/v1/cookie_auth</div>
                </div>
            </div>
        </div>
        <div class="form-group row mb-0">
            <label class="col-md-3 col-form-label" for="text-input">API Key</label>
            <div class="col-md-9" style="margin: auto;">
                <input class="form-control" type="text" id="client_api_key" name="client_api_key">
                <div class="small text-muted">
                    <div>API Key for security purpose. Key length should be less than or equal 32 characters.</div>
                    <div>E.g.: 94e8e546aeed68899bde0fdc5ce9ac1b</div>
                </div>
            </div>
        </div>
        <div class="form-group row">
            <label class="col-md-3 col-form-label" for="text-input">Forget Password URL</label>
            <div class="col-md-9" style="margin: auto;">
                <input class="form-control" type="text" id="forgot_password_url" name="forgot_password_url" onkeyup="changeInputBorderColorByValidatingDomain(this.id)">
                <div class="small text-muted">
                    <div>Absolute URL for "Forgot Password" link that will be shown in SSO pop-up window</div>
                    <div>E.g.: ${abs_url_primary_hostname}/forgot-password</div>
                </div>
            </div>
        </div>
        <div class="form-group row">
            <label class="col-md-3 col-form-label" for="text-input">Signup URL</label>
            <div class="col-md-9" style="margin: auto;">
                <input class="form-control" type="text" id="signup_url" name="signup_url" onkeyup="changeInputBorderColorByValidatingDomain(this.id)">
                <div class="small text-muted">
                    <div>Absolute URL for "Signup" button that will be shown in SSO pop-up window</div>
                    <div>E.g.: ${abs_url_primary_hostname}/signup</div>
                </div>
            </div>
        </div>${caution_html}`;
    $('#custom_web_framework_fields').html(html);
}

// ####################### UTILITY FUNCTIONS ###########################################

function validateSocialLoginForm(is_type_android= false) {
    // Below function is used to validate ids.
    function checkCorrectness(id, regexp) {
        let res = regexp.test($(id).val());
        if(res) {
            $(id).css('border-color', 'green');
            return true;
        }
        else {
            $(id).css('border-color', 'red');
            return false;
        }
    }
    // FB Validation: If any fb_id is filled then all should be filled
    // This is realized by conditionally toggling the required attribute
    let fb_ids = ['#social_login_fb_app_id', '#social_login_fb_secret', '#social_login_fb_version'];
    if (is_type_android) {
        fb_ids = ['#fb_app_id', '#fb_app_secret']
    }
    let any_fb_id_not_empty = fb_ids.some(function(node_id) {
        return Boolean($(node_id).val().trim())
    });
    let fb_ids_valid = true; // initially all fb ids are valid.
    if(any_fb_id_not_empty) {
        // Make sure that all fb ids have required
        fb_ids.map(function(node_id) {
            $(node_id).prop('required',true);
        });
        let fb_id_valid = checkCorrectness(fb_ids[0], /^\d{13,}$/);                 // fb_ids have no size limit but mostly all ids are 15 digit long.
        let fb_secret_valid = checkCorrectness(fb_ids[1], /^[a-z0-9A-Z]{15,}$/);    // no limitation on size as well but should be of atleast 20 characters long.
        fb_ids_valid = fb_id_valid && fb_secret_valid;
        if (!is_type_android) {
            let fb_version_valid = checkCorrectness(fb_ids[2], /^v\d[\d.]+\d$/);        // version should have format like vx.x where x should be a number.
            fb_ids_valid = fb_ids_valid && fb_version_valid;
        }

    } else {
        // Remove required attributes & empty them as well as trim was used to check
        fb_ids.map(function(node_id) {
            $(node_id).val('');
            $(node_id).removeAttr('required');
        });
    }
    // As there exists only 1 element in Google App ID, no need to toggle required attribute
    let google_id_valid = true;
    // This regex matches:
    // 1. An empty string (valid input)
    // 2. A string that starts with exactly 12 digits, followed by a hyphen and an alphanumeric identifier (which can include underscores and hyphens)
    const google_client_ID_regex = /^$|^\d{12}-[a-zA-Z0-9_-]+$/;
    if (is_type_android) {
        google_id_valid = checkCorrectness('#google_client_id ',google_client_ID_regex);
        // Trigger the submit if form not valid
        if(!$('#card_3 form')[0].checkValidity()) {
            $("#card_3 form input[type='submit']").click();
            return false;
        }
    } else {
        google_id_valid = checkCorrectness('#social_login_google_cl_id', google_client_ID_regex);
        // Trigger the submit if form not valid
        if(!$('#card_1 form')[0].checkValidity()) {
            $("#card_1 form input[type='submit']").click();
            return false;
        }
    }
    if(!fb_ids_valid || !google_id_valid) {
        generateAlert(false, 'Invalid information');
        return false;
    } 
    // If everything is OK then returns true
    return true;
}

function getPrimaryHostnameData() {
    // This is handy functiont to help in getting primaty hostname, and absolute URL of primary hostname using current domain
    var primary_hostname = window.location.hostname.split(".").splice(-2,2).join(".");                      // Get primary domain hostname
    var abs_url_primary_hostname = window.location.origin.replace(window.location.hostname, primary_hostname)    // Get absoluete URL of primary hostname
    return [primary_hostname, abs_url_primary_hostname];
}

function isUrlValid(url_str) {
    let url_validity = url_str.match(/(http(s)?:\/\/.)?(www\.)?[-a-zA-Z0-9@:%._\+~#=]{2,256}\.[a-z]{2,6}\b([-a-zA-Z0-9@:%_\+.~#?&//=]*)/g);
    if(url_validity == null) {
        return false;
    }
    return true;
}

function changeInputBorderColorByValidatingDomain(elem_id) {
    let url_str = $(`#${elem_id}`).val();
    if(url_str == '' && ['forgot_password_url', 'signup_url'].includes(elem_id)) {
        $(`#${elem_id}`).css('border-color', '#e4e7ea');
        return true;
    } else if (isUrlValid(url_str)) {
        $(`#${elem_id}`).css('border-color', 'green');
        return true;
    } else {
        $(`#${elem_id}`).css('border-color', 'red');
        return false;
    }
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

function getKeyHash() {
    const fingerprint = $(`#sha1-input`).val();
    if (!fingerprint) {
        generateAlert(false, 'Please enter a valid SHA-1 fingerprint.');
        return;
    }
    // Convert hexadecimal string to byte array
    const hex = fingerprint.replace(/:/g, '');
    let bytes = [];
    for (let i = 0; i < hex.length; i += 2) {
        bytes.push(parseInt(hex.substr(i, 2), 16));
    }
    // Encode the byte array as a base64 string as needed by FB
    $('#key_fb').html(btoa(String.fromCharCode(...bytes)));
    // Directly pass on the fingerprint as needed by Google
    $('#key_gg').html(fingerprint);
    $('#output_area').fadeIn();
}