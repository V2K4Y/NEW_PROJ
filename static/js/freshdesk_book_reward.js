let BOOK_TITLE = "";
let BOOK_SUBTITLE = "";
let BOOK_ID = "";

window.onload = init();

function init() {
    urlParams = new URLSearchParams(window.location.search);
    BOOK_ID = urlParams.get('book_id');
    getBookData();
}

function getBookData() {
    url = "/api/v1/book_query?action=get_book_data";
    $.get(url, {"book_id": BOOK_ID}, function(resp) {
        if(resp.status) {
            book_data = resp.result.data;
            $("#book_image").attr("src", `https://testseriesbooksproject.edugorilla.com/${book_data['cover_page_minified_image_path']}`);
            BOOK_TITLE = book_data['book_title'];
            BOOK_SUBTITLE = book_data['book_subtitle'];
            $("#book_title").html(BOOK_TITLE);
            $("#book_subtitle").html(BOOK_SUBTITLE);
        }
    });
    
}

function checkImage(event){
    let fileType = event.target.files[0].type;
    if (fileType == 'image/jpeg' || fileType == 'image/png') {
        if (event.target.files[0].size > 2000000) {
            $('#review_screenshot').val('');
            generateAlert(false, "File size must be less than 2 MB.!");
            return false;
        }
    }
    else {
        $('#review_screenshot').val('');
        generateAlert(false, "Invalid Image!");
        return false;
    }
}

function submitQuery() {
    if(!$('#whitelabel_enquiry_form')[0].checkValidity()) {
        $('#whitelabel_enquiry_form').find(':submit').click();
        return false;
    }

    let url = "/api/v1/gen_freshdesk_ticket?action=book_reward";
    let formData = new FormData($('#whitelabel_enquiry_form')[0]);
    formData.set('book_name', `${BOOK_TITLE} ${BOOK_SUBTITLE}`);
    formData.set('book_id', BOOK_ID);
    $.ajax({
        url: url,
        type: 'POST',
        data: formData,
        dataType: "json",
        async: false,
        cache: false,
        contentType: false,
        processData: false
    }).done(function(response) {
        if (response.status) {
            window.location.reload();
        }
        else {
            generateAlert(false, response.msg);
        }
    }).fail(function() {
        generateAlert(false, "Server Side Error!");
    });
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