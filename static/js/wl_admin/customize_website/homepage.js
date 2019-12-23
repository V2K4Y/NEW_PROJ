"use strict";
var EXAM_CARD_COUNT = 0
const PERCENT_DROPDOWN_VALUES = [0.01, 0.05, 0.10, 0.50, 1, 5, 10, 20, 40, 60, 80, 100];

window.onload = init();
function init() {
    updatePercentDropdownOptions();
    resetMastheadDetails();
    resetBannerDetails();
    resetSliderDetails();
    resetExamStrip();
}

function showHideMastheadBannerDetails (e) {
    if (e.target.checked) {
        $('#masthead_tagline_div').fadeIn(400);
        $('#masthead_background_div').fadeIn(400);
    }
    else {
        $('#masthead_tagline_div').fadeOut(400);
        $('#masthead_background_div').fadeOut(400);
    }
}

function resetMastheadDetails () {
    var url = "/api/v1/wl_admin/customize_website/homepage?masthead";
    $.getJSON(url, function (resp) {
        var json_data = JSON.parse(resp['meta']);
        
        if(json_data.show_banner == '1') { $('#masthead_show_banner').prop('checked', true); }
        // Show or Hide Masthead Banner Details
        if(json_data.show_banner != '1') { 
            $('#masthead_tagline_div').hide();
            $('#masthead_background_div').hide();
        }
        // Tagline & Background changes
        $('#masthead_tagline').val(json_data.tagline);
        $('#masthead_background').val(json_data.background.join('-'));
        preview_masthead_color();
        // User metric changes
        $(`input[type="radio"][name=masthead_usm_so][value='${json_data.usm_so}']`).prop("checked", true);
        if(json_data.usm_so == '0') {
            $('#masthead_usm_cceg').val(getClosestPercentFromCurrentCount(json_data.usm_cceg, resp.eg_uc));
            $('#masthead_usm_cceg').prop('required', true);
        } else {
            $('#masthead_usm_cceg').prop("selectedIndex", -1);
        }
        if(json_data.show_actv_key == '1') { $('#masthead_show_actv_key').prop('checked', true) };
        $('#masthead').fadeIn(500);
    });
}

function sendMastheadDetails () {
    // Ensure validity
    if(!$('#form_0')[0].checkValidity()) {
        $("#form_0 input[type='submit']").click();
        return;
    }
    var formData = new FormData($('#form_0')[0]);
    // ############### Add missing keys #################################################
    /*
    Below keys are directly / indirectly related with "checkbox" and are not sent to the server when checkbox is in false state.
    But as the server expects them, it needs to be sent in False default state. Those keys are discussed below:
        1. "masthead_usm_cceg"
            When its choosen to "show original", required attribute is removed from it along with previous selection. Hence send in default state with value 0.
            This 0 carries the idea of number 0. Though it won't make any difference.
        2. "masthead_show_actv_key"
            When the switch is toggled to un-checked state, explicitly the default state of "0" is passed.
            This "0" carries the idea of Boolean.
        3. "masthead_show_banner"
            When the switch is toggled to un-checked state, explicitly the default state of "0" is passed.
            This "0" carries the idea of Boolean.
    */
    if(!formData.has('masthead_usm_cceg')) {
        formData.append('masthead_usm_cceg', '0');
    }
    if(!formData.has('masthead_show_actv_key')) {
        formData.append('masthead_show_actv_key', '0');
    }
    if(!formData.has('masthead_show_banner')) {
        formData.append('masthead_show_banner', '0');
    }
    // ##################################################################################
    // Send data
    var url = "/api/v1/wl_admin/customize_website/homepage?masthead";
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

function resetBannerDetails() {
    var url = "/api/v1/wl_admin/customize_website/homepage?banner";
    var card_id = "banner";
    $.getJSON(url, function (json_data) {
        // Generate Slider element
        var html = getBlockElement(card_id, json_data['title'], json_data['descr'], json_data['img']);
        // Update card
        $(`#${card_id}`).html(html);
        $(`#${card_id}`).parent().parent().parent().fadeIn(500);
    });
}

function sendBannerDetails() {
    var formData = new FormData($('#form_1')[0]);
    var url = "/api/v1/wl_admin/customize_website/homepage?banner";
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

function resetSliderDetails() {
    var url = "/api/v1/wl_admin/customize_website/homepage?slider";
    var card_id = "slider";
    $.getJSON(url, function (json_data) {
        // Generate Slider element
        var html = "";
        $.each(json_data, function(s_idx, data) {
            html += getSlide(s_idx, data['title'], data['descr'], data['img']);
        });
        // Update card
        $(`#${card_id}`).html(html);
        $(`#${card_id}`).parent().parent().parent().fadeIn(500);
    });
}


function sendSliderDetails() {
    // Ensure that the last slide is valid before generating formData (as user could just be playing with the button)
    // If only 1 slide is there, don't remove. (can happen when user emptied all the fields)
    if (!isLastSlideValid() && $('#slider .callout').length > 1) {
        $('#slider .callout:last-child').remove();
    }
    var formData = new FormData($('#form_2')[0]);
    var url = "/api/v1/wl_admin/customize_website/homepage?slider";
    // Send the index of sliders that are present
    var indexes_present = new Set()
    $.each($('#form_2').serializeArray(), function(_, node) {
        indexes_present.add(parseInt(node['name'].split('_')[1]));
    });
    // Sort before sending to server
    indexes_present = JSON.stringify(Array.from(indexes_present).sort());
    formData.append("indexes_present", indexes_present);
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

function getBlockElement(id, title, descr, img) {
    var html = `
    <div class="form-group row">
        <label class="col-md-2 col-form-label" for="text-input">Title</label>
        <div class="col-md-10 title">
            <input class="form-control" type="text" name="${id}_title" id="${id}_title" value="${title}" required>
            <span class="help-block text-muted">Supports HTML tags</span>
        </div>
    </div>
    <div class="form-group row">
        <label class="col-md-2 col-form-label" for="text-input">Description</label>
        <div class="col-md-10 descr">
            <textarea class="form-control" name="${id}_descr" id="${id}_descr" style="min-height: 8rem;" required>${descr}</textarea>
            <span class="help-block text-muted">Supports HTML tags</span>
        </div>
    </div>
    <div class="form-group row">
        <label class="col-md-2 col-form-label" for="text-input">Image</label>
        <div class="col-md-10">
            <!-- To show old existing file, or locally selected file yet to be uploaded -->
            <img class="img-responsive" style="max-height: 80px; max-width: 120px;" src="${ img }" />
            &nbsp;&nbsp;
            <button class="btn btn-sm btn-warning" type="button" onclick="imageChangeHandlerButtonClick(this);">Click to change image</button>
            <!-- For new file -->
            <input type="file" name="${id}_img" id="${id}_img" style="display: none" onchange="showAddedImage(this);">
        </div>
        <!-- Old file -->
        <input class="form-control" type="text" name="${id}_img" id="${id}_img" value="${img}" style="display: none">
    </div>
    `;
    return html;
}

function getSlide(s_idx, title, descr, img) {
    var id = `slider_${s_idx}`;
    var temp = getBlockElement(id, title, descr, img);
    return `
    <div class="callout callout-info b-t-1 b-r-1 b-b-1">
        <small class="text-muted">Slide ${s_idx+1}</small><br>
        ${temp}
        <div class="form-group text-center">
            <button class="btn btn-sm btn-outline-danger delete_slide" type="button" onclick="deleteSlide(this);">Delete Slide ${s_idx+1}</button>
        </div>
    </div>
    `;
}

function imageChangeHandlerButtonClick(btn_obj) {
    // When the button to change image is clicked
    $(btn_obj).fadeOut(200);
    $(btn_obj).parent().find('img').fadeOut(200);
    $(btn_obj).parent().find('input').fadeIn(1500);
}

function imageChangeHandlerImageFileChoosen(input_obj) {
    // When image file has been choosen locally by client
    $(input_obj).fadeOut(200);
    $(input_obj).parent().find('img').fadeIn(200);
    $(input_obj).parent().find('button').fadeIn(1500);
}

function showAddedImage(input) {
    var file;
    if (file = input.files[0]) {
        var reader = new FileReader();
        reader.onload = function(e) {
            var img_handle = $(input).parent().find('img');
            img_handle.attr('src', e.target.result);
            imageChangeHandlerImageFileChoosen(input);
        }
        reader.readAsDataURL(file);
    }
}

function deleteSlide(obj) {
    if($('#slider .callout').length > 1) {
        // Delete current
        $(obj).parent().parent().remove();
        // Update slide number for remaining
        $('#slider .callout').each(function(idx, node) {
            $(node).find('small').html(`Slide ${idx+1}`);
            $(node).find('.delete_slide').html(`Delete slide ${idx+1}`);
        });
    } else {
        generateAlert(false, "Atleast 1 slide should be there !");
    }
}

function isLastSlideValid() {
    /*
    This is useful in 2 events:
        1. Before adding new slide, it helps to verify that the last slide was valid to prevent creating un-necessary slides
        2. Before submitting the form, any garbage slide should be deleted
    */
    var last_title = $('#slider .callout:last-child .title input').val().trim();
    var last_description = $('#slider .callout:last-child .descr textarea').val().trim();
    return last_title && last_description;
}

function addSlide() {
    // Before adding, check if last slider was filled
    var card_id = "slider";
    var s_idx = $('#slider .callout').length;
    if (s_idx > 9) {
        generateAlert(false, "Max 10 slides allowed !");
    } else {
        if(isLastSlideValid()) {
            $(`#${card_id}`).append(getSlide(s_idx, "", "", "static/images/user_profile.png"));    
        } else {
            generateAlert(false, "Complete the last slide !");
        }
    }
}

function addNewExam(obj) {
    // Necessary show n hide with calling the fillExams function according to requirement with level
    $('#step_1').fadeOut(500, function() {
        $('#step_2').fadeIn(500);
        $('#submitBtn').fadeIn(500);
        $('#buttonBack').fadeIn(500);
        $('#step_2').html(getTaxonomyLevels(obj));
        updateL0("L0");
    });
    if (obj) {
        fillExams(2);
    } else {
        fillExams(1);
    }
}

function fillExams(obj) {
    // function used to get and fill exams in the select dropdown
    var url = "/api/v1/wl_admin/customize_website/homepage?homepage_black_strip&fill_exams&level="+obj;
    $.getJSON(url, function(resp) {
        var html = "";
        $.each(resp.result.data, function(idx, dt) {
            html += `<option value="${dt[0]}">${dt[1]}</option>`
        });
        $('#select_exam').html(html);
        $('#select_exam').prop('selectedIndex', -1);
    });
    $('#current_level').val(obj);
}

function addExamCard() {
    // Basic form validity check
    var form_valid = true;
    $.each($('#step_2').find('form'), function(_, form) {
        if(!form.checkValidity()) {
            $(form).find(':submit').click();
            form_valid = false;
            generateAlert(false, "Required fields missing");
            return false;
        }
    });
    if (form_valid) {
        // add exam card with necessary details similar to the testseries homepage black details
        var level = $('#current_level').val();
        var exam_id = $(`#L${$('#current_level').val()}`).val();
        var url = `/api/v1/wl_admin/customize_website/homepage?homepage_black_strip&add_exam_card&level=${level}&exam_id=${exam_id}`;
        $.getJSON( url, function(resp) {
            if(resp.status) {
                generateAlert(true, "Exam Added");
                if(checkExistence(resp.result.data['url'])) {
                    addSingleExamCard(resp.result.data);
                    $('#saveBtn').fadeIn(500);
                    $('#resetBtn').fadeIn(500);
                } else {
                    generateAlert(false, 'Test Already added in the Black Strip');
                }
            } else {
                generateAlert(false, resp.msg);
            }
            $('#step_2').fadeOut(500, function() {
                $('#step_1').fadeIn(500);
            });
            $('#submitBtn').fadeOut(500);
            $('#buttonBack').fadeOut(500);
        });
    }
}

function saveFinalExams() {
    // Final save the added exams in the black strip to json
    if ( $('.slick-slide').length ==0 ) {
        $('#exam_card_count').val(-1);
    }
    if ( $('.slick-slide').length >= 7 || $('.slick-slide').length == 0  ) {
        var formData = new FormData($('#form_4')[0]);
        var url = "/api/v1/wl_admin/customize_website/homepage?homepage_black_strip&save_final_json";
        $.ajax({
            type: 'POST',
            url: url,
            data: formData,
            processData: false,
            contentType: false,
            cache: false,
            success: function () {
                generateAlert(true, "Succesfully Updated");
                $('#saveBtn').fadeOut(500);
                $('#resetBtn').fadeOut(500);
            },
            error: function (xhr, status, err) {
                generateAlert(false, "Somethinhg went wrong");
            }
        });
    } else {
        // Minimum 7 Exams required to save
        generateAlert(false, "Select Minimum 7 Exams to make it visible in Homepage");
    }
}

function deleteExamCard(obj) {
    if($('.slick-slide').length>1) {
        // delete exam card from DOM body and then make save button appear to save the made changes
        $(obj).parent().fadeOut(500);
        $(obj).parent().remove();
        EXAM_CARD_COUNT = $('#exam_card_count').val() - 1;
        $('#exam_card_count').val(EXAM_CARD_COUNT);
        $.each( $('.slick-slide'), function(idx, node) {
            // Updating the necessary id and name after deletion
            $(node).find('.url').attr("id", `${idx}_url`);
            $(node).find('.url').attr("name", `${idx}_url`);
            $(node).find('.name').attr("id", `${idx}_name`);
            $(node).find('.name').attr("name", `${idx}_name`);
            $(node).find('.tests_count').attr("id", `${idx}_tests_count`);
            $(node).find('.tests_count').attr("name", `${idx}_tests_count`);
        });
        $('#saveBtn').fadeIn(500);
        $('#resetBtn').fadeIn(500);
    } else {
        // If all the cards are deleted
        $('.slick_addition').removeClass('slick-initialized');
        $('.slick_addition').removeClass('slick-slider');
        $('.slick_addition').html('');
        emptyExamStripBody();
    }
}

function resetExamStrip() {
    // Load the cards from the json
    $('.card_01').parent().fadeIn(500);
    $('.slick_addition').removeClass('slick-initialized');
    $('.slick_addition').removeClass('slick-slider');
    $('.slick_addition').html('');
    var url = "/api/v1/wl_admin/customize_website/homepage?homepage_black_strip&get_data"
    $.getJSON(url, function(resp) {
        if(resp.status) {
            var url = "/static/json/homepage_black_strip/" + resp.result.data
            get_file_data(url);
            $('#saveBtn').fadeOut(500);
            $('#resetBtn').fadeOut(500);
        } else {
            emptyExamStripBody();
        }
    });
}

function get_file_data(obj) {
    $.ajax({
            type: 'GET',
            url: obj,
            processData: false,
            contentType: false,
            cache: false,
            success: function (json_data) {
                EXAM_CARD_COUNT = 0;
                if( json_data.length > 0 ) {
                    $.each(json_data, function(idx, dt) {
                        addSingleExamCard(dt);
                    });
                } else {
                    emptyExamStripBody();
                }
            },
            error: function (xhr, status, err) {
                generateAlert(false, "Somethinhg went wrong");
            }
    });
}

// ####################### UTILITY FUNCTIONS ###########################################

function enableEGCRadio() {
    // To enable the explicitly enable radio.
    $(`input[type="radio"][name=masthead_usm_so][value='0']`).prop("checked", true);
}

function usmSORadioChange(obj) {
    if(obj.value == '0') {
        // Add attribute to % dropdown
        $("#masthead_usm_cceg").prop('required',true);
    } else if(obj.value == '1') {
        /*
        1. Remove the required attribute to % dropdown
        2. Remove any selection from the dropdown
        */
        $('#masthead_usm_cceg').prop("selectedIndex", -1);
        $('#masthead_usm_cceg').removeAttr('required');
    }
}

function updatePercentDropdownOptions() {
    var html = "";
    $.each(PERCENT_DROPDOWN_VALUES, function(_, node) {
        html += `<option value=${node}>${node}</option>`;
    });
    $('#masthead_usm_cceg').html(html);
}

function getClosestPercentFromCurrentCount(current_count, total) {
    var curr_percent = (current_count/total)*100;
    // Get nearest % available from option list
    // This overcomes any approximation error, or when EG's constant value changes, and existing value of usm_cceg was calculated with previous one.
    var closest = PERCENT_DROPDOWN_VALUES.reduce(function(prev, curr) {
        return (Math.abs(curr - curr_percent) < Math.abs(prev - curr_percent) ? curr : prev);
    });
    return closest;
};

function preview_masthead_color () {
    var current_colors = $("#masthead_background").val().split('-');
    $("#color_preview").css('background', `linear-gradient(#${current_colors[0]}, #${current_colors[0]})`);
}

function buttonBackClick() {
    $('#step_2').fadeOut(500, function() {
        $('#step_1').fadeIn(500);
    });
    $('#submitBtn').fadeOut(500);
    $('#buttonBack').fadeOut(500);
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

function getTaxonomyLevels(level2=false) {
    var html = `
        <div class="btn-group mb-1 animated_long fadeIn">
            <div class="btn-group-vertical">
                <button class="btn btn-sm btn-danger" type="button" disabled>Level 0</button>
                <div class="btn btn-sm btn-light taxonomy_body " type="button">
                    <form>
                        <select id='L0' name='L0' onchange="Order(this.value, 'qs_L0');" required>
                        </select>
                        <input type="submit" style="display: none;">
                    </form>
                </div>
            </div>
        </div>
        <div class="btn-group mb-1 animated_long fadeIn">
            <div class="btn-group-vertical">
                <button class="btn btn-sm btn-danger" type="button" disabled>Level 1</button>
                <div class="btn btn-sm btn-light taxonomy_body" type="button">
                    <form>
                        <select id='L1' name='L1' onchange="Order(this.value, 'qs_L1');" required>
                        </select>
                        <input type="submit" style="display: none;">
                    </form>
                </div>
            </div>
        </div>
        `;
    if (level2) {
        html += `
        <div class="btn-group mb-1 animated_long fadeIn">
            <div class="btn-group-vertical">
                <button class="btn btn-sm btn-danger" type="button" disabled>Level 2</button>
                <div class="btn btn-sm btn-light taxonomy_body" type="button">
                    <form>
                        <select id='L2' name='L2' onchange="Order(this.value, 'qs_L2');" required>
                        </select>
                        <input type="submit" style="display: none;">
                    </form>
                </div>
            </div>
        </div>
            `;
    }
    html = `
        <!-- Taxonomy -->
        <div class="row justify-content-center">
            <div class="text-center">
                ${html}
            </div>
        </div>
        `;
    return html;
}

function emptyExamStripBody() {
    // Function used when the json is empty
    $('.slick_addition').removeClass('slick-initialized');
    $('.slick_addition').removeClass('slick-slider');
    var html = `
        <div class="text-center" style="margin-top: 67px;">
            <div>
                <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
            </div>
            <div class="text-muted">
                No Exams Added in Homepage Black Strip
            </div>
        </div>`;
    $('.heading_ES').fadeOut(500, function() {
        $('#step_1').fadeIn(500);
    });
    $('.slick_addition').html(html);
}

function addSingleExamCard(data) {
    // used for the purpose of element addition to the slick slider
        $('.heading_ES').fadeIn(500);
        if(EXAM_CARD_COUNT==0) {
            $('.slick_addition').html('');
        }
        if ( !$('.slick_addition').hasClass('slick-initialized') ) {
            $('.slick_addition').slick({
                slidesToShow: 8,
                slidesToScroll: 8,
                infinite: false
            });
        }
        var html = `
            <div>
                <span class="cross pull-right" id="${data['url']}" style="" onclick="deleteExamCard(this)">
                    <i class="nav-icon cui-circle-x" style="font-size: 1.2em;"></i>
                </span>
                <input class="url" style="display:none;" name="${EXAM_CARD_COUNT}_url" id="${EXAM_CARD_COUNT}_url">
                <input class="name" style="display:none;" name="${EXAM_CARD_COUNT}_name" id="${EXAM_CARD_COUNT}_name">
                <input class="tests_count" style="display:none;" name="${EXAM_CARD_COUNT}_tests_count" id="${EXAM_CARD_COUNT}_tests_count">
                <input class="image_url" style="display:none;" name="${EXAM_CARD_COUNT}_image_url" id="${EXAM_CARD_COUNT}_image_url">
                <a href="${data['url']}" target="_blank">
                    <h3>
                        ${data['name']}
                        <hr style="border-top: 1px solid #f18104; width:40%;margin-top: 2px;margin-bottom: -1px;">
                        <div style="font-size: 10px;">${data['tests_count']} Tests</div>
                    </h3>
                </a>
            </div>`;
        $('.slick_addition').slick('slickAdd', html);
        $(`#${EXAM_CARD_COUNT}_url`).val(data['url']);
        $(`#${EXAM_CARD_COUNT}_name`).val(data['name']);
        $(`#${EXAM_CARD_COUNT}_tests_count`).val(data['tests_count']);
        $(`#${EXAM_CARD_COUNT}_image_url`).val(data['image_url']);
        EXAM_CARD_COUNT = EXAM_CARD_COUNT + 1;
        $('#exam_card_count').val(EXAM_CARD_COUNT);
}

function checkExistence(obj) {
    // check for if the same exam exists while addition through select dropdown
    var flag = 0;
    $.each($('.slick_addition').find('a'), function(idx, vl) {
        if( $(vl).attr('href') == obj ) {
            flag = 1;
        }
    });
    if(flag == 0)
        return true;
    else if(flag==1)
        return false;
}