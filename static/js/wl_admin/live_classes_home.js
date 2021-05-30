window.onload = init;

function init() {
    getUserBatchDetails();
}

function getUserBatchDetails() {
    let url = "/api/v1/wl_admin/classroom_assist/groups?action=grp_get";
    return $.get(url, function(resp) {
        if(resp.status) {
            let batches_data = resp.result.data, html = ``;
            $.each(batches_data, function(_, node) {
                html += `<option value="${node[0]}">${node[1]}</option>`;
            });
            let form_node = $("#card_live_classes form");
            form_node.find("select[name='user_batch']").html(html);
            form_node.find("select[name='user_batch']")[0].selectedIndex = -1;
        } else {
            alert(resp.msg);
        }
    })
}

function startLiveClass() {
    let form_node = $("#card_live_classes form");
    if(!form_node[0].checkValidity()) {
        form_node.find(':submit').click();
        return;
    }

    // Start load animation
    toggleLoadAnimation(document.getElementById("card_live_classes"), "on");

    // Get live class url
    let api_key = form_node.find("input[name='api_key']").val();
    let api_secret = form_node.find("input[name='api_secret']").val();
    let url = "/wl_admin/live_classes";
    let request_ds = {
        action: 'get_live_class_url',
        api_key: api_key,
        api_secret: api_secret
    }
    $.post(url, request_ds, function(resp) {
        console.log(resp);
        if (resp.status) {
            window.open(resp.result.data, '_blank');
        } else {
            alert(resp.msg);
        }
        toggleLoadAnimation(document.getElementById("card_live_classes"), "off");
    });
}

function toggleLoadAnimation(container_node, state) {
    /*  Add remove loading animation on the given "container_node" */
    let cn = $(container_node);
    if (state == 'off') {
        // Fade-Out loader and remove from DOM
        let loder_elements = [cn.find('.load-amination-modal'), cn.find('.load-animation')];
        loder_elements.map(element => {
            element.fadeOut(400, function () {
                element.remove();
            });
        });
    } else if (state == 'on') {
        // Add loader (the classes used in the nodes below are explicitly defined in "analytics.css"). Later they would be moved to their separate file.
        let html = `<div class="load-amination-modal" style="display: none;"></div><div class="load-animation" style="display: none;"></div>`;
        cn.append(html);
        let loder_elements = [cn.find('.load-amination-modal'), cn.find('.load-animation')];
        loder_elements.map(element => { element.fadeIn() });
    }
}