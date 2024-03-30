/*
    If you didn't feel the magic in the previous one,
    just taste this one, and I guarantee, you will find your homely love we all long for.
                                                - 23 Nov 2018 (commit id: 69c4b60f10f5ae48fb39ef755309130ab9bf510a)
*/

"use strict";
window.onload = updateNextCard(-1, null);

function btnAction(obj) {
    /*
    If the tile is already active, no need to call below. This has 2 advantages
        1. Saves un-necessary API call
        2. Helps to differentiate, whether cross was clicked exclusively or button in general,
           as 2 onclick event listeners are acting in overlapped area
    */
    var curr_level = parseInt($(obj).attr('id').split('_')[0][1]);
    if (!$(obj).hasClass("active")) {
        // Remove active & cross from all
        $(`#L${curr_level}`).find('.btn').each(function (_, node) {
            $(node).removeClass("active");
            $(node).find('span:eq(1)').hide();
        });
        // Activate current
        $(obj).addClass("active");
        // Unhide cross
        $(obj).find('span:eq(1)').show();
        var id = $(obj).attr('id').split('_')[1];
        updateNextCard(curr_level, id);
    }
}

function updateNextCard(caller_level, id) {
    console.log('updateNextCard caller_level', caller_level);
    if (id == null) {
        // This happens only for the first call
        var url = "/wl_admin/content/unsubscribe?action=get_exam_names";
    } else {
        var url = `/wl_admin/content/unsubscribe?action=get_exam_names&L${caller_level}_id=` + id;
    }
    var curr_level = caller_level + 1;
    console.log('updateNextCard curr_level', curr_level);
    $.getJSON(url, function (json_data) {
        var temp = "";
        $.each(json_data, function (_, node) {
            temp += getBtnElement(curr_level, node);
        });
        $(`#L${curr_level} div:eq(1)`).html(temp);
        $(`#L${curr_level}`).parent().show();
        if (id != null)
            chainClean(curr_level);
    });
}

function crossAction(obj) {
    var level = parseInt($(obj).parent().attr('id').split('_')[0][1]);
    var id = parseInt($(obj).parent().attr('id').split('_')[1]);
    console.log("cross action level:", level, '   id:', id);
    // Update modal data
    $('#xxyy').html($(obj).parent().find('span:eq(0)').text().trim());
    $('#quantum_hypocrisy_in_parallel_universe').html(JSON.stringify([level, id]));
    // Show modal
    $('#dangerModal').modal("show");
}

function deleteAction() {
    // Disable delete button till the api call gets finished.
    $('#dangerModal .btn-delete-content').prop('disabled', true);
    var url = "/wl_admin/content/unsubscribe";
    $.ajax({
        type: 'POST',
        url: url,
        data: $('#quantum_hypocrisy_in_parallel_universe').html(),
        contentType: 'application/json',
        dataType: 'json',
        success: function (resp) {
            console.log(resp);
            if (resp.action == "reload") {
                // This happens when in a recursive fashion, parent also gets deleted
                window.location.reload();
            } else {
                // Delete the button
                var data = JSON.parse($('#quantum_hypocrisy_in_parallel_universe').html());
                $(`#L${data[0]}_${data[1]}`).remove();
                // Clean next card
                chainClean(data[0]);
                // Hide the modal
                $('#dangerModal').modal("hide");
                // Show the success notification
                $(".egAlertTop").fadeIn(1000).delay(2000).fadeOut();
            }
            console.log("Successfully deleted");
            // Enable delete button if content gets successfully deleted
            $('#dangerModal .btn-delete-content').prop('disabled', false);
        },
        error: function (xhr, status, err) {
            $('.alert').alert();
            alert('Somethinhg went wrong.');
            // Enable delete button so that user can try once more.
            $('#dangerModal .btn-delete-content').prop('disabled', false);
        }
    });
}

function chainClean(curr_level) {
    // Clean all cards after curr_level
    for (var idx = curr_level + 1; idx <= 4; idx++) {
        console.log('cleaning level:', idx);
        $(`#L${idx} div:eq(1)`).html('');
        $(`#L${idx} div:eq(2)`).html('');
        $(`#L${idx} div:eq(0) span:eq(0)`).html('');
        $(`#L${idx}`).parent().hide();
    }
}

function getBtnElement(level, node) {
    return `
            <div class="btn btn-outline-primary btn-md btn-block animated fadeIn" type="button" id="L${level}_${node[0]}" onclick="btnAction(this)">
                <span>
                    ${node[1]}
                </span>
                <span class="cross pull-right" style="display: none;" onclick="crossAction(this);">
                    <i class="nav-icon cui-circle-x" style="font-size: 1.2em;"></i>
                </span>
            </div>
        `;
}

$("#teaser_modal").on("hidden.bs.modal", function() {
    $("#teaser_modal iframe").attr("src", $("#teaser_modal iframe").attr("src"));
});