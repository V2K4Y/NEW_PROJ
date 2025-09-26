"use strict";

const CONST_SEC = 1000;
const CONST_MIN = CONST_SEC*60;
const CONST_HOUR = CONST_MIN*60;
const CONST_DAY = CONST_HOUR*24;
const CONST_MONTH = CONST_DAY*30;

var NAME_SEPARATORS = ` &nbsp;<i class="icons cui-chevron-right"></i>&nbsp; `;   // Separators used for separating level names to show L0 to L2 exams
var SEARCH_CONFIGURATION_CHANGED = false;                                        // This flag will make sure pagination should not occur if any search field gets changed
var SEARCH_FIELDS = ['extra_filter_option', 'extra_filter_user_email', 'test_visibility', 'exam_name', 'L0', 'L1', 'L2'];

var LANG_MAP = {}                                                                // Store language name mapped by language id
var TEST_DATA = null;                                                            // Store Test data fron the ajax call.
var CURRENT_L5_QC = null;
let DOWNLOAD_DUPLICATE_QUE_DATA = null;                                          // Store duplicate Question csv data to download
let CLIENT_ID = $('#client_id').text();

window.onload = init();

function init() {
    var tst = getUrlArgument("tst");
    if(tst && (Date.now() - parseInt(tst)) <= 5000 ) {
        // If redirected from 'dynamic test creation'
        if(!getUrlArgument("msg")) return;
        var msg = atob(getUrlArgument("msg"));
        generateAlert(true, msg, 10000);
        // Select `In Review` in 'test_visibility' dropdown to show only test which are pending for review
        $('#test_visibility').val('in_review');
    }
    if (WHITELABEL_PRIVILEDGE_CLIENT) {
        $('#test_visibility').append('<option value="imported">Imported</option>');
    }

    let video_tutorial_html = `
        <div class="icon_margin_md ${WHITELABEL_PRIVILEDGE_CLIENT ? 'ml-2' : ''}" style="${WHITELABEL_PRIVILEDGE_CLIENT ? '' : `float: ${getCookie('lang') === '15' ? 'left' : 'right'};`}">
            <span id="help_video_button" style="cursor:pointer;" title="Status Update Of Test and Price Video Tutorial" class="border-0 text-decoration-none" data-toggle="modal" data-target="#teaser_modal">
                <img src="/static/images/video_help.png" alt="teaser_gif" style="height: 35px;"/>
            </span>
        </div>`;
    if (WHITELABEL_PRIVILEDGE_CLIENT) {
        $('#video_icon_col').append(video_tutorial_html);
    } else {
        $('#label_block').parent().addClass('col-6');
        $('.qp_qc_qa_checkbox').parent().addClass('col-6');
        $('.qp_qc_qa_checkbox:first-child').before(video_tutorial_html);
    }
    initializeDateRangePicker();
    populateLevel('L0');
    updateTestsTable();
}

function updateTestsTable(page_id=1) {
    if(SEARCH_CONFIGURATION_CHANGED) {
        generateAlert(false, 'Search fields may have changed, please apply changes or reset all fields');
        return;
    }

    // ##################### PROMISES RELEVANT TO CURRENT FUNCTION ###########################
    function getTestDetailsPromise(page_id) {
        // Promise to obtain table data for tests on given "page_id" via API call
        var url = '/wl_admin/content/all_test?action=get_table_data_l5_tests';
        var request_ds = generateRequestDS();
        request_ds['page'] = page_id;
    
        var promise = new Promise(resolve => {
            $.get(url, request_ds, function(resp) {
                if(resp.status) {
                    TEST_DATA = resp.result.data;
                    resolve();
                } else {
                    generateAlert(false, resp.msg);
                }
            });
        });
        return promise;
    }
    function updateGlobalLangMapPromise() {
        // Promise to obtain languages_map via API call
        var promise = new Promise(resolve => {
            $.getJSON('/static/json/languages_map.json', function(json_data) {
                for(var key in json_data) {
                    LANG_MAP[key] = [json_data[key]['symbol'], json_data[key]['fullname']];
                }
                resolve();
            });
        });
        return promise;
    }
    // #######################################################################################

    var pending_promises = [getTestDetailsPromise(page_id)];
    if(Object.keys(LANG_MAP).length == 0) {
        // Update "LANG_MAP" variable if not already updated, queue its promise
        pending_promises.push(updateGlobalLangMapPromise());
    }

    Promise.all(pending_promises).then(function() {
        // Remove previous element of total questions display.
        $('.card-header .que_total').remove();
        if(TEST_DATA['paged_results'].length) {
            // Update total questions for checkbox filters
            let checkbox = $('.card-header input[type=checkbox]:checked');
            if (checkbox.length) {
                    checkbox.parent().parent().parent().append(`<div class="que_total" style="position:relative; text-align:center;"><b>Total Questions: </b>${TEST_DATA['total_question_count']}</div>`);
            }
            // Draw paginated data on table
            var html_table = generateTableHTML(TEST_DATA['paged_results'], TEST_DATA['total_affected_question']);
            // Update pagination numbers with correct URLs
            var html_footer = "";
            var no_of_pages = Math.ceil(TEST_DATA['count'] / 50);
            if(no_of_pages > 1) {
                // Show pagination only if no of pages is more than 1
                var pages_with_pagination = getPaginationArrayWithDots(page_id, no_of_pages);
                $.each(pages_with_pagination, function(_, data){
                    if(isNaN(data)) {
                        html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                    } else {
                        html_footer += `
                            <li onclick="updateTestsTable(${data});" class="page-item ${(page_id == data) ? 'active' : ''}">
                                <a class="page-link">${data}</a>
                            </li>`;
                    }
                });
                html_footer = `
                    <nav aria-label="..." style="float: inline-end;">
                        <ul class="pagination flex-wrap">
                            ${html_footer}
                        </ul>
                    </nav>`;
            }
            let last_updated_date = getTimeDifferenceFromCurrentTime(TEST_DATA['qc_last_update']);
            let minimun_qc_review_pass_percentage = TEST_DATA['minimun_qc_review_pass_percentage'];
            let minimun_qa_failed_question_count = TEST_DATA['minimun_qa_failed_question_count'];
            $('#qa_fail_div').attr('title', `Minimun QA failed question count is ${minimun_qa_failed_question_count}`);
            if (WHITELABEL_PRIVILEDGE_CLIENT) {
                $('#qc_qcr_last_updated').html(`(QC & QCR last updated ${last_updated_date} ago)`);
                $(".qp_qc_qa_checkbox").show();
            } else {
                $('#extra_filter_option').children('option[value="qp_pass_perform"], option[value="qp_fail_perform"], option[value="qc_pass_perform"], option[value="qa_pass_perform"], option[value="qa_fail_perform"]').remove();
            }
            $('#qa_pass_percent_html').html(`Show >= ${minimun_qc_review_pass_percentage}% QA Passed Test(s)`);
            $('#qa_pass_percent').val(minimun_qc_review_pass_percentage);
            $('#table_data').html(html_table);                                                                 // Update table
            $("#card_test_details .card-footer").html(html_footer);                                            // Update footer
            // Initialize each select dropdown of "selectpicker" class to SelectPicker
            initializeSelectPicker();
        } else {
            noDataAction();
        }
        $('#card_test_details').fadeIn(500);                                                                   // Fade-in card
    })
    window.scrollTo(0, 0);
}

function generateTableHTML(filter_data, total_affected_questions) {
    let html = "";
    let prev_exam_names = null;

    var search_keyword = ($("#exam_name").val() || '').trim().toLowerCase();                                    // We turn it to lower case for case-insensitive highlighting
    function serachKeyHighlighter(full_name) {
        // This function highlights the "search_keyword" in the "full_name" via HTML syntax in case in-sensitive way.
        // And if there was no "search_keyword" it returns the original "full_name".
        if(search_keyword) {
            var start_index = full_name.toLowerCase().indexOf(search_keyword);                                  // We turn it to lower case for case-insensitive highlighting
            if (start_index != -1) {
                return full_name.substring(0, start_index) + 
                        `<span style="background-color: #fbe54e;">${full_name.substring(start_index, start_index + search_keyword.length)}</span>` +
                        full_name.substring(start_index + search_keyword.length, full_name.length);
            }
        }
        return full_name;
    }

    $.each(filter_data, function (l5_index, da) {
        let curr_exam_names = da.slice(0, 3).join('|');
        let level_ids = da.slice(0, 6).join('|');
        let extra_filter_option_value = $('#extra_filter_option').val();
        let question_pass_history_button = "";
        let qc_pass_history_button = "";
        let qa_pass_history_button = "";
        let l5_test_qc_pass_button = "";
        let delete_test_buttton = `<button class="btn dropdown-item btn-dropdown-item" onclick="deleteTest(this, ${da[5]});" style="color:red;">Delete</button>`;
        $('[data-toggle="tooltip"]').tooltip();
        if(prev_exam_names != curr_exam_names) {
            html += `
                <tr>
                    <td colspan="7" style="border-color: transparent; border-bottom: 1px;"></td>
                </tr>
                <tr class="heading-row">
                    <td colspan="3">${da.slice(6, 9).map(serachKeyHighlighter).join(NAME_SEPARATORS)}</td>
                    <td>Test Details</td>
                    <td>Test Status<a data-toggle='tooltip' title='Test without question can not be published'><i class='fa fa-info-circle' style='margin-left: 20px;' aria-hidden='true'></i></a></td>
                    <td>Action</td>
                </tr>`;
        }
        var lang_list = JSON.parse(da[16]);
        // Sort languages by key so that ordering of languages remain same for different test
        lang_list = lang_list.sort();
        lang_list = lang_list.map(lang_id => [lang_id, LANG_MAP[lang_id]]);
        // Set value to use for duplicate questions csv filename
        $("#que_duplicate_l3_name").val(da[9]);
        var lang_html = "";
        let lang_button = "";
        $.each(lang_list, function(_, lang_symbol) {
            if(lang_symbol[1] !== undefined){
                lang_html += `<span class="lang_style">${lang_symbol[1][0]}</span>`;
                lang_button += `<button class="btn dropdown-item" onclick="showTestReport(${da[22]}, ${lang_symbol[0]})">${lang_symbol[1][1]}</button>`
            } else {
                lang_html += `<span class="lang_style">${lang_symbol}</span>`;
                lang_button += `<button class="btn dropdown-item" onclick="showTestReport(${da[22]}, ${lang_symbol[0]})">${lang_symbol}</button>`
            }
        });

        let qc_tick_html = "", qcr_tick_html = "";
        let whitelist_clients_for_qc = ["1", "2"];
        if (whitelist_clients_for_qc.includes(CLIENT_ID)) {
            qc_tick_html = `
                <span class="triangle_shape_qc" title="${da[18] + "%"} QC Completed" ${da[18] < 100 ? 'style="border-top: 30px solid #ed5249; border-right: 30px solid transparent;"' : ''}></span>
                <span title="${da[18] + "%"} QC Completed" style="cursor: default; color: white; font-size:8px; position: absolute; top: 4px; left: 3px">${da[18]}%</span>
            `;

            qcr_tick_html = `
                <span class="triangle_shape_qcr" title="${da[20] + "%"} QCR Completed" ${da[20] < 20 ? 'style="border-top: 30px solid #ed5249; border-left: 30px solid transparent;"' : '' }></span>
                <span title="${da[20] + "%"} QCR Completed" style="cursor: default; color: white; font-size:8px; position: absolute; top: 4px; right: 1px">${da[20]}%</span>
            `;
        }
        
        let l5_tick_html = `
            <div style="display:none;" class="small text-muted" title="Test QC Passed">
                <i class="fa fa-check-circle text-success" aria-hidden="true"></i>
                <span>Test QC passed</span>
            </div>`;
        // Add test ediy history button for whitelabel client
        let test_history_button = `<button class="btn dropdown-item btn-dropdown-item" onclick="showHistory('${da[5]}', '${da[11]}', 'test_edit_history');">Test Edit History</button>`;
        let [question_delete_history_button, check_que_duplication_html, render_test_report_page_html] = ['', '', ''];

        if (WHITELABEL_PRIVILEDGE_CLIENT) {
            // Add question pass history button for whitelabel client
            question_pass_history_button = `<button class="btn dropdown-item btn-dropdown-item" onclick="showHistory('${da[5]}', '${da[11]}', 'question_pass_history');">Question Pass History</button>`;
            qc_pass_history_button = `<button class="btn dropdown-item btn-dropdown-item" onclick="showHistory('${da[5]}', '${da[11]}', 'qc_history');">QC History</button>`;
            qa_pass_history_button = `<button class="btn dropdown-item btn-dropdown-item" onclick="showHistory('${da[5]}', '${da[11]}', 'qa_history');">QA History</button>`;
            if (!da[19]) l5_test_qc_pass_button = `<button class="btn dropdown-item btn-dropdown-item" onclick="openTestQCModal(this, ${da[5]}, ${l5_index}, ${da[3]});">L5 Test QC Pass</button>`;
            delete_test_buttton = "";
            check_que_duplication_html = `<button class="btn dropdown-item btn-dropdown-item" onclick="checkQuestionDuplicacy(${da[3]}, ${da[5]}, 3);">Check Question Duplicacy</button>`;
            question_delete_history_button = `<button class="btn dropdown-item btn-dropdown-item" onclick="showHistory('${da[5]}', '${da[11]}', 'question_delete_history');">Deleted Questions History</button>`;
            // Used to show the button in dropdown menu for internal test report
            render_test_report_page_html = `
                <button class="btn dropdown-item btn-dropdown-item dropdown-toggle" data-toggle="dropdown" aria-haspopup="true">Render Test Report</button>
                <div class="dropdown-menu">
                    ${lang_button}
                </div>`;
        }

        html += `
            <tr>
                <td style="min-width:10em;">${serachKeyHighlighter(da[9])}</td>
                <td style="min-width:10em;">${serachKeyHighlighter(da[10])}</td>
                <td style="min-width:11em; position: relative;">
                    ${qc_tick_html}
                    ${qcr_tick_html}
                    <div>${serachKeyHighlighter(da[11])}</div>
                    <div class="small text-muted">${localDatetimeString(da[13])}</div>
                    ${(da[19]) ? l5_tick_html : ''}
                </td>
                <td id="l5_td_${l5_index}" style="min-width: 13em;">
                    <div class="text-muted">${lang_html}</div>
                    <div class="text-muted">
                        <span style="white-space:nowrap;"><i class="fa fa-clock-o"></i> ${getReadableTestDuration(da[14])} </span>
                        <span style="white-space:nowrap;"><i class="fa fa-trophy"></i> ${da[15]} mark(s)</span>
                        <span style="white-space:nowrap;"><i class="fa fa-question-circle"></i> ${da[21]} questions</span>
                    </div>
                </td>
                <td>
                    <!-- Attribute data-container="body" will perfectly show dropdown even on the small height -->
                    <select class="selectpicker" multiple data-done-button="true" data-width="11em" data-container="body">
                        <optgroup label="Status" data-max-options="1">
                            <option value="published" ${(da[12] == 9)? 'selected': ''} ${(da[21] < 1)? 'disabled': '' }>Published</option>
                            <option value="in_review" ${(da[12] == 7)? 'selected': ''}>In Review</option>
                            <option value="question_drafting" ${(da[12] == 6)? 'selected': ''}>Question Drafting</option>
                            <option value="archived" ${(da[12] == 5)? 'selected': ''}>Archived</option>
                            <option value="imported" ${(da[12] == 4)? 'selected': ''} style="display:${WHITELABEL_PRIVILEDGE_CLIENT ? '' : 'none'}">Imported</option>
                        </optgroup>
                        <optgroup label="Pricing" data-max-options="1">
                            <option value="free" ${(da[17] == 1)? 'selected': ''}>Free</option>
                            <option value="paid" ${(da[17] == 0)? 'selected': ''}>Paid</option>
                        </optgroup>
                    </select>
                    <!-- Store L5_id which is used to update test status in the database -->
                    <input style="display:none" value="${da[5]}">
                </td>
                <td>
                    <div>
                        <button type="button" class="btn btn-square btn-light" data-toggle="dropdown">
                            <i class="icons cui-options font-xl"></i>
                        </button>
                        <div class="dropdown-menu dropleft">
                            ${render_test_report_page_html}
                            <button class="btn dropdown-item btn-dropdown-item" onclick="renderTest(${da[5]})">Render Test Application</button>
                            <button class="btn dropdown-item btn-dropdown-item" onclick="copyTestUrl(${da[5]})">Copy test link to clipboard</button>
                            <button class="btn dropdown-item btn-dropdown-item" onclick="editTestProperties(${da[5]})">Edit Test Properties</button>
                            <button class="btn dropdown-item btn-dropdown-item" onclick="addEditQuestion('${level_ids}');">Add / Edit Questions</button>
                            <button class="btn dropdown-item btn-dropdown-item" onclick="DeleteQuestion('${level_ids}');">Delete Questions</button>
                            ${test_history_button}
                            ${question_delete_history_button}
                            ${question_pass_history_button}
                            ${qc_pass_history_button}
                            ${qa_pass_history_button}
                            ${l5_test_qc_pass_button}
                            ${check_que_duplication_html}
                            ${delete_test_buttton}
                        </div>
                    </div>
                </td>
            </tr>`;
        prev_exam_names = curr_exam_names;
    });
    $('#total_affected_questions').html($('#extra_filter_option').val() != '' ? `<b>Total question level activities: </b>${total_affected_questions}` : '');
    html = `
        <div class="col-12 table-responsive text-center table-vh">
            <table class="table table-bordered">
                <tbody>${html}</tbody>
            </table>
        </div>`;
    return html;
}
//####################################### Delete Question ##########################################################
function DeleteQuestion(level_ids){
    // This function will redirect to `delete_question` page, where user can delete question of a particular test.
    // It will first set cookies values for all Taxonomy level so that all levels can be selected before rendering `delete_question` page
    function setCookie(name, value) {
        document.cookie = `${name}=${value};`;
    }
    function deleteCookie(name) {
        document.cookie = name + '=;expires=Thu, 01 Jan 1970 00:00:01 GMT;';
    }
    level_ids = level_ids.split('|');
    // Delete all previously defined cookies
    $.each(['L0', 'L1', 'L2', 'L3', 'L4', 'L5'], function(idx, cookie_id) {
        deleteCookie(`qs_${cookie_id}`);
        if(idx <= 5) {
            // set cookie for all levels
            setCookie(`qs_${cookie_id}`, level_ids[idx]);
        }
    });
    window.open(`/wl_admin/content/delete_question`, '_blank');
}

// ###################################### EDIT TEST PROPERTIES #####################################################

function editTestProperties(l5_id) {
    // This function will redirect to `edit_test_properties` page
    window.open(`/wl_admin/content/edit_test_properties?l5_id=${l5_id}`, '_blank');
}

// ###################################### DELETE TEST #####################################################

function deleteTest(el, l5_id) {
    // This function delete test of given l5_id
    let confirmation = confirm('Do you want to delete the test?');
    if (confirmation) {
        let url = `/wl_admin/content/all_test?action=delete_l5_test`;
        let request_ds = {
            'l5_id': l5_id,
        };
        Pace.track(function () {
            $.post(url, request_ds).done(function(resp) {
                if(resp.status) {
                    generateAlert(true, resp.msg);
                    $(el).parent().parent().parent().parent().fadeOut(500);
                } else {
                    generateAlert(false, resp.msg);
                }
            }).fail(function() {
                generateAlert(false, "Something went wrong!");
            });
        });
    }
}

// ###################################### PASS QC FOR TEST #####################################################

function openTestQCModal(el, l5_id, id_index, l3_id) {
    getQuestionDuplicacyStatusByTest(l3_id, l5_id, 3).then(function(question_dupicacy_status) {
        CURRENT_L5_QC = el;
        $("#test_qc_l5_id").val(l5_id);
        $("#test_qc_l5_index").val(id_index);
        $('#test_qc_modal_submit_btn').prop('disabled', true);
        $("#test_qc_modal").modal('show');
        if (question_dupicacy_status[0]) {
            $("#que_duplicate_status").val(0);
            $('#que_duplicate_text').show();
            $('#download_csv_btn').show();
        } else {
            $("#que_duplicate_status").val(1);
            $('#que_duplicate_text').hide();
            $('#download_csv_btn').hide();
        }
    });
}

function closeTestQCModal() {
    $("#test_qc_modal").modal('hide');
    $('#test_qc_modal_submit_btn').prop('disabled', true);
    $('#qc_checkbox_area :checkbox').prop('checked', false);
    $('#que_duplicate_text').hide();
    $('#download_csv_btn').hide();
}

$('.test_qc_points').change(function() {
    let total_checkboxes = $('#qc_checkbox_area :checkbox').length;
    let checked_checkbox = $('#qc_checkbox_area :checkbox:checked').length;
    let que_duplicate_status = $("#que_duplicate_status").val();
    if ((checked_checkbox == total_checkboxes) && Number(que_duplicate_status)) {
        $('#test_qc_modal_submit_btn').prop('disabled', false);
    }
    else {
        $('#test_qc_modal_submit_btn').prop('disabled', true);
    }
});

function passL5Qc() {
    $('#test_qc_modal_submit_btn').prop('disabled', true);
    let l5_id = $("#test_qc_l5_id").val();
    let id_index = $("#test_qc_l5_index").val();
    // This function pass the QC for l5 test
    let url = `/wl_admin/content/all_test?action=pass_test_qc`;
    $.post(url, {'l5_id': l5_id}).done(function(resp) {
        if(resp.status) {
            closeTestQCModal();
            generateAlert(true, resp.msg);
            let tick_html = `
                <div class="small text-muted" title="Test QC Passed">
                    <i class="fa fa-check-circle text-success" aria-hidden="true"></i>
                    <span>Test QC passed</span>
                </div>`;
            $("#l5_td_" + id_index).prev().append(tick_html);
            CURRENT_L5_QC.remove();
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    }).always(function() {
        $('#test_qc_modal_submit_btn').prop('disabled', false);
    });
}

// ###################################### CHECK QUESTION DUPLICACY FOR L5 ##########################################
function checkQuestionDuplicacy(l3_id, l5_id, level) {
    getQuestionDuplicacyStatusByTest(l3_id, l5_id, level).then(function(question_dupicacy_status) {
        generateAlert(question_dupicacy_status[2] ? true : question_dupicacy_status[0], question_dupicacy_status[1]);
        if (question_dupicacy_status[0]) downloadCsvData();
    });
}

function getQuestionDuplicacyStatusByTest(l3_id, l5_id, level) {
    $('#progressModal').modal("show");
    if (!l3_id || !l5_id) {
        return [false, "Something Went Wrong"];
    }
    let return_msg =  [];
    return new Promise(function(resolve, reject) {
        let url = `/wl_admin/content/all_test?action=check_question_duplicacy_for_l5&l3_id=${l3_id}&l5_id=${l5_id}&level=${level}`
        $.get(url, function(response) {
            if (response.status) {
                if (response.result.data.question_duplicate_status) {
                    DOWNLOAD_DUPLICATE_QUE_DATA = response.result.data.csv_data
                    return_msg = [true, "Question Duplicacy Found By This Test"];
                }
                else {
                    return_msg = [false, "No Question Duplicacy By This Test", true];
                }
            } else {
                return_msg = [false, response.msg];
            }
            $('#progressModal').modal("hide");
            resolve(return_msg)
        });
    })
}


// ###################################### ADD / EDIT QUESTIONS #####################################################

function addEditQuestion(level_ids) {
    // This function will redirect to `add_edit_question` page, where user can add or edit question of a particular test.
    // It will first set cookies values for all Taxonomy level so that all levels can be selected before rendering `add_edit_question` page

    function setCookie(name, value) {
        document.cookie = `${name}=${value};`;
    }
    function deleteCookie(name) {
        document.cookie = name + '=;expires=Thu, 01 Jan 1970 00:00:01 GMT;';
    }

    level_ids = level_ids.split('|');
    // Delete all previously defined cookies
    $.each(['L0', 'L1', 'L2', 'L3', 'L4', 'L5', 'L5_Section', 'max_marks', 'neg_marks', 'lang_code', 'qa_template'], function(idx, cookie_id) {
        deleteCookie(`qs_${cookie_id}`);
        if(idx <= 5) {
            // set cookie for all levels
            setCookie(`qs_${cookie_id}`, level_ids[idx]);
        }
    });

    window.open(`/wl_admin/content/add_question`, '_blank');
}

// ###################################### TEST EDIT HISTORY #####################################################

function showHistory(l5_id, l5_name, page_name) {
    //This function is used to check Edit History Details of the Question
    window.open(`/wl_admin/content/activity_history?page_name=${page_name}&test_id=${btoa(l5_id)}&test_name=${btoa(l5_name)}`, '_blank');
}

// ###################################### TEST VISIBILITY / TEST STATUS #########################################

function initializeSelectPicker() {
    // Initialize bootstrap select to each select dropdown
    $('.selectpicker').selectpicker({
        noneSelectedText: ''
    });
    // When select dropdown show add two button for "apply" and "close" at the end
    $('.selectpicker').on('shown.bs.select', function() {
        $( ".bs-donebutton" ).html(`
            <div class="btn-group btn-block">
                <button type="button" class="btn btn-sm btn-light btn-bs-apply">Apply</button>
                <button type="button" class="btn btn-sm btn-light btn-bs-cancel">Cancel</button>
            </div>`
        );
    });

    $('.selectpicker').on('hide.bs.select', function(e, target_event) {
        if(target_event.clickEvent != null && $(target_event.clickEvent.target).hasClass('btn-bs-apply')) {
            // update dropdown and save changes to database if apply button is clicked
            checkAndUpdateTestStatusDropdown(this);
        } else {
            // Trigger cancel button on dropdown hide so that unsaved changes made in dropdown can be reset
            resetTestStatusDropdown(this);
        }
    });
}

function resetTestStatusDropdown(el) {
    // If cancel button is clicked reset previous value in the dropdown
    var select_element = $(el);
    var dropdown_button = $(el).parent().find('.dropdown-toggle');
    // Get title text from dropdown button
    var dropdown_title_value_list = dropdown_button.attr('title').split(',');

    // Get previous selected option values
    var previous_selected_values = [];
    $.each(dropdown_title_value_list, function(_, data) {
        var selected_value = select_element.find(`option:contains('${data.trim()}')`).val();
        previous_selected_values.push(selected_value);
    });
    // Select option
    select_element.val(previous_selected_values);
    // Refresh selectpicker to update value
    select_element.selectpicker('refresh');
}

function checkAndUpdateTestStatusDropdown(el) {
    // Function to update the visibility and pricing status of a test in database
    let select_element = $(el);
    let selected_values = select_element.val();
    let test_visibility_value = null;
    let test_pricing = null;

    // Handle published selected & disabled
    if (selected_values.length < 2) {
        if (select_element[0].options[0].disabled && select_element[0].options[0].selected) {
            test_visibility_value = "published";
            test_pricing = select_element.val()[0];
        }
    }
    else {
        test_visibility_value = select_element.val()[0];
        test_pricing = select_element.val()[1];
    }
    
    if(test_visibility && test_pricing) {
        // Prepare for API call
        var l5_id = $(select_element).parent().parent().find('input').val();
        var url = `/wl_admin/content/all_test?action=update_L5_visibility_and_pricing`;
        var request_ds = {
            'l5_id': l5_id,
            'test_visibility': test_visibility_value,
            'test_pricing': test_pricing
        };

        // API call with proper messaging
        $.post(url, request_ds).done(function(resp) {
            if(resp.status) {
                // Trigger change only if values get successfully updated in database
                select_element.triggerNative('change');
            } else {
                resetTestStatusDropdown(el);
            }
            generateAlert(resp.status, resp.msg);
        }).fail(function() {
            // This needs to be updated after the access right changes are merged. Because currently error is
            // being raise on server. Ideally it should fall in above "done" block with "resp.status" being "false"
            generateAlert(false, "Access not allowed");
            resetTestStatusDropdown(el);
        });
    } else {
        generateAlert(false, 'Invalid Selection');
        resetTestStatusDropdown(el);
    }
}

// ###################################### RENDER TEST #####################################################

function renderTest(l5_id) {
    // Render Test in new tab
    var url = `/testapp/${l5_id}?render=test_mode`;
    window.open(url, '_blank');
}

// ###################################### RENDER TEST REPORT FOR INTERNAL TEAM ############################

function showTestReport(latest_report_id, lang_key) {
    // Render latest test report in new tab for internal team
    if (latest_report_id) {
        window.open(`/my_report/0/${latest_report_id}?render=test_mode&view=solution&selected_language=${lang_key}`, '_blank');
    } else {
        generateAlert(false, 'There are no test reports for this test. Please go via Render Test Application and submission of the test to land on test report');
    }
}

// ##################################### EVENT LISTENERS ##############################################

$('#date_filter').on('apply.daterangepicker', function(_, picker) {
    applyFilters();         // Automatic fetch data when date-time gets updated, instead of making the user press "Apply" button
});

// Make filter form enter button to prevent default submit and choose get
$('form').on('keypress', function(e) {
    var keyCode = e.keyCode || e.which;
    if (keyCode === 13) { 
        applyFilters();             // Call the custom filter handler
        e.preventDefault();         // Prevent default behaviour
        return false;               // Prevent default behaviour
    }
});

$('#get_all_users_details').on('click', function(event) {
    let is_checked = $(this).prop('checked');
    $('#extra_filter_user_email').val('').prop('disabled', (is_checked ? true : false));
    $('#extra_filter_option').prop('required', (is_checked ? true : false));
    $('.checkbox_filter').prop('disabled', (is_checked || $('#extra_filter_option').val() != '' ? true : false));
});

$('#extra_filter_option').on('change', function(event) {
    let extra_filter_val = $(this).val();
    $('.checkbox_filter').prop('disabled', (extra_filter_val != '' ? true : false));
    $('#extra_filter_user_email').prop('required', (extra_filter_val != '' ? true : false));
});

$('#extra_filter_user_email').on('change', function(event) {
    let user_email = $(this).val();
    $('.checkbox_filter').prop('disabled', (user_email != '' ? true : false));
    $('#extra_filter_option').prop('required', (user_email != '' ? true : false));
});

$('.checkbox_filter').on('click', function(event) {
    if($(this).prop('checked')){
        $('#card_test_details .checkbox_filter').prop('checked', false);
        $(this).prop('checked', true);
        $('.extra_filter_option_container input, .extra_filter_option_container select').prop('disabled', true);
    }
    else{
        $('.extra_filter_option_container input,.extra_filter_option_container select').prop('disabled', false);
    }
});

// ################################### UTILITY FUNCTIONS ##############################################
function downloadCsvData() {
    if (DOWNLOAD_DUPLICATE_QUE_DATA) {
        let csv_data = "";
        let l3_name = $("#que_duplicate_l3_name").val();
        DOWNLOAD_DUPLICATE_QUE_DATA['csv_rows'].forEach(function(row) {
            csv_data += row.map(x => `"${x}"`).join(',')+"\n"
        });
        // Add download link for csv in HTML
        if (!document.getElementById("csv_hidden_link")) {
            $('body').append('<a id="csv_hidden_link" hidden></a>');                    // Need to append a hidden link in present DOM
        }
        let file_name = `${l3_name} - ${DOWNLOAD_DUPLICATE_QUE_DATA.duplicates_count} duplicates.csv`;
        let hidden_element = document.getElementById("csv_hidden_link");
        hidden_element.href = 'data:text/csv;charset=utf-8,' + encodeURI(csv_data);     // Add the string formated payment data into the href in encoded URI format
        hidden_element.target = '_blank';
        hidden_element.download = file_name;                                            // File name
        hidden_element.click();
    } else {
        generateAlert(false, "Data Not Available")
    }
}

function getReadableTestDuration(sec) {
    var hrs = Math.floor(sec / 3600);
    var min = Math.floor((sec % 3600) / 60);

    hrs = (hrs < 10)? ("0" + hrs): hrs;
    min = (min < 10)? ("0" + min): min;
    return `${hrs}h ${min}m`;
}

function clearDateFilter() {
    $('#date_filter').val('');
    applyFilters();
}

function updateDatedaterangepickerValue(days=null) {
    // update daterange in daterangepicker
    if(days == null) {
        days = 29;                          // Set default date range
    }
    var start_date = moment().subtract(days, 'days');
    var end_date = moment();
    $("#date_filter").data('daterangepicker').setStartDate(start_date);
    $("#date_filter").data('daterangepicker').setEndDate(end_date);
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
        opens: 'right',
        locale: {
            "format": "MMMM D, YYYY",       // User friendly format to be used throughout
        }
    });
}

function applyFilters() {
    if(!$('form')[0].checkValidity()) {
        $('#test_filter_submit').click();
        return;
    }
    var request_ds = generateRequestDS();
    // Make sure that at-least 1 filter is filled before initiating API call
    if(Object.values(request_ds).every(function(_) { return _ == null; }) ) {
        generateAlert(false, "Please choose at-least 1 filter !");
    }
    else if($('#extra_filter_option').val() != '' && $('#get_all_users_details').prop('checked') != true && $('#extra_filter_user_email').val() == ''){
        generateAlert(false, "Please enter User Email!");
    } else {
        updateSearchConfigState(false);
        updateTestsTable();
    }
}

function resetFilters() {
    // Reset search fields
    $.each(SEARCH_FIELDS, function(_, html_id) {
        $(`#${html_id}`).val('');
    });
    // Uncheck the checkbox filters at the top and enable them
    $('#card_test_details .checkbox_filter').prop('checked', false).prop('disabled', false);
    // Uncheck the check box filter for "all user details" and enable it
    $('#get_all_users_details').prop('checked', false).prop('disabled', false);
    // Enable the user email input
    $('#extra_filter_user_email').prop('disabled', false);
    // Enable extra filter dropdown
    $('#extra_filter_option').prop('disabled', false);
    // Select the first option for the test visibility filter
    $(`#test_visibility`)[0].selectedIndex = 0;
    cascadeClear('L0');
    updateSearchConfigState(false);
    updateDatedaterangepickerValue();
    updateTestsTable();
};

function generateRequestDS() {
    // Generate the datastructure that will be sent to the server as part of POST request of getting L5 for 
    var request_ds = {};
    $.each(SEARCH_FIELDS, function(_, html_id) {
        var cleaned_val = ($(`#${html_id}`).val() || '').trim();
        if(!cleaned_val) {
            // empty should always be null
            cleaned_val = null;
        }
        request_ds[html_id] = cleaned_val;
    });

    // Date Filter
    var from_date = null, to_date = null;       // empty should always be null
    if($("#date_filter").val() != '') {
        var date_range = $("#date_filter").data('daterangepicker');
        from_date = date_range.startDate.format('YYYY-MM-DD') + ' 00:00:00 +0530';
        to_date = date_range.endDate.format('YYYY-MM-DD') + ' 23:59:59 +0530';
    }
    request_ds['from_date'] = from_date;
    request_ds['to_date'] = to_date;

    // QC Pass, QA Fail Filter (CheckBox)
    let qc_pass_percent = $('#qc_pass_percent').prop('checked') == true ? $('#qc_pass_percent').val() : null;
    let qa_pass_percent = $('#qa_pass_percent').prop('checked') == true ? $('#qa_pass_percent').val() : null;
    let que_pass_percent = $('#que_pass_percent').prop('checked') == true ? $('#que_pass_percent').val() : null;
    let qa_fail = $('#qa_fail').prop('checked') == true ? $('#qa_fail').val() : null;

    request_ds['qc_pass_percent'] = qc_pass_percent;
    request_ds['qa_pass_percent'] = qa_pass_percent;
    request_ds['que_pass_percent'] = que_pass_percent;
    request_ds['qa_fail'] = qa_fail;
    
    return request_ds;
}

function getUrlArgument(arg) {
    var vars = {};
    window.location.href.replace(/[?&]+([^=&]+)=([^&]*)/gi, function(m,key,value) {
        vars[key] = value;
    });
    if (arg in vars) {
        return decodeURIComponent(vars[arg]);
    }
    return "";
}

function updateSearchConfigState(value) {
    // Set "SEARCH_CONFIGURATION_CHANGED" flag true if any search fields gets changed, it will be reset to false if apply or reset event occur
    SEARCH_CONFIGURATION_CHANGED = value;
}

function populateLevel(id, previous_level_id=null, previous_level_value = null) {
    var url = `/admin/updateAjax${id}?${previous_level_id}_id=${previous_level_value}`;
    var html = '';
    $.getJSON(url, function(data) {
        $.each(data, function(_, value) {
            html += `<option value="${value[0]}">${value[1]}</option>`;
        });
        $(`#${id}`).prop('disabled', false);
        $(`#${id}`).html(html);
        $(`#${id}`)[0].selectedIndex = -1;
        cascadeClear(id);
        if(id != 'L0') {
            // Populating L0 dropdown doesn't imply any change in search field as it should be filled by default,
            // hence SEARCH_CONFIGURATION_CHANGED flag should remain false for L0 dropdown
            updateSearchConfigState(true);
        }
    });
}

function cascadeClear(id) {
    // In case any dropdown is updated, this call the concerned update, and clears the subsequent selections.
    var flag = 0;
    $.each(SEARCH_FIELDS, function(_, level_id) {
        if(flag) {
            $(`#${level_id}`).html('');
            $(`#${level_id}`).prop('disabled', true);
        }
        if(level_id == id) {
            flag = true;
        }
    });
}

function noDataAction() {
    var html = `
        <div class="text-center mt-4">
            <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
            <div class="text-muted">No Data</div>
        </div>`;
    $('#table_data').html(html);                                                                       // Update table
    $("#card_test_details .card-footer").html('');                                                     // Update footer
    $('#total_affected_questions').html('');
}

function getPaginationArrayWithDots(current, last) {
    // Pagination system with dot
    var diff = 3, left = current - diff, right = current + diff + 1, paginationData = [], prev_i;
    for (var i = 1; i <= last; i++) {
        if (i == 1 || i == last || (i >= left && i < right)) {
            if (prev_i && i - prev_i != 1) {
                paginationData.push('. . .');
            }
            paginationData.push(i);
            prev_i = i;
        }
    }
    return paginationData;
}

function localDatetimeString(date) {
    // Generate a user friendly, readable & local time from a string version of standard timestamp

    // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
    // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
    // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
    // be omitted.
    date = (date.split('.')[0].replace(/\-/g, ' ') + " UTC");
    var options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true };
    return (new Date(date)).toLocaleDateString("en-US", options);
}

function getTimeDifferenceFromCurrentTime(date) {
    // This time difference function is different from other in a way that it shows 2 units of delay at the same time
    date = new Date(date.split('.')[0].replace(/\-/g, ' ') + " UTC");
    var difference_ms = (new Date()).getTime() - date.getTime();
    var combination_pairs = {
        'second': [CONST_SEC, null, null],
        'minute': [CONST_MIN, CONST_SEC, 'second'],
        'hour': [CONST_HOUR, CONST_MIN, 'minute'],
        'day': [CONST_DAY, CONST_HOUR, 'hour'],
        'month': [CONST_MONTH, CONST_DAY, 'day']
    }
    if(difference_ms < CONST_MIN) {
        return genMessage('second');
    } else if(difference_ms < CONST_HOUR) {
        return genMessage('minute');
    } else if(difference_ms < CONST_DAY) {
        return genMessage('hour');
    } else if(difference_ms < CONST_MONTH) {
        return genMessage('day');
    } else {
        return genMessage('month');
    }

    function genMessage(unit) {
        var handle = combination_pairs[unit]; var unit_val = Math.floor(difference_ms / handle[0]);
        if(handle[1]) {
            var remainder = Math.round((difference_ms-unit_val*handle[0]) / handle[1]);
            if(remainder > 0) {
                return `${unit_val} ${unit}${unit_val > 1 ? 's':''} ${remainder} ${handle[2]}${remainder > 1 ? 's':''}`;
            }
        }
        return `${unit_val} ${unit}${unit_val > 1 ? 's':''}`;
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

$("#teaser_modal").on("hidden.bs.modal", function() {
    $("#teaser_modal iframe").attr("src", $("#teaser_modal iframe").attr("src"));
});

function copyTestUrl(test_id) {
    navigator.clipboard.writeText(location.host + '/testapp/' + test_id)
    .then(() => {
        generateAlert(true, "Test URL copied to clipboard.");
    })
    .catch(err => {
        generateAlert(false, "Failed to copy");
    });
}
// ####################################################################################################