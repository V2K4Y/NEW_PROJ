"use strict";

window.onload = init();

function init() {
    updateCard1();
    updateModalGroupDropdown();
    if (WHITELABEL_PRIVILEDGE_CLIENT) {
        $('#search_text').attr('placeholder', "Email or Phone No");
    }
}

function updateSelectedCount(element) {
    if ($('#select_all_check_box')[0].checked && $('[name="u_id"]:checked').length != $('[name="u_id"]').length) {
        $('#select_all_check_box')[0].checked = false;
        $('#select_all_check_box').data('all_over_selection', false);
    }
    if (!$('#select_all_check_box').data('all_over_selection')) {
        let total_count = $('[name="u_id"]:checked').length;
        let total_count_message = '';
        if (total_count > 0) {
            $('#multi_update_button button').text('Update users to classroom');
            if (total_count > 1) {
                total_count_message = `${$('[name="u_id"]:checked').length == $('[name="u_id"]').length ? 'All' : ''} ${total_count} students are selected on this page.`;
            } else if (total_count === 1) {
                total_count_message = `${total_count} student is selected on this page.`;
            }
            $('#total_select_count').text(total_count_message);
            $('#total_select_count').show();

            if($('#count_section').css('display') === 'none') {
                $('#count_section').show();
            }
            if($('#total_count_element').css('display') === 'none') {
                $('#total_count_element').show();
            }
        } else {
            $('#multi_update_button button').text('Select User To Update');
            $('#count_section').hide();
        }
        if($('[name="u_id"]:checked').length == $('[name="u_id"]').length) {
            $('#select_all_check_box')[0].checked = true;
        }
    }
}

function toggleAdvancedSearch() {
    const icon = document.getElementById('advanced-search-icon');
    const is_advance_search = icon.getAttribute('data-advanced') === 'true';
    if (is_advance_search) {
        icon.setAttribute('data-advanced', 'false');
        icon.classList.remove('text-primary');
    } else {
        icon.setAttribute('data-advanced', 'true');
        icon.classList.add('text-primary');
    }
}

function updateCard1(page_id = 1, user = null) {
    const icon = document.getElementById('advanced-search-icon');
    const is_advance_search = icon.getAttribute('data-advanced') === 'true';
    // Fills the Users table with groups and action
    var html = "";
    var request_ds = {
        'search_text': user,
        'page': page_id,
        'is_advance_search': is_advance_search
    }
    var url = "/wl_admin/classroom_assist/users?action=get_user_details";
    var current_page = page_id;
    $.get(url, request_ds, function(resp) {
        var json_data = resp.result.data;
        if (json_data.user_count) {
            var count = 0;
            $.each(json_data.data, function (index, data) {
                html += `
                    <tr>
                        <td class="align-middle" style="display: none;">
                            <label>
                                <input type="checkbox" value=${index} name="u_id" onchange="updateSelectedCount(this)">
                            </label>
                        </td>
                        <td class="align-middle">${ (count) + 1 + (current_page - 1) * 50}</td>
                        <td class="align-middle">${data[0]}</td>
                        <td class="align-middle">${data[1]}</td>
                        <td class="align-middle">${data[2]}</td>
                        <td class="align-middle">${data[3]}</td>
                        <td class="align-middle">
                            <button href="#myModal" onclick="modalUpdateForUserGroupEdit(this)" value=${index} type="button" class="btn btn-sm btn-primary" data-toggle="modal">
                                <i class="icons font-lg cui-arrow-left" style="vertical-align: middle;"></i>
                                <span style="vertical-align: middle;">&nbsp;Update Classroom</span>
                            </button>
                        </td>
                    </tr>
                `;
                count++;
            });
            // Update table
            $("#users_table_body").html(html);
            // Save filter data in DOM to use it for bulk allot user
            $("#users_table_body").data("filter_users_ds",btoa(JSON.stringify({
                'search_text': user ? user : "",
                'is_advance_search': is_advance_search
            })));
            html = "";
            var no_of_pages = Math.ceil(json_data.user_count / 50);
            var pages_with_pagination = pagination(page_id, no_of_pages);
            $.each(pages_with_pagination, function(_, data){
                if(isNaN(data)) {
                    html += `
                        <li class="page-item"><a class="page-link dot-pagination">${data}</a></li>
                    `;
                }
                else {
                    if (user) {
                        html += `
                            <li onclick="updateCard1(${data}, '${user}');" class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}"><a class="page-link">${data}</a></li>
                        `;        
                    }
                    else {
                        html += `
                            <li onclick="updateCard1(${data});" class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}"><a class="page-link">${data}</a></li>
                        `; 
                    }
                }
            });
            //Update pagination
            html = `
            <nav aria-label="..." style="float:${getCookie('lang') === '15' ? 'left' : 'right'};">
                <ul class="pagination">
                    ${html}
                </ul>
            </nav>
            `;
            $(".card-footer").html(html);
            $('#card_1').fadeIn();
            $('#total_select_count span').text(`${json_data.user_count}`);
            $('#total_select_count').data('total_selected_count', json_data.user_count);
            $('#total_count').text(json_data.user_count);
            if($('#select_all_check_box').data('all_over_selection')) {
                multiselectusers();
                selectall();
            } else {
                if ($('#bulk_update').parent().css('display') === 'none') {
                    $('#select_all_check_box').parent().parent().hide();
                    $('#bulk_update').show();
                    $('#bulk_update').parent().show();
                }
                $('#select_all_check_box').prop('checked', false);
                $('#count_section').hide();
            }
            if (!$('#select_all_check_box').data('all_over_selection') && $('#multi_update_button').css('display') === 'block') {
                multiselectusers();
            }
        } else {
            $('#users_table_body').html('<center><h3 class="text-center text-danger">No activity</h3><center>');
            $(".card-footer").html('');
        }
    });
    window.scrollTo(0, 0);
}

$(document).ready(function(){
    $('[data-toggle="tooltip"]').tooltip(); 
});

function updateModalGroupDropdown() {
    // Filling group dropdown
    var url = "/api/v1/wl_admin/classroom_assist/groups?action=grp_get"
    $.getJSON(url, function(resp){
        var html = "";
        if(resp.result.data.length) {
            // Update if 
            $.each(resp.result.data, function(idx, dt){
                html += `<option value="${dt[0]}">${dt[1]}</option>`
            });
            $('#st_group').html(html);
            $('#st_group').prop("selectedIndex", -1);
        } else {
            html = `No user group exists. Atleast add 1 Classroom ( <a class="active" href="/wl_admin/classroom_assist/groups">
            <i class="nav-icon icon-people"></i> Classroom</a> )`;
            $('#tab_add_group').html(html);
            $('#tab_remove_group').html(html);
        }
    });
}

function addGroupToUser(bulk_update) {
    if(!$('#st_group').val()) {
        if($('#st_group option').length) {
            generateAlert(false, "Select Classroom first !");
        } else {
            generateAlert(false, "Create atleast 1 group from 'Groups' option !");
        }
    } else {
        $('#ajax_loader').css('display', 'flex');
        $('#group_id').val($('#st_group').val());
        if(bulk_update) {
            // bulk_update is used to differentiate single And multiple update of group to users
            var url = "/wl_admin/classroom_assist/users?action=bulk_update";
        } else {
            // Update the group for particular student
            $('#user_id').val($('#modal_user_id').val());
            var url = "/wl_admin/classroom_assist/users?action=grp_add";
        }
        let formData = new FormData();
        if ($('#select_all_check_box').data('all_over_selection')) {
            formData.set('group_id', $('#group_id').val());
            formData.set('select_all', true);
            let filter = $("#users_table_body").data("filter_users_ds");
            if (filter && bulk_update) {
                filter = JSON.parse(atob(filter));   
                formData.set('search_text', filter.search_text);
                formData.set('is_advance_search', filter.is_advance_search);
            }
        } else {
            formData = new FormData($('#form_1')[0]);
        }
        $.ajax({
            type: 'POST',
            url: url,
            data: formData,
            processData: false,
            contentType: false,
            cache: false,
            success: function (resp) {
                if(resp.status) {
                    if ($('#select_all_check_box').data('all_over_selection')) {
                        generateAlert(true, "The classroom assignment process for students is currently underway. Upon completion, we will notify you via email.");
                    } else {
                        generateAlert(true, "Classroom Allotted Successfull");
                    }
                    setTimeout(() => {
                        window.location.reload();
                    }, 2000);
                } else {
                    generateAlert(false, resp.msg);
                }
            },
            error: function (xhr, status, err) {
                generateAlert(false, "Something went wrong");
            }
        }).always(() => {
            $('#ajax_loader').hide();
        });
        $('#myModal').modal("hide");
    }
}

function usersSelectedCheck() {
    // check if any checkbox is checked or not, before modal is called
    if($("#users_table td:first-child input:checked").length < 1) {
        generateAlert(false, "Select Some Users First");
    } else {
        $('#myModal').modal("show");
    }
}

function modalUpdateForUserGroupEdit(obj) {
    // Fills the existing groups for that student in modal with action
    var user_id = obj.value;
    var user_name = $(obj).parent().parent().find('td:eq(2)').html();
    $('#modal_user_id').val(user_id);
    $('.modal .modal-title').html(`Edit Classroom for <u>${user_name}</u>`);
    var url = `/wl_admin/classroom_assist/users?action=get_user_detail_by_user_id&user_id=${user_id}`;
    var html = ""
    $.getJSON(url, function(resp){
        if(resp.result.data.length) {
            $.each(resp.result.data, function(idx, vl){
                html +=`
                    <tr>
                        <td>${idx+1}</td>
                        <td>${vl[1]}</td>
                        <td>${vl[2]}</td>
                        <td><button onclick="deleteGroup(this.value)" value=${vl[0]} type="button" class="btn btn-sm btn-danger mt-1">Remove</button></td>
                    </tr>
                    `;
            });
            html = `
            <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                <thead class="thead-light">
                    <tr>
                        <th scope="col">#</th>
                        <th scope="col">Classroom Name</th>
                        <th scope="col">Description</th>
                        <th scope="col">Action</th>
                    </tr>
                </thead>
                <tbody>
                ${html}
                </tbody>
            </table>`;
        } else {
            html = `
                <div class="text-center">
                    <div>
                        <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                    </div>
                    <div class="text-muted">
                        No classroom alloted for this student
                    </div>
                </div>`;
        }
        $("#rm_group").html(html);
    });
}

function deleteGroup(group_id){
    // for delete particular student from group
    var user_id = $('#modal_user_id').val();
    var url = "/wl_admin/classroom_assist/users?action=grp_del";
    var formData = new FormData();
    formData.append('user_id', user_id);
    formData.append('group_id', group_id);
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            window.location = window.location.href;
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Somethinhg went wrong");
        }
    });
}

function multiselectusers(obj=null) {
    // Hiding The bulk upload button and showing update group button for multiple user update
    if (obj) {
        $(obj).fadeOut(500, function() {
            $('#multi_update_button').fadeIn(500);
        });
    }
    // Hiding existing groups tab from modal for bulk upload
    $('#nav_active_tests').parent().hide();
    // Showing the checkbox for multi-tick
    $("#users_table th:first-child, #users_table td:first-child").fadeIn(500);
    // Hiding the update group button in the last column of table
    $("#users_table th:last-child, #users_table td:last-child").fadeOut(500)
    // Changing the title of modal for bulk upload
    $('.modal .modal-title').html(`Add classroom for <u>Multiple Users</u>`);
    // adding 'this' attribute to submitBtn to differentiate between bulk_update and single_update
    $('#submitBtn').attr("onclick", "addGroupToUser(this)");
    $("#users_table_body tr:first-child").append(`
        <td rowspan="50">
            <div id="multi_update_button" style="display:${$('#select_all_check_box').data('all_over_selection') ? 'block' : 'none'};" class="my-1">
                <button onclick="usersSelectedCheck()" value="" type="button" class="mb-1 btn btn-sm btn-warning"  >
                    Select User To Update
                </button>
            </div>
        </td>
    `);
}

function selectall() {
    if( $("#users_table th:first-child input").is(":checked") ) {
        $("#users_table td:first-child input").prop('checked', true);
        updateSelectedCount();
        $('#count_section').show();
        $('#multi_update_button button').text('Update users to classroom');
    } else {
        $("#users_table td:first-child input").prop('checked', false);  
        $('#count_section').hide();
        $('#select_all_check_box').data('all_over_selection', false);
        $('#multi_update_button button').text('Select User To Update');

    }
}

function selectAllOver(element) {
    let total_selected_count = $('#total_select_count').data().total_selected_count;
    if(total_selected_count) {
        $('#select_all_check_box').prop('checked', true);
        $('#total_select_count').text(`All ${total_selected_count} students are selected.`);
        $('#select_all_check_box').data('all_over_selection', true);
    }
    $('[name="u_id"]').prop('checked', true);
    $('#total_count_element').hide();
}

//pagination system with dot
function pagination(current, last) {
    var diff = 3, left = current - diff, right = current + diff + 1, paginationData = [], prev_i;
    for (var i = 1; i <= last; i++) {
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


//######## UTILITY FUNCTIONS #################################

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
    $(".egAlertTop").fadeIn(700).delay(1000).fadeOut();
}

//############################################################