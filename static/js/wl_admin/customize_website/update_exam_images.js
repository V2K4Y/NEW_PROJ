window.onload = init();

var SEARCH_FIELDS = ['exam_name'];
var NAME_SEPARATORS = ` &nbsp;<i class="icons cui-chevron-right"></i>&nbsp; `;    // The separators used for separating level names showing their location

function init() {
    $('.card_001').fadeIn(500);
    updateL0("L2");
    listAllExistingL2Images();
}

function listAllExistingL2Images(page_id = 1) {
    // List all existing L2 Single Description Page added till now
    var url = `/wl_admin/customize_website/add_exam_images?action=get_existing_images`;
    var request_ds = generateRequestDS();
    request_ds['page'] = page_id;

    $.getJSON(url, request_ds, function (resp) {
        if (resp.status) {
            var json_data = resp.result.data;
            var html_table = "", html_footer = "";
            if(json_data['paged_results'].length) {
                html_table = generateTableHTML(json_data['paged_results'], page_id);
                var no_of_pages = Math.ceil(json_data['count'] / 25);
                if(no_of_pages > 1) {
                    // Show Pagination only if "no_of_pages" is more than 1
                    var pages_with_pagination = getPaginationArrayWithDots(page_id, no_of_pages);
                    $.each(pages_with_pagination, function(_, data){
                        if(isNaN(data)) {
                            html_footer += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                        } else {
                            html_footer += `
                                <li onclick="listAllExistingL2Images(${data});" class="page-item ${(page_id == data || (!page_id && data == 1)) ? 'active' : ''}">
                                    <a class="page-link">${data}</a>
                                </li>`;
                        }
                    });
                    html_footer = `
                        <nav aria-label="..." style="float:right;">
                            <ul class="pagination flex-wrap">
                                ${html_footer}
                            </ul>
                        </nav>`;
                }
            } else {
                html_table = `
                    <div class="text-center">
                        <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                        <div class="text-muted">No exam image added</div>
                    </div>`;
            }
        }
        $('#existing_l2_images').html(html_table);
        $('#card_2 .card-footer').html(html_footer);
        $('#card_2').fadeIn(500);
    });
}

function generateTableHTML(filter_data, current_page) {
    var html = "";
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

    $.each(filter_data, function (idx, l2_info) {
        html += `
            <tr>
                <td class="align-middle">${idx+1 + (current_page - 1) * 25}</td>
                <td class="align-middle">${l2_info.slice(0, l2_info.length-2).map(serachKeyHighlighter).join(NAME_SEPARATORS)}</td>
                <td class="align-middle">
                    <form method="POST" enctype="multipart/form-data" style="display: none;">
                        <input type="file" name="l2_file" onchange="editFileAdded(this)" >
                    </form>
                    <button class="btn btn-sm btn-primary save_btn" type="button" onclick="editExistingImage(this, edit=false, save=true, l2_id=${l2_info[3]})" style="display: none;">Save</button>
                    <button class="btn btn-sm btn-warning edit_btn" type="button" onclick="editExistingImage(this, edit=true, save=false, l2_id=null)">Edit Image</button>
                    <button class="btn btn-sm btn-danger del_btn" type="button" onclick="deleteExistingImage(this, ${l2_info[3]})">Delete Image</button>
                </td>
            </tr>`;
    });
    html = `
        <table class="table table-smtable-responsive-sm table-bordered mb-0 text-center">
            <thead class="thead-light">
                <tr>
                    <th class="align-middle">#</th>
                    <th class="align-middle">Page Location</th>
                    <th class="align-middle">Action</th>
                </tr>
            </thead>
            <tbody>${html}</tbody>
        </table>`;

    return html;
}

function submitImage() {
    var form_valid = true;
    $.each($('form'), function(_, form) {
        if(!form.checkValidity()) {
            $(form).find("input[type='submit']").click();
            form_valid = false;
            return false;
        }
    })
    if(!form_valid) {
        return;
    }

    var formData = new FormData($('#new_image_submit_form')[0]);
    formData.append("l2_id", $("#L2").val());
    var url = "/wl_admin/customize_website/add_exam_images?action=add_image";
    $.ajax({
        type: 'POST',
        url: url,
        data: formData,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            generateAlert(true, "Successfully Added");
            $('#new_image_submit_form input[name="l2_file"]').val("");
            imageChangeHandlerButtonClick($('#new_image_submit_form .change_btn')[0]);      // Delete the existing image from interface
            listAllExistingL2Images();                                                      // Update the list in next card
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Something went wrong");
        }
    });
}

function editExistingImage(btn_obj, edit=false, save=false, l2_id=null) {
    var td_handle = $(btn_obj).parent();
    if(edit) {
        $(td_handle).find('.del_btn').fadeOut(200);
        $(td_handle).find('.edit_btn').fadeOut(200, function() {
            $(td_handle).find('form').fadeIn();
        });
    } else if(save) {
        var formData = new FormData($(td_handle).find('form')[0]);
        formData.append("l2_id", l2_id);
        var url = "/wl_admin/customize_website/add_exam_images?action=add_image";
        $.ajax({
            type: 'POST',
            url: url,
            data: formData,
            processData: false,
            contentType: false,
            cache: false,
            success: function () {
                generateAlert(true, "Successfully Updated");
                $(td_handle).find('.save_btn').fadeOut(200, function() {
                    $(td_handle).find('.del_btn').fadeIn(200);
                    $(td_handle).find('.edit_btn').fadeIn(200);
                });
            },
            error: function (xhr, status, err) {
                generateAlert(false, "Something went wrong");
            }
        });
    }
}

function deleteExistingImage(btn_obj, l2_id) {
    if(!confirm("This will delete the image ! Are you sure ?")) {
        return;
    }
    var url = "/wl_admin/customize_website/add_exam_images?action=del_image";
    var data = {'l2_id': l2_id};
    $.post(url, data, function() {
        // Remove the current tr
        $(btn_obj).parent().parent().remove();
        // Update with empty message if no "tr" exists in table body
        if(!$("#existing_l2_images tbody tr").length) {
            html = `
                <div class="text-center">
                    <div>
                        <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                    </div>
                    <div class="text-muted">No exam image added</div>
                </div>`;
            $('#existing_l2_images').html(html);
        }
        // Show alert
        generateAlert(true, "Successfully deleted");
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    });
}

// ##################################### EVENT LISTENERS ##############################################

// Make filter form enter button to prevent default submit and choose get
$('form').on('keypress', function(e) {
    var keyCode = e.keyCode || e.which;
    if (keyCode === 13) { 
        applyFilter();  // Show all existing images
        e.preventDefault();         // Prevent default behaviour
        return false;               // Prevent default behaviour
    }
});

// ####################### UTILITY FUNCTIONS ###########################################

function resetFilter() {
    $('#exam_name').val('');
    $('.cross').fadeOut(400);
    applyFilter();
}

function applyFilter() {
    listAllExistingL2Images();
}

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
    return request_ds;
}

function getPaginationArrayWithDots(current, last) {
    // Pagination system with dot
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

function imageChangeHandlerButtonClick(btn_obj) {
    $(btn_obj).parent().find('img').fadeOut(200, function() {
        $(btn_obj).fadeOut(200);
        $(btn_obj).parent().find('input[name="l2_file"]').val("");
        $(btn_obj).parent().find('input[name="l2_file"]').fadeIn(1500);
    });
}

function showAddedImage(input) {
    // Check image dimension before adding
    imageDimensionCheck(input, function() {
        if (file = input.files[0]) {
            var reader = new FileReader();
            reader.onload = function(e) {
                var img_handle = $(input).parent().find('img');
                img_handle.attr('src', e.target.result);
                $(input).fadeOut(200, function() {
                    $(input).parent().find('img').fadeIn(200);
                    $(input).parent().find('button').fadeIn(1500);
                });
            }
            reader.readAsDataURL(file);
        }
    })
}

function showHideCrossBtn() {
    if($('#exam_name').val().trim() == '') {
        $('.cross').fadeOut(400);
    } else {
        $('.cross').fadeIn(400);
    }
}

function editFileAdded(input) {
    // Check image dimension before editing
    if(!imageDimensionCheck(input, function() {
        var td_handle = $(input).parent().parent();
        $(td_handle).find('form').fadeOut(200, function() {
            $(td_handle).find('.save_btn').fadeIn();
        })
    }));
}

function imageDimensionCheck(input, callback) {
    var URL = window.URL || window.webkitURL;
    if (file = input.files[0]) {
        var img = new Image();
        img.onload = function () {
            if (img.width != 56 && img.height != 56) {
                generateAlert(false, "Image dimension should be: 56 x 56");
                $(input).val('');
            } else {
                callback();
            }
        };
        img.src = URL.createObjectURL(file);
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