"use strict"

var state_city_data = {},
    state_id_name_map = {};
window.onload = init();

function ajax(url, callback) {
    var xmlhttp = new XMLHttpRequest();
    xmlhttp.onreadystatechange = function () {
        if (this.readyState == 4 && this.status == 200) {
            var myArr = JSON.parse(this.responseText);
            callback(myArr);
        }
    }
    xmlhttp.open("GET", url, true);
    xmlhttp.send();
}

function init() {
    // State callback
    var url = '/static/json/states.json';
    ajax(url, stateCallback);
    document.getElementById("user_qualification").selectedIndex = -1;
    // Initialize the auto-generate password tooltip
    $('[data-toggle="tooltip"]').tooltip();
    // Load the groups data
    loadAllUserGroups();
}

function loadAllUserGroups() {
    var url = "/api/v1/wl_admin/classroom_assist/groups?action=grp_get"
    $.getJSON(url, function(resp){
        var html = "";
        if(resp.result.data.length) {
            // Update the card if at-least 1 group exists
            var html = "";
            $.each(resp.result.data, function(idx, dt){
                html += `<option value="${dt[0]}">${dt[1]}</option>`;
            });
            $('#user_batch').html(html);
            $("#user_batch").prop("selectedIndex", -1);
        } else {
            html = `<option disabled>-- NO USER BATCH EXISTS --</option>`;
            $('#user_batch').html(html);
            $("#user_batch").prop("selectedIndex", 0);
        }
    });
}

function stateCallback(states) {
    var state_dropdown_html = "";
    for (var i=0; i<states.length; ++i) {
        state_id_name_map[states[i].id] = states[i].name;
        state_city_data[states[i].name] = [];
        state_dropdown_html += `<option value="${states[i].name}"> ${states[i].name}</option>`;
    }
    document.getElementById("user_state").innerHTML = state_dropdown_html;
    document.getElementById("user_state").selectedIndex = -1;

    // City Callback
   var url = '/static/json/cities.json';
    ajax(url, cityCallback);
}

function cityCallback(cities) {
    for (var i=0; i<cities.length; ++i) {
        var state_id = cities[i].state_id;
        if (state_id in state_id_name_map) {
            var state_name = state_id_name_map[state_id];
            if (state_name in state_city_data) {
                state_city_data[state_name].push(cities[i].name);
            }
        }
    }
}

function updateCities() {
    var city_dropdown_html = "";
    var city_array = state_city_data[document.getElementById("user_state").value];
    for (var i=0; i < city_array.length; ++i) {
        city_dropdown_html += `<option value="${city_array[i]}"> ${city_array[i]}</option>`;
    }
    document.getElementById("user_city").innerHTML = city_dropdown_html;
    document.getElementById("user_city").selectedIndex = -1;
}

function create_user() {
    // Check form validity
    if (!$('form')[0].checkValidity()) {
        $('form').find(':submit').click();
        return;
    }
    // Aggregate data
    var data = {};
    $.each($('form').serializeArray(), function(_, field) {
        data[field.name] = field.value;
    });
    // Phone length validation
    if(data.user_phone.length != 10) {
        generateAlert(false, "Phone number should have 10 digits only !");
        return;
    }
    // Phone all digit validation
    if(!/^\d+$/.test(data.user_phone)) {
        generateAlert(false, "Phone number should only contain digits !");
        return;
    }
    // Post Data
    var url = '/api/v1/wl_admin/classroom_assist/create_user';
    $.post(url, data).done(function(resp) {
        if(resp.status) {
            generateAlert(true, 'User added successfully');
            resetFields();
        } else {
            generateAlert(false, resp.msg);
        }
    }).fail(function() {
        alert("Something went wrong");
    });
}

function generateRandomPassword() {
    // Source: https://stackoverflow.com/a/9719815
    var randomstring = Math.random().toString(36).slice(-8);
    $('#user_password').val(randomstring);
}

function toggleMoreUserData(curr_obj) {
    // If it has mb-0, it means it was in a collapsed state. Hence remove the mb-0 class at start
    if($(curr_obj).parent().parent().hasClass('mb-0')) {
        $(curr_obj).parent().parent().removeClass('mb-0');
    } else {
        // This is set to trigger after 300ms, because animation ends at 600ms, and for a smooth padding removal and addition, this is the sweet spot.
        setTimeout(function() { $(curr_obj).parent().parent().addClass('mb-0'); }, 300);
    }
    $('#hidden_extra_user_fields').toggle(600);
}

function resetFields() {
    // After a successfull submit, reset all the input fields
    $.each($('form').serializeArray(), function(_, field) {
        // Currently there are only 2 fields: "select", "input"
        if($(`#${field.name}`).is('select')) {
            $(`#${field.name}`)[0].selectedIndex = -1;
        } else {
            $(`#${field.name}`).val('');
        }
    });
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