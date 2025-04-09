window.onload = init();

const NAME_SEPARATORS = ` &nbsp;<i class="icons cui-chevron-right"></i>&nbsp; `;    // The separators used for separating level names showing their location

function init() {
    updateImageTable('existing_images');            // Create Existing Image Table
    updateImageTable('missing_images');             // Create Missing Image Table
}

function updateImageTable(card_id, page_id = 1) {
    function generatePaginationHTML(current_page, data_count, max_row_per_page) {
        let html = "";
        let no_of_pages = Math.ceil(data_count / max_row_per_page);
        if(no_of_pages > 1) {
            // Show Pagination only if "no_of_pages" is more than 1
            let pages_with_pagination = getPaginationArrayWithDots(current_page, no_of_pages);
            $.each(pages_with_pagination, function(_, data){
                if(isNaN(data)) {
                    html += `<li class="page-item"><a class="page-link dot-pagination">${data}</a></li>`;
                } else {
                    html += `
                        <li onclick="updateImageTable('${card_id}', ${data});" class="page-item ${(current_page == data) ? 'active' : ''}">
                            <a class="page-link">${data}</a>
                        </li>`;
                }
            });
            html = `
                <nav aria-label="..." style="float: ${getCookie('lang') === '15' ? 'left' : 'right'};">
                    <ul class="pagination flex-wrap">
                        ${html}
                    </ul>
                </nav>`;
        }
        return html;
    }

    function generateRequestDS() {
        // Generate the datastructure that will be sent to the server as part of POST request of getting L5 for
        let request_ds = {};
        let search_fields = ['exam_name'];
        $.each(search_fields, function(_, field_name) {
            let cleaned_val = ($(`#${card_id} input[name="${field_name}"]`).val() || '').trim();
            if(!cleaned_val) {
                // empty should always be null
                cleaned_val = null;
            }
            request_ds[field_name] = cleaned_val;
        });
        return request_ds;
    }

    // List all existing L2 Single Description Page added till now
    let url = `/wl_admin/customize_website/add_exam_images?action=get_${card_id}`;
    let request_ds = generateRequestDS();
    request_ds['page'] = page_id;
    $.getJSON(url, request_ds, function (resp) {
        if (resp.status) {
            let json_data = resp.result.data;
            let html_table = "", html_footer = "";
            if(json_data['paged_results'].length) {
                if(card_id == 'existing_images') {
                    html_table = generateExistingImgTableHTML(card_id, json_data['paged_results'], page_id, json_data['max_row_per_page']);
                } else {
                    html_table = generateMissingImgTableHTML(card_id, json_data['paged_results'], page_id, json_data['max_row_per_page']);
                }
                html_footer = generatePaginationHTML(page_id, json_data['count'], json_data['max_row_per_page']);
                $(`#${card_id} .table_area`).html(html_table);
            } else {
                noDataAction(card_id);
            }
            $(`#${card_id} .card-footer`).html(html_footer);
        }
        $(`#${card_id}`).fadeTo(500, 1);
    });
    if (card_id === 'existing_images') {
        window.scrollTo(0, 0);
    } else {
        window.scrollTo(0, 1200);
    }
}

function generateExistingImgTableHTML(card_id, filter_data, current_page, max_row_per_page) {
    let html = "";
    let search_keyword = ($(`#${card_id} input[name="exam_name"]`).val() || '').trim().toLowerCase();           // We turn it to lower case for case-insensitive highlighting
    function serachKeyHighlighter(full_name) {
        // This function highlights the "search_keyword" in the "full_name" via HTML syntax in case in-sensitive way.
        // And if there was no "search_keyword" it returns the original "full_name".
        if(search_keyword) {
            let start_index = full_name.toLowerCase().indexOf(search_keyword);                                  // We turn it to lower case for case-insensitive highlighting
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
                <td class="align-middle">${idx+1 + (current_page - 1) * max_row_per_page}</td>
                <td class="align-middle" style="min-width:20em">${l2_info.slice(0, l2_info.length-2).map(serachKeyHighlighter).join(NAME_SEPARATORS)}</td>
                <td class="align-middle" style="min-width:20em">
                    <form method="POST" enctype="multipart/form-data" style="display: none;">
                        <input type="file" name="l2_file" onchange="editFileAdded(this)" accept=".jpg, .jpeg, .png, .svg">
                    </form>
                    <button class="btn btn-sm btn-primary save_btn" type="button" onclick="editExistingImage(this, edit=false, save=true, l2_id=${l2_info[3]})" style="display: none;">Save</button>
                    <button class="btn btn-sm btn-warning edit_btn" type="button" onclick="editExistingImage(this, edit=true, save=false, l2_id=null)">Edit Image</button>
                    <button class="btn btn-sm btn-danger del_btn" type="button" onclick="deleteExistingImage(this, ${l2_info[3]})">Delete Image</button>
                </td>
            </tr>`;
    });
    html = `
        <table class="table table-bordered">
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

function generateMissingImgTableHTML(card_id, filter_data, current_page, max_row_per_page) {
    let html = "";
    let search_keyword = ($(`#${card_id} input[name="exam_name"]`).val() || '').trim().toLowerCase();          // We turn it to lower case for case-insensitive highlighting
    function serachKeyHighlighter(full_name) {
        // This function highlights the "search_keyword" in the "full_name" via HTML syntax in case in-sensitive way.
        // And if there was no "search_keyword" it returns the original "full_name".
        if(search_keyword) {
            let start_index = full_name.toLowerCase().indexOf(search_keyword);                                  // We turn it to lower case for case-insensitive highlighting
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
                <td class="align-middle">${idx+1 + (current_page - 1) * max_row_per_page}</td>
                <td class="align-middle" style="min-width:18em">${l2_info.slice(0, l2_info.length-1).map(serachKeyHighlighter).join(NAME_SEPARATORS)}</td>
                <td class="align-middle" style="min-width: 21em">
                    <form method="POST" enctype="multipart/form-data" style="display: none;">
                        <input type="file" name="l2_file" onchange="editFileAdded(this)" accept=".jpg, .jpeg, .png, .svg">
                    </form>
                    <button class="btn btn-sm btn-primary save_btn" type="button" onclick="editExistingImage(this, edit=false, save=true, l2_id=${l2_info[3]}, add_image=true)" style="display: none;">Save</button>
                    <button class="btn btn-sm btn-warning edit_btn" type="button" onclick="editExistingImage(this, edit=true, save=false, l2_id=null)">Add Image</button>
                    <br /><small style="display:none;">Image dimension should be: 56 x 56</small>
                </td>
                </td>
            </tr>`;
    });
    html = `
        <table class="table table-bordered">
            <thead class="thead-light">
                <tr>
                    <th class="align-middle">#</th>
                    <th class="align-middle">Page Location</th>
                    <th class="align-midddle">Action</th>
                </tr>
            </thead>
            <tbody>${html}</tbody>
        </table>`;
    return html;
}

function editExistingImage(btn_obj, edit=false, save=false, l2_id=null, add_image=false) {
    let td_handle = $(btn_obj).parent();
    if(edit) {
        $(td_handle).find('.del_btn').fadeOut(200);
        $(td_handle).find('.edit_btn').fadeOut(200, function() {
            $(td_handle).find('form').fadeIn();
        });
    } else if(save) {
        let formData = new FormData($(td_handle).find('form')[0]);
        formData.append("l2_id", l2_id);
        let url = "/wl_admin/customize_website/add_exam_images?action=add_image";
        $.ajax({
            type: 'POST',
            url: url,
            data: formData,
            processData: false,
            contentType: false,
            cache: false,
            success: function () {
                generateAlert(true, "Successfully Updated");
                if(!add_image) {
                    $(td_handle).find('.save_btn').fadeOut(200, function() {
                        $(td_handle).find('.del_btn').fadeIn(200);
                        $(td_handle).find('.edit_btn').fadeIn(200);
                    });
                } else {
                    // STEP 1: Update Missing Image Table
                    let card_id = $(td_handle).closest('table').closest('.card')[0].id;
                    if($(`#${card_id} .card-footer`).find('li').length == 0) {                                      // If there is no pagination (in case of total data lie in only one page)
                        let total_visible_rows = $(td_handle).closest('table').find('tbody').find('tr:visible').length;
                        if(total_visible_rows == 1) {
                            noDataAction(card_id);
                        } else {
                            $(td_handle).closest('tr').fadeOut(500);
                        }
                    } else {
                        $(`#${card_id} .card-footer`).find('li.page-item.active').click();                           // Click current page number link to update page
                    }
                    // STEP 2: Update Existing Image Table
                    if($(`#existing_images .card-footer`).find('li').length == 0) {                                  // If there is only one page update page by calling function
                        updateImageTable('existing_images');
                    } else {
                        $(`#existing_images .card-footer`).find('li.page-item.active').click();                      // Click current page number link to update page
                    }
                }
            },
            error: function (xhr, status, err) {
                generateAlert(false, "Something went wrong");
            }
        });
    }
    td_handle.find('small').show();
}

function deleteExistingImage(btn_obj, l2_id) {
    if(!confirm("This will delete the image ! Are you sure ?")) {
        return;
    }
    let td_handle = $(btn_obj).parent();
    let url = "/wl_admin/customize_website/add_exam_images?action=del_image";
    let data = {'l2_id': l2_id};
    $.post(url, data, function(resp) {
        // Update with empty message if no "tr" exists in table body
        if(resp.status) {
            // Show alert
            generateAlert(true, "Successfully deleted");
            // STEP 1: Update Existing Image Table
            let card_id = $(td_handle).closest('table').closest('.card')[0].id;
            if($(`#${card_id} .card-footer`).find('li').length == 0) {                                      // If there is no pagination (in case of total data lie in only one page)
                let total_visible_rows = $(td_handle).closest('table').find('tbody').find('tr:visible').length;
                if(total_visible_rows == 1) {
                    noDataAction(card_id);
                } else {
                    $(td_handle).closest('tr').fadeOut(500);
                }
            } else {
                $(`#${card_id} .card-footer`).find('li.page-item.active').click();                          // Click current page number link to update page
            }
            // STEP 2: Update Missing Image Table
            if($(`#missing_images .card-footer`).find('li').length == 0) {                                  // If there is only one page update page by calling function
                updateImageTable('missing_images');
            } else {
                $(`#missing_images .card-footer`).find('li.page-item.active').click();                      // Click current page number link to update page
            }
        } else {
            generateAlert(false, "Something went wrong");
        }
    }).fail(function() {
        generateAlert(false, "Something went wrong");
    });
}

// ##################################### EVENT LISTENERS ##############################################

// Make filter form enter button to prevent default submit and choose get
$('form').on('keypress', function(e) {
    let keyCode = e.keyCode || e.which;
    if (keyCode === 13) {
        applyFilter(this);          // Show all existing images
        e.preventDefault();         // Prevent default behaviour
        return false;               // Prevent default behaviour
    }
});

// ####################### UTILITY FUNCTIONS ###########################################

function noDataAction(card_id) {
    let html = `
        <div class="text-center">
            <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
            <div class="text-muted">No exam image added</div>
        </div>`;
    $(`#${card_id} .table_area`).html(html);
}

function resetFilter(el) {
    let card_id = $(el).closest('.card')[0].id;
    $(`#${card_id} input[name="exam_name"]`).val('');
    $(`#${card_id} .cross`).fadeOut(400);
    applyFilter(el);
}

function applyFilter(el) {
    let card_id = $(el).closest('.card')[0].id;
    updateImageTable(card_id);
}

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
            let reader = new FileReader();
            reader.onload = function(e) {
                let img_handle = $(input).parent().find('img');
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

function showHideCrossBtn(el) {
    let card_id = $(el).closest('.card')[0].id;
    if($(`#${card_id} input[name="exam_name"]`).val().trim() == '') {
        $(`#${card_id} .cross`).fadeOut(400);
    } else {
        $(`#${card_id} .cross`).fadeIn(400);
    }
}

function editFileAdded(input) {
    // Check image format before adding.
    let image_file_ext = $(input).val().split('.').pop();
    if (!['png', 'jpg', 'jpeg', 'svg'].includes(image_file_ext)) {
        generateAlert(false, `Selected image format (.${image_file_ext}) is not allowed`);
        $(input).val('');
        return false;
    }
    // Check image dimension before editing
    if(!imageDimensionCheck(input, function() {
        let td_handle = $(input).parent().parent();
        $(td_handle).find('form').fadeOut(200, function() {
            $(td_handle).find('.save_btn').fadeIn();
        })
    }));
}

function imageDimensionCheck(input, callback) {
    let URL = window.URL || window.webkitURL;
    if (file = input.files[0]) {
        let img = new Image();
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

$("#teaser_modal").on("hidden.bs.modal", function() {
    $("#teaser_modal iframe").attr("src", $("#teaser_modal iframe").attr("src"));
});