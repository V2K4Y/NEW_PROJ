function updateFeaturesVisibilityInMenuBasedOnStatus() {
    function setCookie(cookie_name, cookie_data, validity_seconds) {
        let date = new Date();
        date.setTime(date.getTime()+(validity_seconds*1000));
        // A cookie value cannot contain semicolons, commas, or spaces. For this reason, we are using "encodeURIComponent" before saving.
        document.cookie = `${cookie_name}=${encodeURIComponent(cookie_data)}; expires=${date.toGMTString()}; path=/; domain=${window.location.hostname}; secure`;
    }

    function updateVisibilility(api_response_data) {
        if(api_response_data['ft_allow_live_classes']) {
            $('#li_courses, #li_live_classes').show();
        } else {
            $('#li_live_classes').remove();
        }
        if(api_response_data['ft_allow_video_course']) {
            $('#li_courses, #li_recorded_classes').show();
        } else {
            $('#li_recorded_classes').remove();
        }
        if(api_response_data['ft_allow_e_library']) {
            $('#li_courses, #li_elibrary').show();
        } else {
            $('#li_elibrary').remove();
        }
        if (!$('#li_courses ul li').length) {
            $('#li_courses').remove();
        }
        if(api_response_data['ft_allow_test_series']) {
            $('#li_courses, #ts_packages').show();
        } else {
            $('#ts_packages').remove();
        }
        if(api_response_data['ft_show_news_and_current_affairs']) {
            $('#li_daily_news').show();
            $('#li_current_affair').show();
        } else {
            $('#li_daily_news').remove();
            $('#li_current_affair').remove();
        }
        if ('ft_allow_app_theme_customisation' in api_response_data) {
            $('#app_customization_tab').show();
        } else {
            $('#app_customization_tab').remove();
        }
        if ('ft_allow_DIY_kit' in api_response_data) {
            $('#DIY_kit_tab').show();
        } else {
            $('#DIY_kit_tab').remove();
        }
        // Toggle ERP visibility
        if (api_response_data['ft_allow_erp']) {
            // Below trigger is intentionally called after document ready because "common.js" is executed before other JS files and hence
            // before they could attach thier listeners event would have already passed.
            $(document).ready(function () {
                $('body').trigger('erp_base_url_loaded', [api_response_data['ft_allow_erp']]);
            });
            $('#erp_li').show();
        } else {
            $('#erp_li').remove();
        }
        if('ft_allow_certificate_generation' in api_response_data) {
            $('#generate_cetificate_tab').show();
        }
        $(document).ready(function () {
            $('body').trigger('website_feature_loaded');
        });
    }
    // Show this error if user try to access the unauthorized page and being auto redirected to the page for which access is given
    if (window.location.href.split('=')[1] === 'auto_redirect') {
        generateAlert(false, 'You are being redirected to this page because you do not have access to the requested page.\nPlease reload the page to see the authorized options.')
        let domain = (new URL(location.href));
        document.cookie = `website_features_status=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;domain=${domain.hostname}`;
        window.history.replaceState('', '', window.location.href.split('?')[0]);        // Update the URL
    }
    // Because features are not bound to change frequently, we cache its response in a cookie and only query server after 10 minutes.
    const features_cookie_name = "website_features_status";
    const features_cookie_validity = 600;
    let features_cookie_value = getCookie(features_cookie_name);
    if(features_cookie_value != null) {
        let website_features_status = JSON.parse(features_cookie_value);
        updateVisibilility(website_features_status);
        if (localStorage.getItem('allowed_urls')) {
            showHideSidebarTabs(localStorage.getItem('allowed_urls'));
        }
        
    } else {
        let url = "/api/v1/generic_handler?action=get_website_features_status&sub_action=get_admin_features";
        $.get(url, function(resp) {
            if(resp.status) {
                website_features_status = resp.result.data;
                updateVisibilility(website_features_status);
                let allowed_urls = website_features_status.allowed_urls;
                allowed_urls.push('/logout');
                localStorage.setItem('allowed_urls', allowed_urls);
                delete website_features_status['allowed_urls'];
                setCookie(features_cookie_name, JSON.stringify(website_features_status), features_cookie_validity);
            } else {
                alert(resp.msg);
            }
        }).fail(function() {
            console.log("Server side error");
        }).done(function() {
            showHideSidebarTabs(localStorage.getItem('allowed_urls'));
        });
    }
}

function showHideSidebarTabs(urls_list) {
    let client_array = ['stgtestseries.edugorilla.com', 'nationaldemo.edugorilla.org', 'demo-site-dd42e8.edugorilla.com', 'rakshamyogshala.com', 'kayakaonline.in'] // client array to enable certificate generation feature
    $('.tab-option').hide();
    $('.tab-option a').each(function() {
       let element_url = $(this).attr('href').split('?')[0];
       if(urls_list.split(',').includes(element_url)) {
            if (element_url === '/wl_admin/certificate') { 
                if (client_array.includes(location.host)) { 
                    $('#generate_cetificate_tab').show();
                }
            } else {
                let parent_element = $(this).parent();
                parent_element.parent().parent().parent().parent().show();
                parent_element.parent().parent().show();
                parent_element.show();
            }
       }
    });
}

function logout(event) {
    event.preventDefault();
    let domain = (new URL(location.href));
    document.cookie = `website_features_status=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;domain=${domain.hostname}`;
    document.location.href="/logout";
}

function getCookie(cookie_name) {
    // Split cookie string and get all individual name=value pairs in an array
    let cookie_arr = document.cookie.split(";");
    // Loop through the array elements
    for(let i = 0; i < cookie_arr.length; i++) {
        let cookie_pair = cookie_arr[i].split("=");
        // Removing whitespace at the beginning of the cookie name and compare it with the given string
        if(cookie_name == cookie_pair[0].trim()) {
            // Decode the cookie value and return
            return decodeURIComponent(cookie_pair[1]);
        }
    }
    // Return null if not found
    return null;
}

function generateAlert(status, msg) {
    $('.egAlertTop div').removeClass('alert-success').removeClass('alert-danger');
    $('.egAlertTop div').addClass(status ? 'alert-success' : 'alert-danger');
    $('.egAlertTop div strong').html(msg);
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}

function getCurrencySymbol() {
    let currency_symbol = '₹';
    let features_cookie_value = getCookie('website_features_status');
    if(features_cookie_value != null) {
        let website_features_status = JSON.parse(features_cookie_value);
        if ('currency_symbol' in website_features_status) {
            currency_symbol = website_features_status['currency_symbol'];
        }
    }
    return currency_symbol;
}

function getStandardDate(date) {
    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = date.split(!date.includes('.') ? '+' : '.')[0].replace(/\-/g, '/') + " UTC";
    return date;
}
function getDropboxDownloadURL(original_dropbox_url) {  // Manipulate Dropbox thumbnail URL to replace 'www' with 'dl' to fix the Cross-Origin Read Blocking issue in iOS
    return original_dropbox_url.replace('www.dropbox.com', 'dl.dropbox.com');
}

function getFormattedDateWithTimezoneOffset(date_string) {
    function padZeroes(num) {
        //  Function to make sure that a number always has two digits.
        return String(num).padStart(2, '0');
    }

    let timezone_offset = new Date().getTimezoneOffset();
    let offset_hours = Math.floor(Math.abs(timezone_offset) / 60);
    let offset_minutes = Math.abs(timezone_offset) % 60;
    let offset_sign = timezone_offset < 0 ? "+" : "-";
    let formatted_offset = offset_sign + padZeroes(offset_hours) + padZeroes(offset_minutes);

    return date_string + formatted_offset;
}

function redirectIfLoggedOut() {
    // Function to redirect the user to the signup page in case if user logged out from this device.
    if (!getCookie('eg_user')) {
        generateAlert(false, "Session Expired!");
        setTimeout(function () {
            location.reload();
        }, 2000);
    }
}

function getLocalStorageKeyExpireStatus(key) {
    // This function checks if a stored localStorage key value has expired. If the key value is not present, it returns true to indicate that the key should be added to localStorage.
    let key_value = localStorage.getItem(key);
    if (key_value) {
        key_value = JSON.parse(key_value);
        let date = new Date(key_value.date_created);
        date.setMinutes(date.getMinutes(date) + key_value.lifetime);
        return (new Date() > date);
    }
    return true;
}

function checkUploadingVideoBitRate(inputField, isMultiQualityEnabled) {
    return new Promise((resolve, reject) => {
      // Ensure a file is selected
      if (!inputField[0].files.length) {
        reject(new Error("No file selected."));
        return;
      }
  
      const videoFile = inputField[0].files[0];
      const fileSize = videoFile.size;
      const allowedVideoBitRate = 5000;     // Reference: https://restream.io/learn/what-is/video-bitrate/
  
      // Create a video element to load the file
      const videoElement = document.createElement("video");
      const fileURL = URL.createObjectURL(videoFile);
      videoElement.src = fileURL;
      // Event listener for when metadata is loaded
      videoElement.addEventListener("loadedmetadata", () => {
        const duration = videoElement.duration;
        const bitrate = (((fileSize * 8) / duration) / 1_000).toFixed(2); // Bitrate in kbps
  
        // Check if bitrate exceeds allowed limit and multi-quality is not enabled
        if (bitrate > allowedVideoBitRate && !isMultiQualityEnabled) {
          resolve("The uploaded video's bitrate is high, which may cause buffering during playback. Do you wish to proceed with the upload?");
        } else {
          resolve(1);
        }
        // Clean up the object URL
        URL.revokeObjectURL(fileURL);
      });
      // Error handling for video loading issues
      videoElement.addEventListener("error", () => {
        reject(new Error("Error loading video file."));
        URL.revokeObjectURL(fileURL);
      });
    });
  }

function checkInternationalLanguages(lang_code) {
    // international_lang store list of international languages
    let international_lang = ["ENG", "URD", "ES", "AR", "HIN"];
    return international_lang.includes(lang_code);
}

// Escapes double quotes (") and single quotes (') to their HTML entities (&quot; and &#39;).
function scapeSequence(str) {
    return str.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/* ---------------------------------------------------------------------------------------------- */
// We are calling the function directly, instead of mentioning it in on-load  because,
// if the child pages (in which this "common.js" will be included) also define their onload, it will over-ride this JS file's onload.
updateFeaturesVisibilityInMenuBasedOnStatus();