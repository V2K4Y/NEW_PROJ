"use strict";

window.onload = init();

function init() {
    $('#step_1').fadeIn();
}

function updateOrderingLayoutCard(order_level) {
    $('#step_1').fadeOut(400, function() {                      // fadeout step 1
        $('#ordering_layout_table').html('');                   // Clean ordering table HTML
        $('#submit_button').prop('disabled', true);             // Disable the submit button. It will be enabled by by "updateReorderTableHTML()"
        if (order_level == 0) {
            // Taxonomy band doesn't needs 
            $('#taxonomy_band').html('');
            updateReorderTableHTML(null, 0);
        } else {
            updateTaxonomyBandHTML(order_level);                 // update taxonomy band
        }
        $('#step_2').fadeIn();                                  // fadein step 2
    });
}

function updateTaxonomyBandHTML(order_level) {
    // Generate all the taxonomy levels sytarting from "L0"
    var html = "";
    for(var curr_level=0; curr_level < order_level; curr_level++) {
        var curr_level_id = 'L' + curr_level;
        if (curr_level == order_level-1) {
            // If its the level of choice, then ordering layout HTML should be retrieved at "onchange" event
            var onchange_function = `updateReorderTableHTML(this.value, ${curr_level+1})`;
        } else {
            // If it was any previous level then it should just update the next level at "onchange" event
            var onchange_function = `Order(this.value, 'qs_${curr_level_id}');`;
        }
        html += `
            <div class="btn-group mb-4 animated_long fadeIn">
                <div class="btn-group-vertical">
                    <button class="btn btn-sm btn-danger" type="button" disabled>Level ${curr_level}</button>
                    <div class="btn btn-sm btn-light taxonomy_body " type="button">
                        <form>
                            <select id="${curr_level_id}" name="${curr_level_id}" onchange="${onchange_function}" required>
                            </select>
                            <input type="submit" style="display: none;">
                        </form>
                    </div>
                </div>
            </div>`;
    }
    $('#taxonomy_band').html(html);

    // Show a mesage to user what to do in situation when there can be empty space below taxonomy dropdown.
    // Our idea is to use a default message that will be time bound to appear automatically if that area is not automatically updated within few milli-seconds.
    // The logic is written in this was because we cannot guarantee precisely whether the body will get updated.
    // Hence we are using fadeIn as we don't wan't it to get immediately visible because ID: "ordering_layout_table" might get automatically
    // updated and it would look bad if a text appears and then vanishes quickly.
    var temp_ordering_table_html = `
    <div class="small text-muted mb-4" id="empty_order_table_message" style="display: none;">
        <b>Please choose values from above dropwodown to load data for <u>Level  ${order_level}</u></b>
    </div>
    <script>setTimeout(function() { $('#empty_order_table_message').fadeIn() }, 300);</script>`;
    $('#ordering_layout_table').html(temp_ordering_table_html);

    // Add an event listener so that if the level previous to "order_level" gets updated with a value
    // we can trigger its on-change function to duly update the ordering table layout
    $(`#L${order_level-1}`).on('taxonomy_dropdown_updated', function(event) {
        if(event.target.selectedIndex != -1) {
            // Call on-change as we already have a selected value
            $(event.target).trigger('change');
        }
    })

    // Call the auto-update functionality
    var order_level_id = 'L' + order_level;
    updateL0(order_level_id);
}

function updateReorderTableHTML(prev_exam_id, order_level) {
    // Call Order function so that the current choosen value gets updated in the cookie
    if(order_level != 0) {
        Order(prev_exam_id, `qs_L${order_level-1}`);
    }

    // Call API to load data for choosen order level
    var url = `/admin/updateAjaxL${order_level}?L${order_level-1}_id=${prev_exam_id}`;
    $.getJSON(url, function(resp) {
        var html = "";
        if (resp.length) {
            $.each(resp, function(idx, node) {
                html += `
                    <tr>
                        <td>
                            ${node[1]}
                            <input name="exam_level_hidden_id" type="text" value="${node[0]}" style="display: none;">
                        </td>
                        <td>
                            <button class="btn btn-sm btn-outline-primary" type="button" style="margin: 2px 2px; ${(idx == 0) ? 'opacity: 0;': ''}" onclick="moveRow(this, 'up')">
                                <i class="fa fa-arrow-up"></i>
                            </button>
                            <button class="btn btn-sm btn-outline-primary" type="button" style="margin: 2px 2px; ${(idx == resp.length-1) ? 'opacity: 0;': ''}" onclick="moveRow(this, 'down')">
                                <i class="fa fa-arrow-down"></i>
                            </button>
                        </td>
                    </tr>`;
            });
            html = `
            <table class="table table-sm table-responsive-sm table-bordered animated fadeIn" style="text-align: center;">
                <thead class="thead-light">
                    <tr>
                        <th>Name</th>
                        <th> Up / Down </th>
                    </tr>
                </thead>
                <tbody>${html}</tbody>
            </table>
            <input name="choosen_order_level" type="text" value="${order_level}" style="display: none;">`;
        } else {
            html = `
                <div class="text-center">
                    <div><i class="fa fa-smile-o fa-lg" style="color: #63c2de"></i></div>
                    <div class="text-muted">No Exams</div>
                </div>`;
        }
        $('#submit_button').prop('disabled', false);
        $('#ordering_layout_table').html(html);
    });
}

function submitData() {
    var choosen_order_level = parseInt($('#ordering_layout_table input[name="choosen_order_level"]').val());
    var hidden_exam_ids_order = []
    // Idea is to not keep popularity values consecutive. So that later when we need to adjust one, we don't need to change values above / below
    //  Also the first value shouldn't start with 0, as its the default value.
    var multiplier = 2;
    $('#ordering_layout_table input[name="exam_level_hidden_id"]').each(function(index, node) {
        hidden_exam_ids_order.push([parseInt(node.value), (index+1)*multiplier]);
    });

    // Check before proceeding
    if(hidden_exam_ids_order.length == 0) {
        return;
    }

    // Submit data to server
    var url = "/wl_admin/customize_website/exam_reordering"
    var DS = JSON.stringify({
        'choosen_order_level': choosen_order_level,
        'hidden_exam_ids_order': hidden_exam_ids_order
    });
    $.post(url, DS, function(resp) {
        if(resp.status) {
            alertUpdate(true, "Successfully updated");
        } else {
            alertUpdate(false, "Error in input data-structure !");
        }
    }).fail(function() {
        alertUpdate(false, "Something went wrong !");
    });
}

function moveRow(object, direction) {
    var tr_handle = $(object).parent().parent();
    if(direction == 'up') {
        tr_handle.insertBefore(tr_handle.prev());
    } else {
        tr_handle.insertAfter(tr_handle.next());
    }
    // Updating in general like below, prevents the complicated cases of hiding/showing based on current object tracking
    $('#ordering_layout_table tr:eq(1)').find('button:eq(0)').css('opacity', 0);
    $('#ordering_layout_table tr:eq(2)').find('button:eq(0)').css('opacity', 1);;
    $('#ordering_layout_table tr:last').find('button:eq(1)').css('opacity', 0);
    $('#ordering_layout_table tr:last').prev().find('button:eq(1)').css('opacity', 1);
}

function buttonBackClick() {
    $('#step_2').fadeOut(400, function() {
        $('#step_1').fadeIn();
    });
}

function alertUpdate(status, msg) {
    // Remove existing classes
    $('.egAlertTop div').removeClass('alert-success');
    $('.egAlertTop div').removeClass('alert-danger');
    // Update class
    if(status == 1) {
        $('.egAlertTop div').addClass('alert-success');
    } else {
        $('.egAlertTop div').addClass('alert-danger');
    }
    // Update message
    $('.egAlertTop strong').html(msg);
    // Alert
    $(".egAlertTop").fadeIn(500).delay(2000).fadeOut();
}