"use strict";
//###################
let DAILY_NEWS_DATA = {};
//###################

window.onload = init();
function init() {
    initializeDateRangePicker();
    listAllExistingDailyNews();
}

function listAllExistingDailyNews(page_id=1, show_after_update=true) {
    function generateRequestDS() {
        // Generate the datastructure that will be sent to the server as part of POST request of getting daily news for
        let request_ds = {};
        if($("#date_filter").val()) {
            let date_range = $("#date_filter").data('daterangepicker');
            request_ds["from_date"] = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
            request_ds["to_date"] = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
        }
        return request_ds;
    }
    
    let url = `/wl_admin/daily_news?action=get_daily_news`;
    let request_ds = generateRequestDS();
    request_ds['page'] = page_id;
    $.getJSON(url, request_ds, function (resp) {
        let info = resp.result.data['info'];
        if (page_id == 1) {
            initializeClientPreference(resp.result.data['preference']);
        }
        DAILY_NEWS_DATA = info;
        let html_table ="";
        if (info.length) {
            html_table = generateL2DescTableHTML(DAILY_NEWS_DATA);
        } else {
            noDataAction();
        }
        if (show_after_update) {
            $('#card_1').fadeIn(500);
            $('#existing_daily_news_desc').html(html_table);
            updatePaginationFooter(page_id, resp.result.data['count']);
        }
    });
    window.scrollTo(0, 0);
}

function localDatetimeString(date) {
    /*
    Generate a user friendly, readable & local time from a string version of standard timestamp

    Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    be omitted.
    */
    date = (date.split('.')[0].replace(/\-/g, ' ') + " UTC");
    let options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function generateL2DescTableHTML(filter_data) {
    let html = "";
    let current_page = 1;
    $.each(filter_data, function (index, data) {
        html += `
            <tr id="current_news_row_${data[0]}">
                <td class="align-middle">${current_page}</td>
                <td class="align-middle" >${data[1]}</td>
                <td class="align-middle" >${localDatetimeString(data[4])}</td>
                <td class="align-middle">
                    <button class="btn btn-sm btn-warning" type="button" onclick="prepareInnerEditingCard('${index}')">Edit</button>
                    <button class="btn btn-sm btn-danger m-1" type="button" onclick="deleteSlide(${data[0]});"><i class="fa fa-trash"></i></button>
                </td>
            </tr>`;
        current_page = current_page + 1;
    });
    html = `
        <table class="table table-smtable-responsive-sm table-bordered mb-0 text-center">
            <thead class="thead-light">
                <tr>
                    <th class="align-middle">#</th>
                    <th class="align-middle">Title</th>
                    <th class="align-middle">Date Created</th>
                    <th class="align-middle">Action</th>
                </tr>
            </thead>
            <tbody>${html}</tbody>
        </table>`;
    return html;    
} 

function initializeDateRangePicker() {
    // Convert input object to daterangepicker object allowing to pick date range graphically
    $('#date_filter').daterangepicker({
        startDate: moment().subtract(29, 'days'),
        endDate: moment(),
        ranges: {
           'Today': [moment(), moment()],
           'Yesterday': [moment().subtract(1, 'days'), moment().subtract(1, 'days')],
           'Last Week': [moment().subtract(1, 'week').startOf('week'), moment().subtract(1, 'week').endOf('week')],
           'Last Month': [moment().subtract(1, 'month').startOf('month'), moment().subtract(1, 'month').endOf('month')],
           'Last 7 days': [moment().subtract(6, 'days'), moment()],
           'Last 30 days': [moment().subtract(29, 'days'), moment()],
           'This Month': [moment().startOf('month'), moment().endOf('month')],
           'This Year': [moment().startOf('year'), moment().endOf('year')],
        },
        opens: 'right',                     // Date range picker will appear left side of the element it is attached to
        locale: {
            "format": "MMMM D, YYYY",       // User friendly format to be used throughout
        },
        linkedCalendars: false              // Calendar for start date and end date will be independent from each other. i.e., change in date of one calendar does not affect other
    });

    // Add tabs menus for all available languages to gennerate daily news
    if ($("#add_topic").length) {
        $("#add_topic").show();
    }
    else {
        let html = `<div id="add_topic" class="edit_topics"></div>`;
        $('#add_daily_news').append(html);
    }
}

function updatePaginationFooter(page_id, data_count) {
    if(data_count == 0) {
        noDataAction();
        $('.pagination_footer').hide();             // Hide pagination footer
        return;
    }

    let no_of_pages = Math.ceil(data_count / 20);
    if(no_of_pages == 1) {
        $('.pagination_footer').hide();             // If there is only one page data then don't show pagination
        return;
    }

    let html_footer = "";
    let pages_with_pagination = getPaginationArrayWithDots(page_id, no_of_pages);
    $.each(pages_with_pagination, function(_, data) {
        if(isNaN(data)) {
            html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
        } else {
            html_footer += `
                <li onclick="listAllExistingDailyNews(${data});" class="page-item ${page_id == data ? 'active' : ''}">
                    <a class="page-link">${data}</a>
                </li>`;
        }
    });
    html_footer = `
        <nav aria-label="..." style="float: inline-end; margin-top:10px;">
            <ul class="pagination flex-wrap">
                ${html_footer}
            </ul>
        </nav>`;
    $('.pagination_footer').html(html_footer);
    $('.pagination_footer').fadeIn(500);
}

function prepareInnerEditingCard(index) {
    // This function can be used for Editing existing Daily News as well when new one is getting created
    // #########################################################################
    $('#card_1').hide();
    $('#gen_daily_news').fadeIn(1000);
    let page_data = DAILY_NEWS_DATA[index];
    $('#gen_daily_news').show();
    addSlide(page_data);
}

function createNewDailyNews() {
    $('#card_1').hide();
    $('#gen_daily_news').fadeIn(1000);
    addSlide();
}

function setClientPreference() {
    if(confirm("Confirm ?")) {
        let data = {"preference": $('input[name=preference]:radio:checked').val()};
        let url = `/wl_admin/daily_news?action=set_daily_news_preference`;    
        $.post(url, data).done((response) => {
            if (response.status) {
                generateAlert(true, "Preference Saved Successfully");
            } else {
                generateAlert(false, response.msg);
            }
        }).fail(() => {
            generateAlert(false, "Somethinhg Went Wrong");
        });
    }
}

function initializeClientPreference(preference) {
    if (preference != null) {
        if (preference === '0') {
            $('input[name=preference]')[0].checked=true;
        } else if (preference === '1') {
            $('input[name=preference]')[1].checked=true;
        } else {
            $('input[name=preference]')[2].checked=true;
        }
    } else {
        $('input[name=preference]')[0].checked=true;
    }
}

function imageChangeHandlerButtonClick(btn_obj) {
    // When the button to change image is clicked
    $(btn_obj).fadeOut(200);
    $(btn_obj).parent().find('input').fadeIn(1500);
}

function imageChangeHandlerImageFileChoosen(input_obj) {
    // When image file has been choosen locally by client
    $(input_obj).fadeOut(200);
    $('#news_thumbnail').fadeIn(200);
    $(input_obj).parent().find('button').fadeIn(1500);
}

function showAddedImage(input) {
    let file;
    if (file = input.files[0]) {
        let reader = new FileReader();
        reader.onload = function(e) {
            $('#news_thumbnail img').attr('src', e.target.result);
            imageChangeHandlerImageFileChoosen(input);
        }
        reader.readAsDataURL(file);
    }
}

function addSlide(content_data=null) {
    let html = `
        <div>
            <div class="form-group row mt-2">
                <label class="col-md-3 col-form-label">Topic Title <sup class="red">*</sup></label>
                <div class="col-md-9">
                    <input class="form-control daily_news_title" type="text" name="news_title" id="news_title" required />
                </div>
            </div>
            <div class="form-group row">
                <label class="col-md-3 col-form-label" style="display: inline;">Topic Description <sup class="red">*</sup></label>
                <div class="col-md-9">
                    <textarea class="daily_news_desc" id="news_desc" name="news_desc" style="width: 100%; height: 100px; resize:none;" onpaste="removeInlineCssFromTextOnPasteEvent(event)" required></textarea>
                </div>
            </div>
            <div class="form-group row">
                <label class="col-md-3 col-form-label" style="display: inline;">News Thumbnail Image <sup class="optional">optional</sup></label>
                <div class="col-md-6" style="align-self: center;">
                    <div class="col-md-12">
                        <button class="btn btn-sm btn-warning" type="button" onclick="imageChangeHandlerButtonClick(this);">Click to choose image</button>
                        <input type="file" name="news_thumbnail" style="display: none;" onchange="showAddedImage(this);" accept="image/jpeg, image/png" />
                    </div>
                    <div id="news_thumbnail" class="col-md-12 card" style="margin-top: 20px; display: none;">
                        <img class="img-responsive" style="max-height: 20em !important;" src="" />
                    </div>
                </div>
            </div>
        </div>`;
    $("#add_topic").append(html);
    if(content_data) {
        $(".edit_topics").hide();
        $("#add_topic").show();
        $(".tab_button").each(function(_, val) {
            $(`#${$(val)[0].id}`).css("background-color", "gainsboro");
        });
        $("#tab").css("background-color", "#808080");
        $(`input[name="news_id"]`).val(content_data[0]);                      // update daily news title input box with topic title
        $(`input[name="news_thumbnail_url"]`).val(content_data[3]);                      // update daily news title input box with topic title
        $('#news_thumbnail img').attr('src', content_data[3]);
        $('#news_thumbnail').show();
        $(`#news_title`).val(content_data[1]);                      // update daily news title input box with topic title
        $(`#news_desc`).val(content_data[2]);      // update daily news topic desc input box with topic desc
    } else {
        $(`input[name="news_id"]`).val("");
        $(`input[name="news_thumbnail_url"]`).val("");
        $('#news_thumbnail').hide();
        $(`#news_title`).val("");
        $(`#news_desc`).val("");
    }
}

function showField(id) {
    $(".tab_button").each(function(_, val) {
        $(`#${$(val)[0].id}`).css("background-color", "gainsboro");
    });
    $("#tab").css("background-color", "#808080");
    $(".edit_topics").hide();
    if ($("#add_topic").length) {
        $("#add_topic").show();
    }
}

function dataSubmit() {
    // Fill basic form elements
    let formData = new FormData($('#add_daily_news_form')[0]);

    if (!$(`#news_title`).val() || !$(`#news_desc`).val()) {
        return generateAlert(false, "Please Fill Title and Description Before Submission"); 
    }
    // Submit data
    let url = `/wl_admin/daily_news`;    
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function (resp) {
            // Generate Alert
            if(resp.status) {
                location.reload();
                generateAlert(true, "Saved Successfully");
            } else {
                generateAlert(false, resp.msg);
            }
            $("#submit_button").prop("disabled", false);
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Something Went Wrong");
        }
    });
    $('#submitModal').modal('hide');
}

function noDataAction() {
    let html = `
            <div class="text-center">
                <div>
                    <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                </div>
                <div class="text-muted">No Daily News Available</div>
            </div>`;
    $(`#existing_daily_news_desc`).html(html);
}

function showHideCrossBtn(el) {
    let card_id = $(el).closest('.callout')[0].id;
    if($(`#${card_id} input[name="date_filter"]`).val().trim() == '') {
        $(`#${card_id} .cross`).fadeOut(400);
    } else {
        $(`#${card_id} .cross`).fadeIn(400);
    }
}

function resetFilter(el) {
    let card_id = $(el).closest('.callout')[0].id;
    $(`#${card_id} input[name="date_filter"]`).val('');
    $(`#${card_id} .cross`).fadeOut(400);
    applyFilter();
}

function applyFilter() {
    listAllExistingDailyNews(); 
}


// ################################################### UTILITIES ##################################################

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

function deleteSlide(id) {
    if(confirm('Do you want to delete?')) {
        $(`#current_news_row_${id}`).remove();
        let data = {"news_id" : id};
        let url = `/wl_admin/daily_news?action=delete_news`;    
        $.post(url, data).done((response) => {
            if (response.status) {
                generateAlert(true, "Deleted Successfully");
            } else {
                generateAlert(false, response.msg);
            }
        }).fail(() => {
            generateAlert(false, "Somethinhg Went Wrong");
        });
    } 
}

function buttonBackClick() {
    $('.edit_topics').html('');            // Empty the meta editing layout
    $('#gen_daily_news').hide();          // Hide the card container of editing layout
    $('#card_1').fadeIn(1000);            // Show the card listing all daily news
}

function generateAlert(status, msg) {
    $('.egAlertTop div').removeClass('alert-success').removeClass('alert-danger');
    $('.egAlertTop div').addClass(status ? 'alert-success' : 'alert-danger');
    $('.egAlertTop div strong').html(msg);
    $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
}

function removeInlineCssFromTextOnPasteEvent(el) {
    // Text editor will be enabled when 'toggle to editor' will be clicked
    let pasted_text = el.clipboardData.getData('text');
    // clean pasted_text from inline styling and make table-responsive by calling 'cleanHtmlAndMakeTableResponsive()' which is defined in tinymce_init.js
    let style_issue_cleaned = cleanHtmlAndMakeTableResponsive(pasted_text);
    document.execCommand('insertText', false, style_issue_cleaned);
    el.preventDefault();
}
