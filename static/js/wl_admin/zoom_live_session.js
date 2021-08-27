window.onload = init;

function init() {
    zoomInitialize();
}

function zoomInitialize() {
    ZoomMtg.preLoadWasm();
    ZoomMtg.prepareJssdk();

    ZoomMtg.init({
        leaveUrl: "https://testseries.edugorilla.com/",
        isSupportAV: true,
        success: (success) => {
            zoomJoinMeet();
        },
        error: (error) => {
            console.log(error)
        }
    })
}

function zoomJoinMeet() {
    const url_digest = new URLSearchParams(window.location.search).get('digest');
    const zoom_info_ds = JSON.parse(atob(url_digest));
    ZoomMtg.join({
        signature: zoom_info_ds.signature,
        meetingNumber: zoom_info_ds.zoom_meeting_id,
        userName: zoom_info_ds.user_name,
        apiKey: zoom_info_ds.zoom_jwt_api_key,
        userEmail: "",
        passWord: zoom_info_ds.zoom_meeting_password,
        success: (success) => {
            // Set background task to update server every 15 seconds that the host is active in the meeting
            // It should be noted that we have specifically added this after the host has joinied the session and not when this page is loaded.
            setInterval(() => {
                egHostLastPingService(zoom_info_ds.zoom_meeting_id);
            }, 15000);
        },
        error: (error) => {
        }
    })
}

function egHostLastPingService(zoom_meeting_id) {
    let url = "/wl_admin/live_classes";
    let request_ds = {
        action: 'update_host_last_ping',
        zoom_meeting_id: zoom_meeting_id
    }
    $.post(url, request_ds, function(resp) {
        if(!resp.status) {
            alert(resp.msg);
        }
    }).fail(function() {
        console.log("Server side error");
    });
}