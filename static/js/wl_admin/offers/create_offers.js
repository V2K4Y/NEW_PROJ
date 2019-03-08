"use strict";

window.onload = init();
function init() {
    my_offers();
}

function my_offers() {
    $('#offers').html( getBlockElement(``) );
    $('#offers').parent().parent().parent().fadeIn(500);
    
    // Updating the existing or Past Schedules
    var url = "/api/v1/wl_admin/ajax_offers"
    var html = "";
    var html_select = "";
    $.getJSON(url, function(resp){

        if(resp.result.data.length) {
            var count = 1
            $.each(resp.result.data, function(idx, dt){
                html_select += `<option value="${dt[0]}"> ${dt[1]}  |  Validity: ${dt[2]} days  |  Price: &#8377 ${dt[3]}</option>`;
                if(dt[4]) {
                    var h = JSON.parse(dt[4]);
                    html += `
                        <tr>
                            <td>${count}</td>
                            <td id="${dt[0]}_text">${h['text']}</td>
                            <td>${dt[2]} days</td>
                            <td>&#8377 ${dt[3]}</td>
                            <td>${dt[1]}</td>
                            <td id="${dt[0]}_img"><img id="exis_img" class="img-responsive" style="max-height: 80px; max-width: 120px;" src="${location.origin}/${h['img']}" /></td>
                            <td id="${dt[0]}_action">
                                <button class="btn btn-sm btn-primary animated fadeIn" type="button" value="${dt[0]}" onclick="edit_offer(this.value)">Edit</button>
                                <button class="btn btn-sm btn-danger animated fadeIn" type="button" value="${dt[0]}" onclick="delete_offer(this.value)">Delete</button>
                            </td>
                        </tr>`;
                        count +=1;
                }
            });
            html = `
                <table class="table table-responsive-xl table-bordered animated fadeIn" style="text-align: center;">
                    <thead class="thead-light">
                        <tr>
                            <th scope="col">#</th>
                            <th scope="col">Text</th>
                            <th scope="col">Validity</th>
                            <th scope="col">Current Price</th>
                            <th scope="col">Package Name</th>
                            <th scope="col">Image</th>
                            <th scope="col">Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${html}
                    </tbody>
                </table>`;
        } else {
            html = '<center><h4 class="text-center text-danger">No Offers created</h4><center>';
        }
        $('#offer_package').html(html_select);
        $('#offer_package').prop('selectedIndex', -1);
        $("#my_offers").html(html);
    });
    $('#offer_text').change(function () {
        $('#sample_text').html($('#offer_text').val());
    });
}

function edit_offer(vl) {
    var image = $(`#${vl}_img`).find('img').prop('src');
    image = image.substring(location.origin.length+1);
    $('#offer_text').val($(`#${vl}_text`).text());
    $('#offer_package').val(vl);
    $('#target_img').attr('src', $(`#${vl}_img`).find('img').prop('src') );
    $('#offer_img_1').attr('value', image );
    $('html, body').animate({scrollTop: '0px'}, 500);
    $('#submitBtn').addClass('btn-warning');
    $('#resetBtn').hide();
    $('.container').fadeIn(200);
    $('#sample_image').attr( 'src', `${location.origin}/${image}` );
    $('#sample_text').html($('#offer_text').val());
}

function delete_offer(obj) {
    var url = "/api/v1/wl_admin/ajax_offers?pack_id=" + obj;
    $.ajax({
        type: 'POST',
        url: url,
        processData: false,
        contentType: false,
        cache: false,
        success: function () {
            generateAlert(true, "Schedule Deleted");
        },
        error: function (xhr, status, err) {
            generateAlert(false, "Somethinhg went wrong");
        }
    });
    window.location = window.location.href;
}


// ############### UTILITY FUNCTIONS ##########################

function getBlockElement(img) {
    var html = `
    <div class="form-group row">
        <label class="col-md-2 col-form-label" for="text-input">Offer Text</label>
        <div class="col-md-10 title">
            <input class="form-control" type="text" name="offer_text" id="offer_text" value="" required>
        </div>
    </div>
    <div class="form-group row">
        <label class="col-md-2 col-form-label" for="masthead_background">Select Package</label>
        <div class="col-md-6">
            <select class="form-control" id="offer_package" name="offer_package" value="">
            </select>
        </div>
    </div>
    <div class="form-group row">
        <label class="col-md-2 col-form-label" for="text-input">Background Image</label>
        <div class="col-md-10">
            <!-- To show old existing file, or locally selected file yet to be uploaded -->
            <img id="target_img" class="img-responsive" style="max-height: 80px; max-width: 120px;" src="${location.origin}/${img}" />
            &nbsp;&nbsp;
            <button class="btn btn-sm btn-warning" type="button" onclick="imageChangeHandlerButtonClick(this);">Click to change image</button>
            <!-- For new file -->
            <input type="file" name="offer_img" id="offer_img" style="display: none" onchange="showAddedImage(this);">
        </div>
        <!-- Old file -->
        <input class="form-control" type="text" name="offer_img_1" id="offer_img_1" style="display: none">
    </div>
    <div class="form-group row" >
        <div class="container" style="display:none;">
            <img id="sample_image" src="${location.origin}/${img}" style="width:30%;">
            <div class="centered" id="sample_text"></div>
        </div>
    </div>
    `;
    return html;
}

function imageChangeHandlerButtonClick(btn_obj) {
    // When the button to change image is clicked
    $(btn_obj).fadeOut(200);
    $(btn_obj).parent().find('img').fadeOut(200);
    $(btn_obj).parent().find('input').fadeIn(1500);
    $('.container').fadeIn(200);
}

function imageChangeHandlerImageFileChoosen(input_obj) {
    // When image file has been choosen locally by client
    $(input_obj).fadeOut(200);
    $(input_obj).parent().find('img').fadeIn(200);
    $(input_obj).parent().find('button').fadeIn(1500);
}

function showAddedImage(input) {
    console.log(input.files)
    var file;
    if (file = input.files[0]) {
        var reader = new FileReader();
        reader.onload = function(e) {
            var img_handle = $(input).parent().find('img');
            img_handle.attr('src', e.target.result);
            $('#sample_image').attr( 'src', e.target.result );
            imageChangeHandlerImageFileChoosen(input);
        }
        reader.readAsDataURL(file);
    }
}