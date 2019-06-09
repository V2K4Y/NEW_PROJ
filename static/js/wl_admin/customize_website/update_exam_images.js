window.onload = init();

NAME_SEPARATORS = ` &nbsp;<i class="icons cui-chevron-right"></i>&nbsp; `;    // The separators used for separating level names showing their location

function init() {
    $('.card_001').fadeIn(500);
    updateL0("L2");
    listAllExistingL2Images();
}

function listAllExistingL2Images() {
    // List all existing L2 Single Description Page added till now
    var html = "";
    var url = "/wl_admin/customize_website/add_exam_images?action=get_existing_images";
    $.getJSON(url, function (resp) {
        if (resp.result.data.length) {
            // Separator for l0_name, l1_name & l2_name
            $.each(resp.result.data, function (idx, l2_info) {
                html += `
                    <tr>
                        <td class="align-middle">${idx+1}</td>
                        <td class="align-middle">${l2_info.slice(0, l2_info.length-2).join(NAME_SEPARATORS)}</td>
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
        } else {
            html = `
                <div class="text-center">
                    <div>
                        <i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i>
                    </div>
                    <div class="text-muted">No exam image added</div>
                </div>`;
        }
        $('#existing_l2_images').html(html);
        $('#card_2').fadeIn(500);
    });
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

// ####################### UTILITY FUNCTIONS ###########################################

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