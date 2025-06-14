/*
The code is magical & at the same time old.
Some millennia ago, when the idea of creating a panel to input questions was born, the first target was to carry
a zen like minimalism with no external library dependancy. That also excluded jQuery.
Everything was written in pure Javascript and its first version looked as shown below:

https://drive.google.com/file/d/1s7TBpCPPeZ9aNoGWACN8SbuL69pzK_Wr/view?usp=sharing

Later jQuery was added to support more heavier frameworks. And below code remains to be ported to utilize that,
and do the same things in less lines of code.
*/


/*
Last taxonomy ID is important and its concept has to be understood well.
Whenever any page that imports this js starts execution by calling function "updateL0()", and so its acts as the entry point.
Now all pages which import this won't have all levels present in the page.
So when updateL0() is called, they also pass the last level which is present.
Based on it, 2 behavioural changes happen in the below code:
    1. Any update or execution beyond that level will be stopped.
    2. An action will get associated with that level as passed,
       which will function to toggle the display of tag with class "card_002".
       At the same time a custom defined trigger "card_visible" will be called, that can be caught in the accompanying JS,
       to trigger its logic.
*/
LAST_TAXONOMY_ID = null;
let LEVEL_DATA_URL_MAPPING = {};

function ajax(url, id, callback) {
    // No need to call if the ID is not present. It can happen when some other JS is trying to use it and not all ids are present.
    if(!document.getElementById(id)) {
        return;
    }
    var xmlhttp = new XMLHttpRequest();
    xmlhttp.onreadystatechange = function () {
        if (this.readyState == 4 && this.status == 200) {
            if (this.responseText) {
                apiResponseHandler(JSON.parse(this.responseText));
            }
        }
    }

    function apiResponseHandler(response_text) {
        let myArr = response_text;
        var options = "";
        for (var idx = 0; idx < myArr.length; ++idx) {
            child = myArr[idx];
            options += `<option value="${child[0]}"> ${child[1]}</option>`;
        }
        obj = document.getElementById(id);
        obj.innerHTML = options;
    
        console.log(">> 68 :", id, "cookie value", getCookies()["qs_" + id])
        c_val = getCookies()["qs_" + id];
        if (c_val) {
            obj.value = c_val;
        } else {
            obj.selectedIndex = -1;
        }
        /*
        Dispatch custom event below, but only after updating the select value is updated above.
        It should be triggered after update because when any other script detects the event "taxonomy_dropdown_updated", they would expect that the select is also updated.
    
        This is useful in following scenarios:
            >> Because the dropdown is updated by JS, its easy to hook any action with the update of any level.
                Otherwise it would require MutationObserver to detect changes in DOM
        */
        var event = new Event('taxonomy_dropdown_updated');
        obj.dispatchEvent(event);
    
        // Invoke callback if attached
        if (callback) {
            chain(id);
        }
    }

    let local_cache_data = LEVEL_DATA_URL_MAPPING[url];
    if (!local_cache_data) {
        xmlhttp.open("GET", url, true);
        xmlhttp.send();
    } else {
        apiResponseHandler(local_cache_data);
    }
    return true;
}

function saveLocalCacheData(call_back) {
    let url = '/api/v1/generic_handler';
    let data = {
        'action' : 'get_taxonomy_data',
        'L5_id' : getCookies()["qs_L5"]
    }
    $.get(url, data, (response) => {
        if (response.status) {
            if (response.result.data) {
                LEVEL_DATA_URL_MAPPING = JSON.parse(response.result.data)
                call_back();
            } else {
                alert('Something went wrong.');
            }
        } else{
            alert(response.msg);
        }
    });
   
}

function updateL0(lti, no_dropdown_case=false, cache_updated=false) {
    if (no_dropdown_case && !cache_updated) {
        saveLocalCacheData(() => {
            updateL0(lti, no_dropdown_case, true);
        });
    } else {
        // Update global
        LAST_TAXONOMY_ID = lti;
        // Start chain callbacks
        var url = "/admin/updateAjaxL0";
        ajax(url, "L0", true);
    }
}

function updateL1(callback = false) {
    L0_id = document.getElementById("L0").value;
    if (!L0_id)
        return;
    var url = "/admin/updateAjaxL1?L0_id=" + L0_id;
    ajax(url, "L1", callback);
}
function updateL2(callback = false) {
    L1_id = document.getElementById("L1").value;
    if (!L1_id)
        return;
    var url = "/admin/updateAjaxL2?L1_id=" + L1_id;
    ajax(url, "L2", callback);
}
function updateL3(callback = false) {
    L2_id = document.getElementById("L2").value;
    if (!L2_id)
        return;
    var url = "/admin/updateAjaxL3?L2_id=" + L2_id;
    ajax(url, "L3", callback);
}
function updateL4(callback = false) {
    L3_id = document.getElementById("L3").value;
    if (!L3_id)
        return;
    var url = "/admin/updateAjaxL4?L3_id=" + L3_id;
    ajax(url, "L4", callback);
}
function updateL5(callback = false) {
    L4_id = document.getElementById("L4").value;
    if (!L4_id)
        return;
    var url = "/admin/updateAjaxL5?L4_id=" + L4_id;
    ajax(url, "L5", callback);
}
function updateL5_Section(callback = false) {
    L5_id = document.getElementById("L5").value;
    if (!L5_id)
        return;
    var url = "/admin/updateAjaxL5_Section?L5_id=" + L5_id;
    ajax(url, "L5_Section", callback)
}
function updateL5_SectionMarks(callback = false) {
    L5_id = document.getElementById("L5").value;
    L5_Section = document.getElementById("L5_Section").value;
    if (!L5_Section)
        return;
    /*
    When the question is getting edited, then the marking section is pre-rendered. So we don't need to update,
    as by default it should be highlighting the stored data, instead of cookie data.
    And whether question is getting "added" or "edited", it can be distinguished by the respective "absence" or "presence" of id: "hidden_q_no"
    */
    hidden_q_obj = document.getElementById("hidden_q_no");
    if (hidden_q_obj)
        return;
    url = "/admin/updateAjaxL5_SectionMarks?L5_id="+ L5_id +"&L5_Section=" + L5_Section;
    customSectionAjax(url, updateL5_SectionMarksCallback);
}
function updateL5_SectionMarksCallback(data) {
    // this trigger is received by the init_ontrigger() in add_question.js
    $.event.trigger({
        'type': 'add_question_ready',
        'length': data.lang_supported.length,
        'lang_supported': data.lang_supported,
        'slug_pos': data.slug_pos,
        'slug_neg': data.slug_neg,
        'curr_que': data.curr_que,
        'sec_topic': data.sec_topic,
        'topic_tag_ids_which_must_has_passage': data.topic_tag_ids_which_must_has_passage
    });
    // Update the modal used for loading data from another question.
    /*
    This function is meant to update the modal in case of new question addition.
    There is one more way the load question dropdown can be updated and that is during the edit case.
    Most of the things that happen during edit case are done by other parts just to make things efficient to not do any more API call.
    Such design decision was made to optimize every milli-second as this page would be used by many content-ops people.
    It has done some good but at the same time messed up the clarity of overall control flow.
    */ 
    var html = "";
    for(var q_no=1; q_no < data.curr_que; ++q_no) {
        // As per the convention, the number which is sent to backend will follow the index rule of starting from 0
        html += `<option value="${q_no-1}">${q_no}</option>`;
    }
    $('#que_no_to_load_que_data').html(html);
}
// Custom section ajax is used as it doesn't fit into the style of execution of original ajax() also defined here.
function customSectionAjax(url, call_back) {
    var xmlhttp = new XMLHttpRequest();
    xmlhttp.onreadystatechange = function () {
        if (this.readyState == 4 && this.status == 200) {
            var data = JSON.parse(this.responseText);
            call_back(data);
        }
    }
    xmlhttp.open("GET", url, true);
    xmlhttp.send();
}
// This helps to call the next in the chain, if any time update is called with callback set to 'true'
function chain(level) {
    console.log(">> 112:", level);
    if (level == "L0") {
        updateL1(true);
    }
    else if (level == "L1") {
        updateL2(true);
    }
    else if (level == "L2") {
        updateL3(true);
    }
    else if (level == "L3") {
        updateL4(true);
    }
    else if (level == "L4") {
        updateL5(true);
    }
    else if (level == "L5") {
        updateL5_Section(true);
    }
    else if (level == "L5_Section") {
        updateL5_SectionMarks(true);
    }
    conditionalCardShowHide(level);
}
// In case any dropdown is updated, this call the concerned update, and clears the subsequent selections.
function cascadeClear(cidx) {
    var o = ['L1', 'L2', 'L3', 'L4', 'L5', 'L5_Section', 'max_marks', 'neg_marks', 'lang_code', 'qa_template'];
    var f = [updateL1, updateL2, updateL3, updateL4, updateL5, updateL5_Section, updateL5_SectionMarks]
    for (var idx = cidx; idx < o.length; idx++) {
        if (idx == cidx)
            f[idx]();
        else {
            $(`#${o[idx]}`).html("");
        }
        // Chain is always called from the next id for which the cookie was originally set after selection.
        // Hence it should be deleted for all descendents of that selection.
        deleteCookie("qs_"+o[idx]);
    }
}
// Sets the cookie for the callee, and calls cascade clear.
function Order(selectVal, level) {
    setCookie(level, selectVal);

    if (level == "qs_L0") {
        cascadeClear(0);
    }
    else if (level == "qs_L1") {
        cascadeClear(1);
    }
    else if (level == "qs_L2") {
        cascadeClear(2);
    }
    else if (level == "qs_L3") {
        cascadeClear(3);
    }
    else if (level == "qs_L4") {
        cascadeClear(4);
    }
    else if (level == "qs_L5") {
        cascadeClear(5);
    }
    else if (level == "qs_L5_Section") {
        cascadeClear(6);
    }
    // This shoud be called at end because cookie needs to be cleared first, which would be ensured by cascadeClear()
    conditionalPageRefresh(level);
    conditionalCardShowHide(level);
}
function conditionalCardShowHide(level) {
    /*
    For conditionally toggling the display of action card
    This is called in 2 functions:
        1. chain(): When updates happen by chain
            > This happens when page is loaded and cookies are found
            > So if the actual cookie for "LAST_TAXONOMY_ID" is found then we would want the card to become visible
        2. Order(): When manually a selction is made in dropdown
            > Here if a change of selection is made we would the card to toggle visibility based on the level.
    
    It is also responsible for ensuring 3 things:
        1. The prefix "qs_" is not there. Because we are comparing name, and only cookie names have that prefixed.
           And because chain() can also call this, which is entirely driven by cookie, we can have issues.
        2. The card shouldn't appear if the cookie for the target level is not set even though the target function is called.
           This can happen, when L5 loads L5_Section, and no cookie exists.
        3. When called by levels except the top 7, it should remain non-functional. Otherwise lower levels like "max_marks" can also make the card invisible.
           The top 7 levels in order are: ['L0', 'L1', 'L2', 'L3', 'L4', 'L5', 'L5_Section']
    */
    var allowed_levels = ['L0', 'L1', 'L2', 'L3', 'L4', 'L5', 'L5_Section'];
    level = level.replace("qs_", "");       // Clean in case "qs_" suffix is there
    if (allowed_levels.indexOf(level) == -1 || !(["qs_" + level] in getCookies())) {
        return;
    }
    if (level == LAST_TAXONOMY_ID) {
        $.event.trigger({
            'type': 'card_visible'
        })
        $('.card_002').fadeIn(500);
    } else {
        $('.card_002').fadeOut(500);
    }
}
function conditionalPageRefresh(level) {
    /*
    Conditional page refresh is there to refresh the page, when question is being edited, and a taxonomy change happens or language change happens.
    This is to to avoid any unwanted configuration in taxonomy that can mess up the question submit situation.
    Also the page refresh differes in 2 ways:
        1. triggered by id "lang_code"
            > Here the target link should be the exact URL, as the idea was to load the exact question for editing,
              in the language of choice
        2. triggered by ids in "allowed_levels"
            > Here the end target link would be the current page without the "q_no" query string
    */
    if(document.getElementById("hidden_q_no")) {
        var allowed_levels = ['L0', 'L1', 'L2', 'L3', 'L4', 'L5', 'L5_Section'];
        level = level.replace("qs_", "");       // Clean in case "qs_" suffix is there
        if (level == 'lang_code') {
            window.location.reload(true);
        } else if (allowed_levels.indexOf(level) != -1) {
            window.location = window.location.pathname;
        }
    }
}
function setCookie(name, value) {
    console.log(`## cookie set: ${name} (${value})`);
    document.cookie = `${name}=${value};`;
}
function deleteCookie(name) {
    console.log('## cookie deleted:', name)
    document.cookie = name + '=;expires=Thu, 01 Jan 1970 00:00:01 GMT;';
}
function getCookies() {
    var pairs = document.cookie.split(";");
    var cookies = {};
    for (var i = 0; i < pairs.length; i++) {
        var pair = pairs[i].split("=");
        cname = (pair[0] + '').trim();
        cvalue = unescape(pair[1]).replace(/['"]+/g, '');
        cvalue = cvalue.replace('\\054', ',');
        cookies[cname] = cvalue;
    }
    return cookies;
}