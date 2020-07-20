let GLOBAL_STORAGE = {
    'lang_map': null,
    'selected_question_data': null
};

window.onload = init();

function init() {
    updateGlobalStorageLangMapping();
}

function updateInterface(download_doc_by_question_number) {
    if (download_doc_by_question_number) {
        // Mode of operation is download question
        $('.field_for_only_serach_que_by_no').show();
        $('.field_for_only_serach_que_by_text').hide();
        updateL0('L5_Section');
    } else {
        // Mode of operation is serach question
        $('.field_for_only_serach_que_by_no').hide();
        $('.field_for_only_serach_que_by_text').show();
        updateL0("L4");
    }
    $('#interface_1').hide();               // Hide interface 1
    $('#interface_2').fadeIn();             // Show interface 2
}

function questionDropdownSelectionOnChange() {
    function getRequestDS() {
        let L5_id = $("#L5").val();
        let L5_Section = $("#L5_Section").val();
        let q_no = parseInt($("#qid option:selected").text().trim()) - 1;
        return {
            'l5_id': L5_id,
            'sec_id': L5_Section,
            'q_no': q_no
        }
    }
    // As the API call will take time, make sure to fade-out the question view container
    $('#selected_question_result').fadeOut();

    // Make API call and update question view container
    let url = '/admin/que_location_from_string_and_l4?action=get_question_data_by_location';
    $.post(url, getRequestDS(), function (resp) {
        if (resp.status) {
            // Update global storage
            GLOBAL_STORAGE['selected_question_data'] = resp.result.data;
            // Make the area visible
            $('#selected_question_result').fadeIn();
            // Update language dropdown
            selectedQuestionlanguageDropdownOnChange();
            // Update question data
            selectedQuestionLanguageChangeUpdateData();
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error: 134");
    })
}

function selectedQuestionLanguageChangeUpdateData() {
    let curr_lang_id = $('#selected_question_lang_dropdown').val();

    let cookie_location_data = GLOBAL_STORAGE['selected_question_data'][0];
    let all_lang_que_data = GLOBAL_STORAGE['selected_question_data'][1];
    let all_lang_human_read_location_data = GLOBAL_STORAGE['selected_question_data'][2];
    let que_no = GLOBAL_STORAGE['selected_question_data'][3];

    // We extract the curr language data from all language question data because "getSingleInsightHTML" expects it to be present in that form.
    // And we requested all language data from server to have the ability from server to change it at user's will
    let curr_lang_que_data = [all_lang_que_data[0][curr_lang_id], all_lang_que_data[1][curr_lang_id]];
    let curr_lang_human_read_location_data = [all_lang_human_read_location_data[0], all_lang_human_read_location_data[1][curr_lang_id], all_lang_human_read_location_data[2]];

    // Update HTML
    let html = getSingleInsightHTML(cookie_location_data, curr_lang_que_data, curr_lang_human_read_location_data, que_no, false);
    $('#selected_question_data').html(html);
}

function selectedQuestionlanguageDropdownOnChange() {
    let question_langs = Object.keys(GLOBAL_STORAGE['selected_question_data'][1][0]);
    let html = '';
    $.each(question_langs, function (_, lang_id) {
        html += `<option value="${lang_id}">${GLOBAL_STORAGE['lang_map'][lang_id]}</option>`;
    })
    $('#selected_question_lang_dropdown').html(html);
    typesetMathJax();
}

function searchQueByString() {
    function getRequestDS() {
        let que_search_string = $('#que_search_string').val().trim();
        let l4_id = $("#L4").val();
        return { 'que_search_string': que_search_string, 'l4_id': l4_id };
    }

    // Control can come because of Enter key press as well. Hence checking property in general.
    if ($('#search_button').prop('disabled')) {
        return;
    }

    // Get request DS and validate
    let request_ds = getRequestDS();
    if (request_ds['l4_id'] === null) {
        return alert("Please choose names till level 4 in the dropdown");
    }
    if (request_ds['que_search_string'].length < 20) {
        return alert("Search text length less than 20 characters is not allowed!");
    }

    // Disable button to prevent consecutive click API calls
    $('#search_button').prop('disabled', true);

    // Search via API and update HTML
    let url = "/admin/que_location_from_string_and_l4?action=get_que_location";
    $.post(url, request_ds, function (resp) {
        if (resp.status) {
            let search_html = '';
            $.each(resp.result.data, function (_, data_node) {
                search_html += getSingleInsightHTML(data_node[0], data_node[1], data_node[2], data_node[3])
            });
            $('#serach_result').html(search_html);
            $('#serach_result').fadeIn();

            // Update MathJax to typeset
            typesetMathJax();

            // Enable button
            $('#search_button').prop('disabled', false);
        } else {
            alert(resp.msg);
        }
    }).fail(function () {
        alert("Server side error");
    });
}

function updateGlobalStorageLangMapping() {
    let url = '/static/json/languages_map.json';
    $.getJSON(url, function (json_data) {
        let lang_map = {};
        for (var key in json_data) {
            lang_map[key] = json_data[key]['fullname'];
        };
        GLOBAL_STORAGE['lang_map'] = lang_map;
    });
}

function redirectToEditQuestion(cookie_location_data, que_number) {
    function setCookie(name, value) {
        document.cookie = `${name}=${value}; path=/wl_admin/content`;
    }
    function deleteCookie(name) {
        document.cookie = name + '=;expires=Thu, 01 Jan 1970 00:00:01 GMT; path=/wl_admin/content';
    }
    // "cookie_location_data" was converted to base64 as native JSON string wasn't fit enough to be passed via parameter
    cookie_location_data = decodeStringToObject(cookie_location_data);

    $.each(['L0', 'L1', 'L2', 'L3', 'L4', 'L5', 'L5_Section'], function (idx, cookie_id) {
        deleteCookie(`qs_${cookie_id}`);
        // set cookie for all levels
        setCookie(`qs_${cookie_id}`, cookie_location_data[idx]);
    });
    let edit_question_url = `/wl_admin/content/add_question?q_no=${que_number}`;
    window.open(edit_question_url, '_blank_1');
}

function renderTest(l5_id) {
    let url = `/testapp/${l5_id}?render=test_mode`;
    window.open(url, '_blank_2');
}

function downloadDOCX(current_object, que_data, human_read_location_data) {
    // Check property in general to disallow continuous click.
    if ($(current_object).prop('disabled')) {
        return;
    }
    // Disable button
    $(current_object).prop('disabled', true);
    // Update button text
    $(current_object).html("Please wait...");

    que_data = decodeStringToObject(que_data);
    human_read_location_data = decodeStringToObject(human_read_location_data);

    let request_ds = {
        'q_string': que_data[0]['q_string'],
        'q_option': que_data[0]['q_option'],
        'explanation': que_data[1][1]
    }
    let url = 'https://mathjaxconversion.edugorilla.com/get_docx'           // Its an experimental project at the moment.
    let docx_fname = human_read_location_data.join('_').replace(/[^a-z0-9]/gi, '_').toLowerCase() + ".docx";

    // Below code is written in Javascript instad of jQuery, because the string conversion happeneing in jQuery destroys binary data
    let xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.responseType = 'blob';
    let formData = new FormData();
    formData.append('data', JSON.stringify(request_ds));
    xhr.send(formData);
    xhr.onload = function (e) {
        if (this.status == 200) {
            var blob = new Blob([this.response]);
            let hidden_object = document.createElement("a");
            hidden_object.style = "display: none";
            document.body.appendChild(hidden_object);
            let url = window.URL.createObjectURL(blob);
            hidden_object.href = url;
            hidden_object.download = docx_fname;
            hidden_object.click();
            window.URL.revokeObjectURL(url);
            hidden_object.remove();
            // Update button text
            $(current_object).html("File Downloaded");
        } else {
            alert("Server error");
        }
    };
}

function getSingleInsightHTML(cookie_location_data, que_data, human_read_location_data, que_number, show_horizontal_line = true) {
    let test_location_name_seaparator = "&nbsp;&rarr;&nbsp;"

    // Prepare option HTML
    let option_html = '';
    $.each(que_data[0]['q_option'], function (_, opt) {
        option_html += `<li>${opt}</li>`;
    });
    option_html = `<ol>${option_html}</ol>`;

    // Prepare answer HTML
    let correct_options = [];
    $.each(que_data[1][0], function (idx, value) {
        if (value) {
            correct_options.push(idx + 1);
        }
    });
    let answer_html = correct_options.join(', ')

    // Prepare full serach result HTML
    let html = `
        ${show_horizontal_line ? '<hr />' : ''}
        <br />
        <!-- Question Location -->
        <div style="font-weight: bold; text-align: center;">${human_read_location_data.join(test_location_name_seaparator)}</div>
        <br />

        <!-- Question -->
        <div>
            <!-- Question String -->
            <div class="heading">Question:</div>
            <div>${que_data[0]['q_string']}</div>
            <div>${option_html}</div>
        </div>

        <!-- Answer & Explanation -->
        <div>
            <div class="heading">Answer:</div>
            <div>${answer_html}</div>
            <div>${que_data[1][1]}</div>
        </div>

        <!-- Action Buttons -->
        <div style="text-align: center;">
            <button onclick="redirectToEditQuestion('${encodeDataToString(cookie_location_data)}', ${que_number})">Edit Question</button>
            <button onclick="renderTest(${cookie_location_data[5]})">Render Test</button>
            <button onclick="downloadDOCX(this, '${encodeDataToString(que_data)}', '${encodeDataToString(human_read_location_data)}')">Download DOCX</button>
        </div>
        <br />`;
    return html;
}

function typesetMathJax() {
    setTimeout(function () {
        // Queue MathJax reprocessing as dynamic content is loaded
        MathJax.typesetPromise();
    }, 250);
}

function encodeDataToString(custom_object) {
    let json_str = JSON.stringify(custom_object);
    // We need to escape the UTF-8 sequences as "btoa" only deals with ASCII
    return btoa(unescape(encodeURIComponent(json_str)))
}

function decodeStringToObject(str) {
    let json_str = decodeURIComponent(escape(atob(str)));
    return JSON.parse(json_str);
}

/******************* EVENT LISTENERS ************************/

// Set event listener for enter key press on serach input box
$('#que_search_string').on('keypress', function (e) {
    let keyCode = e.keyCode || e.which;
    if (keyCode === 13) {
        searchQueByString();                   // Call the custom filter handler
        e.preventDefault();         // Prevent default behaviour
        return false;               // Prevent default behaviour
    }
});

// Set event listener for action to take when L5 Section dropdown is updated. This is triggered by the login defined in "question_submit_taxonomy_update.js"
$('#L5_Section').on('taxonomy_dropdown_updated', function (event) {
    // Populate the dropdown
    let L5_id = document.getElementById("L5").value;
    let L5_Section = document.getElementById("L5_Section").value;
    if (!L5_Section)
        return;

    // Update question number dropdown
    let url = '/admin/updateAjaxL5_SectionQuestion?L5_id=' + L5_id + "&L5_Section=" + L5_Section;
    ajax(url, "qid", false);
});

// Set event listener for onclick action of selected question dropdown
$('#qid').on('click', function() {
    let dropdown_html = $('#qid').html().trim();
    if(dropdown_html === '') {
        alert("Please fill data till Level 5 Section dropdown first!");
    }
});
