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
        },
        error: (error) => {
        }
    })
}