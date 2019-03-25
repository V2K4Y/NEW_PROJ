"use strict";

window.onload = init();
function init() {
    my_offers();
    $('#offer_pack_type').prop('selectedIndex', -1);
}

function my_offers() {
    var url = `/api/v1/wl_admin/ajax_offers?action=${"my_offers"}`;
    var html = "";
    $.getJSON(url, function(resp){
        if(resp.result.data.length) {
            var t = '';
            $.each(resp.result.data, function(idx, dt){
                t = JSON.parse(dt[1]);
                html += `
                    <tr>
                        <td>${idx+1}</td>
                        <td id="${dt[0]}_pack_type">${t['pack_type']}</td>
                        <td>${t['pack_name']}</td>
                        <td id="${dt[0]}_action">
                            <button class="btn btn-sm btn-danger animated fadeIn" type="button" value="${dt[0]}" onclick="delete_offer(this.value)">Delete</button>
                        </td>
                        `;
                $.each(t['packages'], function(id, pack_data){
                    html += `
                        <td id="${pack_data[0]}_img"><img id="exis_img" class="img-responsive" style="max-height: 80px; max-width: 120px;" src="${location.origin}/${pack_data[1]}" /></td>
                            `;
                });
                    html +=`
                    </tr>`;
            });
            html = `
                <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th scope="col">#</th>
                            <th scope="col">Package Type</th>
                            <th scope="col">Package Name</th>
                            <th scope="col">Action</th>
                            <th scope="col" colspan="3">Images</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${html}
                    </tbody>
                </table>`;
        } else {
            html = '<center><h4 class="text-center text-danger">No Offers created</h4><center>';
        }
        $("#my_offers").html(html);
    });
}

function delete_offer(obj) {
    var url = `/api/v1/wl_admin/ajax_offers?offer_id=${obj}`;
    $.ajax({
        type: 'POST',
        url: url,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            generateAlert(true, "Offer Deleted");
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Somethinhg went wrong");
        }
    });
    window.location = window.location.href;
}

// ############### UTILITY FUNCTIONS ##########################

function imageChangeHandlerButtonClick(btn_obj) {
    // When the button to change image is clicked
    $(btn_obj).fadeOut(200);
    $(btn_obj).parent().find('input').fadeIn(1500);
}

function imageChangeHandlerImageFileChoosen(input_obj) {
    // When image file has been choosen locally by client
    $('.container').fadeIn(200);
    $(input_obj).fadeOut(200);
    $(input_obj).parent().find('button').fadeIn(1500);
}

function showAddedImage(input) {
    var id = $(input).attr("id");
    id = id.split("_");
    id = id[0];
    var file;
    if (file = input.files[0]) {
        var reader = new FileReader();
        reader.onload = function(e) {
            $(`#${id}_sample_image`).attr( 'src', e.target.result );
            imageChangeHandlerImageFileChoosen(input);
        }
        reader.readAsDataURL(file);
    }
}

function updateDropdown(vl) {
    $('#fill_offers').parent().hide();
    var url = `/api/v1/wl_admin/ajax_offers?action=${"select_pack_type"}&pack_type=`+vl;
    var html_select = "";
    $.getJSON(url, function(resp){
        $.each(resp.result.data, function(idx, dt){
            html_select += `<option value="${dt[1]}"> ${dt[0]}</option>`;
        });
        $('#offer_package').html(html_select);
        $('#offer_package').prop('selectedIndex', -1);
    });
}

function updateLastDropdown(idx) {
    $('#fill_offers').parent().show();
    var pack_type = $('#offer_pack_type').val();
    var url = `/api/v1/wl_admin/ajax_offers?action=${"select_packages"}&pack_type=${pack_type}&bundle_id=${idx}`;
    var html = "";
    $.getJSON(url, function(resp){
        $.each(resp.result.data, function(idx, dt){
            html += `
                    <label class="col-md-3 pull-left-md">
                        <input type="checkbox" name="offers_checkbox" id="${dt[0]}_offers" value="${dt[0]}" onclick="updateImageBox(this.value)"> ${dt[1]} days At &#8377 ${dt[2]}
                    </label>`;
        });
        $('#fill_offers').html(html);
    });
}

function updateImageBox(vl) {
    var html_img = "";
    if( $(`#${vl}_offers`).prop('checked') ) {
        html_img = `
                <div id="${vl}_offer_box"
                    <div class="form-group row">
                        <label class="col-md-2 col-form-label" for="text-input">Background Image</label>
                        <div class="col-md-10">
                            <button class="btn btn-sm btn-warning" type="button" onclick="imageChangeHandlerButtonClick(this);">Click to change image</button>
                            <!-- For new file -->
                            <input type="file" name="offer_img" id="${vl}_offer_img" style="display: none" onchange="showAddedImage(this);" required>
                        </div>
                        <!-- Old file -->
                        <input class="form-control" type="text" name="offer_img_1" id="offer_img_1" style="display: none">
                    </div>
                    <div class="form-group row" >
                    <div class="container" style="display:none;">
                        <img id="${vl}_sample_image" src="" style="width:30%;">
                        <div class="centered" id="sample_text"></div>
                        </div>
                    </div>
                </div>
                    `;
        $('#images').append(html_img);
    } else {
        $(`.container`).hide();
        $(`#${vl}_offer_box`).hide();
        $(`#${vl}_offer_box`).remove();
        $(`#${vl}_sample_image`).parent().parent().remove();
    }
}