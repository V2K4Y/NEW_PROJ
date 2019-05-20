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
    // Initialize the tooltip
    $('[data-toggle="tooltip"]').tooltip();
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
    var data = {
        'name': document.getElementById("user_name").value,
        'phone': document.getElementById("user_phone").value,
        'email': document.getElementById("user_email").value,
        'password': document.getElementById("user_password").value,
        'state': document.getElementById("user_state").value,
        'city': document.getElementById("user_city").value,
        'qualification': document.getElementById("user_qualification").value
    }

    // Check form validity
    if (!$('form')[0].checkValidity()) {
        $('form').find(':submit').click();
        return;
    }

    // Ensure data is valid
    if(data.phone.length != 10) {
        generateAlert(false, "Phone number should have 10 digits only !");
        return;
    }

    var xmlhttp = new XMLHttpRequest();
    xmlhttp.onreadystatechange = function () {
        if (this.readyState == 4 && this.status == 200) {
            var myArr = JSON.parse(this.responseText);
            if(myArr.status) {
                generateAlert(true, 'User added successfully');
            }
            else {
                generateAlert(false, myArr.msg);
            }
        }
        return (false);
    }
    xmlhttp.open("POST", '/api/v1/wl_admin/classroom_assist/create_user', true);
    xmlhttp.setRequestHeader("Content-Type", "application/json;charset=UTF-8");
    xmlhttp.send(JSON.stringify(data));
    return (false);
}

function generateRandomPassword() {
    // Source: https://stackoverflow.com/a/9719815
    var randomstring = Math.random().toString(36).slice(-8);
    $('#user_password').val(randomstring);
}

function toggleMoreUserData(curr_obj) {
    $('#hidden_extra_user_fields').toggle(600, function() {
    });
}

function resetUser() {
    document.getElementById("user_name").value = '';
    document.getElementById("user_phone").value = '';
    document.getElementById("user_email").value = '';
    document.getElementById("user_password").value = '';
    document.getElementById("user_state").selectedIndex = -1;
    document.getElementById("user_city").selectedIndex = -1;
    document.getElementById("user_qualification").selectedIndex = -1;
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