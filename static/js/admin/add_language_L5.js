"use strict";

let LANG_MAP;

window.onload = init();

function init() {
    updateL0();

    let html = '';
    let url = "/static/json/languages_map.json";
    $.getJSON(url, function(data) {
        LANG_MAP = data;

        $.each(LANG_MAP, function(key, value) {
            html += `<option value='${key}'>${value.fullname}</option>`;
        });
        $('#language-code').html(html);
        $('#language-code')[0].selectedIndex = -1;
    }).fail(function() {
        alert("Error: Cannot load languages");
    });
}

function formIsValid() {
    if(!$('form')[0].checkValidity()) {
        $('input[type="submit"').click();
        return false;
    } else {
        return true;
    }
}

function formSubmit() {
    if(!formIsValid() || !submitConfirm()) {
        return;
    }

    $('#response-msg #response-loading').show();
    
    let url = "/admin/taxonomy_add_language_L5";
    let data = `L5=${$('#L5 :selected').val()}&lang_code=${$('#language-code :selected').val()}`;

    $.post(url, data, function(response) {
        if(response.status) {
            alert(`${response.msg} - "${LANG_MAP[$('#language-code :selected').val()].fullname}"`);
            $('#language-code')[0].selectedIndex = -1;
        } else {
            alert(`ERROR: ${response.msg} - "${LANG_MAP[$('#language-code :selected').val()].fullname}"`);
        }
    }).fail(function(jqXHR, e) {
        alert(`Error: Cannot Add Language | Exception: ${e}`);
    }).always(function() {
        $('#response-msg #response-loading').hide();
    });
}

// Submit confirm in case user clicked accidentally.
function submitConfirm() {
    return confirm(`This will add "${LANG_MAP[$('#language-code :selected').val()].fullname}" language support!`);
}