"use strict";
//###################
var GEN_CURRENT_AFFAIR_LANGS = ["1", "2"];   // Language codes for genenrate current affairs in different languages
var CURRENT_AFFAIRS_DATA = {};
const ISARABIC = getCookie('lang') === '15';
//###################

window.onload = init();
function init() {
    initializeDateRangePicker();
    addLanguage();
    listAllExistingCurrentAffairs();
}

function listAllExistingCurrentAffairs(page_id=1, show_after_update=true) {
    function generateRequestDS() {
        // Generate the datastructure that will be sent to the server as part of POST request of getting current_affairs for
        let request_ds = {};
        if($("#date_filter").val()) {
            let date_range = $("#date_filter").data('daterangepicker');
            request_ds["from_date"] = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
            request_ds["to_date"] = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
        }
        return request_ds;
    }
    
    var url = `/api/v1/wl_admin/ajax_current_affairs?action=get_current_affairs`;
    let request_ds = generateRequestDS();
    request_ds['page'] = page_id;
    $.getJSON(url, request_ds, function (resp) {
        let data_for_table = resp.result.data;
        let info = data_for_table['info'];
        let client_preference = data_for_table['current_affair_preference'];
        initializeClientPreference(client_preference);
        for (let idx in info) CURRENT_AFFAIRS_DATA[info[idx][2]] = info[idx][1];
        let html_table ="";
        if (info.length) {
            html_table = generateL2DescTableHTML(info, page_id)
        }else {
            noDataAction();
        }
        if(show_after_update){
        $('#card_1').fadeIn(500);
        $('#existing_current_affairs_desc').html(html_table);
        updatePaginationFooter(page_id, data_for_table['count']);
        }
    });
    window.scrollTo(0, 0);
}
    function generateL2DescTableHTML(filter_data, current_page) {
        let html = "";
        $.each(filter_data, function (idx, info_data) {
            let target_date = (info_data[3].split("-")).join('');
            let current_affairs_title = "";
            if(info_data[0]) {
                for (let key in info_data[0] ) {
                    if (GEN_CURRENT_AFFAIR_LANGS.includes(key) && info_data[0][key]) {
                        current_affairs_title = info_data[0][key]
                        break;
                    }
                }
            }
            html += `
                <tr id="current_affairs_row_${info_data[2]}">
                    <td class="align-middle">${idx+1 + (current_page - 1) * 20}</td>
                    <td class="align-middle" id="current_affairs_title_${info_data[2]}">${current_affairs_title}</td>
                    <td class="align-middle">
                        <button class="btn btn-sm btn-warning" type="button" id="edit_info_${info_data[2]}" onclick="prepareInnerEditingCard(${info_data[2]}, ${target_date}, true)">Edit</button>
                        <button class="btn btn-sm btn-danger m-1" type="button" onclick="deleteCurrentAffair(${info_data[2]})">
                            <i class="fa fa-trash"></i>
                        </button>
                    </td>
                </tr>`;
        });
        html = `
            <table class="table table-smtable-responsive-sm table-bordered mb-0 text-center">
                <thead class="thead-light">
                    <tr>
                        <th class="align-middle">#</th>
                        <th class="align-middle">Title</th>
                        <th class="align-middle">Action</th>
                    </tr>
                </thead>
                <tbody>${html}</tbody>
            </table>`;
        return html;    
    } 

function deleteCurrentAffair(current_affair_id) {
    if(confirm('Do you want to delete?')) {
        let data = {"current_affair_id" : current_affair_id};
        let url = `/api/v1/wl_admin/ajax_current_affairs?action=delete_current_affair`;    
        $.post(url, data).done((response) => {
            if (response.status) {
                generateAlert(true, "Deleted Successfully");
                $(`#current_affairs_row_${current_affair_id}`).remove();
            } else {
                generateAlert(false, response.msg);
            }
        }).fail(() => {
            generateAlert(false, "Somethinhg Went Wrong");
        });
    }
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
}

function updatePaginationFooter(page_id, data_count) {
    if(data_count == 0) {
        noDataAction();
        $('.pagination_footer').hide();             // Hide pagination footer
        return;
    }

    var no_of_pages = Math.ceil(data_count / 20);
    if(no_of_pages == 1) {
        $('.pagination_footer').hide();             // If there is only one page data then don't show pagination
        return;
    }

    var html_footer = "";
    var pages_with_pagination = getPaginationArrayWithDots(page_id, no_of_pages);
    $.each(pages_with_pagination, function(_, data){
        if(isNaN(data)) {
            html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
        } else {
            html_footer += `
                <li onclick="listAllExistingCurrentAffairs(${data});" class="page-item ${page_id == data ? 'active' : ''}">
                    <a class="page-link">${data}</a>
                </li>`;
        }

    });
    html_footer = `
        <nav aria-label="..." style="float: ${ISARABIC ? 'left' : 'right'}; margin-top:10px;">
            <ul class="pagination flex-wrap">
                ${html_footer}
            </ul>
        </nav>`;
    $('.pagination_footer').html(html_footer);
    $('.pagination_footer').fadeIn(500);
}

function prepareInnerEditingCard(current_affairs_id, target_date, getting_edited) {
    // This function can be used for Editing existing Current Affairs as well when new one is getting created
    // This behaviour change gets decided by varibale `getting_edited`.
    // This design allows the logic to be kept in one place rather than getting spread out across the page.
    // #########################################################################
    $('#card_1').hide();
    $('#gen_current_affairs').fadeIn(1000);
    if (getting_edited) {
        let page_data = CURRENT_AFFAIRS_DATA[current_affairs_id]
        let target_date1 = target_date.toString()
        $("#target_date").datepicker({ dateFormat: 'dd-mm-yy'}).datepicker("setDate", new Date([target_date1.substring(0, 4), target_date1.substring(4, 6), target_date1.substring(6)]));
        $('#gen_current_affairs').show();
        // Update pagedata
        let max_slides = 0;
        for (let key in page_data) {
            let desc_data = JSON.parse(page_data[key]);
            // Add field
            if (desc_data) {
                max_slides = desc_data.length;
                break;
            }
            
        }
        for (let idx=0; idx<max_slides; idx++) {
            let content_data = {};
            for (let key in page_data) {
                let desc_data = JSON.parse(page_data[key]);
                content_data[key] = desc_data ? desc_data[idx] : "";
            }
            addSlide(content_data);
        }
    }
}

function createNewCurrentAffairs() {
    $('#card_1').hide();
    $('#gen_current_affairs').fadeIn(1000);
    $("#target_date").datepicker({ dateFormat: 'dd-mm-yy'}).datepicker("setDate", new Date());    
}

function setClientPreference(elem) {
    if(confirm("Confirm ?")) {
        let data = {"preference": elem.value};
        let url = `/api/v1/wl_admin/ajax_current_affairs?action=set_current_affair_preference`;   
        $.post(url, data).done((response) => {
            if (response.status) {
                generateAlert(true, "Preference Saved successfully");
            }
            else {
                generateAlert(false, response.msg);
            }
        }).fail(() => {
            generateAlert(false, "Somethinhg went wrong");
        });
    }
}

function initializeClientPreference(preference) {
    let option = preference ? preference : 0;
    $(`#preference${option}`)[0].checked = true;
}

function addSlide(content_data=null) {
    // Function to add single slide in the page data card.
    // Additionally if data is passed, it will fill the form elements with it and lazy initialize the tinymce editor i.e., editor will be initialized when the textarea will be in viewport.
    let slide_id = getNewSlideID();
    for (let idx in GEN_CURRENT_AFFAIR_LANGS) {
        let lang_code = GEN_CURRENT_AFFAIR_LANGS[idx];
        var html = `
            <div class="callout callout-info b-t-1 b-r-1 b-b-1">
                <span class="close" id=delete_slide_${slide_id}_${lang_code} onclick="deleteSlide(this.id);" style="color:red; float: ${ISARABIC ? 'left' : 'right'};">x</span>
                <div class="form-group row mt-2">
                    <label class="col-md-3 col-form-label">Topic Title <sup class="red">*</sup></label>
                    <div class="col-md-9">
                        <input class="form-control current_affairs_title" type="text" name="topic_title_${slide_id}_${lang_code}" id="topic_title_${slide_id}_${lang_code}" required>
                    </div>
                </div>
                <div class="form-group row">
                    <label class="col-md-3 col-form-label" style="display: inline;">Topic Description <sup class="red">*</sup></label>
                    <div class="col-md-9">
                        <textarea class="current_affairs_desc" id="current_affairs_desc_${slide_id}_${lang_code}" name="current_affairs_desc_${slide_id}_${lang_code}" style="width: 100%; height: 100px; resize:none;" onpaste="removeInlineCssFromTextOnPasteEvent(event)" required></textarea>
                    </div>
                </div>
            </div>`;

            $("#add_topic_" + lang_code).append(html);        
            if(content_data) {
                if (content_data[lang_code]){
                    $(".edit_topics").hide();
                    $("#add_topic_" + lang_code).show();
                    $(".tab_button").each(function(_, val) {
                        $(`#${$(val)[0].id}`).css("background-color", "gainsboro");
                    });
                    $("#tab_" + lang_code).css("background-color", "#808080");
                    let parsed_data = new DOMParser().parseFromString(content_data[lang_code], 'text/html');
                    $(`#topic_title_${slide_id}_${lang_code}`).val(parsed_data.querySelector('strong') ? parsed_data.querySelector('strong').textContent: "");                      // update current affairs topic title input box with topic title
                    $(`#current_affairs_desc_${slide_id}_${lang_code}`).html(parsed_data ?  content_data[lang_code].substring(content_data[lang_code].indexOf('</strong>') + 9) : "");      // update current affairs topic desc input box with topic desc
                }
                else {
                    $(`#topic_title_${slide_id}_${lang_code}`).parent().parent().parent().remove();
                }
            }
            else {
                // Check which tab visible currently and then check that tab with color
                $(".edit_topics").hide();
                if ($("#add_topic_" + GEN_CURRENT_AFFAIR_LANGS[0]).length) {
                    $("#add_topic_" + GEN_CURRENT_AFFAIR_LANGS[0]).show();
                    $(".tab_button").each(function(_, val) {
                        $(`#${$(val)[0].id}`).css("background-color", "gainsboro");
                    });
                    $("#tab_" + GEN_CURRENT_AFFAIR_LANGS[0]).css("background-color", "#808080");
                }
            }
            $(window).scroll();                                                                                             // trigger scroll event to initialize tinymce-editor
        }
}


function addLanguage() {
    // Add tabs menus for all available languages to gennerate current affairs
    $.getJSON("../../../static/json/languages_map.json", function (langs_map) {
        for (let idx in GEN_CURRENT_AFFAIR_LANGS) {
            let lang_code = GEN_CURRENT_AFFAIR_LANGS[idx];
            $(".edit_topics").hide();
            if ($("#add_topic_" + lang_code).length) {
                $("#add_topic_" + lang_code).show();
            }
            else {
                let html = `
                    <div id="add_topic_${lang_code}" class="edit_topics"></div>`;
                $('#add_current_affairs').append(html);
            }
        }
    });
}

function showField(id) {
    let lang_code  = id.split("_")[1];
    $(".tab_button").each(function(_, val) {
        $(`#${$(val)[0].id}`).css("background-color", "gainsboro");
    });
    $("#tab_" + lang_code).css("background-color", "#808080");
    $(".edit_topics").hide();
    if ($("#add_topic_" + lang_code).length) {
        $("#add_topic_" + lang_code).show();

    }
}

function dataSubmit() {
    // Submit data of currrent affairs
    $("#back_button").prop("disabled", true)
    $("#submit_button").prop("disabled", true)
    // Fill basic form elements
    let formData = new FormData();
    let target_date = $.datepicker.formatDate('yy-mm-dd', $("#target_date").datepicker("getDate"));
    formData.append("target_date", target_date);
    let content_data = {};
    // exrtract languages data with langs code
    $('.edit_topics').each(function(_, val) {
        var id = $(val)[0].id;
        let desc_data = [];
        let topic_title = [];
        let add_lang_input_data = false;
        $(`#${id} .current_affairs_title`).each(function(_, t_val) {
            (t_val) ? topic_title.push($('#' + $(t_val)[0].id).val()) : topic_title.push("");
        });
        $(`#${id} .current_affairs_desc`).each(function(_, d_val) {
            if (topic_title[_]){
                add_lang_input_data = true;
                desc_data.push(`<strong>${topic_title[_]}</strong>` + $('#' + $(d_val)[0].id).val());
            }
            else {
                desc_data.push("");
            }
        });
        if(add_lang_input_data) {
            content_data[id.split("_")[2]] = {};
            content_data[id.split("_")[2]]['desc'] = desc_data;
            if (parseInt(id.split("_")[2]) == 1) {
                content_data[id.split("_")[2]]['title'] = "Current Affairs Daily Digest -  " + (new Date(target_date).toLocaleString('en', { month: 'long', day: '2-digit', year: 'numeric' }).replace(",", ""));
            }
            else if (parseInt(id.split("_")[2]) == 2) {
                content_data[id.split("_")[2]]['title'] = "सामयिकी डेली संग्रह -  " + (new Date(target_date).toLocaleString('en', { month: 'long', day: '2-digit', year: 'numeric' }).replace(",", ""));
            }
        }
    });

    let added_content_keys = Object.keys(content_data)
    if (added_content_keys.length == 0) {
        $("#back_button").prop("disabled", false);
        $("#submit_button").prop("disabled", false);
        return generateAlert(false, "Please fill the data before submit"); 
    }
    else {
        for (let idx in GEN_CURRENT_AFFAIR_LANGS) {
            if (!added_content_keys.includes(GEN_CURRENT_AFFAIR_LANGS[idx])) {
                content_data[GEN_CURRENT_AFFAIR_LANGS[idx]] = {}
                content_data[GEN_CURRENT_AFFAIR_LANGS[idx]]['title'] = null;
                content_data[GEN_CURRENT_AFFAIR_LANGS[idx]]['desc'] = null;
            }
        }
    }
    formData.append("content", JSON.stringify(content_data));
    // Submit data
    var url = `/api/v1/wl_admin/ajax_current_affairs`;    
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
                generateAlert(true, "Saved successfully");
                location.reload();
            } else {
                generateAlert(false, resp.msg);
            }
            // If page_edit is happening & new current affairs was added, existing customization list needs to be updated
            listAllExistingCurrentAffairs(1, false);
            $("#back_button").prop("disabled", false)
            $("#submit_button").prop("disabled", false)
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Somethinhg went wrong");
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
                <div class="text-muted">No Current Affairs Available</div>
            </div>`;
    $(`#existing_current_affairs_desc`).html(html);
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
    listAllExistingCurrentAffairs(); 
}

// Make filter form enter button to prevent default submit and choose get
$('form').on('keypress', function(e) {
    let keyCode = e.keyCode || e.which;
    if (keyCode === 13) {
        applyFilter(this);    
        e.preventDefault();         // Prevent default behaviour
        return false;               // Prevent default behaviour
    }
});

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
    // Delete either a slide in meta or page layout
    let sid = id.split("_")[2]
    for (let idx in GEN_CURRENT_AFFAIR_LANGS) {
        $("#delete_slide_" + sid + "_" + GEN_CURRENT_AFFAIR_LANGS[idx]).parent().remove();
    }
}
function getNewSlideID() {
    // Retrun a unique id for meta and page layout
    function getRandomInt(min=1, max=100000) {
        min = Math.ceil(min);
        max = Math.floor(max);
        return Math.floor(Math.random() * (max - min)) + min; //The maximum is exclusive and the minimum is inclusive
    }
    return Date.now()+getRandomInt();
}

function buttonBackClick() {
    tinymce.remove();
    $('.edit_topics').html('');            // Empty the meta editing layout
    $('#gen_current_affairs').hide();                        // Hide the card container of editing layout
    $('#card_1').fadeIn(1000);                  // Show the card listing all current_affairs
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

$(window).on('scroll',function(){ 
    function isInViewPort(el) {
        const scroll = window.scrollY || window.pageYOffset
        const boundsTop = el.getBoundingClientRect().top + scroll
        const viewport = {
            top: scroll,
            bottom: scroll + window.innerHeight,
        }
        const bounds = {
            top: boundsTop,
            bottom: boundsTop + el.clientHeight,
        }
        return ( bounds.bottom >= viewport.top && bounds.bottom <= viewport.bottom ) || ( bounds.top <= viewport.bottom && bounds.top >= viewport.top );
    }

    $('.current_affairs_desc').each(function(_, val) {
        var exam_id = $(val)[0].id;
        if(isInViewPort(val) && !(exam_id in tinymce.editors)) {
            // initialize textarea with tinymce if it is in viewport and not already initialized
            initializeTinyMCE(exam_id);
            if (ISARABIC) {
                setTimeout(() => {
                    $('iframe').each(function () {
                        $('.tox-editor-container').css({ 'direction': 'rtl' });
                    });
                }, 100);
            }
        }
    });
});

function removeInlineCssFromTextOnPasteEvent(el) {
    // Remove inline css from text-editor when paste event occur on text-editor. 
    // Text editor will be enabled when 'toggle to editor' will be clicked
    var pasted_text = el.clipboardData.getData('text');
    // clean pasted_text from inline styling and make table-responsive by calling 'cleanHtmlAndMakeTableResponsive()' which is defined in tinymce_init.js
    var style_issue_cleaned = cleanHtmlAndMakeTableResponsive(pasted_text);
    document.execCommand('insertText', false, style_issue_cleaned);
    el.preventDefault();
}
