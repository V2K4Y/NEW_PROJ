"use strict";

var NOTIFICATION_TYPE = {
    "1" : "Newly Added L5 Tests",
    "2" : "Others"
};
var ANDROID_ACTIVITY = {
    "1" : "MainDashboard"
};

var tinymceHandler;

// #########################################
// Constants used by function 'getTimeDifferenceFromCurrentTime()' for time beautification 
const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;
//#########################################

window.onload = init();

async function init() {
    updateL0("L2");
    await fetchAndroidActivities();
    renderAddNewNotification();
    renderExistingNotificationsCard();
}

async function fetchAndroidActivities() {
    let url = "/wl_admin/firebase_notification/manage?action=activity_list";
    await $.get(url, function(resp) {
        if (resp.status) {
            $.each(resp.result.data, function(_, node){
                ANDROID_ACTIVITY[node.id] = node.activity_label;
            });
        }
        else {
            alert(resp.msg);
        }
    }).fail(function() {
        alert("Server side error");
    });
}

function renderAddNewNotification() {
    $("select[name='notification_activity']").html(createSelectedOptionHTML(ANDROID_ACTIVITY));  // Populate android activity dropdown (it represents the target android activity to open)
    $("select[name='notification_type']").html(createSelectedOptionHTML(NOTIFICATION_TYPE, "2"));     // Populate notification type dropdown

    // *********** Add event listeners ******************* //
    $("input[name='notification_image']").on("change", function() {
        previewImageAfterLoad(this);
    });
    $("#new_notification_image_preview").on("click", function(){
        $("input[name='notification_image']").click();
    });
    initializeTinyMCE("notification_pop_content");
    $("#general_channel").on("change", function(){
        if (this.checked) {
            $("#l2_exam_selection").fadeOut();
            $("#L0").removeAttr('required');
            $("#L1").removeAttr('required');
            $("#L2").removeAttr('required');
        }
        else {
            $("#l2_exam_selection").fadeIn();
            $("#L0").addAttr('required');
            $("#L1").addAttr('required');
            $("#L2").addAttr('required');
        }
    });
}


async function renderExistingNotificationsCard(page_number=1) {
    let url = `/wl_admin/firebase_notification/manage?action=notification_template_list&page=${page_number}`;
    $.get(url, function(resp) {
        if(resp.status) {
            if (resp.result.data.paged_results.length > 0) {
                $("#empty_notification_list").css({"display": "none"});
                $("#send_notification").css({"display": "block"});
            }
            var notification_templates = resp.result.data.paged_results;
            var template_html = generateNotificationTemplateHTML(notification_templates, page_number);
            var savedTemplateContainer = $("#send_notification tbody");
            savedTemplateContainer.html(template_html);
            var pagination = generatePaginationHTML(Math.ceil(resp.result.data.count/50), page_number);
            $("#card_existing_templates .card-footer").html(pagination);
        }
        else {
            alert(resp.msg);
        }
    }).fail(function() {
        alert("Server side error");
    });
}

function resetAddNewNotificationForm() {
    $('#card_add_new_template form')[0].reset();                            // Reset form
    $("#new_notification_image_preview").fadeOut(400, function() {          // FadeOut preview container
        $("input[name='notification_image']").fadeIn();                     // FadeIn input container
    });
}


function sendTestNotification(template_id) {
    var confirm_send = confirm('Are you sure ?');
    if (!confirm_send) {
        return;
    }
    let notif_icon = $(`#notification_send_test_icon_${template_id}`);
    notif_icon.removeClass().addClass('fa fa-circle-o-notch fa-spin');
    let data = {
        "template_id" : template_id,
        "test_notification" : 1
    };
    
    let url = "/wl_admin/firebase_notification/manage?action=send_notification";
    $.post(url, data, function(resp) {
        let notif_icon=$(`#notification_send_test_icon_${template_id}`);
        if (resp.status) {
            notif_icon.removeClass().addClass('fa fa-check');

            // removing checked icon after 10 seconds.
            setTimeout(function(notif_icon_elem){
                notif_icon_elem.removeClass().addClass('d-none');
            }, 10000, notif_icon);
        }
        else {
            notif_icon.removeClass().addClass('fa fa-warning');
            alert(resp.msg);
        }
    }).fail(function() {
        alert("Server side error");
    });

}

function sendNotification(template_id) {
    var confirm_send = confirm('Are you sure ?');
    if (!confirm_send) {
        return;
    }
    let notif_icon = $(`#notification_send_icon_${template_id}`);
    notif_icon.removeClass().addClass('fa fa-circle-o-notch fa-spin');
    let data = {
        "template_id" : template_id,
    };
    if ( $(`#template_${template_id}_priority`).is(':checked') ) {
        /* If High Priorty checkbox is checked setting priority to high for the notification */
        data["priority"] = "high";
    }
    let url = "/wl_admin/firebase_notification/manage?action=send_notification";
    $.post(url, data, function(resp) {
        let notif_icon=$(`#notification_send_icon_${template_id}`);
        if (resp.status) {
            notif_icon.removeClass().addClass('fa fa-check');

            // removing checked icon after 10 seconds.
            setTimeout(function(notif_icon_elem){
                notif_icon_elem.removeClass().addClass('d-none');
            }, 10000, notif_icon);
        }
        else {
            notif_icon.removeClass().addClass('fa fa-warning');
            alert(resp.msg);
        }
    }).fail(function() {
        alert("Server side error");
    });
}

async function deleteNotificationTemplate(template_id) {
    let confirmDelete = confirm("Are you Sure?");
    if (!confirmDelete) {
        return;
    }
    let url = "/wl_admin/firebase_notification/manage?action=remove_template";
    let data = {
        "template_id" : template_id
    }
    $.post(url, data, function(resp){
        if (resp.status) {
            window.location.reload();
        }
        else {
            alert(resp.msg);
        }
    }).fail(function() {
        alert("Server side error");
    });
}


/******************************* UTILS ****************************************/

function previewImageAfterLoad(input) {
    if (input.files && input.files[0]) {
        let reader = new FileReader();
        reader.onload = function (e) {
            $("input[name='notification_image']").fadeOut(400, function() {                 // FadeOut input container
                $("#new_notification_image_preview").attr("src", e.target.result).fadeIn(); // FadeIn preview container
            });
        }
        reader.readAsDataURL(input.files[0]);
    }
}

function createSelectedOptionHTML(value_json_obj, selected_val="") {
    /*
    Create the "option" tags for an HTML "select" dropdown based on the "value_json_obj".
    "value_json_obj" is in the format:
        {
            "option_value1" : "option_label1",
            "option_value2" : "option_label2"
        }
    Optionally the default selection element value can also be passed in "selected_val"
    */
    let option_html = "";
    $.each(value_json_obj, function(value, label) {
        option_html += `<option value="${value}" ${value == selected_val ? "selected": ""} >${label}</option>`;
    });
    return option_html;
}

function generateNotificationTemplateHTML(notification_templates, current_page) {
    let template_html = "";
    for (let i=0; i<notification_templates.length; i++) {
        let current_notification = notification_templates[i];
        let exam_names = "";
        if (current_notification["l0_name"] != null) {
            exam_names = `${current_notification["l0_name"]} >${current_notification["l1_name"]} >${current_notification["l2_name"]}`;
        }
        else {
            exam_names = "All Exams";
        }
        let image_src_html = ``;
        if (current_notification.image_path != "") {
            image_src_html = `<img style="width:80px" src="${current_notification.image_path}" />`;
        }
        template_html += `
            <tr>
                <td>${i + 1 + (current_page - 1) * 50}</td>
                <td>${exam_names}</td>
                <td>${current_notification.title}</td>
                <td>${current_notification.content}</td>
                <td>${image_src_html}</td>
                <td>${ANDROID_ACTIVITY[current_notification.activity_id]}</td>
                <td>${current_notification.activity_data}</td>
                <td ><button class="form-control btn btn-sm btn-primary" onclick="showJsonData(${current_notification.id})" >View Extra Data</button></td>
                <td>${NOTIFICATION_TYPE[current_notification.notification_type]}</td>
                <td>
                    <button class="form-control btn btn-sm btn-primary" onclick="sendNotification(${current_notification.id})" >Send <i id='notification_send_icon_${current_notification.id}' class='d-none fa'></button></i><br><br>
                    <button class="form-control btn btn-sm btn-primary" onclick="sendTestNotification(${current_notification.id})" >Send Test Notification<i id='notification_send_test_icon_${current_notification.id}' class='d-none fa'></button></i><br><br>
                    <button class="form-control btn btn-sm btn-primary" onclick="deleteNotificationTemplate(${current_notification.id})" >Delete</button><br><br>
                    <button class="form-control btn btn-sm btn-primary" onclick="getNotificationLogById(${current_notification.id})" >Sent Log</button>
                </td>
            </tr>`;
    }
    return template_html;
}

function showJsonData(notification_id){
    let url = `/wl_admin/firebase_notification/manage?action=show_extra_data&notification_id=${notification_id}`;
    $.get(url, function(resp) {
        if(resp.status){
            let json_data = resp.result.data;
            let html = '';
            if(json_data.length) {
                $.each(json_data, function(idx, data) {
                    if (data['json_each_text'].includes('ga_analytics_code')) {
                        html +=`<tr>
                            <td>Google Analytics Code</td>
                            <td>${data['json_each_text'][1]}</td>
                        </tr>`;
                    }
                    else if (data['json_each_text'].includes('updated_test_popup_html')) {
                        let decoded_data = decodeURIComponent(data['json_each_text'][1]);
                        if (decoded_data.length) {
                            html +=`<tr>
                                <td>Pop Up Content</td>
                                <td>${decoded_data}</td>
                            </tr>`;
                        }
                    }
                    });
                }
                if (html.length) {
                    html = `
                        <table class="table table-bordered animated fadeIn text-center view_extra_data">
                            <thead class="thead-light">
                                <tr>
                                    <th>Parameter</th>
                                    <th>Value</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${html}
                            </tbody>
                        </table>`;
                }
                else {
                    html = '<center><h4 class="text-danger">No Data available.</h4></center>';
                }
                $("#extra_data").html(html);
                $('#mymodal').modal("show");
            } else {
                generateAlert(false, "Something went wrong");
            }
        });
    }

function getNotificationLogById(notification_id) {

    let url = `/wl_admin/firebase_notification/manage?action=notification_log&notification_id=${notification_id}`;
    $.get(url, function(resp) {
        if(resp.status) {
            let json_data = resp.result.data;
            let html = '';
            if(json_data.length) {
                $.each(json_data, function(index, data) {
                    let user_email= data['user_email'];
                    let user = data['user'];
                    if (user_email == null) { // user_email null signifies the notification has been sent by the automated cron script
                        user_email = "NA";
                        user = "Automated Script";
                    }
                    let send_type = 'Live';
                    if (data['test_notification']) {
                        send_type = 'Test';
                    }
                    html += `
                        <tr>
                            <td>${index + 1}</td>
                            <td>${user_email}</td>
                            <td>${user}</td>
                            <td>${send_type}</td>
                            <td>
                                <div>${localDatetimeString(data['date_created'])}</div>
                                <div class="small text-muted">${getTimeDifferenceFromCurrentTime(data['date_created'])}</div>
                            </td>
                        </tr>`;
                });
                html = `
                    <table class="table table-bordered animated fadeIn text-center">
                        <thead class="thead-light">
                            <tr>
                                <th>#</th>
                                <th>User Email</th>
                                <th>User</th>
                                <th>Send Type</th>
                                <th>Send Date</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${html}
                        </tbody>
                    </table>`;
            }
            else {
                html = '<center><h4 class="text-danger">Notification never sent.</h4></center>';
            }
            $("#notification_log").html(html);
            $('#myModal').modal("show");
        } else {
            generateAlert(false, "Something went wrong");
        }
    });
}


function generatePaginationHTML(no_of_pages, current_page) {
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

    let html_footer = '';
    if (no_of_pages > 1) {
        // Show pagination only if number of pages is greater than 1
        let pages_with_pagination = getPaginationArrayWithDots(current_page, no_of_pages);
        $.each(pages_with_pagination, function(_, data){
            if(isNaN(data)) {
                html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
            } else {
                html_footer += `
                    <li onclick="renderExistingNotificationsCard(${data});" class="page-item ${(current_page == data || (!current_page && data == 1)) ? 'active' : ''}">
                        <a class="page-link">${data}</a>
                    </li>`;
            }
        });
        html_footer = `
            <nav aria-label="..." style="float:right;">
                <ul class="pagination">
                    ${html_footer}
                </ul>
            </nav>`;
    }
    return html_footer;
}
function initializeTinyMCE(id) {
    tinymce.init({
        selector: `#${id}`,
        plugins: 'table advlist lists paste charmap imagetools image',
        toolbar: 'bold italic underline strikethrough | superscript subscript | numlist bullist | alignleft aligncenter alignright alignjustify | charmap | table | image',
        menubar: false,
        statusbar: false,
        branding: false,
        resize: false,
        paste_enable_default_filters: false,
        forced_root_block : '', // prevents tinymce from adding a p tag as the root block which changes the final html design
        entity_encoding: 'raw',
        height: 400,
        relative_urls: false, // need absolute url for images
        document_base_url : `${window.location.href.split('/')[0]}/`, // appending the domain name for firebase notification pop as it won't be able to get the image without knowing server address
        images_upload_handler: function (blobInfo, success, failure) {
            let formData = new FormData();
            formData.append('file', blobInfo.blob(), blobInfo.filename()); // Adding image blob data to the posted form data
            $.post({
                url         : '/wl_admin/firebase_notification/manage?action=save_pop_up_image',
                dataType    : "json",
                processData : false,
                data        : formData,
                contentType : false,
                success     : function(response) {
                    success(response.result.data); // success callback of tinymce
                },
                error       : function(response) {
                    failure('Error'); // failure callback of tinymce
                }
            });
        },
        setup: function (editor) {
            editor.on('change keyup', function () {
                editor.save();
                $(editor.getElement()).trigger('change');
            });
        },
        paste_preprocess: function(plugin, e) {
            e.content = cleanHtmlAndMakeTableResponsive(e.content);
        },
        init_instance_callback: function (editor) {
            $(`#${id}`).addClass('showtextarea');            // Add showtextarea class after initialization in order to remove flashing effect from the editor
        }
    });
    tinymceHandler = tinymce;
}

function toggleEditor() {
    tinymce.execCommand('mceToggleEditor', false, 'notification_pop_content');
    $("#toggle_editor_tinymce").text(($("#toggle_editor_tinymce").text().trim() == 'Toggle to HTML'? 'Toggle to Editor': 'Toggle to HTML'));
}

function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp
    var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    date = getStandardDate(date);
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function getStandardDate(date) {
    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = (date.split('.')[0].replace(/\-/g, ' ') + " UTC");
    return date;
}

function getTimeDifferenceFromCurrentTime(date) {
    date = getStandardDate(date);
    var difference_ms = (new Date()).getTime() - (new Date(date)).getTime();
    var unit_val = 0;
    if(difference_ms < CONST_MIN) {
        unit_val = Math.round(difference_ms / CONST_SEC);
        return `${unit_val} second${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_HOUR) {
        unit_val = Math.round(difference_ms / CONST_MIN);
        return `${unit_val} minute${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_DAY) {
        unit_val = Math.round(difference_ms / CONST_HOUR);
        return `${unit_val} hour${unit_val > 1 ? 's':''} ago`;
    } else if(difference_ms < CONST_MONTH) {
        unit_val = Math.round(difference_ms / CONST_DAY);
        return `${unit_val} day${unit_val > 1 ? 's':''} ago`;
    } else {
        unit_val = Math.round(difference_ms / CONST_MONTH);
        return `${unit_val} month${unit_val > 1 ? 's':''} ago`;
    }
}